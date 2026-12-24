<script setup lang="ts">
import ThemeGrid from "~/components/family/themeGrid.vue";
import { useDisplayTheme } from "~/composables/useDisplayTheme";

const { isPickerOpen } = useDisplayTheme();
</script>

<template>
  <UModal
    v-model:open="isPickerOpen"
    title="Choose a theme"
    description="Changes every screen in the house"
    :ui="{ content: 'max-w-3xl', overlay: 'z-[100]', title: 'text-xl' }"
    class="z-[101]"
  >
    <template #body>
      <ThemeGrid @chosen="isPickerOpen = false" />
    </template>
  </UModal>
</template>
