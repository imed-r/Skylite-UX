<script setup lang="ts">
import { useStorage } from "@vueuse/core";

import ChoreTile from "~/components/family/choreTile.vue";
import { useChores } from "~/composables/useChores";
import { useLiveRefresh } from "~/composables/useLiveRefresh";
import { useUsers } from "~/composables/useUsers";
import { CHORES, getPersonChores } from "~/lib/chores";
import { getUserBadge } from "~/lib/home";

const { users } = useUsers();
const { chores, setAssigned, setDone } = useChores();
useLiveRefresh(["chores", "users"]);

const selectedId = useStorage("skylite-chores-person", "", undefined, { initOnMounted: true });
const isChoosing = ref(false);

const people = computed(() => users.value.map(user => ({
  user,
  badge: getUserBadge(user, users.value),
  open: getPersonChores(chores.value, user.id).filter(item => !item.done).length,
})));
const person = computed(() =>
  users.value.find(user => user.id === selectedId.value)
  // Until someone taps a name, start with the first person who has chores.
  ?? users.value.find(user => chores.value.some(item => item.userId === user.id))
  ?? users.value[0]);
const personChores = computed(() => person.value ? getPersonChores(chores.value, person.value.id) : []);
const doneCount = computed(() => personChores.value.filter(item => item.done).length);

function selectPerson(id: string) {
  selectedId.value = id;
  isChoosing.value = false;
}
</script>

<template>
  <div class="fam-page">
    <section class="fam-box chores-top">
      <h1 class="fam-title">
        Chores
      </h1>
      <div
        class="fam-row"
        role="group"
        aria-label="Choose a person"
      >
        <button
          v-for="{ user, badge, open } in people"
          :key="user.id"
          type="button"
          class="fam-person"
          :aria-pressed="user.id === person?.id"
          @click="selectPerson(user.id)"
        >
          <span class="fam-avatar" :style="badge.style">{{ badge.letter }}</span>
          {{ user.name }}
          <span v-if="open" class="chores-open">{{ open }}</span>
        </button>
      </div>
    </section>

    <section v-if="person" class="fam-box chores-board">
      <div class="chores-header">
        <h2 class="fam-title">
          {{ isChoosing ? `Choose ${person.name}'s chores` : person.name }}
        </h2>
        <span
          v-if="!isChoosing && personChores.length"
          class="chores-stars"
          role="img"
          :aria-label="`${doneCount} of ${personChores.length} done`"
        >
          <img
            v-for="(item, i) in personChores"
            :key="item.id"
            src="/art/star.svg"
            alt=""
            :class="{ 'is-waiting': i >= doneCount }"
          >
        </span>
        <button
          type="button"
          class="fam-button"
          :class="{ 'is-primary': isChoosing }"
          @click="isChoosing = !isChoosing"
        >
          <UIcon :name="isChoosing ? 'i-lucide-check' : 'i-lucide-pencil'" />
          {{ isChoosing ? "Finished" : "Choose chores" }}
        </button>
      </div>

      <div v-if="isChoosing" class="chores-grid">
        <ChoreTile
          v-for="item in CHORES"
          :key="item.id"
          :chore="item.id"
          :label="item.label"
          :active="personChores.some(chore => chore.id === item.id)"
          @click="setAssigned(person.id, item.id, !personChores.some(chore => chore.id === item.id))"
        />
      </div>
      <div v-else-if="personChores.length" class="chores-grid">
        <ChoreTile
          v-for="item in personChores"
          :key="item.id"
          :chore="item.id"
          :label="item.label"
          :active="item.done"
          @click="setDone(person, item.id, !item.done)"
        />
      </div>
      <div v-else class="chores-empty">
        <p>{{ person.name }} has no chores yet.</p>
        <button
          type="button"
          class="fam-button is-primary"
          @click="isChoosing = true"
        >
          Choose chores
        </button>
      </div>
    </section>
    <section v-else class="fam-box">
      Add your family in <NuxtLink to="/settings" class="underline">
        Settings
      </NuxtLink> to give them chores.
    </section>
  </div>
</template>

<style scoped>
.chores-top {
  display: flex;
  flex-direction: column;
  gap: calc(12 * var(--s));
}

.chores-open {
  min-width: calc(28 * var(--s));
  padding: calc(2 * var(--s)) calc(8 * var(--s));
  border-radius: calc(14 * var(--s));
  background: var(--t-chores);
  color: #ffffff;
  font-size: calc(16 * var(--s));
  text-align: center;
}

.chores-board {
  flex: 1;
  display: flex;
  flex-direction: column;
  gap: calc(16 * var(--s));
}

.chores-header {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: calc(10 * var(--s)) calc(20 * var(--s));
}

.chores-header .fam-button {
  margin-left: auto;
}

.chores-stars {
  display: flex;
  flex-wrap: wrap;
}

.chores-stars img {
  width: calc(30 * var(--s));
  height: calc(30 * var(--s));
}

.chores-stars .is-waiting {
  filter: grayscale(1);
  opacity: 0.3;
}

.chores-grid {
  --tile: min(38vw, calc(190 * var(--s)));
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(var(--tile), 1fr));
  gap: calc(14 * var(--s));
}

.chores-empty {
  flex: 1;
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  gap: calc(16 * var(--s));
  font-size: calc(20 * var(--s));
}
</style>
