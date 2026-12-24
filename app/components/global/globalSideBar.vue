<script setup lang="ts">
import GlobalNavItems from "~/components/global/globalNavItems.vue";
</script>

<template>
  <nav
    class="sidebar fixed inset-y-0 left-0 h-dvh w-[calc(var(--sidebar-width)+env(safe-area-inset-left))] pl-[env(safe-area-inset-left)] bg-default border-r border-default flex flex-col items-stretch py-2 z-50"
    aria-label="Main navigation"
  >
    <GlobalNavItems />
  </nav>
</template>

<style scoped>
.sidebar {
  --nav-size: var(--sidebar-width);
}

.sidebar > :deep(.nav-item) {
  flex: 1;
  min-height: 0;
  max-height: calc(var(--sidebar-width) * 1.1);
  margin: auto 5px;
}
</style>
