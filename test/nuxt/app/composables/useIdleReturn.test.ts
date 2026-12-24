import { mockNuxtImport, mountSuspended } from "@nuxt/test-utils/runtime";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { ref } from "vue";

import { useIdleCount, useIdleReturn } from "~/composables/useIdleReturn";
import { toPlainText } from "~/lib/home";

const state = vi.hoisted(() => ({
  path: "/settings",
  minutes: undefined as number | undefined,
  timers: [] as { id: string }[],
  navigateTo: vi.fn(),
}));

mockNuxtImport("useRoute", () => () => ({
  get path() {
    return state.path;
  },
}));
mockNuxtImport("navigateTo", () => state.navigateTo);
mockNuxtImport("useNuxtData", () => () => ({ data: ref(state.timers) }));
mockNuxtImport("useClientPreferences", () => () => ({ preferences: ref({ idleMinutes: state.minutes }) }));

const MINUTE = 60_000;
let wrapper: Awaited<ReturnType<typeof mountSuspended>>;

async function start(options: Partial<typeof state> = {}) {
  Object.assign(state, { path: "/settings", minutes: undefined, timers: [], ...options });
  wrapper = await mountSuspended({ setup: () => useIdleReturn(), render: () => null });
}

describe("useIdleReturn", () => {
  beforeEach(() => {
    vi.useFakeTimers({ toFake: ["Date", "setInterval", "clearInterval"] });
    state.navigateTo.mockClear();
  });
  afterEach(() => {
    wrapper.unmount();
    vi.useRealTimers();
  });

  it("goes home once after two quiet minutes", async () => {
    await start();
    vi.advanceTimersByTime(1.8 * MINUTE);
    expect(state.navigateTo).not.toHaveBeenCalled();
    vi.advanceTimersByTime(5 * MINUTE);
    expect(state.navigateTo).toHaveBeenCalledExactlyOnceWith("/home");
  });

  it("starts over at every touch", async () => {
    await start();
    vi.advanceTimersByTime(1.8 * MINUTE);
    window.dispatchEvent(new Event("pointerdown"));
    vi.advanceTimersByTime(1.8 * MINUTE);
    expect(state.navigateTo).not.toHaveBeenCalled();
  });

  it("never leaves when switched off", async () => {
    await start({ minutes: 0 });
    vi.advanceTimersByTime(60 * MINUTE);
    expect(state.navigateTo).not.toHaveBeenCalled();
  });

  it("only signals the home page when already there", async () => {
    await start({ path: "/home" });
    const before = useIdleCount().value;
    vi.advanceTimersByTime(3 * MINUTE);
    expect(useIdleCount().value).toBe(before + 1);
    expect(state.navigateTo).not.toHaveBeenCalled();
  });

  it("stays on the drawing page", async () => {
    await start({ path: "/draw" });
    vi.advanceTimersByTime(60 * MINUTE);
    expect(state.navigateTo).not.toHaveBeenCalled();
  });

  it("stays on the timer page only while it has timers", async () => {
    await start({ path: "/timer", timers: [{ id: "t" }] });
    vi.advanceTimersByTime(60 * MINUTE);
    expect(state.navigateTo).not.toHaveBeenCalled();
    wrapper.unmount();

    await start({ path: "/timer" });
    vi.advanceTimersByTime(3 * MINUTE);
    expect(state.navigateTo).toHaveBeenCalledOnce();
  });
});

describe("toPlainText", () => {
  it("keeps the words and line breaks of a Google event note", () => {
    expect(toPlainText("<p>Bring <b>shoes</b> &amp; water</p>Gate 4<br>Door B")).toBe("Bring shoes & water\nGate 4\nDoor B");
    expect(toPlainText("Line one\nLine two")).toBe("Line one\nLine two");
    expect(toPlainText("<img src=x onerror=alert(1)>Hi")).toBe("Hi");
  });
});
