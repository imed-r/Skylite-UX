import type { HomeLocation } from "../../app/types/home";

const RADIANS = Math.PI / 180;
const DAY_MS = 86_400_000;
const J2000_MS = Date.UTC(2000, 0, 1, 12);
/** The sun's height at sunrise and sunset, allowing for its size and the bending of light */
const HORIZON_DEGREES = -0.833;
const DAY_STARTS_HOUR = 7;
const DAY_ENDS_HOUR = 19;

/** The sun's height above the horizon in degrees (low-precision almanac formula, good to about a minute). */
export function getSunHeight(at: Date, latitude: number, longitude: number) {
  const days = (at.getTime() - J2000_MS) / DAY_MS;
  const meanLongitude = 280.46 + 0.9856474 * days;
  const anomaly = (357.528 + 0.9856003 * days) * RADIANS;
  const sunLongitude = (meanLongitude + 1.915 * Math.sin(anomaly) + 0.02 * Math.sin(2 * anomaly)) * RADIANS;
  const tilt = (23.439 - 0.0000004 * days) * RADIANS;
  const rightAscension = Math.atan2(Math.cos(tilt) * Math.sin(sunLongitude), Math.cos(sunLongitude));
  const declination = Math.asin(Math.sin(tilt) * Math.sin(sunLongitude));
  const siderealDegrees = 280.46061837 + 360.98564736629 * days + longitude;
  const hourAngle = siderealDegrees * RADIANS - rightAscension;
  return Math.asin(
    Math.sin(latitude * RADIANS) * Math.sin(declination)
    + Math.cos(latitude * RADIANS) * Math.cos(declination) * Math.cos(hourAngle),
  ) / RADIANS;
}

/** Whether the sun is down at home, or 7 PM to 7 AM when no location is set. */
export function isAfterDark(at: Date, location: HomeLocation | null) {
  if (!location) {
    const hour = at.getHours();
    return hour < DAY_STARTS_HOUR || hour >= DAY_ENDS_HOUR;
  }
  return getSunHeight(at, location.latitude, location.longitude) < HORIZON_DEGREES;
}
