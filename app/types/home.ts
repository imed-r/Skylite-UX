export type HomeDinner = {
  date: string;
  title: string;
  source: string | null;
  minutes: number | null;
};

export type HomeLocation = {
  name: string;
  latitude: number;
  longitude: number;
  countryCode: string | null;
  timezone: string | null;
};

export type HomeWeatherDay = {
  date: string;
  code: number;
  high: number;
  low: number;
};

export type HomeWeather = {
  location: HomeLocation;
  temperature: number;
  code: number;
  isDay: boolean;
  /** Local "HH:mm" at which the current conditions are forecast to change today. */
  until: string | null;
  days: HomeWeatherDay[];
};

export type HomeWeatherResponse = {
  weather: HomeWeather | null;
};
