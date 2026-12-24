<script setup lang="ts">
import TimerDial from "~/components/family/timerDial.vue";
import { formatCountdown, useTimers } from "~/composables/useTimers";
import { useUsers } from "~/composables/useUsers";
import { CHORES, getChore, getChoreImage } from "~/lib/chores";
import { getUserBadge } from "~/lib/home";

const MINUTES = [1, 2, 5, 10, 15, 20, 30, 45];
const MINUTE_MS = 60_000;

const { users } = useUsers();
const { timers, startTimer, changeTimer, removeTimer, finishTimer } = useTimers();

const personId = ref("");
const chore = ref<string | null>(null);
const minutes = ref(5);
const isStarting = ref(false);

const people = computed(() => users.value.map(user => ({ user, badge: getUserBadge(user, users.value) })));
const person = computed(() => users.value.find(user => user.id === personId.value));
const replaces = computed(() => timers.value.some(timer => timer.userId === personId.value));

function encourage(timer: (typeof timers.value)[number]) {
  if (timer.isOver)
    return "Time's up! Did you finish?";
  if (timer.paused)
    return "Paused";
  const share = timer.left / timer.durationMs;
  if (timer.left <= MINUTE_MS && share <= 0.5)
    return "Almost there, keep going!";
  return share <= 0.5 ? "Past halfway, great work!" : "You can do it!";
}

async function handleStart() {
  if (!person.value || isStarting.value)
    return;
  isStarting.value = true;
  if (await startTimer(person.value.id, minutes.value * MINUTE_MS, chore.value)) {
    personId.value = "";
    chore.value = null;
    window.scrollTo({ top: 0, behavior: "smooth" });
  }
  isStarting.value = false;
}
</script>

<template>
  <div class="fam-page">
    <section
      v-if="timers.length"
      class="timer-list"
      aria-label="Running timers"
    >
      <article
        v-for="timer in timers"
        :key="timer.id"
        class="fam-box timer-card"
        :class="{ 'is-over': timer.isOver }"
      >
        <h2 class="fam-title">
          {{ timer.user.name }}
        </h2>
        <TimerDial
          class="timer-dial"
          :left="timer.left"
          :duration-ms="timer.durationMs"
          :chore="timer.chore"
          :color="timer.user.color || 'var(--t-accent)'"
          :label="timer.user.name"
        />
        <p class="timer-time">
          {{ formatCountdown(timer.left) }}
        </p>
        <p class="timer-note" :role="timer.isOver ? 'alert' : undefined">
          <strong v-if="timer.chore">{{ getChore(timer.chore)?.label }}.</strong>
          {{ encourage(timer) }}
        </p>
        <button
          type="button"
          class="fam-button timer-done"
          @click="finishTimer(timer)"
        >
          <UIcon name="i-lucide-check" />
          I did it!
        </button>
        <div class="fam-row timer-actions">
          <button
            v-if="!timer.isOver"
            type="button"
            class="fam-button"
            :aria-label="timer.paused ? `Resume ${timer.user.name}'s timer` : `Pause ${timer.user.name}'s timer`"
            @click="changeTimer(timer.id, timer.paused ? 'resume' : 'pause')"
          >
            <UIcon :name="timer.paused ? 'i-lucide-play' : 'i-lucide-pause'" />
          </button>
          <button
            type="button"
            class="fam-button"
            @click="changeTimer(timer.id, 'add-minute')"
          >
            +1 min
          </button>
          <button
            type="button"
            class="fam-button"
            :aria-label="`Remove ${timer.user.name}'s timer`"
            @click="removeTimer(timer.id)"
          >
            <UIcon name="i-lucide-trash-2" />
          </button>
        </div>
      </article>
    </section>

    <section class="fam-box timer-setup">
      <h1 class="fam-title">
        New timer
      </h1>
      <div>
        <h2 class="fam-label">
          Who is it for?
        </h2>
        <div class="fam-row">
          <button
            v-for="{ user, badge } in people"
            :key="user.id"
            type="button"
            class="fam-person"
            :aria-pressed="user.id === personId"
            @click="personId = user.id"
          >
            <span class="fam-avatar" :style="badge.style">{{ badge.letter }}</span>
            {{ user.name }}
          </button>
        </div>
      </div>
      <div>
        <h2 class="fam-label">
          What are they doing?
        </h2>
        <div class="timer-chores">
          <button
            v-for="item in CHORES"
            :key="item.id"
            type="button"
            class="timer-chore"
            :aria-pressed="chore === item.id"
            @click="chore = chore === item.id ? null : item.id"
          >
            <img :src="getChoreImage(item.id)" alt="">
            {{ item.label }}
          </button>
        </div>
      </div>
      <div>
        <h2 class="fam-label">
          How many minutes?
        </h2>
        <div class="fam-row">
          <button
            v-for="option in MINUTES"
            :key="option"
            type="button"
            class="fam-button timer-minutes"
            :aria-pressed="minutes === option"
            @click="minutes = option"
          >
            {{ option }}
          </button>
        </div>
      </div>
      <button
        type="button"
        class="fam-button is-primary timer-start"
        :disabled="!person || isStarting"
        @click="handleStart"
      >
        <UIcon name="i-lucide-play" />
        <template v-if="person">
          {{ replaces ? "Restart" : "Start" }} {{ minutes }} {{ minutes === 1 ? "minute" : "minutes" }} for {{ person.name }}
        </template>
        <template v-else>
          Choose who it is for
        </template>
      </button>
    </section>
  </div>
</template>

<style scoped>
.timer-list {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(calc(300 * var(--s)), 1fr));
  gap: calc(16 * var(--s));
}

.timer-card {
  --section: var(--t-agenda);
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: calc(10 * var(--s));
  text-align: center;
}

.timer-card.is-over {
  outline: calc(6 * var(--s)) solid var(--t-dinner);
}

.timer-dial {
  width: min(100%, calc(260 * var(--s)));
}

.timer-time {
  font-size: calc(52 * var(--s));
  line-height: 1;
  font-weight: 600;
  font-variant-numeric: tabular-nums;
}

.timer-note {
  font-size: calc(19 * var(--s));
}

.fam-page .timer-done {
  width: 100%;
  min-height: calc(62 * var(--s));
  background: #2f7a46;
  color: #ffffff;
  font-size: calc(22 * var(--s));
}

.timer-actions {
  justify-content: center;
}

.timer-setup {
  --section: var(--t-weather);
  display: flex;
  flex-direction: column;
  gap: calc(22 * var(--s));
}

.timer-chores {
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(calc(92 * var(--s)), 1fr));
  gap: calc(8 * var(--s));
}

.timer-chore {
  padding: calc(8 * var(--s)) calc(2 * var(--s));
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: calc(4 * var(--s));
  border: calc(3 * var(--s)) solid transparent;
  border-radius: calc(14 * var(--s));
  background: var(--t-card);
  font-size: calc(14 * var(--s));
  font-weight: 500;
}

.timer-chore img {
  width: calc(54 * var(--s));
  height: calc(54 * var(--s));
}

.timer-chore[aria-pressed="true"] {
  border-color: var(--t-ink);
  background: var(--t-tint);
}

.timer-minutes {
  min-width: calc(62 * var(--s));
  min-height: calc(62 * var(--s));
  font-size: calc(24 * var(--s));
}

.timer-start {
  min-height: calc(66 * var(--s));
  font-size: calc(22 * var(--s));
}
</style>
