<script setup lang="ts">
import type { HomeDinner } from "~/types/home";

import { addAppDays, enumerateAppDateKeys, formatAppDateKey, formatAppInstant, parseAppDateInput, toAppCalendarDate } from "~/lib/appTimezone";
import { getErrorMessage } from "~/types/errors";

const props = defineProps<{
  dinners: HomeDinner[];
  startDate: string;
  days: number;
}>();

const emit = defineEmits<{
  (e: "close"): void;
  (e: "saved"): void;
}>();

const DEFAULT_SOURCE = "Home Chef";

const { getStableDate } = useStableDate();
const { dialogPanelClass, dialogBarClass } = useAppLayout();
const panelClass = computed(() => dialogPanelClass("w-[min(720px,calc(100vw-1rem))]"));

const today = formatAppDateKey(getStableDate());
const isSaving = ref(false);
const error = ref<string | null>(null);

const lastDate = formatAppDateKey(addAppDays(toAppCalendarDate(parseAppDateInput(props.startDate)), props.days - 1));
const rows = ref(enumerateAppDateKeys(props.startDate, lastDate).map((date) => {
  const dinner = props.dinners.find(item => item.date === date);
  return {
    date,
    label: date === today
      ? "Tonight"
      : formatAppInstant(parseAppDateInput(date), { weekday: "short", month: "short", day: "numeric" }, "en-US"),
    title: dinner?.title ?? "",
    source: dinner ? dinner.source ?? "" : DEFAULT_SOURCE,
    minutes: dinner?.minutes ? String(dinner.minutes) : "",
  };
}));

async function handleSave() {
  error.value = null;
  const dinners = rows.value.map(({ date, title, source, minutes }) => ({
    date,
    title,
    source,
    minutes: String(minutes).trim() ? Number(minutes) : null,
  }));
  if (dinners.some(({ minutes }) => minutes !== null && (!Number.isInteger(minutes) || minutes < 1 || minutes > 1440))) {
    error.value = "Minutes must be a whole number, like 35.";
    return;
  }

  isSaving.value = true;
  try {
    await $fetch("/api/home/dinners", { method: "PUT", body: { dinners } });
    emit("saved");
  }
  catch (err) {
    error.value = getErrorMessage(err, "Dinners could not be saved. Please try again.");
  }
  finally {
    isSaving.value = false;
  }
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
      aria-labelledby="dinner-dialog-title"
      @click.stop
      @submit.prevent="handleSave"
      @keydown.esc="emit('close')"
    >
      <div
        class="shrink-0 flex items-center justify-between border-b border-default"
        :class="dialogBarClass"
      >
        <h3 id="dinner-dialog-title" class="text-base font-semibold leading-6">
          {{ days === 1 ? "Plan dinner" : "Plan dinners" }}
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
        <div
          v-if="error"
          role="alert"
          class="bg-error/10 text-error rounded-md px-3 py-2 text-sm"
        >
          {{ error }}
        </div>
        <div
          v-for="row in rows"
          :key="row.date"
          class="grid grid-cols-[minmax(0,1fr)_5rem] sm:grid-cols-[7rem_minmax(0,1fr)_9rem_5rem] gap-2 items-center"
        >
          <span class="col-span-2 sm:col-span-1 text-sm font-medium text-highlighted">{{ row.label }}</span>
          <UInput
            v-model="row.title"
            maxlength="120"
            class="col-span-2 sm:col-span-1"
            placeholder="What's for dinner?"
            :aria-label="`Dinner, ${row.label}`"
          />
          <UInput
            v-model="row.source"
            maxlength="60"
            placeholder="From"
            :aria-label="`Where it's from, ${row.label}`"
          />
          <UInput
            v-model="row.minutes"
            inputmode="numeric"
            placeholder="Min"
            :aria-label="`Minutes to cook, ${row.label}`"
          />
        </div>
      </div>

      <div
        class="shrink-0 flex justify-end gap-2 border-t border-default"
        :class="dialogBarClass"
      >
        <UButton
          color="neutral"
          variant="ghost"
          @click="emit('close')"
        >
          Cancel
        </UButton>
        <UButton
          type="submit"
          color="primary"
          :loading="isSaving"
        >
          Save
        </UButton>
      </div>
    </form>
  </div>
</template>
