<script setup lang="ts">
defineProps<{ title: string; done: string; problem: string }>();
</script>

<template>
  <div class="min-h-[calc(100dvh_-_2rem_-_var(--app-nav-offset))] px-5 py-8">
    <div class="mx-auto max-w-md space-y-6 text-lg text-default">
      <h1 class="text-2xl font-semibold text-highlighted">
        {{ title }}
      </h1>
      <div
        v-if="done"
        class="space-y-4"
        role="status"
      >
        <p class="flex items-center gap-3 text-xl font-medium text-highlighted">
          <UIcon name="i-lucide-circle-check" class="size-8 shrink-0 text-primary" />
          Connected
        </p>
        <p>{{ done }}</p>
      </div>
      <template v-else>
        <p
          v-if="problem"
          class="rounded-md bg-error/10 px-4 py-3 text-error"
          role="alert"
        >
          {{ problem }}
        </p>
        <slot />
      </template>
    </div>
  </div>
</template>
