import { describe, expect, it } from "vitest";

import type { Link, LocalRow } from "../../../../server/utils/todoist";

import {
  createCommandId,
  formatItemTitle,
  mergeField,
  parseItemTitle,
  planChanges,
  takeBatch,
} from "../../../../server/utils/todoist";

const connection = { id: "c", tasksProjectId: "P1", shoppingProjectId: "P2" };
const formatDueDate = (date: Date) => date.toISOString().slice(0, 10);

function row(fields: Partial<LocalRow> = {}): LocalRow {
  return { id: "local", kind: "task", title: "Call plumber", notes: "", done: false, dueAt: null, ...fields };
}

function link(fields: Partial<Link> = {}): Link {
  return { id: "T1", kind: "task", localId: "local", title: "Call plumber", notes: "", done: false, dueAt: null, revision: 0, ...fields };
}

function plan(rows: LocalRow[], links: Link[]) {
  return planChanges({ rows, links, connection, formatDueDate });
}

function commands(rows: LocalRow[], links: Link[]) {
  return plan(rows, links).flatMap(change => change.commands).map(({ type, args }) => ({ type, args }));
}

describe("todoist change planning", () => {
  it("sends nothing when both sides agree", () => {
    const dueAt = new Date("2026-12-24T00:00:00Z");
    expect(plan([row({ dueAt })], [link({ dueAt: new Date(dueAt) })])).toEqual([]);
  });

  it("sends only the fields that changed", () => {
    expect(commands([row({ title: "Call Bob", dueAt: new Date("2026-12-24T00:00:00Z") })], [link()])).toEqual([
      { type: "item_update", args: { id: "T1", content: "Call Bob", due: { date: "2026-12-24" } } },
    ]);
    expect(commands([row()], [link({ dueAt: new Date() })])).toEqual([
      { type: "item_update", args: { id: "T1", due: null } },
    ]);
  });

  it("completes and reopens", () => {
    expect(commands([row({ done: true })], [link()])).toEqual([{ type: "item_close", args: { id: "T1" } }]);
    expect(commands([row()], [link({ done: true })])).toEqual([{ type: "item_uncomplete", args: { id: "T1" } }]);
  });

  it("deletes open tasks but keeps the history of finished ones", () => {
    expect(commands([], [link()])).toEqual([{ type: "item_delete", args: { id: "T1" } }]);
    expect(commands([], [link({ done: true })])).toEqual([]);
    expect(plan([], [link({ done: true })])).toHaveLength(1);
  });

  it("creates a list before its items and links them", () => {
    const [list, item] = plan([
      row({ id: "i", kind: "item", title: "Milk", listId: "l" }),
      row({ id: "l", kind: "list", title: "Costco" }),
    ], []).flatMap(change => change.commands);
    expect(list).toMatchObject({ type: "section_add", args: { name: "Costco", project_id: "P2" } });
    expect(item).toMatchObject({ type: "item_add", args: { content: "Milk", section_id: list!.temp_id } });
  });

  it("does not upload things that were already finished", () => {
    expect(plan([row({ done: true })], [])).toEqual([]);
  });

  it("repeats a retry with the same id and uses a new one after success", () => {
    const uuid = (revision: number) => plan([row({ done: true })], [link({ revision })])[0]!.commands[0]!.uuid;
    expect(uuid(0)).toBe(uuid(0));
    expect(uuid(1)).not.toBe(uuid(0));
    expect(createCommandId("a")).toMatch(/^[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}$/);
  });

  it("never splits one change across two requests", () => {
    const change = { action: "delete" as const, link: link(), commands: [{}, {}] as never[] };
    expect(takeBatch([change, change, change], 5)).toHaveLength(2);
    expect(takeBatch([change], 5)).toHaveLength(1);
  });
});

describe("todoist values", () => {
  it("writes and reads quantities", () => {
    expect(formatItemTitle("Milk", 2)).toBe("Milk x2");
    expect(formatItemTitle("Milk", 1)).toBe("Milk");
    expect(parseItemTitle("Milk x2")).toEqual({ name: "Milk", quantity: 2 });
    expect(parseItemTitle("Xbox")).toEqual({ name: "Xbox", quantity: 1 });
    expect(parseItemTitle("2x4 lumber")).toEqual({ name: "2x4 lumber", quantity: 1 });
  });

  it("keeps a change made here while a sync was running", () => {
    expect(mergeField("old", "old", "remote")).toBe("remote");
    expect(mergeField("old", "typed just now", "remote")).toBe("typed just now");
    expect(mergeField(new Date(1), new Date(1), null)).toBeNull();
  });
});
