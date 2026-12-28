<script setup lang="ts">
import type { MealRecipe } from "~/types/integrations";

import { useAlertToast } from "~/composables/useAlertToast";
import { useShopping } from "~/composables/useShopping";

const props = defineProps<{
  isOpen: boolean;
  recipe: MealRecipe;
}>();

const emit = defineEmits<{
  (e: "close"): void;
}>();

const { dialogPanelClass, dialogBarClass, fullscreenDialogClass } = useAppLayout();
const { addItems } = useShopping();
const { showError, showSuccess } = useAlertToast();

const selectedIngredientIds = ref<string[]>([]);
const isAdding = ref(false);

const panelClass = computed(() => dialogPanelClass("w-[min(480px,calc(100vw-1rem))]"));
const isFullscreen = computed(() => panelClass.value === fullscreenDialogClass);
const selectedIngredients = computed(() =>
  props.recipe.ingredients.filter(ingredient => selectedIngredientIds.value.includes(ingredient.id)),
);
const modalUi = computed(() => ({
  overlay: "z-[110]",
  content: isFullscreen.value
    ? `${fullscreenDialogClass} z-[110]`
    : `${panelClass.value} max-w-none z-[110]`,
  header: `shrink-0 justify-between gap-2 border-b border-default ${dialogBarClass.value}`,
  body: "flex-1 min-h-0 overflow-y-auto p-4 space-y-4",
  footer: `shrink-0 justify-between gap-2 border-t border-default ${dialogBarClass.value}`,
  title: "truncate text-base font-semibold leading-6",
  close: "static",
}));

watch(() => [props.isOpen, props.recipe.id], ([isOpen]) => {
  if (!isOpen)
    return;
  isAdding.value = false;
  checkAll();
}, { immediate: true });

function checkAll() {
  selectedIngredientIds.value = props.recipe.ingredients.map(ingredient => ingredient.id);
}

function checkNone() {
  selectedIngredientIds.value = [];
}

function handleOpenChange(open: boolean) {
  if (!open)
    emit("close");
}

async function handleAdd() {
  const ingredients = selectedIngredients.value;
  if (!ingredients.length || isAdding.value)
    return;
  const count = ingredients.length;
  isAdding.value = true;
  try {
    await addItems(ingredients.map(ingredient => ingredient.text));
    if (!props.isOpen)
      return;
    showSuccess("Ingredients added", `Added ${count} ${count === 1 ? "ingredient" : "ingredients"} to the shopping list`);
    emit("close");
  }
  catch (err) {
    if (!props.isOpen)
      return;
    showError("Failed to add ingredients", err instanceof Error ? err.message : undefined);
  }
  finally {
    isAdding.value = false;
  }
}
</script>

<template>
  <UModal
    :open="isOpen"
    title="Add to Shopping List"
    :fullscreen="isFullscreen"
    :portal="false"
    :ui="modalUi"
    @update:open="handleOpenChange"
  >
    <template #close>
      <UButton
        color="neutral"
        variant="ghost"
        icon="i-lucide-x"
        class="-my-1"
        aria-label="Close dialog"
      />
    </template>
    <template #body>
      <MealIngredientChecklist
        v-model="selectedIngredientIds"
        :ingredients="recipe.ingredients"
      />
    </template>

    <template #footer>
      <div class="flex gap-2">
        <UButton
          color="neutral"
          variant="ghost"
          icon="i-lucide-check-check"
          @click="checkAll"
        >
          Check all
        </UButton>
        <UButton
          color="neutral"
          variant="ghost"
          icon="i-lucide-x"
          @click="checkNone"
        >
          Check none
        </UButton>
      </div>
      <UButton
        color="primary"
        icon="i-lucide-list-plus"
        :loading="isAdding"
        :disabled="isAdding || !selectedIngredients.length"
        @click="handleAdd"
      >
        Add {{ selectedIngredients.length }}
      </UButton>
    </template>
  </UModal>
</template>
