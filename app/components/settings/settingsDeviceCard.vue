<script setup lang="ts">
import SettingsPinPad from "~/components/settings/settingsPinPad.vue";
import { useAlertToast } from "~/composables/useAlertToast";
import { isOnWall, sendPower } from "~/lib/wallHelper";
import { getErrorMessage } from "~/types/errors";

type PowerAction = "restart" | "shutdown";

const emit = defineEmits<{ (e: "pinSet"): void }>();

const POWER = {
  restart: { title: "Restart the display?", text: "It will be back in about a minute.", button: "Restart", busy: "Restarting..." },
  shutdown: { title: "Turn the display off?", text: "To turn it on again, unplug it and plug it back in.", button: "Turn off", busy: "Turning off. Wait until the screen is dark before you unplug it." },
};

const { dialogPanelClass, dialogBarClass } = useAppLayout();
const panelClass = computed(() => dialogPanelClass("w-[min(440px,calc(100vw-1rem))]"));
const { showSuccess } = useAlertToast();
const { data: pinStatus, refresh } = await useAsyncData("settings-pin", () => $fetch<{ isSet: boolean }>("/api/display/pin"));

const isWall = ref(false);
const power = ref<PowerAction | null>(null);
const isPowering = ref(false);
const problem = ref("");

/** What the PIN window is asking for; changing or removing starts with the current one. */
const pinStep = ref<"current" | "new" | "repeat" | null>(null);
const isRemoving = ref(false);
const isBusy = ref(false);
let current = "";
let chosen = "";

const pinLabel = computed(() => ({
  current: "Enter the current PIN",
  new: "Choose 4 digits",
  repeat: "Enter them once more",
}[pinStep.value ?? "new"]));

function openPin(isRemoval = false) {
  current = "";
  chosen = "";
  problem.value = "";
  isRemoving.value = isRemoval;
  pinStep.value = pinStatus.value?.isSet ? "current" : "new";
}

async function savePin(pin: string | null) {
  await $fetch("/api/display/pin", { method: "PUT", body: { pin, current } });
  emit("pinSet");
  await refresh();
  pinStep.value = null;
  showSuccess("Settings PIN", pin ? "Settings now asks for the PIN." : "The PIN was removed.");
}

async function handlePin(pin: string) {
  problem.value = "";
  isBusy.value = true;
  try {
    if (pinStep.value === "current") {
      await $fetch("/api/display/pin", { method: "POST", body: { pin } });
      current = pin;
      if (isRemoving.value)
        await savePin(null);
      else
        pinStep.value = "new";
    }
    else if (pinStep.value === "new") {
      chosen = pin;
      pinStep.value = "repeat";
    }
    else if (pin === chosen) {
      await savePin(pin);
    }
    else {
      problem.value = "Those didn't match. Please choose again.";
      pinStep.value = "new";
    }
  }
  catch (error) {
    problem.value = getErrorMessage(error, "Something went wrong. Please try again.");
  }
  isBusy.value = false;
}

function askPower(action: PowerAction) {
  problem.value = "";
  power.value = action;
}

async function confirmPower() {
  if (!power.value || isPowering.value)
    return;
  isPowering.value = true;
  try {
    await sendPower(power.value);
  }
  catch (error) {
    problem.value = getErrorMessage(error, "That didn't work. Please try again.");
    isPowering.value = false;
  }
}

function close() {
  if (isPowering.value)
    return;
  power.value = null;
  pinStep.value = null;
}

onMounted(() => {
  isWall.value = isOnWall();
});
</script>

<template>
  <section class="min-w-0 bg-default rounded-lg shadow-sm border border-default p-4 sm:p-6">
    <h2 class="text-lg font-semibold text-highlighted">
      This display
    </h2>
    <div class="mt-4 space-y-4">
      <div class="flex flex-wrap items-center justify-between gap-3">
        <div class="min-w-0">
          <p class="font-medium text-highlighted">
            Settings PIN
          </p>
          <p class="text-sm text-muted">
            {{ pinStatus?.isSet ? "Settings asks for 4 digits before it opens" : "Keeps children out of Settings" }}
          </p>
        </div>
        <div class="flex gap-2">
          <UButton
            v-if="pinStatus?.isSet"
            color="neutral"
            variant="outline"
            @click="openPin(true)"
          >
            Remove
          </UButton>
          <UButton
            color="neutral"
            variant="outline"
            icon="i-lucide-lock"
            @click="openPin()"
          >
            {{ pinStatus?.isSet ? "Change" : "Set a PIN" }}
          </UButton>
        </div>
      </div>
      <div class="flex flex-wrap items-center justify-between gap-3">
        <div class="min-w-0">
          <p class="font-medium text-highlighted">
            Setup guide
          </p>
          <p class="text-sm text-muted">
            Goes through WiFi, location, family, calendar and lists again
          </p>
        </div>
        <UButton
          color="neutral"
          variant="outline"
          icon="i-lucide-sparkles"
          to="/welcome"
        >
          Open
        </UButton>
      </div>
      <div v-if="isWall" class="flex flex-wrap items-center justify-between gap-3">
        <div class="min-w-0">
          <p class="font-medium text-highlighted">
            Power
          </p>
          <p class="text-sm text-muted">
            Turn it off here before you unplug or move it
          </p>
        </div>
        <div class="flex gap-2">
          <UButton
            color="neutral"
            variant="outline"
            icon="i-lucide-rotate-cw"
            @click="askPower('restart')"
          >
            Restart
          </UButton>
          <UButton
            color="neutral"
            variant="outline"
            icon="i-lucide-power"
            @click="askPower('shutdown')"
          >
            Turn off
          </UButton>
        </div>
      </div>
    </div>

    <div
      v-if="power || pinStep"
      class="fixed inset-0 z-[100] flex items-center justify-center bg-black/50"
      @click="close"
    >
      <div
        class="flex flex-col overflow-hidden bg-default text-base"
        :class="panelClass"
        role="dialog"
        aria-modal="true"
        aria-labelledby="device-title"
        @click.stop
        @keydown.esc="close"
      >
        <div class="shrink-0 border-b border-default" :class="dialogBarClass">
          <h3 id="device-title" class="text-base font-semibold leading-6">
            {{ power ? POWER[power].title : "Settings PIN" }}
          </h3>
        </div>
        <div class="flex-1 min-h-0 overflow-y-auto p-5">
          <template v-if="power">
            <p :role="isPowering ? 'status' : undefined">
              {{ isPowering ? POWER[power].busy : POWER[power].text }}
            </p>
            <p
              v-if="problem"
              class="mt-3 text-error"
              role="alert"
            >
              {{ problem }}
            </p>
          </template>
          <SettingsPinPad
            v-else
            :label="pinLabel"
            :problem="problem"
            :disabled="isBusy"
            @entered="handlePin"
          />
        </div>
        <div
          v-if="!isPowering"
          class="shrink-0 flex justify-end gap-2 border-t border-default"
          :class="dialogBarClass"
        >
          <UButton
            color="neutral"
            variant="outline"
            size="lg"
            @click="close"
          >
            Cancel
          </UButton>
          <UButton
            v-if="power"
            size="lg"
            @click="confirmPower"
          >
            {{ POWER[power].button }}
          </UButton>
        </div>
      </div>
    </div>
  </section>
</template>
