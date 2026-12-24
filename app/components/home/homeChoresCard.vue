<script setup lang="ts">
import ChoreTile from "~/components/family/choreTile.vue";
import { useChores } from "~/composables/useChores";
import { useUsers } from "~/composables/useUsers";
import { getPersonChores } from "~/lib/chores";
import { getUserBadge } from "~/lib/home";

const { chores, setDone } = useChores();
const { users } = useUsers();

const groups = computed(() =>
  users.value
    .map(user => ({
      user,
      badge: getUserBadge(user, users.value),
      chores: getPersonChores(chores.value, user.id),
    }))
    .filter(group => group.chores.length));
</script>

<template>
  <section aria-label="Chores">
    <div v-if="groups.length" class="chores">
      <div
        v-for="group in groups"
        :key="group.user.id"
        class="chores-person"
        role="group"
        :aria-label="`${group.user.name}'s chores`"
      >
        <NuxtLink to="/chores" class="chores-name">
          <span
            class="chores-badge"
            aria-hidden="true"
            :style="group.badge.style"
          >{{ group.badge.letter }}</span>
          {{ group.user.name }}
        </NuxtLink>
        <div class="chores-tiles">
          <span
            v-for="chore in group.chores"
            :key="chore.id"
            class="chores-tile"
          >
            <ChoreTile
              :chore="chore.id"
              :label="chore.label"
              :active="chore.done"
              @click="setDone(group.user, chore.id, !chore.done)"
            />
          </span>
        </div>
      </div>
    </div>
    <NuxtLink
      v-else
      to="/chores"
      class="chores-setup"
    >
      <UIcon name="i-lucide-star" />
      Choose chores for the kids
    </NuxtLink>
  </section>
</template>

<style scoped>
/* Sizes use --u from pages/home.vue. */
.chores {
  display: flex;
  flex-direction: column;
  gap: calc(12 * var(--u));
}

.chores-person {
  min-width: 0;
  display: flex;
  align-items: center;
  gap: calc(16 * var(--u));
}

.chores-name {
  flex: none;
  width: calc(120 * var(--u));
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: calc(6 * var(--u));
  overflow-wrap: anywhere;
  font-size: calc(23 * var(--u));
  line-height: 1.1;
  font-weight: 600;
  text-align: center;
}

.chores-badge {
  width: calc(56 * var(--u));
  height: calc(56 * var(--u));
  display: grid;
  place-items: center;
  border-radius: 50%;
  font-size: calc(28 * var(--u));
}

.chores-tiles {
  min-width: 0;
  display: flex;
  gap: calc(12 * var(--u));
  overflow-x: auto;
}

.chores-tile {
  --tile: max(80px, calc(122 * var(--u)));
  flex: none;
  width: var(--tile);
}

.chores-setup {
  min-height: calc(56 * var(--u));
  display: flex;
  align-items: center;
  justify-content: center;
  gap: calc(12 * var(--u));
  font-size: calc(28 * var(--u));
  font-weight: 600;
}

/* Wide screens have less height to spare */
@media (min-width: 1100px) and (min-height: 600px) and (orientation: landscape) {
  .chores {
    gap: calc(8 * var(--u));
  }

  .chores-name {
    gap: calc(3 * var(--u));
    font-size: calc(21 * var(--u));
  }

  .chores-tile {
    --tile: max(62px, calc(106 * var(--u)));
  }
}
</style>
