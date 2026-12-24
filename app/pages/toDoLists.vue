<script setup lang="ts">
import type { Prisma } from "@prisma/client";

import { consola } from "consola";

import type { ICalEvent } from "~/types/calendar";
import type {
  BaseListItem,
  Todo,
  TodoColumn,
  TodoListItem,
} from "~/types/database";
import type {
  TodoListWithIntegration,
  TodoSortMode,
} from "~/types/ui";

import GlobalFloatingActionButton from "~/components/global/globalFloatingActionButton.vue";
import GlobalList from "~/components/global/globalList.vue";
import TodoDetailDialog from "~/components/todos/todoDetailDialog.vue";
import TodoItemDialog from "~/components/todos/todoItemDialog.vue";
import { useAlertToast } from "~/composables/useAlertToast";
import { useLiveRefresh } from "~/composables/useLiveRefresh";
import { useStableDate } from "~/composables/useStableDate";
import { useTodoColumns } from "~/composables/useTodoColumns";
import { useTodoPreferences } from "~/composables/useTodoPreferences";
import { useTodos } from "~/composables/useTodos";
import { getAppTimezone } from "~/lib/appTimezone";
import { getDueRangeCutoff, isTodoWithinDueRange } from "~/types/ui";

const { getStableDate, parseStableDate } = useStableDate();
const { todoDueRange, todoSortBy, setTodoDueRange, setTodoSortBy } = useTodoPreferences();
const { showSuccess, showError } = useAlertToast();
const { pageHeaderClass } = useAppLayout();

const PRIORITY_ORDER: Record<string, number> = {
  URGENT: 0,
  HIGH: 1,
  MEDIUM: 2,
  LOW: 3,
};

function toTime(d: Date | string | null | undefined): number {
  return d ? (d instanceof Date ? d.getTime() : new Date(d).getTime()) : Number.MAX_SAFE_INTEGER;
}

function compareByDate(a: Todo, b: Todo): number {
  const aTime = toTime(a.dueDate);
  const bTime = toTime(b.dueDate);
  if (aTime !== bTime)
    return aTime - bTime;
  return (a.title ?? "").localeCompare(b.title ?? "", undefined, { sensitivity: "base" });
}

function compareByPriority(a: Todo, b: Todo): number {
  const aP = PRIORITY_ORDER[a.priority] ?? 2;
  const bP = PRIORITY_ORDER[b.priority] ?? 2;
  if (aP !== bP)
    return aP - bP;
  const aTime = toTime(a.dueDate);
  const bTime = toTime(b.dueDate);
  if (aTime !== bTime)
    return aTime - bTime;
  return (a.title ?? "").localeCompare(b.title ?? "", undefined, { sensitivity: "base" });
}

function compareByAlpha(a: Todo, b: Todo): number {
  const cmp = (a.title ?? "").localeCompare(b.title ?? "", undefined, { sensitivity: "base" });
  if (cmp !== 0)
    return cmp;
  return toTime(a.dueDate) - toTime(b.dueDate);
}

function getTodoComparator(mode: TodoSortMode): (a: Todo, b: Todo) => number {
  if (mode === "priority")
    return compareByPriority;
  if (mode === "alpha")
    return compareByAlpha;
  return compareByDate;
}

const { data: todoColumns } = useNuxtData<TodoColumn[]>("todo-columns");
const { data: todos } = useNuxtData<Todo[]>("todos");
useLiveRefresh(["todos", "todo-columns"]);
const {
  updateTodo,
  createTodo,
  deleteTodo,
  toggleTodo,
  clearCompleted,
  loading: todosLoading,
} = useTodos();
const { loading: columnsLoading } = useTodoColumns();

const mutableTodoColumns = computed(
  () =>
    todoColumns.value?.map(col => ({
      ...col,
      user:
        col.user === null
          ? undefined
          : {
              id: col.user.id,
              name: col.user.name,
              avatar: col.user.avatar,
            },
    })) || [],
);

const todoItemDialog = ref(false);
const todoDetailDialog = ref(false);
const editingTodo = ref<TodoListItem | null>(null);
const viewingTodo = ref<TodoListItem | null>(null);

const editingTodoTyped = computed<TodoListItem | undefined>(
  () => editingTodo.value as TodoListItem | undefined,
);

function toTodoListItem(item: BaseListItem): TodoListItem | null {
  if (!todos.value)
    return null;
  const todo = todos.value.find(t => t.id === item.id);
  if (!todo)
    return null;

  return {
    id: todo.id,
    name: todo.title,
    description: todo.description ?? "",
    priority: todo.priority,
    dueDate: todo.dueDate ? parseStableDate(todo.dueDate) : null,
    todoColumnId: todo.todoColumnId ?? "",
    checked: todo.completed,
    order: todo.order,
    shoppingListId: todo.todoColumnId || "",
    notes: todo.description,
    recurringGroupId: todo.recurringGroupId,
    rrule: (todo.rrule as ICalEvent["rrule"] | null) ?? undefined,
  };
}

const todoLists = computed<TodoListWithIntegration[]>(() => {
  if (!todoColumns.value || !todos.value)
    return [];

  const sortMode = todoSortBy.value;
  const compare = getTodoComparator(sortMode);
  const cutoff = getDueRangeCutoff(todoDueRange.value, getStableDate(), getAppTimezone());

  return todoColumns.value.map((column) => {
    const allColumnTodos = todos.value!.filter(
      todo => todo.todoColumnId === column.id,
    );
    const columnTodos = allColumnTodos.filter(todo =>
      isTodoWithinDueRange(
        todo.dueDate ? parseStableDate(todo.dueDate) : null,
        todo.completed,
        cutoff,
      ),
    );
    const sorted = [...columnTodos].sort(compare);
    return {
      id: column.id,
      name: column.name,
      order: column.order,
      createdAt: parseStableDate(column.createdAt),
      updatedAt: parseStableDate(column.updatedAt),
      isDefault: column.isDefault,
      source: "native" as const,
      hiddenItemCount: allColumnTodos.length - columnTodos.length,
      items: sorted.map(todo => ({
        id: todo.id,
        name: todo.title,
        checked: todo.completed,
        order: todo.order,
        notes: todo.description,
        shoppingListId: todo.todoColumnId || "",
        priority: todo.priority,
        dueDate: todo.dueDate,
        description: todo.description ?? "",
        todoColumnId: todo.todoColumnId || "",
        recurringGroupId: todo.recurringGroupId,
        rrule: (todo.rrule as ICalEvent["rrule"] | null) ?? undefined,
      })),
      _count: column._count ? { items: column._count.todos } : undefined,
    };
  });
});

const todoFilterSummary = computed(() => {
  const hidden = todoLists.value.reduce(
    (n, list) => n + (list.hiddenItemCount ?? 0),
    0,
  );
  const visible = todoLists.value.reduce((n, list) => n + list.items.length, 0);
  return { hidden, visible, total: visible + hidden };
});

function openCreateTodo(todoColumnId?: string) {
  editingTodo.value = { todoColumnId: todoColumnId ?? "" } as TodoListItem;
  todoItemDialog.value = true;
}

function openEditTodo(item: BaseListItem) {
  const todo = toTodoListItem(item);
  if (!todo)
    return;
  editingTodo.value = todo;
  todoItemDialog.value = true;
}

function openTodoDetail(item: BaseListItem) {
  const todo = toTodoListItem(item);
  if (!todo)
    return;
  viewingTodo.value = todo;
  todoDetailDialog.value = true;
}

function handleTodoDetailEdit(todo: TodoListItem) {
  todoDetailDialog.value = false;
  viewingTodo.value = null;
  editingTodo.value = todo;
  todoItemDialog.value = true;
}

function describeSave(todoData: TodoListItem, verb: "created" | "updated"): string {
  const cutoff = getDueRangeCutoff(todoDueRange.value, getStableDate(), getAppTimezone());
  const hidden = !isTodoWithinDueRange(
    todoData.dueDate ? parseStableDate(todoData.dueDate) : null,
    todoData.checked,
    cutoff,
  );
  return hidden
    ? `Successfully ${verb}. The task is not visible because it's due outside the current due filter.`
    : `Successfully ${verb}`;
}

async function handleTodoSave(todoData: TodoListItem) {
  try {
    if (editingTodo.value?.id) {
      const { data: cachedTodos } = useNuxtData("todos");
      const previousTodos = cachedTodos.value ? [...cachedTodos.value] : [];

      if (cachedTodos.value && Array.isArray(cachedTodos.value)) {
        const todoIndex = cachedTodos.value.findIndex(
          (t: Todo) => t.id === editingTodo.value!.id,
        );
        if (todoIndex !== -1) {
          const currentTodo = cachedTodos.value[todoIndex];
          const updatedTodo = {
            ...currentTodo,
            title: todoData.name,
            description: todoData.description,
            priority: todoData.priority,
            dueDate: todoData.dueDate,
            completed: todoData.checked,
            order: todoData.order,
            todoColumnId: todoData.todoColumnId,
            rrule: todoData.rrule,
          };
          const updatedTodos = [...cachedTodos.value];
          updatedTodos[todoIndex] = updatedTodo;
          cachedTodos.value = updatedTodos;
        }
      }

      try {
        await updateTodo(editingTodo.value.id, {
          title: todoData.name,
          description: todoData.description,
          priority: todoData.priority,
          dueDate: todoData.dueDate,
          completed: todoData.checked,
          order: todoData.order,
          todoColumnId: todoData.todoColumnId,
          rrule: todoData.rrule,
        });
        consola.debug("Todo Lists: Todo updated successfully");
        showSuccess("Todo Updated", describeSave(todoData, "updated"));
      }
      catch (error) {
        if (cachedTodos.value && previousTodos.length > 0) {
          cachedTodos.value.splice(
            0,
            cachedTodos.value.length,
            ...previousTodos,
          );
        }
        throw error;
      }
    }
    else {
      const { data: cachedTodos } = useNuxtData("todos");
      const previousTodos = cachedTodos.value ? [...cachedTodos.value] : [];
      const newTodo: Todo = {
        id: `temp-${Date.now()}`,
        title: todoData.name,
        description: todoData.description,
        priority: todoData.priority,
        dueDate: todoData.dueDate,
        completed: todoData.checked,
        order: todoData.order,
        todoColumnId: todoData.todoColumnId,
        recurringGroupId: todoData.recurringGroupId ?? null,
        rrule: (todoData.rrule ?? null) as Prisma.JsonValue,
        createdAt: new Date(),
        updatedAt: new Date(),
      };

      if (cachedTodos.value && Array.isArray(cachedTodos.value)) {
        const updatedTodos = [...cachedTodos.value, newTodo];
        cachedTodos.value = updatedTodos;
      }

      try {
        const createdTodo = await createTodo({
          title: todoData.name,
          description: todoData.description,
          priority: todoData.priority,
          dueDate: todoData.dueDate,
          completed: todoData.checked,
          order: todoData.order,
          todoColumnId: todoData.todoColumnId,
          recurringGroupId: todoData.recurringGroupId ?? null,
          rrule: (todoData.rrule ?? null) as Prisma.JsonValue,
        });
        consola.debug("Todo Lists: Todo created successfully");

        if (cachedTodos.value && Array.isArray(cachedTodos.value)) {
          const tempIndex = cachedTodos.value.findIndex(
            (t: Todo) => t.id === newTodo.id,
          );
          if (tempIndex !== -1) {
            const updatedTodos = [...cachedTodos.value];
            updatedTodos[tempIndex] = createdTodo;
            cachedTodos.value = updatedTodos;
          }
        }
        showSuccess("Todo Created", describeSave(todoData, "created"));
      }
      catch (error) {
        if (cachedTodos.value && previousTodos.length > 0) {
          cachedTodos.value.splice(
            0,
            cachedTodos.value.length,
            ...previousTodos,
          );
        }
        throw error;
      }
    }

    todoItemDialog.value = false;
    editingTodo.value = null;
  }
  catch (error) {
    consola.error("Todo Lists: Failed to save todo:", error);
    showError("Failed to Save Todo", "Failed to save the todo. Please try again.");
  }
}

async function handleTodoDelete(todoId: string, stopRecurrence = false) {
  try {
    const { data: cachedTodos } = useNuxtData("todos");
    const previousTodos = cachedTodos.value ? [...cachedTodos.value] : [];

    if (cachedTodos.value && Array.isArray(cachedTodos.value)) {
      const updatedTodos = cachedTodos.value.filter(
        (t: Todo) => t.id !== todoId,
      );
      cachedTodos.value = updatedTodos;
    }

    try {
      await deleteTodo(todoId, stopRecurrence);
      consola.debug("Todo Lists: Todo deleted successfully");
    }
    catch (error) {
      if (cachedTodos.value && previousTodos.length > 0) {
        cachedTodos.value.splice(0, cachedTodos.value.length, ...previousTodos);
      }
      throw error;
    }
  }
  catch (error) {
    consola.error("Todo Lists: Failed to delete todo:", error);
  }
}

async function handleClearCompleted(columnId: string) {
  try {
    const { data: cachedTodos } = useNuxtData("todos");
    const previousTodos = cachedTodos.value ? [...cachedTodos.value] : [];
    const completedTodos
      = cachedTodos.value?.filter(
        (t: Todo) => t.todoColumnId === columnId && t.completed,
      ) || [];

    if (cachedTodos.value && Array.isArray(cachedTodos.value)) {
      const updatedTodos = cachedTodos.value.filter(
        (t: Todo) => !(t.todoColumnId === columnId && t.completed),
      );
      cachedTodos.value = updatedTodos;
    }

    try {
      await clearCompleted(columnId, completedTodos);
      consola.debug("Todo Lists: Completed todos cleared successfully");
    }
    catch (error) {
      if (cachedTodos.value && previousTodos.length > 0) {
        cachedTodos.value.splice(0, cachedTodos.value.length, ...previousTodos);
      }
      throw error;
    }
  }
  catch (error) {
    consola.error("Todo Lists: Failed to clear completed todos:", error);
  }
}

async function handleToggleTodo(itemId: string, completed: boolean) {
  try {
    const { data: cachedTodos } = useNuxtData("todos");
    const previousTodos = cachedTodos.value ? [...cachedTodos.value] : [];

    if (cachedTodos.value && Array.isArray(cachedTodos.value)) {
      const todoIndex = cachedTodos.value.findIndex(
        (t: Todo) => t.id === itemId,
      );
      if (todoIndex !== -1) {
        const currentTodo = cachedTodos.value[todoIndex];
        const updatedTodo = { ...currentTodo, completed };
        const updatedTodos = [...cachedTodos.value];
        updatedTodos[todoIndex] = updatedTodo;
        cachedTodos.value = updatedTodos;
      }
    }

    try {
      await toggleTodo(itemId, completed);
      consola.debug("Todo Lists: Todo toggled successfully");
    }
    catch (error) {
      if (cachedTodos.value && previousTodos.length > 0) {
        cachedTodos.value.splice(0, cachedTodos.value.length, ...previousTodos);
      }
      throw error;
    }
  }
  catch (error) {
    consola.error("Todo Lists: Failed to toggle todo:", error);
  }
}
</script>

<template>
  <div class="flex h-[calc(100dvh_-_2rem_-_var(--app-nav-offset))] w-full flex-col rounded-lg">
    <div
      class="sticky top-0 z-40 bg-default border-b border-default"
      :class="pageHeaderClass"
    >
      <GlobalDateHeader
        show-todo-sort-selector
        show-todo-filter-selector
        :todo-sort-by="todoSortBy"
        :todo-due-range="todoDueRange"
        @todo-sort-change="setTodoSortBy"
        @todo-due-range-change="setTodoDueRange"
      />
      <div role="status" class="sr-only">
        <template v-if="todoFilterSummary.hidden > 0">
          Showing {{ todoFilterSummary.visible }} of {{ todoFilterSummary.total }} tasks
        </template>
      </div>
    </div>

    <div class="flex flex-1 flex-col min-h-0">
      <GlobalList
        :lists="todoLists"
        :loading="columnsLoading || todosLoading"
        empty-state-icon="i-lucide-list-todo"
        empty-state-title="No tasks yet"
        empty-state-description="Add a task to get started"
        :show-reorder="false"
        item-sort-mode="auto"
        :show-edit="false"
        show-add
        show-edit-item
        show-completed
        show-progress
        show-integration-icons
        show-detail
        @add-item="openCreateTodo($event)"
        @edit-item="openEditTodo($event)"
        @view-item="openTodoDetail($event)"
        @toggle-item="handleToggleTodo"
        @clear-completed="handleClearCompleted"
      />
    </div>

    <GlobalFloatingActionButton
      icon="i-lucide-plus"
      label="Add new task"
      color="primary"
      size="lg"
      position="bottom-right"
      @click="openCreateTodo(todoColumns?.[0]?.id)"
    />

    <TodoItemDialog
      :is-open="todoItemDialog"
      :todo-columns="mutableTodoColumns"
      :todo="editingTodoTyped || null"
      @close="
        todoItemDialog = false;
        editingTodo = null;
      "
      @save="handleTodoSave"
      @delete="handleTodoDelete"
    />

    <TodoDetailDialog
      :is-open="todoDetailDialog"
      :todo="viewingTodo"
      @close="
        todoDetailDialog = false;
        viewingTodo = null;
      "
      @edit="handleTodoDetailEdit"
    />
  </div>
</template>
