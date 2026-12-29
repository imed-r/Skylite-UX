import { describe, expect, it } from "vitest";

import { getSunHeight, isAfterDark } from "../../../../server/utils/daylight";

const newYork = { name: "New York", latitude: 40.71, longitude: -74.01, countryCode: "US", timezone: null };

describe("automatic dark mode", () => {
  // Published New York times: Dec 21 rises 7:17 AM, sets 4:32 PM EST; Jun 21 rises 5:25 AM, sets 8:31 PM EDT.
  it.each([
    ["2026-12-21T12:12:00Z", true],
    ["2026-12-21T12:22:00Z", false],
    ["2026-12-21T21:27:00Z", false],
    ["2026-12-21T21:37:00Z", true],
    ["2026-06-21T09:20:00Z", true],
    ["2026-06-21T09:30:00Z", false],
    ["2026-06-22T00:26:00Z", false],
    ["2026-06-22T00:36:00Z", true],
  ])("at %s dark is %s", (time, dark) => {
    expect(isAfterDark(new Date(time), newYork)).toBe(dark);
  });

  it("copes with places where the sun does not set", () => {
    expect(getSunHeight(new Date("2026-06-21T23:00:00Z"), 78, 15)).toBeGreaterThan(0);
    expect(isAfterDark(new Date("2026-12-21T11:00:00Z"), { ...newYork, latitude: 78, longitude: 15 })).toBe(true);
  });

  it("uses fixed hours without a location", () => {
    expect(isAfterDark(new Date(2026, 5, 1, 6, 59), null)).toBe(true);
    expect(isAfterDark(new Date(2026, 5, 1, 7, 0), null)).toBe(false);
    expect(isAfterDark(new Date(2026, 5, 1, 19, 0), null)).toBe(true);
  });
});
