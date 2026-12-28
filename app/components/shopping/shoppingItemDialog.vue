<script setup lang="ts">
import type { ShoppingItem } from "~/types/database";

const props = defineProps<{ item: ShoppingItem }>();
const emit = defineEmits<{
  (e: "close" | "delete"): void;
  (e: "save", changes: Pick<ShoppingItem, "name" | "quantity" | "notes">): void;
}>();

const MAX_QUANTITY = 999;

const { dialogPanelClass, dialogBarClass } = useAppLayout();
const panelClass = computed(() => dialogPanelClass("w-[min(480px,calc(100vw-1rem))]"));

const name = ref(props.item.name);
const quantity = ref(props.item.quantity);
const notes = ref(props.item.notes ?? "");

function changeQuantity(step: number) {
  quantity.value = Math.min(MAX_QUANTITY, Math.max(1, quantity.value + step));
}

function handleSave() {
  if (name.value.trim())
    emit("save", { name: name.value.trim(), quantity: quantity.value, notes: notes.value.trim() || null });
}
</script>

<template>
  <div
    class="fixed inset-0 z-[100] flex items-center justify-center bg-black/50"
    @click="emit('close')"
  >
    <form
      class="flex flex-col overflow-hidden bg-default text-base"
      :class="panelClass"
      role="dialog"
      aria-modal="true"
      aria-labelledby="shopping-item-title"
      @click.stop
      @keydown.esc="emit('close')"
      @submit.prevent="handleSave"
    >
      <div
        class="shrink-0 flex items-center justify-between border-b border-default"
        :class="dialogBarClass"
      >
        <h3 id="shopping-item-title" class="text-base font-semibold leading-6">
          Change item
        </h3>
        <UButton
          color="neutral"
          variant="ghost"
          icon="i-lucide-x"
          class="-my-1"
          aria-label="Close dialog"
          @click="emit('close')"
        />
      </div>
      <div class="flex-1 min-h-0 overflow-y-auto p-4 space-y-4">
        <div class="space-y-1">
          <label for="shopping-name" class="font-medium text-highlighted">Item</label>
          <UInput
            id="shopping-name"
            v-model="name"
            size="lg"
            maxlength="200"
            autocomplete="off"
            class="w-full"
          />
        </div>
        <div class="flex items-center justify-between gap-4">
          <span class="font-medium text-highlighted">How many</span>
          <div class="flex items-center gap-3">
            <UButton
              color="neutral"
              variant="outline"
              size="lg"
              icon="i-lucide-minus"
              aria-label="One fewer"
              :disabled="quantity <= 1"
              @click="changeQuantity(-1)"
            />
            <output class="min-w-8 text-center text-lg font-semibold text-highlighted">{{ quantity }}</output>
            <UButton
              color="neutral"
              variant="outline"
              size="lg"
              icon="i-lucide-plus"
              aria-label="One more"
              @click="changeQuantity(1)"
            />
          </div>
        </div>
        <div class="space-y-1">
          <label for="shopping-notes" class="font-medium text-highlighted">Notes</label>
          <UTextarea
            id="shopping-notes"
            v-model="notes"
            :rows="2"
            maxlength="1000"
            class="w-full"
          />
        </div>
      </div>
      <div
        class="shrink-0 flex justify-between gap-2 border-t border-default"
        :class="dialogBarClass"
      >
        <UButton
          color="error"
          variant="ghost"
          icon="i-lucide-trash-2"
          @click="emit('delete')"
        >
          Delete
        </UButton>
        <UButton type="submit" :disabled="!name.trim()">
          Save
        </UButton>
      </div>
    </form>
  </div>
</template>
