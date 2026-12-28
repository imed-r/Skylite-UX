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
