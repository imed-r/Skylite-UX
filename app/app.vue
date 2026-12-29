<script setup lang="ts">
import CelebrationOverlay from "~/components/family/celebrationOverlay.vue";
import ThemePicker from "~/components/family/themePicker.vue";
import TimerAlerts from "~/components/family/timerAlerts.vue";
import GlobalAppLoading from "~/components/global/globalAppLoading.vue";
import GlobalDock from "~/components/global/globalDock.vue";
import GlobalKeyboard from "~/components/global/globalKeyboard.vue";
import GlobalSideBar from "~/components/global/globalSideBar.vue";
import { TIMEZONE_KEY } from "~/plugins/03.appInit";

const { isLoading, loadingMessage, setLoading } = useGlobalLoading();
const { navigation, isDockAutoHide } = useAppLayout();

const { theme } = useDisplayTheme();
// Applies this device's light or dark mode and font on every page.
useClientPreferences();
useAfterDarkRefresh();
useIdleReturn();
useWallDuties();
const route = useRoute();

// These pages draw their own boxes; the others sit on one sheet above the backdrop.
const OPEN_PAGES = new Set(["/home", "/chores", "/timer", "/draw"]);
// The welcome comes one step after another, without a way around it.
const isWelcome = computed(() => route.path === "/welcome");
const isOpenPage = computed(() => OPEN_PAGES.has(route.path));

useHead({ htmlAttrs: { "data-theme": theme } });
useLiveRefresh(["display-theme", "timers"]);
// Calendars are connected on a phone, and every other screen needs to notice.
useLiveRefresh(["integrations", TIMEZONE_KEY], 30_000);

// Every date on the screen depends on the time zone, so a new one starts the page over.
const { data: displayTimezone } = useNuxtData<{ timezone: string }>(TIMEZONE_KEY);
watch(() => displayTimezone.value?.timezone, (timezone, before) => {
  if (import.meta.client && timezone && before && timezone !== before)
    window.location.reload();
});

const navOffset = computed(() =>
  navigation.value === "dock" && !isDockAutoHide.value && !isWelcome.value
    ? "calc(var(--dock-height) + env(safe-area-inset-bottom))"
    : "0px",
);

setLoading(true);

if (import.meta.client) {
  const nuxtApp = useNuxtApp();
  if (nuxtApp.isHydrating) {
    nuxtApp.hooks.hookOnce("app:suspense:resolve", () => {
      setLoading(false);
    });
  }
  else {
    setLoading(false);
  }
}
</script>

<template>
  <UApp>
    <GlobalAppLoading
      :is-loading="isLoading"
      :loading-message="loadingMessage || ''"
    />

    <div
      class="theme-field flex min-h-dvh"
      :class="navigation === 'dock' ? 'flex-col' : 'flex-row'"
      :style="{ '--app-nav-offset': navOffset }"
    >
      <GlobalSideBar v-if="navigation === 'sidebar' && !isWelcome" />
      <main
        class="flex-1 min-w-0 pb-[var(--app-nav-offset)] pr-[env(safe-area-inset-right)]"
        :class="
          navigation === 'sidebar' && !isWelcome
            ? 'pl-[calc(var(--sidebar-width)+env(safe-area-inset-left))]'
            : 'pl-[env(safe-area-inset-left)]'
        "
      >
        <div :class="{ 'page-sheet': !isOpenPage }">
          <NuxtPage />
        </div>
      </main>
      <GlobalDock v-if="navigation === 'dock' && !isWelcome" />
    </div>
    <ThemePicker />
    <TimerAlerts />
    <CelebrationOverlay />
    <ClientOnly>
      <GlobalKeyboard />
    </ClientOnly>
  </UApp>
</template>

<style>
:root {
  --dock-height: 50px;
  --sidebar-width: 50px;
}

/* Tablets and wall displays get bigger buttons with their names underneath */
@media (min-width: 700px) and (min-height: 700px) {
  :root {
    --dock-height: 72px;
    --sidebar-width: 76px;
  }
}

@media (min-width: 1000px) and (min-height: 1400px) {
  :root {
    --dock-height: 104px;
    /* Seen from across a room, so all text and controls grow by a quarter */
    font-size: 125%;
  }
}

@media (min-width: 1600px) and (min-height: 850px) {
  :root {
    --sidebar-width: 96px;
  }
}

/* Only a full-screen wall display is this tall; a browser window on the same monitor is not */
@media (min-width: 1900px) and (min-height: 1000px) {
  :root {
    font-size: 125%;
  }
}

/* Pages are 2rem shorter than the screen, which leaves this margin */
.page-sheet {
  margin: 1rem;
  overflow: clip;
  border-radius: 1rem;
  background: var(--t-card);
  box-shadow: 0 2px 14px rgb(0 0 0 / 0.2);
}

@media (max-width: 639px) {
  .page-sheet {
    margin-inline: 0.375rem;
  }
}

/* Hide scrollbars globally */
* {
  scrollbar-width: none;
  -ms-overflow-style: none;
}

*::-webkit-scrollbar {
  display: none;
}
</style>
