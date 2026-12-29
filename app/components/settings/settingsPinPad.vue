<script setup lang="ts">
const props = defineProps<{ label: string; problem?: string; disabled?: boolean }>();
const emit = defineEmits<{ (e: "entered", pin: string): void }>();

const LENGTH = 4;
const KEYS = ["1", "2", "3", "4", "5", "6", "7", "8", "9", "", "0", "back"];
const pin = ref("");

function press(key: string) {
  if (props.disabled)
    return;
  if (key === "back") {
    pin.value = pin.value.slice(0, -1);
    return;
  }
  pin.value += key;
  if (pin.value.length < LENGTH)
    return;
  emit("entered", pin.value);
  pin.value = "";
}

function handleKey(event: KeyboardEvent) {
  if (/^\d$/.test(event.key))
    press(event.key);
  else if (event.key === "Backspace")
    press("back");
}

onMounted(() => window.addEventListener("keydown", handleKey));
onBeforeUnmount(() => window.removeEventListener("keydown", handleKey));
</script>

<template>
  <div class="flex flex-col items-center gap-5">
    <p class="text-lg font-medium text-highlighted">
      {{ label }}
    </p>
    <div
      class="flex gap-4"
      role="status"
      :aria-label="`${pin.length} of ${LENGTH} digits entered`"
    >
      <span
        v-for="n in LENGTH"
        :key="n"
        class="size-4 rounded-full border-2 border-primary"
        :class="{ 'bg-primary': n <= pin.length }"
      />
    </div>
    <p class="min-h-6 text-center text-error" role="alert">
      {{ problem }}
    </p>
    <div class="grid grid-cols-3 gap-3">
      <template v-for="(key, i) in KEYS" :key="i">
        <span v-if="!key" />
        <button
          v-else
          type="button"
          class="flex size-16 cursor-pointer items-center justify-center rounded-full bg-elevated text-2xl font-medium text-highlighted active:bg-accented disabled:opacity-50"
          :disabled="disabled"
          :aria-label="key === 'back' ? 'Delete' : key"
          @click="press(key)"
        >
          <UIcon
            v-if="key === 'back'"
            name="i-lucide-delete"
            class="size-7"
          />
          <template v-else>
            {{ key }}
          </template>
        </button>
      </template>
    </div>
  </div>
</template>
