<script setup lang="ts">
import { isActivePath, NAVIGATION_ITEMS } from "~/types/ui";

const route = useRoute();
</script>

<template>
  <NuxtLink
    v-for="item in NAVIGATION_ITEMS"
    :key="item.path"
    class="nav-item"
    :class="{ 'is-active': isActivePath(route.path, item.path) }"
    :to="item.path"
    :aria-label="item.label"
  >
    <UIcon :name="item.icon" class="nav-icon" />
    <span class="nav-label" aria-hidden="true">{{ item.shortLabel }}</span>
  </NuxtLink>
</template>

<style scoped>
.nav-item {
  min-width: 0;
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  gap: 2px;
  border-radius: calc(var(--nav-size) * 0.16);
  color: var(--t-on-nav);
  cursor: pointer;
}

.nav-item:focus-visible {
  outline: 3px solid var(--t-on-nav);
  outline-offset: -3px;
}

.nav-item.is-active {
  background: var(--t-nav-active);
  color: var(--t-on-nav-active);
}

.nav-icon {
  width: calc(var(--nav-size) * 0.46);
  height: calc(var(--nav-size) * 0.46);
}

.nav-label {
  display: none;
  font-size: max(11px, calc(var(--nav-size) * 0.17));
  line-height: 1.1;
  font-weight: 500;
}

@media (min-width: 700px) and (min-height: 700px) {
  .nav-icon {
    width: calc(var(--nav-size) * 0.36);
    height: calc(var(--nav-size) * 0.36);
  }

  .nav-label {
    display: block;
  }
}
</style>
