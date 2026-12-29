import { describe, expect, it } from "vitest";

import type { OpenMeteoForecast } from "../../../../server/utils/home";

import { getTemperatureUnit, isDateKey, parseDinners, parseLocation, toHomeWeather } from "../../../../server/utils/home";

const location = { name: "Town", latitude: 40.12, longitude: -74.12, countryCode: "US", timezone: null };

function forecast(code: number, hourly: number[]): OpenMeteoForecast {
  return {
    current: { time: "2026-12-22T15:45", temperature_2m: 30.6, weather_code: code, is_day: 1 },
    hourly: {
      time: ["2026-12-22T15:00", "2026-12-22T16:00", "2026-12-22T17:00", "2026-12-22T18:00"],
      weather_code: hourly,
    },
    daily: { time: ["2026-12-22"], weather_code: [71], temperature_2m_max: [34.2], temperature_2m_min: [21.8] },
  };
}

describe("home API helpers", () => {
  it("validates dates", () => {
    expect(isDateKey("2026-12-22")).toBe(true);
    expect(isDateKey("2026-02-31")).toBe(false);
    expect(isDateKey("22/12/2026")).toBe(false);
  });

  it("normalizes dinners and rejects bad input", () => {
    expect(parseDinners([{ date: "2026-12-22", title: " Tacos ", source: "", minutes: 35 }]))
      .toEqual([{ date: "2026-12-22", title: "Tacos", source: null, minutes: 35 }]);
    expect(() => parseDinners([{ date: "nope", title: "Tacos" }])).toThrow();
    expect(() => parseDinners([{ date: "2026-12-22", title: "Tacos", minutes: -1 }])).toThrow();
    expect(() => parseDinners("Tacos")).toThrow();
  });

  it("rounds coordinates and rejects invalid ones", () => {
    expect(parseLocation({ ...location, latitude: 40.123456, longitude: -74.123456 })).toEqual(location);
    expect(parseLocation({ ...location, latitude: Number.NaN })).toBeNull();
    expect(parseLocation({ ...location, longitude: 200 })).toBeNull();
    expect(parseLocation(undefined)).toBeNull();
  });

  it("keeps only time zones that exist", () => {
    expect(parseLocation({ ...location, timezone: "America/Denver" })?.timezone).toBe("America/Denver");
    expect(parseLocation({ ...location, timezone: "Mars/Base" })?.timezone).toBeNull();
    expect(parseLocation({ ...location, timezone: 5 })?.timezone).toBeNull();
  });

  it("picks units by country", () => {
    expect(getTemperatureUnit(location)).toBe("fahrenheit");
    expect(getTemperatureUnit({ ...location, countryCode: "CA" })).toBe("celsius");
  });

  it("reports when snow is due to stop", () => {
    expect(toHomeWeather(location, forecast(71, [71, 71, 71, 3]))).toMatchObject({
      temperature: 31,
      until: "18:00",
      days: [{ high: 34, low: 22 }],
    });
    expect(toHomeWeather(location, forecast(71, [71, 71, 71, 71])).until).toBeNull();
    expect(toHomeWeather(location, forecast(3, [3, 3, 3, 0])).until).toBeNull();
  });
});
