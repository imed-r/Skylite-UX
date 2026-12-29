import { consola } from "consola";

import type { HomeLocation } from "../../../app/types/home";

type GeocodingResult = {
  name: string;
  admin1?: string;
  country?: string;
  country_code?: string;
  latitude: number;
  longitude: number;
  timezone?: string;
};

export default defineEventHandler(async (event): Promise<HomeLocation[]> => {
  const query = getQuery(event).q;
  const name = typeof query === "string" ? query.trim().slice(0, 80) : "";
  if (name.length < 2)
    return [];

  try {
    const response = await $fetch<{ results?: GeocodingResult[] }>(
      "https://geocoding-api.open-meteo.com/v1/search",
      { query: { name, count: 6, language: "en", format: "json" }, timeout: 8000 },
    );
    return (response.results ?? []).map(result => ({
      name: [result.name, result.admin1, result.country].filter(Boolean).join(", "),
      latitude: result.latitude,
      longitude: result.longitude,
      countryCode: result.country_code ?? null,
      timezone: result.timezone ?? null,
    }));
  }
  catch (error) {
    consola.warn("Home: Location search failed:", error);
    throw createError({ statusCode: 502, message: "Location search is unavailable" });
  }
});
