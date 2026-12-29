import type { HomeDinner, HomeLocation, HomeWeather } from "../../app/types/home";

import { isValidTimezone } from "../../app/types/ui";

const DATE_KEY = /^\d{4}-\d{2}-\d{2}$/;
const MAX_DINNERS = 31;
const MAX_TITLE_LENGTH = 120;
const MAX_SOURCE_LENGTH = 60;
const MAX_MINUTES = 1440;
const FAHRENHEIT_COUNTRIES = new Set(["US", "BS", "BZ", "KY", "LR", "PW", "FM", "MH"]);

export const HOME_LOCATION_KEY = "weather-location";

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function badRequest(message: string): never {
  throw createError({ statusCode: 400, message });
}

export function isDateKey(value: unknown): value is string {
  if (typeof value !== "string" || !DATE_KEY.test(value))
    return false;
  const parsed = new Date(`${value}T00:00:00Z`);
  return !Number.isNaN(parsed.getTime()) && parsed.toISOString().startsWith(value);
}

export function parseDinners(value: unknown): HomeDinner[] {
  if (!Array.isArray(value) || value.length > MAX_DINNERS)
    badRequest(`Dinners must be a list of at most ${MAX_DINNERS}`);

  return value.map((entry: unknown) => {
    if (!isRecord(entry) || !isDateKey(entry.date))
      badRequest("Each dinner needs a valid date");
    const title = typeof entry.title === "string" ? entry.title.trim() : "";
    const source = typeof entry.source === "string" ? entry.source.trim() : "";
    if (title.length > MAX_TITLE_LENGTH || source.length > MAX_SOURCE_LENGTH)
      badRequest("Dinner name is too long");
    const minutes = entry.minutes === null || entry.minutes === undefined || entry.minutes === ""
      ? null
      : Number(entry.minutes);
    if (minutes !== null && (!Number.isInteger(minutes) || minutes < 1 || minutes > MAX_MINUTES))
      badRequest("Cooking time must be a whole number of minutes");
    return { date: entry.date, title, source: source || null, minutes };
  });
}

export function parseLocation(value: unknown): HomeLocation | null {
  if (!isRecord(value) || typeof value.name !== "string" || !value.name.trim())
    return null;
  const { latitude, longitude, countryCode, timezone } = value;
  if (typeof latitude !== "number" || !(Math.abs(latitude) <= 90))
    return null;
  if (typeof longitude !== "number" || !(Math.abs(longitude) <= 180))
    return null;
  return {
    name: value.name.trim().slice(0, 120),
    // Two decimals is about 1 km: enough for a forecast without storing an exact address.
    latitude: Math.round(latitude * 100) / 100,
    longitude: Math.round(longitude * 100) / 100,
    countryCode: typeof countryCode === "string" ? countryCode.slice(0, 2).toUpperCase() : null,
    timezone: typeof timezone === "string" && isValidTimezone(timezone) ? timezone : null,
  };
}

export function getTemperatureUnit(location: HomeLocation) {
  return location.countryCode && FAHRENHEIT_COUNTRIES.has(location.countryCode)
    ? "fahrenheit"
    : "celsius";
}

export type OpenMeteoForecast = {
  current: { time: string; temperature_2m: number; weather_code: number; is_day: number };
  hourly: { time: string[]; weather_code: number[] };
  daily: {
    time: string[];
    weather_code: number[];
    temperature_2m_max: number[];
    temperature_2m_min: number[];
  };
};

function isPrecipitation(code: number) {
  return code >= 51;
}

/** When rain or snow is falling, finds the hour later today that it is forecast to stop. */
export function findWeatherEnd(forecast: OpenMeteoForecast) {
  const { current, hourly } = forecast;
  if (!isPrecipitation(current.weather_code))
    return null;
  const today = current.time.slice(0, 10);
  const index = hourly.time.findIndex((time, i) =>
    time > current.time && time.startsWith(today) && !isPrecipitation(hourly.weather_code[i] ?? 0));
  return index === -1 ? null : hourly.time[index]!.slice(11, 16);
}

export function toHomeWeather(location: HomeLocation, forecast: OpenMeteoForecast): HomeWeather {
  const { current, daily } = forecast;
  return {
    location,
    temperature: Math.round(current.temperature_2m),
    code: current.weather_code,
    isDay: current.is_day === 1,
    until: findWeatherEnd(forecast),
    days: daily.time.map((date, i) => ({
      date,
      code: daily.weather_code[i] ?? 3,
      high: Math.round(daily.temperature_2m_max[i] ?? 0),
      low: Math.round(daily.temperature_2m_min[i] ?? 0),
    })),
  };
}
