// Real weather for the new tab page, from Open-Meteo (free, no key). Off
// until it is turned on in Settings and a city is chosen there; until then
// nothing here contacts anyone. What is sent: the city's name when looking it
// up, and after that its coordinates, rounded to about 10 km.
//
// chrome.storage.local
//   cfg.weather  { on, place: { name, region, country, lat, lon } | null, units: "c" | "f" }
//   weather      { key, at, forecast }  the last forecast fetched

import * as store from "./store.js";

const FORECAST = "https://api.open-meteo.com/v1/forecast";
const CITIES = "https://geocoding-api.open-meteo.com/v1/search";
const FRESH_MS = 30 * 60_000;
const USABLE_MS = 3 * 60 * 60_000; // older than this, no weather is better than that weather
const RETRY_MS = 5 * 60_000;

// ---- reading the forecast (pure) -------------------------------------------

// WMO weather codes: [kind, what to call it, how hard it comes down 0..1].
const CODES = {
  0: ["clear", "Clear", 0], 1: ["clear", "Mostly clear", 0], 2: ["partly", "Partly cloudy", 0], 3: ["cloudy", "Cloudy", 0],
  45: ["fog", "Foggy", 0], 48: ["fog", "Freezing fog", 0],
  51: ["drizzle", "Light drizzle", 0.2], 53: ["drizzle", "Drizzle", 0.3], 55: ["drizzle", "Heavy drizzle", 0.4],
  56: ["drizzle", "Icy drizzle", 0.3], 57: ["drizzle", "Icy drizzle", 0.4],
  61: ["rain", "Light rain", 0.4], 63: ["rain", "Rain", 0.65], 65: ["rain", "Heavy rain", 1],
  66: ["rain", "Icy rain", 0.5], 67: ["rain", "Icy rain", 0.9],
  71: ["snow", "Light snow", 0.35], 73: ["snow", "Snow", 0.65], 75: ["snow", "Heavy snow", 1], 77: ["snow", "Snow grains", 0.3],
  80: ["rain", "Light showers", 0.45], 81: ["rain", "Showers", 0.7], 82: ["rain", "Heavy showers", 1],
  85: ["snow", "Snow showers", 0.5], 86: ["snow", "Heavy snow showers", 1],
  95: ["storm", "Thunderstorm", 0.8], 96: ["storm", "Storm with hail", 1], 99: ["storm", "Storm with hail", 1],
};
// The least cloud that goes with each kind, whatever the cloud reading says.
const LEAST_CLOUD = { clear: 0, partly: 0.35, cloudy: 0.75, fog: 0.85, drizzle: 0.75, rain: 0.85, snow: 0.85, storm: 1 };

export function conditionsFor(code) {
  const [kind, label, fall] = CODES[code] || ["cloudy", "Cloudy", 0];
  return { kind, label, fall };
}

// The service's answer → what the page needs. Throws if it isn't a forecast.
export function readForecast(json) {
  const now = json?.current;
  if (typeof now?.temperature_2m !== "number" || !Array.isArray(json.daily?.time)) throw new Error("That isn't a forecast.");
  const found = conditionsFor(now.weather_code);
  return {
    ...found,
    temp: now.temperature_2m,
    cloud: Math.min(1, Math.max(LEAST_CLOUD[found.kind], found.kind === "clear" ? Math.min(0.25, (now.cloud_cover || 0) / 100) : (now.cloud_cover || 0) / 100)),
    wind: now.wind_speed_10m || 0, // km/h
    windFrom: now.wind_direction_10m || 0, // degrees
    snowLying: found.kind === "snow" || (now.snow_depth || 0) >= 0.02,
    // Today hour by hour, so a page can know what the sky was like earlier
    // (the groundhog's shadow). at: when the hour starts, epoch ms.
    hours: (json.hourly?.time || []).slice(0, 24).map((time, i) => ({ at: Date.parse(time + "Z") - (json.utc_offset_seconds || 0) * 1000, kind: conditionsFor(json.hourly.weather_code?.[i]).kind })),
    days: json.daily.time.slice(0, 4).map((date, i) => ({
      date,
      ...conditionsFor(json.daily.weather_code?.[i]),
      high: json.daily.temperature_2m_max?.[i],
      low: json.daily.temperature_2m_min?.[i],
    })),
  };
}

// What it is like for an animal out in it.
export function feelOf(forecast) {
  if (!forecast) return { bundled: false, cold: false, hot: false, wet: false, snowy: false, windy: false };
  const { kind, temp, wind } = forecast;
  const snowy = kind === "snow";
  return {
    bundled: snowy || temp < (30 - 32) / 1.8, // hats and scarves: below 30 °F, or snow
    cold: snowy || temp <= 2,
    hot: temp >= 30, // 86 °F
    wet: kind === "drizzle" || kind === "rain" || kind === "storm",
    snowy,
    windy: wind >= 25,
  };
}

export function degrees(celsius, units) {
  if (typeof celsius !== "number") return "–";
  return `${Math.round(units === "f" ? celsius * 1.8 + 32 : celsius) || 0}°`;
}

// Where most people think in Fahrenheit.
export const unitsFor = (countryCode) => (["US", "LR", "BS", "BZ", "KY", "PW", "FM", "MH"].includes(countryCode) ? "f" : "c");

// ---- fetching ----------------------------------------------------------------

async function ask(url, params) {
  let res;
  try {
    res = await fetch(`${url}?${new URLSearchParams(params)}`, { credentials: "omit", referrerPolicy: "no-referrer" });
  } catch {
    throw new Error("Can't reach the weather service.");
  }
  if (!res.ok) throw new Error(`The weather service answered ${res.status}.`);
  return res.json();
}

export async function findCity(name) {
  const text = (name || "").trim();
  if (text.length < 2) return [];
  const { results = [] } = await ask(CITIES, { name: text, count: 6, language: "en", format: "json" });
  const round = (v) => Math.round(v * 10) / 10;
  return results.map((r) => ({ name: r.name, region: r.admin1 || "", country: r.country || "", lat: round(r.latitude), lon: round(r.longitude), units: unitsFor(r.country_code) }));
}

export async function getWeatherSettings() {
  return { on: false, place: null, units: "c", ...(await store.getCfg()).weather };
}

export async function setWeatherSettings(patch) {
  await store.setCfg((c) => ({ weather: { on: false, place: null, units: "c", ...c.weather, ...patch } }));
  const { on, place } = await getWeatherSettings();
  if (!on || !place) await chrome.storage.local.remove("weather");
}

const keyOf = (place) => `${place.lat},${place.lon}`;
let fetching = null; // { key, done }
let failed = { key: "", at: 0 };

function refresh(place) {
  const key = keyOf(place);
  if (fetching?.key === key) return fetching.done;
  if (failed.key === key && Date.now() - failed.at < RETRY_MS) return Promise.resolve();
  const done = (async () => {
    try {
      const forecast = readForecast(
        await ask(FORECAST, {
          latitude: place.lat,
          longitude: place.lon,
          timezone: "auto",
          forecast_days: 4,
          current: "temperature_2m,weather_code,cloud_cover,wind_speed_10m,wind_direction_10m,snow_depth",
          hourly: "weather_code",
          daily: "weather_code,temperature_2m_max,temperature_2m_min",
        })
      );
      const now = await getWeatherSettings(); // it may have been turned off, or moved, meanwhile
      if (now.on && now.place && keyOf(now.place) === key) await chrome.storage.local.set({ weather: { key, at: Date.now(), forecast } });
    } catch (err) {
      failed = { key, at: Date.now() };
      console.warn("Weather:", err.message);
    } finally {
      if (fetching?.key === key) fetching = null;
    }
  })();
  fetching = { key, done };
  return done;
}

// { place, units, forecast } or null. An old forecast is returned as it is
// while a new one is fetched; pages notice the new one in storage.
export async function getWeather() {
  const { on, place, units } = await getWeatherSettings();
  if (!on || !place) return null;
  const read = async () => {
    const { weather } = await chrome.storage.local.get("weather");
    return weather?.key === keyOf(place) && Date.now() - weather.at < USABLE_MS ? weather : null;
  };
  let saved = await read();
  if (!saved) {
    await refresh(place);
    saved = await read();
  } else if (Date.now() - saved.at > FRESH_MS) refresh(place);
  return saved ? { place, units, forecast: saved.forecast } : null;
}
