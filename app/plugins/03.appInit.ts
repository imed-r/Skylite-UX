import { consola } from "consola";
import ical from "ical.js";

import type { CalendarEvent } from "~/types/calendar";
import type {
  Integration,
  ShoppingItem,
  TodoColumn,
  TodoWithUser,
  User,
} from "~/types/database";
import type { IntegrationService } from "~/types/integrations";

import {
  demoIntegrationUsesFakeService,
  isDemoMode,
  registerDemoIntegrationServices,
} from "~/lib/demo";
import { setBrowserTimezone, setTimezoneRegistered } from "~/types/global";
import {
  bootstrapIntegrationRegistry,
  createIntegrationService,
  formatIntegrationLabel,
  integrationNeedsReauth,
  integrationRegistry,
} from "~/types/integrations";
import { isValidTimezone } from "~/types/ui";

type ICalDesign = {
  design?: {
    strict?: boolean;
  };
};

const icalWithDesign = ical as unknown as ICalDesign;

if (icalWithDesign.design) {
  icalWithDesign.design.strict = false;
}

export const TIMEZONE_KEY = "display-timezone";
export const integrationServices = shallowReactive(new Map<string, IntegrationService>());
const startingServices = new Set<string>();

async function startClientIntegrationServices(integrations: Integration[]) {
  const enabledIntegrations = integrations.filter(integration => integration.enabled);
  consola.debug(`AppInit: Found ${enabledIntegrations.length} enabled integrations`);

  const enabledIds = new Set(enabledIntegrations.map(integration => integration.id));
  for (const id of integrationServices.keys()) {
    if (!enabledIds.has(id))
      integrationServices.delete(id);
  }

  for (const integration of enabledIntegrations) {
    if (integrationServices.has(integration.id) || startingServices.has(integration.id))
      continue;
    if (integrationNeedsReauth(integration)) {
      consola.debug(`AppInit: Skipping ${formatIntegrationLabel(integration)} until it is re-authorized`);
      continue;
    }

    consola.debug(`AppInit: Processing integration: ${formatIntegrationLabel(integration)} [${integration.types.join(", ")}]`);

    startingServices.add(integration.id);
    try {
      const service = await createIntegrationService(integration);
      if (!service) {
        consola.warn(`AppInit: Failed to create service for ${formatIntegrationLabel(integration)}`);
        continue;
      }

      await service.initialize();
      integrationServices.set(integration.id, service);
      consola.debug(`AppInit: Service initialized and stored for ${formatIntegrationLabel(integration)}`);
    }
    catch (err) {
      consola.error(`AppInit: Error processing integration ${formatIntegrationLabel(integration)}:`, err);
    }
    finally {
      startingServices.delete(integration.id);
    }
  }

  consola.debug(`AppInit: Initialized ${integrationServices.size} integration services.`);
}

export default defineNuxtPlugin(async () => {
  consola.start("AppInit: Starting up...");

  const config = useRuntimeConfig();
  // Follows the weather location, so nobody has to choose a time zone
  const { data: display } = isDemoMode()
    ? { data: ref(null) }
    : await useAsyncData(TIMEZONE_KEY, () => $fetch<{ timezone: string }>("/api/display/timezone"));
  const configuredTimezone = display.value?.timezone ?? (typeof config.public.tz === "string" ? config.public.tz : "");
  const visitorTimezone = import.meta.client
    ? Intl.DateTimeFormat().resolvedOptions().timeZone
    : undefined;
  const browserTimezone = isDemoMode() && visitorTimezone && isValidTimezone(visitorTimezone)
    ? visitorTimezone
    : configuredTimezone;

  if (browserTimezone && isValidTimezone(browserTimezone)) {
    consola.debug(
      "AppInit: Using timezone:",
      browserTimezone,
      "on",
      import.meta.server ? "server" : "client",
    );
    setTimezoneRegistered(true);
    setBrowserTimezone(browserTimezone);
  }
  else {
    consola.warn(
      "AppInit: Invalid timezone, calendar will use UTC:",
      browserTimezone,
    );
    setTimezoneRegistered(false);
  }

  bootstrapIntegrationRegistry();
  consola.debug(
    `AppInit: Registered ${integrationRegistry.size} integrations`,
  );

  try {
    const [_usersResult, _currentUserResult, integrationsResult]
      = await Promise.all([
        useAsyncData("users", () => $fetch<User[]>("/api/users"), {
          server: true,
          lazy: false,
        }),

        useAsyncData("current-user", () => Promise.resolve(null), {
          server: false,
          lazy: false,
        }),

        useAsyncData(
          "integrations",
          () => $fetch<Integration[]>("/api/integrations"),
          {
            server: true,
            lazy: false,
          },
        ),
      ]);

    consola.debug("AppInit: Core dependencies loaded successfully");

    const [
      _localCalendarResult,
      _localTodosResult,
      _localShoppingResult,
      _todoColumnsResult,
    ] = await Promise.all([
      useAsyncData(
        "calendar-events",
        () => $fetch<CalendarEvent[]>("/api/calendar-events"),
        {
          server: true,
          lazy: false,
        },
      ),

      useAsyncData("todos", () => $fetch<TodoWithUser[]>("/api/todos"), {
        server: true,
        lazy: false,
      }),

      useAsyncData(
        "shopping-items",
        () => $fetch<ShoppingItem[]>("/api/shopping"),
        {
          server: true,
          lazy: false,
        },
      ),

      useAsyncData(
        "todo-columns",
        () => $fetch<TodoColumn[]>("/api/todo-columns"),
        {
          server: true,
          lazy: false,
        },
      ),
    ]);

    consola.debug("AppInit: Local data loaded successfully");

    if (import.meta.client && integrationsResult.data.value) {
      if (isDemoMode()) {
        registerDemoIntegrationServices(integrationServices);
        const liveIntegrations = integrationsResult.data.value.filter(
          integration => !demoIntegrationUsesFakeService(integration),
        );
        void startClientIntegrationServices(liveIntegrations);
      }
      else {
        // Also runs when an integration is added on another device, such as a phone
        watch(integrationsResult.data, (integrations) => {
          if (integrations)
            void startClientIntegrationServices(integrations);
        }, { immediate: true });
      }
    }
  }
  catch (error) {
    consola.error("AppInit: Error pre-loading data:", error);
  }
});
