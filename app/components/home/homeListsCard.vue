<script setup lang="ts">
import { useStorage } from "@vueuse/core";

import type { ShoppingList, ShoppingListItem, TodoWithOrder } from "~/types/database";

import { useAlertToast } from "~/composables/useAlertToast";
import { useShoppingIntegrations } from "~/composables/useShoppingIntegrations";
import { useShoppingLists } from "~/composables/useShoppingLists";
import { useTodoColumns } from "~/composables/useTodoColumns";
import { useTodos } from "~/composables/useTodos";
import { selectHomeTodos, sortShoppingItems } from "~/lib/home";

const props = defineProps<{ now: Date }>();

type Tab = "todos" | "shopping";
type Row = {
  id: string;
  title: string;
  done: boolean;
  toggle: (done: boolean) => Promise<unknown>;
};

const { todos, toggleTodo, createTodo } = useTodos();
const { todoColumns } = useTodoColumns();
const { shoppingLists: nativeLists, updateShoppingListItem, addItemToList } = useShoppingLists();
const {
  shoppingLists: integrationLists,
  toggleItemOptimistically,
  addItemOptimistically,
} = useShoppingIntegrations();
const { showError } = useAlertToast();

// Each device remembers its own tab.
const selection = useStorage(
  "skylite-home-lists",
  { tab: "todos" as Tab, list: "" },
  undefined,
  { mergeDefaults: true, initOnMounted: true },
);

const pending = ref<Record<string, boolean>>({});
const newTitle = ref("");
const isAdding = ref(false);

const lists = computed(() => [
  ...[...nativeLists.value].sort((a, b) => (a.order || 0) - (b.order || 0)),
  ...(integrationLists.value ?? []),
] as unknown as ShoppingList[]);
const activeList = computed(() =>
  lists.value.find(list => list.id === selection.value.list) ?? lists.value[0]);

const currentTodos = computed(() =>
  (todos.value ?? []).map((todo) => {
    const completed = pending.value[todo.id];
    return completed === undefined ? todo : { ...todo, completed, updatedAt: props.now };
  }) as TodoWithOrder[]);

const homeTodos = computed(() => selectHomeTodos(currentTodos.value, props.now));

function isChecked(item: ShoppingListItem) {
  return pending.value[item.id] ?? item.checked;
}

function countOpen(list: ShoppingList) {
  return (list.items ?? []).filter(item => !isChecked(item)).length;
}

const tabs = computed(() => [
  { id: "todos" as Tab, label: "Tasks", count: homeTodos.value.remaining },
  { id: "shopping" as Tab, label: "Shopping", count: lists.value.reduce((sum, list) => sum + countOpen(list), 0) },
]);

const chips = computed(() =>
  lists.value.map(list => ({
    id: list.id,
    label: list.name,
    count: countOpen(list),
    active: list.id === activeList.value?.id,
  })));

const rows = computed<Row[]>(() => {
  if (selection.value.tab === "todos") {
    return homeTodos.value.visible.map(todo => ({
      id: todo.id,
      title: todo.title,
      done: todo.completed,
      toggle: done => toggleTodo(todo.id, done),
    }));
  }
  const list = activeList.value;
  return sortShoppingItems((list?.items ?? []).map(item => ({ ...item, checked: isChecked(item) })))
    .map(item => ({
      id: item.id,
      title: item.quantity > 1 ? `${item.quantity} ${item.unit ? `${item.unit} ` : "× "}${item.name}` : item.name ?? "",
      done: item.checked,
      toggle: done => list?.integrationId
        ? toggleItemOptimistically(list.integrationId, item.id, done)
        : updateShoppingListItem(item.id, { checked: done }),
    }));
});

const addTarget = computed(() =>
  selection.value.tab === "todos" ? "Tasks" : activeList.value?.name);
const emptyLabel = computed(() => {
  if (selection.value.tab === "todos")
    return "Nothing to do today";
  return activeList.value ? "Nothing to buy" : "No shopping lists yet";
});
const fullPage = computed(() =>
  selection.value.tab === "todos"
    ? { path: "/toDoLists", label: "Open all tasks" }
    : { path: "/shoppingLists", label: "Open all shopping lists" });

function selectList(id: string, event: MouseEvent) {
  selection.value = { ...selection.value, list: id };
  (event.currentTarget as HTMLElement | null)?.scrollIntoView?.({ block: "nearest", inline: "nearest" });
}

async function handleToggle(row: Row) {
  if (pending.value[row.id] !== undefined)
    return;
  const done = !row.done;
  pending.value = { ...pending.value, [row.id]: done };
  try {
    await row.toggle(done);
  }
  catch {
    showError("Change Not Saved", `"${row.title}" could not be updated. Please try again.`);
  }
  finally {
    const { [row.id]: _saved, ...rest } = pending.value;
    pending.value = rest;
  }
}

async function handleAdd() {
  const title = newTitle.value.trim();
  if (!title || isAdding.value)
    return;
  isAdding.value = true;
  try {
    if (selection.value.tab === "todos") {
      await createTodo({
        title,
        description: null,
        completed: false,
        priority: "MEDIUM",
        dueDate: null,
        order: 0,
        todoColumnId: todoColumns.value?.[0]?.id ?? null,
        recurringGroupId: null,
        rrule: null,
      });
    }
    else {
      const list = activeList.value!;
      const item = {
        name: title,
        quantity: 1,
        unit: null,
        notes: null,
        checked: false,
        order: 0,
        label: null,
        food: null,
      };
      await (list.integrationId
        ? addItemOptimistically(list.integrationId, list.id, item)
        : addItemToList(list.id, item));
    }
    newTitle.value = "";
  }
  catch {
    showError("Not Added", `"${title}" could not be added. Please try again.`);
  }
  finally {
    isAdding.value = false;
  }
}
</script>

<template>
  <section class="lists" aria-label="Lists">
    <div class="lists-header">
      <div
        class="lists-tabs"
        role="group"
        aria-label="Choose lists"
      >
        <button
          v-for="tab in tabs"
          :key="tab.id"
          type="button"
          class="lists-tab"
          :aria-pressed="selection.tab === tab.id"
          @click="selection = { ...selection, tab: tab.id }"
        >
          {{ tab.label }}
          <span v-if="tab.count" class="lists-count">{{ tab.count }}</span>
        </button>
      </div>
      <NuxtLink
        :to="fullPage.path"
        class="lists-open"
        :aria-label="fullPage.label"
      >
        <UIcon name="i-lucide-pencil" />
      </NuxtLink>
    </div>

    <div
      v-if="selection.tab === 'shopping'"
      class="lists-chips"
      role="group"
      aria-label="Choose a store"
    >
      <button
        v-for="chip in chips"
        :key="chip.id"
        type="button"
        class="lists-chip"
        :aria-pressed="chip.active"
        @click="selectList(chip.id, $event)"
      >
        {{ chip.label }}
        <span v-if="chip.count" class="lists-chip-count">{{ chip.count }}</span>
      </button>
    </div>

    <div v-if="rows.length" class="lists-rows">
      <button
        v-for="row in rows"
        :key="row.id"
        type="button"
        class="lists-row"
        :class="{ 'is-done': row.done }"
        :aria-pressed="row.done"
        @click="handleToggle(row)"
      >
        <span class="lists-checkbox">
          <UIcon v-if="row.done" name="i-lucide-check" />
        </span>
        <span class="lists-title">{{ row.title }}</span>
      </button>
    </div>
    <p v-else class="lists-empty">
      {{ emptyLabel }}
    </p>

    <form
      v-if="addTarget"
      class="lists-add"
      @submit.prevent="handleAdd"
    >
      <input
        v-model="newTitle"
        type="text"
        maxlength="200"
        enterkeyhint="done"
        autocomplete="off"
        :placeholder="`Add to ${addTarget}`"
        :aria-label="`Add to ${addTarget}`"
      >
      <button
        type="submit"
        :disabled="!newTitle.trim() || isAdding"
        aria-label="Add"
      >
        <UIcon name="i-lucide-plus" />
      </button>
    </form>
  </section>
</template>

<style scoped>
/* Sizes use --u from pages/home.vue. */
.lists {
  --section: var(--t-tasks);
  min-width: 0;
  padding: calc(20 * var(--u)) calc(28 * var(--u)) calc(24 * var(--u));
  display: flex;
  flex-direction: column;
  gap: calc(12 * var(--u));
  background: color-mix(in oklab, var(--section) 17%, var(--t-card));
  border-radius: calc(24 * var(--u));
  box-shadow: 0 calc(3 * var(--u)) calc(16 * var(--u)) rgb(0 0 0 / 0.18);
}

.lists button,
.lists a {
  cursor: pointer;
}

.lists button:focus-visible,
.lists a:focus-visible,
.lists input:focus-visible {
  outline: 3px solid var(--t-ink);
  outline-offset: -3px;
}

.lists-header {
  flex: none;
  display: flex;
  align-items: center;
  justify-content: space-between;
}

.lists-tabs {
  display: flex;
  gap: calc(28 * var(--u));
}

.lists-tab {
  min-height: calc(56 * var(--u));
  display: flex;
  align-items: center;
  gap: calc(10 * var(--u));
  border-bottom: calc(4 * var(--u)) solid transparent;
  font-family: var(--app-font-display);
  font-size: calc(36 * var(--u));
  color: var(--t-soft);
}

.lists-tab[aria-pressed="true"] {
  border-color: color-mix(in oklab, #ffffff var(--t-lift), var(--section));
  color: var(--t-ink);
}

.lists-count {
  min-width: calc(34 * var(--u));
  padding: calc(3 * var(--u)) calc(9 * var(--u));
  border-radius: calc(17 * var(--u));
  background: var(--t-card);
  color: var(--t-ink);
  font-size: calc(22 * var(--u));
  text-align: center;
}

.lists-open {
  width: calc(56 * var(--u));
  height: calc(56 * var(--u));
  display: grid;
  place-items: center;
  border-radius: calc(14 * var(--u));
  color: color-mix(in oklab, #ffffff var(--t-lift), var(--section));
  font-size: calc(30 * var(--u));
}

.lists-chips {
  flex: none;
  display: flex;
  gap: calc(8 * var(--u));
  overflow-x: auto;
}

.lists-chip {
  flex: none;
  min-height: calc(48 * var(--u));
  padding: 0 calc(14 * var(--u));
  display: flex;
  align-items: center;
  gap: calc(8 * var(--u));
  border-radius: calc(12 * var(--u));
  background: var(--t-card);
  font-size: calc(22 * var(--u));
  white-space: nowrap;
}

.lists-chip[aria-pressed="true"] {
  background: var(--section);
  color: #ffffff;
}

.lists-chip-count {
  font-weight: 600;
}

.lists-rows {
  flex: 1;
  min-height: 0;
  display: flex;
  flex-direction: column;
  overflow-y: auto;
}

.lists-row {
  flex: none;
  width: 100%;
  min-height: calc(60 * var(--u));
  display: flex;
  align-items: center;
  gap: calc(18 * var(--u));
  text-align: left;
}

.lists-checkbox {
  flex: none;
  width: calc(34 * var(--u));
  height: calc(34 * var(--u));
  display: grid;
  place-items: center;
  border: calc(3 * var(--u)) solid var(--section);
  border-radius: calc(10 * var(--u));
  color: var(--t-card);
}

.is-done .lists-checkbox {
  background: var(--section);
}

.lists-title {
  flex: 1;
  min-width: 0;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
  font-size: calc(27 * var(--u));
}

.is-done .lists-title {
  color: var(--t-soft);
  text-decoration: line-through;
}

.lists-empty {
  flex: 1;
  min-height: calc(120 * var(--u));
  display: grid;
  place-items: center;
  font-size: calc(28 * var(--u));
  color: var(--t-soft);
}

.lists-add {
  flex: none;
  height: calc(56 * var(--u));
  display: flex;
  gap: calc(8 * var(--u));
}

.lists-add input {
  flex: 1;
  min-width: 0;
  padding: 0 calc(18 * var(--u));
  border: 1px solid var(--t-line);
  border-radius: calc(14 * var(--u));
  background: transparent;
  font-size: calc(25 * var(--u));
}

.lists-add input::placeholder {
  color: var(--t-soft);
  opacity: 1;
}

.lists-add button {
  flex: none;
  width: calc(64 * var(--u));
  display: grid;
  place-items: center;
  border-radius: calc(14 * var(--u));
  background: var(--section);
  color: #ffffff;
  font-size: calc(32 * var(--u));
}

.lists-add button:disabled {
  background: var(--t-tint);
  color: var(--t-soft);
  cursor: default;
}

/* Phones: finger-sized targets, and 16px text so iOS does not zoom into the field */
@media (max-width: 1099px), (max-height: 599px) {
  .lists-tab,
  .lists-chip,
  .lists-row,
  .lists-add {
    min-height: 44px;
  }

  .lists-open {
    min-width: 44px;
    min-height: 44px;
  }

  .lists-add input {
    font-size: max(16px, calc(25 * var(--u)));
  }
}
</style>
