import { consola } from "consola";

import prisma from "~/lib/prisma";

import type { HomeWeather, HomeWeatherResponse } from "../../../app/types/home";
import type { OpenMeteoForecast } from "../../utils/home";

import { getTemperatureUnit, HOME_LOCATION_KEY, parseLocation, toHomeWeather } from "../../utils/home";

const FRESH_MS = 15 * 60 * 1000;
const STALE_MS = 3 * 60 * 60 * 1000;

let cache: { key: string; fetchedAt: number; weather: HomeWeather } | null = null;

export default defineEventHandler(async (): Promise<HomeWeatherResponse> => {
  const setting = await prisma.homeSetting.findUnique({ where: { key: HOME_LOCATION_KEY } });
  const location = parseLocation(setting?.value);
  if (!location)
    return { weather: null };

  const key = JSON.stringify(location);
  const cached = cache?.key === key ? cache : null;
  const age = cached ? Date.now() - cached.fetchedAt : Number.POSITIVE_INFINITY;
  if (cached && age < FRESH_MS)
    return { weather: cached.weather };

  try {
    const forecast = await $fetch<OpenMeteoForecast>("https://api.open-meteo.com/v1/forecast", {
      query: {
        latitude: location.latitude,
        longitude: location.longitude,
        current: "temperature_2m,weather_code,is_day",
        hourly: "weather_code",
        daily: "weather_code,temperature_2m_max,temperature_2m_min",
        temperature_unit: getTemperatureUnit(location),
        timezone: "auto",
        forecast_days: 7,
      },
      timeout: 8000,
    });
    const weather = toHomeWeather(location, forecast);
    cache = { key, fetchedAt: Date.now(), weather };
    return { weather };
  }
  catch (error) {
    consola.warn("Home: Weather forecast failed:", error);
    if (cached && age < STALE_MS)
      return { weather: cached.weather };
    throw createError({ statusCode: 502, message: "Weather is unavailable" });
  }
});
