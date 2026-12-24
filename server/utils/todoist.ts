import { createHash } from "node:crypto";

export const TASK_LIST_ID = "family-tasks";
export const LOOSE_ITEMS_LIST = "Anything else";

export type LinkKind = "task" | "item" | "list";

/** A task, shopping item or shopping list in the shape both sides are compared in. */
export type LocalRow = {
  id: string;
  kind: LinkKind;
  title: string;
  notes: string;
  done: boolean;
  dueAt: Date | null;
  /** The shopping list an item is on */
  listId?: string;
};

export type Link = {
  id: string;
  kind: string;
  localId: string;
  title: string;
  notes: string;
  done: boolean;
  dueAt: Date | null;
  revision: number;
};

export type TodoistCommand = {
  type: string;
  uuid: string;
  temp_id?: string;
  args: Record<string, unknown>;
};

export type PlannedChange
  = | { action: "create"; row: LocalRow; commands: TodoistCommand[] }
    | { action: "update"; row: LocalRow; link: Link; commands: TodoistCommand[] }
    | { action: "delete"; link: Link; commands: TodoistCommand[] };

export type TodoistItem = {
  id: string;
  project_id: string;
  section_id: string | null;
  content: string;
  description: string;
  due: { date: string } | null;
  checked: boolean;
  is_deleted: boolean;
  child_order: number;
};

export type TodoistSection = {
  id: string;
  project_id: string;
  name: string;
  is_deleted: boolean;
  is_archived: boolean;
  section_order: number;
};

export type TodoistProject = {
  id: string;
  name: string;
  is_deleted: boolean;
  is_archived: boolean;
  inbox_project?: boolean;
};

export type TodoistResponse = {
  sync_token: string;
  full_sync: boolean;
  full_sync_date_utc?: string;
  projects?: TodoistProject[];
  sections?: TodoistSection[];
  items?: TodoistItem[];
  sync_status?: Record<string, "ok" | { error?: string }>;
  temp_id_mapping?: Record<string, string>;
};

/** The same change always gets the same id, and Todoist runs each id once, so retries are safe. */
export function createCommandId(...parts: (string | number)[]) {
  const hex = createHash("sha256").update(parts.join("/")).digest("hex");
  return [hex.slice(0, 8), hex.slice(8, 12), hex.slice(12, 16), hex.slice(16, 20), hex.slice(20, 32)].join("-");
}

export function isSameText(a: string, b: string) {
  return a.normalize("NFKC").trim().toLowerCase() === b.normalize("NFKC").trim().toLowerCase();
}

/** Todoist has no quantity, so "Milk" times two is written "Milk x2". */
export function formatItemTitle(name: string, quantity: number) {
  return quantity > 1 ? `${name} x${quantity}` : name;
}

export function parseItemTitle(title: string) {
  const match = /^(.*\S)\s+x([1-9]\d{0,2})$/i.exec(title.trim());
  return match
    ? { name: match[1]!, quantity: Number(match[2]) }
    : { name: title.trim(), quantity: 1 };
}

export function isLooseList(link: Link) {
  return link.id.startsWith("project:");
}

function sameTime(a: Date | null, b: Date | null) {
  return (a?.getTime() ?? null) === (b?.getTime() ?? null);
}

type PlanInput = {
  rows: readonly LocalRow[];
  links: readonly Link[];
  connection: { id: string; tasksProjectId: string; shoppingProjectId: string };
  formatDueDate: (date: Date) => string;
};

/** Finds everything that changed here since both sides last agreed. */
export function planChanges({ rows, links, connection, formatDueDate }: PlanInput): PlannedChange[] {
  const linkByLocalId = new Map(links.map(link => [link.localId, link]));
  const rowIds = new Set(rows.map(row => row.id));
  const tempId = (row: { id: string }) => createCommandId(connection.id, row.id, "temp");
  const toDue = (date: Date | null) => date ? { date: formatDueDate(date) } : null;

  const getPlacement = (row: LocalRow) => {
    if (row.kind === "task")
      return { project_id: connection.tasksProjectId };
    const list = row.listId ? linkByLocalId.get(row.listId) : undefined;
    if (list && isLooseList(list))
      return { project_id: connection.shoppingProjectId };
    return {
      project_id: connection.shoppingProjectId,
      section_id: list?.id ?? tempId({ id: row.listId ?? "" }),
    };
  };

  const getCreate = (row: LocalRow): PlannedChange => ({
    action: "create",
    row,
    commands: [{
      type: row.kind === "list" ? "section_add" : "item_add",
      uuid: createCommandId(connection.id, row.id, "add"),
      temp_id: tempId(row),
      args: row.kind === "list"
        ? { name: row.title, project_id: connection.shoppingProjectId }
        : {
            content: row.title,
            description: row.notes,
            ...getPlacement(row),
            ...(row.dueAt && { due: toDue(row.dueAt) }),
          },
    }],
  });

  const getUpdate = (row: LocalRow, link: Link): PlannedChange | null => {
    const command = (type: string, args: Record<string, unknown> = {}): TodoistCommand => ({
      type,
      uuid: createCommandId(connection.id, link.id, link.revision, type),
      args: { id: link.id, ...args },
    });
    const commands: TodoistCommand[] = [];
    if (row.kind === "list") {
      if (row.title !== link.title && !isLooseList(link))
        commands.push(command("section_update", { name: row.title }));
    }
    else {
      if (link.done && !row.done)
        commands.push(command("item_uncomplete"));
      const fields = {
        ...(row.title !== link.title && { content: row.title }),
        ...(row.notes !== link.notes && { description: row.notes }),
        ...(!sameTime(row.dueAt, link.dueAt) && { due: toDue(row.dueAt) }),
      };
      // Todoist has archived a finished task, so edits to it wait until it is reopened.
      if (Object.keys(fields).length && !(row.done && link.done))
        commands.push(command("item_update", fields));
      // item_close also moves a repeating task on to its next date.
      if (row.done && !link.done)
        commands.push(command("item_close"));
    }
    return commands.length ? { action: "update", row, link, commands } : null;
  };

  const changes: PlannedChange[] = [];
  const ordered = [...rows].sort((a, b) => Number(b.kind === "list") - Number(a.kind === "list"));
  for (const row of ordered) {
    const link = linkByLocalId.get(row.id);
    if (link) {
      const update = getUpdate(row, link);
      if (update)
        changes.push(update);
    }
    else if (!row.done) {
      changes.push(getCreate(row));
    }
  }

  const removed = links.filter(link => !rowIds.has(link.localId));
  for (const link of removed.sort((a, b) => Number(a.kind === "list") - Number(b.kind === "list"))) {
    changes.push({
      action: "delete",
      link,
      // Clearing finished tasks off the wall leaves the history in Todoist alone.
      commands: link.done || isLooseList(link)
        ? []
        : [{
            type: link.kind === "list" ? "section_delete" : "item_delete",
            uuid: createCommandId(connection.id, link.id, link.revision, "delete"),
            args: { id: link.id },
          }],
    });
  }
  return changes;
}

/** Takes what fits in one request, keeping each change's commands together. */
export function takeBatch(changes: readonly PlannedChange[], maxCommands: number) {
  let count = 0;
  const end = changes.findIndex((change) => {
    count += change.commands.length;
    return count > maxCommands;
  });
  return end === -1 ? [...changes] : changes.slice(0, end);
}

/**
 * Settles one field after a sync: Todoist's value wins, unless someone here
 * changed it while the request was under way. That change goes out next time.
 */
export function mergeField<T>(before: T, current: T, remote: T): T {
  const key = (value: T) => value instanceof Date ? value.getTime() : value;
  return key(before) === key(current) ? remote : current;
}
