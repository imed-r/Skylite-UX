/* The helper in /wall runs next to the browser on the wall display and answers nobody else. */
export const WALL_HELPER = "http://127.0.0.1:3010";

export type WallStatus = {
  current: string | null;
  address: string | null;
  state: "idle" | "connecting" | "connected" | "failed";
  network: string | null;
  message: string | null;
};

/** The wall display opens Skylite by this name; phones use its address. */
export function isOnWall() {
  return import.meta.client && window.location.hostname === "localhost";
}

export function getWallStatus() {
  return $fetch<WallStatus>(`${WALL_HELPER}/status`, { timeout: 8000 });
}

export type UpdateStatus = {
  current: string | null;
  available: { version: string; notes: string } | null;
  state: "idle" | "downloading" | "installing" | "restoring" | "done" | "failed";
  message: string | null;
  version: string | null;
  /** Whether GitHub could be asked; missing while an update runs */
  isChecked?: boolean;
};

export function getUpdateStatus(isFresh = false) {
  return $fetch<UpdateStatus>(`${WALL_HELPER}/update${isFresh ? "?fresh" : ""}`, { timeout: 45_000 });
}

/** Restarts or turns off the wall display itself. */
export function sendPower(action: "restart" | "shutdown") {
  return $fetch(`${WALL_HELPER}/power`, { method: "POST", body: { action } });
}

export function setWallTimezone(timezone: string) {
  return $fetch(`${WALL_HELPER}/timezone`, { method: "POST", body: { timezone } });
}

/** Puts a dot on Settings while an update waits. */
export function useIsUpdateReady() {
  return useState("is-update-ready", () => false);
}

/** True while an update runs, so the screen stays on its progress. */
export function useIsUpdating() {
  return useState("is-updating", () => false);
}
