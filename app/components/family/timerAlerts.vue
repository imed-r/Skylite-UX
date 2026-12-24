<script setup lang="ts">
import { useAlertToast } from "~/composables/useAlertToast";
import { useTimers } from "~/composables/useTimers";
import { playTimerChime } from "~/lib/sound";

const { timers } = useTimers();
const { showWarning } = useAlertToast();
const route = useRoute();

// Only timers seen running here ring, so opening the page never replays an old alarm.
const running = new Set<string>();

watch(timers, (items) => {
  for (const timer of items) {
    if (!timer.isOver) {
      running.add(timer.id);
    }
    else if (running.delete(timer.id)) {
      playTimerChime();
      if (route.path !== "/timer")
        showWarning("Time's Up", `${timer.user.name}'s timer has finished.`);
    }
  }
});
</script>

<template>
  <span hidden />
</template>
