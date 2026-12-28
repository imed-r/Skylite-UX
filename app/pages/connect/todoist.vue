<script setup lang="ts">
import { useLiveRefresh } from "~/composables/useLiveRefresh";

type TodoistStatus = { connected: boolean; error: string | null };

const PROBLEMS: Record<string, string> = {
  cancelled: "You didn't allow access, so nothing was connected.",
  expired: "That took too long, or it was opened in another browser. Please try again.",
  read_only: "Todoist only allowed looking, not changing. Please try again and choose Full access.",
  failed: "Todoist didn't finish signing in. Please try again.",
};

const route = useRoute();
const { data: status } = await useAsyncData("todoist-status", () => $fetch<TodoistStatus>("/api/todoist"));
const { data: ways } = await useAsyncData("sign-in-ways", () => $fetch<{ todoist: boolean }>("/api/signIn"));
useLiveRefresh(["todoist-status"]);

const token = ref("");
const isBusy = ref(false);
const problem = ref(PROBLEMS[String(route.query.error)] ?? "");
const isDone = computed(() => status.value?.connected && !status.value.error);

async function attempt(action: () => Promise<void>) {
  if (isBusy.value)
    return;
  isBusy.value = true;
  problem.value = "";
  try {
    await action();
  }
  catch (error) {
    const { data } = error as { data?: { message?: string } };
    problem.value = data?.message ?? "Something went wrong. Please try again.";
  }
  isBusy.value = false;
}

function signIn() {
  return attempt(async () => {
    const { url } = await $fetch<{ url: string }>("/api/todoist/signIn", { method: "POST" });
    await navigateTo(url, { external: true });
  });
}

function sendToken() {
  return attempt(async () => {
    status.value = await $fetch<TodoistStatus>("/api/todoist", { method: "POST", body: { token: token.value.trim() } });
    token.value = "";
  });
}
</script>

<template>
  <ConnectSteps
    title="Connect Todoist"
    :done="isDone ? 'Tasks and Shopping now stay the same here and in Todoist. You can put your phone away.' : ''"
    :problem="problem || status?.error || ''"
  >
    <p>
      The family's Tasks and Shopping lists will show up in the Todoist app, and changes go both ways.
      A free Todoist account is enough.
    </p>
    <UButton
      v-if="ways?.todoist"
      size="xl"
      block
      :loading="isBusy"
      @click="signIn"
    >
      Sign in to Todoist
    </UButton>
    <details :open="!ways?.todoist">
      <summary class="cursor-pointer py-2 text-muted">
        {{ ways?.todoist ? "Use an API token instead" : "Connect with an API token" }}
      </summary>
      <form class="mt-2 space-y-4" @submit.prevent="sendToken">
        <ol class="list-decimal space-y-3 pl-5">
          <li>
            <ULink
              to="https://app.todoist.com/app/settings/integrations/developer"
              target="_blank"
              class="font-medium text-primary underline"
            >
              Open this Todoist page
            </ULink>
            and sign in.
          </li>
          <li>Tap <b>Copy API token</b>.</li>
          <li>Come back here and paste it.</li>
        </ol>
        <UInput
          v-model="token"
          size="xl"
          autocomplete="off"
          autocapitalize="none"
          placeholder="Paste here"
          aria-label="API token"
          class="w-full"
        />
        <UButton
          type="submit"
          size="xl"
          block
          :loading="isBusy"
          :disabled="!token.trim()"
        >
          Connect
        </UButton>
      </form>
    </details>
  </ConnectSteps>
</template>
