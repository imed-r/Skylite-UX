<script setup lang="ts">
import type { ShoppingItem } from "~/types/database";

import ShoppingItemDialog from "~/components/shopping/shoppingItemDialog.vue";
import { useAlertToast } from "~/composables/useAlertToast";
import { useLiveRefresh } from "~/composables/useLiveRefresh";
import { SHOPPING_KEY, useShopping } from "~/composables/useShopping";
import { sortShoppingItems } from "~/lib/home";

const { items, addItems, updateItem, removeItem, clearChecked } = useShopping();
const { showError } = useAlertToast();
const { pageHeaderClass } = useAppLayout();
useLiveRefresh([SHOPPING_KEY]);

const newName = ref("");
const isAdding = ref(false);
const editing = ref<ShoppingItem | null>(null);

const sorted = computed(() => sortShoppingItems(items.value));
const checkedCount = computed(() => items.value.filter(item => item.checked).length);

async function attempt(action: () => Promise<unknown>) {
  try {
    await action();
    return true;
  }
  catch {
    showError("Not Saved", "That didn't work. Please try again.");
    return false;
  }
}

async function handleAdd() {
  const name = newName.value.trim();
  if (!name || isAdding.value)
    return;
  isAdding.value = true;
  if (await attempt(() => addItems([name])))
    newName.value = "";
  isAdding.value = false;
}

function handleSave(changes: Pick<ShoppingItem, "name" | "quantity" | "notes">) {
  const { id } = editing.value!;
  editing.value = null;
  return attempt(() => updateItem(id, changes));
}

function handleDelete() {
  const { id } = editing.value!;
  editing.value = null;
  return attempt(() => removeItem(id));
}
</script>

<template>
  <div class="flex h-[calc(100dvh_-_2rem_-_var(--app-nav-offset))] w-full flex-col rounded-lg">
    <div class="sticky top-0 z-40 bg-default border-b border-default" :class="pageHeaderClass">
      <GlobalDateHeader />
    </div>

    <div class="flex min-h-0 w-full max-w-4xl flex-1 flex-col gap-4 self-center p-3 sm:p-6">
      <div class="flex min-h-10 flex-wrap items-center justify-between gap-2">
        <h1 class="text-2xl font-semibold text-highlighted">
          Shopping
        </h1>
        <UButton
          v-if="checkedCount"
          color="neutral"
          variant="outline"
          icon="i-lucide-check-check"
          @click="attempt(clearChecked)"
        >
          Clear {{ checkedCount }} ticked
        </UButton>
      </div>

      <form class="flex gap-2" @submit.prevent="handleAdd">
        <UInput
          v-model="newName"
          size="xl"
          maxlength="200"
          enterkeyhint="done"
          autocomplete="off"
          placeholder="Add an item"
          aria-label="Add an item"
          class="flex-1"
        />
        <UButton
          type="submit"
          size="xl"
          icon="i-lucide-plus"
          :disabled="!newName.trim()"
          :loading="isAdding"
        >
          Add
        </UButton>
      </form>

      <ul v-if="sorted.length" class="min-h-0 flex-1 divide-y divide-default overflow-y-auto">
        <li
          v-for="item in sorted"
          :key="item.id"
          class="flex items-center gap-2"
        >
          <button
            type="button"
            class="flex min-h-14 min-w-0 flex-1 cursor-pointer items-center gap-4 py-2 text-left"
            :aria-pressed="item.checked"
            @click="attempt(() => updateItem(item.id, { checked: !item.checked }))"
          >
            <span
              class="grid size-7 shrink-0 place-items-center rounded-md border-2 border-primary text-inverted"
              :class="{ 'bg-primary': item.checked }"
            >
              <UIcon
                v-if="item.checked"
                name="i-lucide-check"
                class="size-5"
              />
            </span>
            <span class="min-w-0">
              <span
                class="block break-words text-lg"
                :class="item.checked ? 'text-muted line-through' : 'text-highlighted'"
              >{{ item.name }}<b v-if="item.quantity > 1" class="ml-2 font-semibold">× {{ item.quantity }}</b></span>
              <span v-if="item.notes" class="block break-words text-sm text-muted">{{ item.notes }}</span>
            </span>
          </button>
          <UButton
            color="neutral"
            variant="ghost"
            size="lg"
            icon="i-lucide-pencil"
            :aria-label="`Change ${item.name}`"
            @click="editing = item"
          />
        </li>
      </ul>
      <p v-else class="grid flex-1 place-items-center text-lg text-muted">
        Nothing to buy
      </p>
    </div>

    <ShoppingItemDialog
      v-if="editing"
      :key="editing.id"
      :item="editing"
      @close="editing = null"
      @save="handleSave"
      @delete="handleDelete"
    />
  </div>
</template>
