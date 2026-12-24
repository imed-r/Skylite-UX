import type { TodoistConnection } from "@prisma/client";

import { Prisma } from "@prisma/client";
import { consola } from "consola";

import { formatAppDateKey, fromAppCalendarDate, parseAppDateInput, toAppCalendarDate } from "~/lib/appTimezone";
import prisma from "~/lib/prisma";

import type {
  Link,
  LocalRow,
  PlannedChange,
  TodoistCommand,
  TodoistItem,
  TodoistProject,
  TodoistResponse,
  TodoistSection,
} from "./todoist";

import {
  createCommandId,
  formatItemTitle,
  isSameText,
  LOOSE_ITEMS_LIST,
  mergeField,
  parseItemTitle,
  planChanges,
  takeBatch,
  TASK_LIST_ID,
} from "./todoist";

const TASKS_PROJECT = "Tasks";
const SHOPPING_PROJECT = "Shopping";
const RESOURCE_TYPES = ["projects", "sections", "items"];
const MAX_COMMANDS = 100;
const MAX_ROUNDS = 20;
const REQUEST_TIMEOUT_MS = 20_000;
const KEEP_DONE_MS = 24 * 60 * 60 * 1000;
const FIRST_RETRY_MS = 15_000;
const LONGEST_RETRY_MS = 5 * 60_000;

type Transaction = Prisma.TransactionClient;

class TodoistError extends Error {
  constructor(message: string, readonly retryAfterMs = 0) {
    super(message);
  }
}

async function callTodoist(
  token: string,
  syncToken: string,
  resourceTypes: string[],
  commands: TodoistCommand[] = [],
): Promise<TodoistResponse> {
  try {
    return await $fetch<TodoistResponse>(`${useRuntimeConfig().todoistApiUrl}/sync`, {
      method: "POST",
      headers: { Authorization: `Bearer ${token}` },
      body: new URLSearchParams({
        sync_token: syncToken,
        resource_types: JSON.stringify(resourceTypes),
        ...(commands.length && { commands: JSON.stringify(commands) }),
      }),
      timeout: REQUEST_TIMEOUT_MS,
      retry: 0,
    });
  }
  catch (error) {
    const { statusCode, data } = error as { statusCode?: number; data?: { error_extra?: { retry_after?: number } } };
    if (statusCode === 401 || statusCode === 403)
      throw new TodoistError("Todoist did not accept this token. Copy it again from Todoist and reconnect.");
    throw new TodoistError(
      "Todoist could not be reached. Trying again shortly.",
      (data?.error_extra?.retry_after ?? 0) * 1000,
    );
  }
}

/** Dates without a time are midnight here, the way Skylite stores a due date. */
function parseDue(due: TodoistItem["due"]): Date | null {
  if (!due)
    return null;
  const match = /^(\d{4}-\d{2}-\d{2})(?:T(\d{2}):(\d{2}).*?(Z)?)?$/.exec(due.date);
  if (!match)
    return null;
  const [, date, hour, minute, zulu] = match;
  if (zulu)
    return new Date(due.date);
  const day = parseAppDateInput(date!);
  return hour
    ? fromAppCalendarDate(toAppCalendarDate(day), { hour: Number(hour), minute: Number(minute) })
    : day;
}

async function readLocalRows(db: Transaction | typeof prisma): Promise<LocalRow[]> {
  const [todos, lists] = await Promise.all([
    db.todo.findMany({ orderBy: { order: "asc" } }),
    db.shoppingList.findMany({ include: { items: { orderBy: { order: "asc" } } }, orderBy: { order: "asc" } }),
  ]);
  return [
    ...lists.map(({ id, name }) => ({ id, kind: "list" as const, title: name, notes: "", done: false, dueAt: null })),
    ...lists.flatMap(list => list.items.map(item => ({
      id: item.id,
      kind: "item" as const,
      title: formatItemTitle(item.name, item.quantity),
      notes: item.notes ?? "",
      done: item.checked,
      dueAt: null,
      listId: list.id,
    }))),
    ...todos.map(todo => ({
      id: todo.id,
      kind: "task" as const,
      title: todo.title,
      notes: todo.description ?? "",
      done: todo.completed,
      dueAt: todo.dueDate,
    })),
  ];
}

async function removeLocal(tx: Transaction, link: Pick<Link, "kind" | "localId">) {
  const where = { id: link.localId };
  if (link.kind === "task")
    await tx.todo.deleteMany({ where });
  else if (link.kind === "item")
    await tx.shoppingListItem.deleteMany({ where });
  else
    await tx.shoppingList.deleteMany({ where });
}

function linkData({ title, notes, done, dueAt }: Pick<LocalRow, "title" | "notes" | "done" | "dueAt">) {
  return { title, notes, done, dueAt, doneAt: done ? new Date() : null };
}

/** Writes one Todoist answer to the database. Everything lands, or nothing does. */
async function applyResponse(
  connection: TodoistConnection,
  before: readonly LocalRow[],
  sent: readonly PlannedChange[],
  response: TodoistResponse,
) {
  const isOk = (command: TodoistCommand) => response.sync_status?.[command.uuid] === "ok";
  const accepted = sent.filter(change => change.commands.every(isOk));

  await prisma.$transaction(async (tx) => {
    // Disconnected while the request was under way
    if (!await tx.todoistConnection.findUnique({ where: { id: connection.id } }))
      return;

    for (const change of accepted) {
      if (change.action === "create") {
        const id = response.temp_id_mapping?.[change.commands[0]!.temp_id!];
        if (id) {
          await tx.todoistLink.create({
            data: { id, kind: change.row.kind, localId: change.row.id, ...linkData(change.row) },
          });
        }
      }
      else if (change.action === "update") {
        await tx.todoistLink.update({
          where: { id: change.link.id },
          data: { ...linkData(change.row), revision: { increment: 1 } },
        });
      }
      else {
        await tx.todoistLink.deleteMany({ where: { id: change.link.id } });
      }
    }

    const rows = new Map((await readLocalRows(tx)).map(row => [row.id, row]));
    const beforeRows = new Map(before.map(row => [row.id, row]));
    const links = new Map((await tx.todoistLink.findMany()).map(link => [link.id, link]));
    const linkedIds = new Set([...links.values()].map(link => link.localId));

    /** On first contact the same thing often exists on both sides already. */
    const adopt = (matches: (row: LocalRow) => boolean) => {
      const row = [...rows.values()].find(item => !linkedIds.has(item.id) && matches(item));
      if (row)
        linkedIds.add(row.id);
      return row;
    };
    const addLink = async (id: string, row: LocalRow) => {
      const link = await tx.todoistLink.create({
        data: { id, kind: row.kind, localId: row.id, ...linkData(row) },
      });
      links.set(id, link);
      linkedIds.add(row.id);
    };
    const forget = async (link: Link) => {
      await removeLocal(tx, link);
      await tx.todoistLink.delete({ where: { id: link.id } });
      links.delete(link.id);
      rows.delete(link.localId);
    };

    const linkList = async (id: string, name: string, order: number) => {
      const match = adopt(row => row.kind === "list" && isSameText(row.title, name));
      const list = match ?? await tx.shoppingList.create({ data: { name, order } });
      const row: LocalRow = { id: list.id, kind: "list", title: name, notes: "", done: false, dueAt: null };
      // The link keeps Todoist's spelling, so a different one here is sent on as a rename.
      rows.set(row.id, match ?? row);
      await addLink(id, row);
      return list.id;
    };

    const createRow = async (
      kind: "task" | "item",
      { title, notes, dueAt }: Pick<LocalRow, "title" | "notes" | "dueAt">,
      order: number,
      listId?: string,
    ) => {
      if (kind === "task") {
        const todo = await tx.todo.create({
          data: { title, description: notes || null, dueDate: dueAt, order, todoColumnId: TASK_LIST_ID },
        });
        return todo.id;
      }
      const item = await tx.shoppingListItem.create({
        data: { ...parseItemTitle(title), notes: notes || null, order, shoppingListId: listId! },
      });
      return item.id;
    };

    const writeRow = async (
      current: LocalRow,
      next: Pick<LocalRow, "title" | "notes" | "done" | "dueAt">,
      listId?: string,
    ) => {
      const isSame = current.title === next.title && current.notes === next.notes && current.done === next.done
        && current.dueAt?.getTime() === next.dueAt?.getTime() && current.listId === listId;
      if (isSame)
        return;
      rows.set(current.id, { ...current, ...next, listId });
      const where = { id: current.id };
      if (current.kind === "task") {
        await tx.todo.update({
          where,
          data: { title: next.title, description: next.notes || null, completed: next.done, dueDate: next.dueAt },
        });
      }
      else {
        await tx.shoppingListItem.update({
          where,
          data: {
            ...(current.title !== next.title && parseItemTitle(next.title)),
            notes: next.notes || null,
            checked: next.done,
            shoppingListId: listId,
          },
        });
      }
    };

    const applySection = async (section: TodoistSection) => {
      const link = links.get(section.id);
      if (section.is_deleted || section.is_archived || section.project_id !== connection.shoppingProjectId) {
        if (link) {
          for (const item of [...links.values()]) {
            if (rows.get(item.localId)?.listId === link.localId)
              await forget(item);
          }
          await forget(link);
        }
        return;
      }
      const name = section.name.trim();
      if (link) {
        const row = rows.get(link.localId);
        const title = row && mergeField(beforeRows.get(row.id)?.title ?? row.title, row.title, name);
        if (title && title !== row.title)
          await tx.shoppingList.update({ where: { id: row.id }, data: { name: title } });
        if (link.title !== name)
          await tx.todoistLink.update({ where: { id: link.id }, data: { title: name } });
        return;
      }
      await linkList(section.id, name, section.section_order);
    };

    /** Items typed into the Shopping project without choosing a store */
    const getLooseListId = async () => {
      const id = `project:${connection.shoppingProjectId}`;
      return links.get(id)?.localId ?? linkList(id, LOOSE_ITEMS_LIST, 1000);
    };

    const applyItem = async (item: TodoistItem) => {
      let link = links.get(item.id);
      const kind = item.project_id === connection.tasksProjectId
        ? "task"
        : item.project_id === connection.shoppingProjectId ? "item" : null;
      if (link && (item.is_deleted || link.kind !== kind)) {
        await forget(link);
        link = undefined;
      }
      if (item.is_deleted || !kind || (!link && item.checked))
        return;

      const listId = kind === "item"
        ? (item.section_id ? links.get(item.section_id)?.localId : undefined) ?? await getLooseListId()
        : undefined;
      const remote = {
        title: item.content.trim() || "Untitled",
        notes: item.description ?? "",
        done: item.checked,
        dueAt: kind === "task" ? parseDue(item.due) : null,
      };

      if (link) {
        const current = rows.get(link.localId);
        // Deleted here meanwhile: the link stays, so the next round deletes it in Todoist.
        if (current) {
          const start = beforeRows.get(current.id) ?? current;
          await writeRow(current, {
            title: mergeField(start.title, current.title, remote.title),
            notes: mergeField(start.notes, current.notes, remote.notes),
            done: mergeField(start.done, current.done, remote.done),
            dueAt: mergeField(start.dueAt, current.dueAt, remote.dueAt),
          }, listId);
        }
        await tx.todoistLink.update({
          where: { id: link.id },
          data: { ...linkData(remote), doneAt: remote.done ? link.doneAt ?? new Date() : null },
        });
        return;
      }

      const match = adopt(row =>
        row.kind === kind && !row.done && row.listId === listId && isSameText(row.title, remote.title));
      const id = match?.id ?? await createRow(kind, remote, item.child_order, listId);
      if (match)
        await writeRow(match, remote, listId);
      const row: LocalRow = { id, kind, ...remote, listId };
      rows.set(id, row);
      await addLink(item.id, row);
    };

    await tx.todoColumn.upsert({
      where: { id: TASK_LIST_ID },
      create: { id: TASK_LIST_ID, name: TASKS_PROJECT, isDefault: true },
      update: {},
    });
    const sections = response.sections ?? [];
    for (const section of sections.filter(section => !section.is_deleted && !section.is_archived))
      await applySection(section);
    for (const item of [...response.items ?? []].sort((a, b) => a.child_order - b.child_order))
      await applyItem(item);
    // Last, so items moved out of a deleted section have already left it
    for (const section of sections.filter(section => section.is_deleted || section.is_archived))
      await applySection(section);

    // A full answer lists only open tasks, so a linked one that is missing was finished in the meantime.
    if (response.full_sync) {
      const listed = new Set((response.items ?? []).map(item => item.id));
      const generatedAt = new Date(response.full_sync_date_utc ?? 0);
      for (const link of [...links.values()]) {
        const row = rows.get(link.localId);
        if (link.kind !== "list" && !link.done && !listed.has(link.id) && link.createdAt < generatedAt && row) {
          await writeRow(row, { ...row, done: true }, row.listId);
          await tx.todoistLink.update({ where: { id: link.id }, data: { done: true, doneAt: new Date() } });
        }
      }
    }

    const expired = await tx.todoistLink.findMany({
      where: { done: true, doneAt: { lt: new Date(Date.now() - KEEP_DONE_MS) } },
    });
    for (const link of expired) {
      // Skip anything reopened here that has not been sent yet.
      if (rows.get(link.localId)?.done !== false)
        await forget(link);
    }

    await tx.todoistConnection.update({
      where: { id: connection.id },
      data: { syncToken: response.sync_token, lastSyncedAt: new Date(), error: null },
    });
  }, { timeout: 60_000, maxWait: 30_000 });

  const rejected = sent.flatMap(change => change.commands).filter(command => !isOk(command));
  if (rejected.length) {
    consola.warn("Todoist: Changes not accepted:", rejected.map(command => ({
      type: command.type,
      status: response.sync_status?.[command.uuid],
    })));
  }
  return accepted.length;
}

async function runSync() {
  for (let round = 0; round < MAX_ROUNDS; round++) {
    const connection = await prisma.todoistConnection.findFirst();
    if (!connection)
      return;

    const [rows, links] = await prisma.$transaction(
      async tx => [await readLocalRows(tx), await tx.todoistLink.findMany()] as const,
      { isolationLevel: Prisma.TransactionIsolationLevel.RepeatableRead },
    );
    // The first round only listens, so things that exist on both sides are matched up, not doubled.
    const changes = connection.syncToken
      ? takeBatch(planChanges({ rows, links, connection, formatDueDate: formatAppDateKey }), MAX_COMMANDS)
      : [];
    const response = await callTodoist(
      connection.token,
      connection.syncToken ?? "*",
      RESOURCE_TYPES,
      changes.flatMap(change => change.commands),
    );

    const lost = response.projects?.find(project =>
      (project.is_deleted || project.is_archived)
      && [connection.tasksProjectId, connection.shoppingProjectId].includes(project.id));
    if (lost) {
      // Stop before anything is copied: a deleted project must not empty the wall.
      throw new TodoistError(`The "${lost.name}" project was deleted or archived in Todoist. Reconnect to continue.`);
    }

    const accepted = await applyResponse(connection, rows, changes, response);
    if (connection.syncToken && !accepted)
      return;
  }
}

let running: Promise<void> | null = null;
let isRequested = false;
let retryAt = 0;
let retryDelay = FIRST_RETRY_MS;

/** Runs one sync at a time. Asking during a sync runs another right after it. */
export function syncTodoist({ force = false } = {}): Promise<void> {
  if (!force && Date.now() < retryAt)
    return Promise.resolve();
  isRequested = true;
  running ??= (async () => {
    try {
      while (isRequested) {
        isRequested = false;
        await runSync();
      }
      retryAt = 0;
      retryDelay = FIRST_RETRY_MS;
    }
    catch (error) {
      const known = error instanceof TodoistError;
      consola.warn("Todoist: Sync failed:", known ? error.message : error);
      retryAt = Date.now() + Math.max(retryDelay, known ? error.retryAfterMs : 0);
      retryDelay = Math.min(LONGEST_RETRY_MS, retryDelay * 2);
      await prisma.todoistConnection.updateMany({
        data: { error: known ? error.message : "Something went wrong while syncing. Trying again shortly." },
      }).catch(() => {});
    }
    finally {
      running = null;
      isRequested = false;
    }
  })();
  return running;
}

function findProject(projects: readonly TodoistProject[], name: string) {
  return projects.find(project =>
    !project.is_deleted && !project.is_archived && !project.inbox_project && isSameText(project.name, name));
}

/** Uses the account's Tasks and Shopping projects, creating whichever is missing. */
export async function connectTodoist(token: string) {
  try {
    const current = await callTodoist(token, "*", ["projects"]);
    const existing = [TASKS_PROJECT, SHOPPING_PROJECT].map(name => findProject(current.projects ?? [], name)?.id);
    const commands = [TASKS_PROJECT, SHOPPING_PROJECT].flatMap((name, i) => existing[i]
      ? []
      : [{
          type: "project_add",
          uuid: createCommandId(current.sync_token, name, "add"),
          temp_id: createCommandId(current.sync_token, name, "temp"),
          args: { name },
        }]);
    const created = commands.length ? await callTodoist(token, current.sync_token, ["projects"], commands) : null;
    const [tasksProjectId, shoppingProjectId] = [TASKS_PROJECT, SHOPPING_PROJECT].map((name, i) =>
      existing[i] ?? created?.temp_id_mapping?.[createCommandId(current.sync_token, name, "temp")]);
    if (!tasksProjectId || !shoppingProjectId) {
      throw new TodoistError(
        "Todoist would not create the Tasks and Shopping projects. The free plan allows 5 projects, so you may need to remove one.",
      );
    }

    await prisma.$transaction([
      prisma.todoistLink.deleteMany(),
      prisma.todoistConnection.deleteMany(),
      prisma.todoistConnection.create({ data: { token, tasksProjectId, shoppingProjectId } }),
    ]);
  }
  catch (error) {
    throw createError({
      statusCode: 400,
      message: error instanceof TodoistError ? error.message : "Todoist could not be connected",
    });
  }
  await syncTodoist({ force: true });
}

/** Lists stay as they are on both sides; they just stop following each other. */
export async function disconnectTodoist() {
  await prisma.$transaction([
    prisma.todoistLink.deleteMany(),
    prisma.todoistConnection.deleteMany(),
  ]);
}

export async function getTodoistStatus() {
  const connection = await prisma.todoistConnection.findFirst({
    select: { lastSyncedAt: true, error: true },
  });
  return {
    connected: Boolean(connection),
    lastSyncedAt: connection?.lastSyncedAt?.toISOString() ?? null,
    error: connection?.error ?? null,
  };
}
