// Where the sun and moon are, and what the sky looks like, for the new tab
// page. Pure maths, no network: the place is guessed from the time zone, which
// puts sunrise and sunset within about half an hour of the real thing.

const RAD = Math.PI / 180;
const DAY = 86_400_000;

// A representative spot for each common time zone: [latitude, longitude].
const PLACES = {
  "America/New_York": [40.7, -74], "America/Toronto": [43.7, -79.4], "America/Detroit": [42.3, -83], "America/Chicago": [41.9, -87.6],
  "America/Winnipeg": [49.9, -97.1], "America/Denver": [39.7, -105], "America/Edmonton": [53.5, -113.5], "America/Phoenix": [33.4, -112.1],
  "America/Los_Angeles": [34.1, -118.2], "America/Vancouver": [49.3, -123.1], "America/Anchorage": [61.2, -149.9], "Pacific/Honolulu": [21.3, -157.9],
  "America/Halifax": [44.6, -63.6], "America/St_Johns": [47.6, -52.7], "America/Mexico_City": [19.4, -99.1], "America/Bogota": [4.7, -74.1],
  "America/Lima": [-12, -77], "America/Caracas": [10.5, -66.9], "America/Santiago": [-33.4, -70.7], "America/Sao_Paulo": [-23.5, -46.6],
  "America/Argentina/Buenos_Aires": [-34.6, -58.4], "America/Buenos_Aires": [-34.6, -58.4], "America/Montevideo": [-34.9, -56.2],
  "America/Puerto_Rico": [18.4, -66.1], "America/Panama": [9, -79.5], "America/Guatemala": [14.6, -90.5], "America/Costa_Rica": [9.9, -84.1],
  "America/Havana": [23.1, -82.4], "America/La_Paz": [-16.5, -68.1], "America/Guayaquil": [-2.2, -79.9],
  "Atlantic/Reykjavik": [64.1, -21.9], "Atlantic/Azores": [37.7, -25.7], "Atlantic/Canary": [28.1, -15.4],
  "Europe/London": [51.5, -0.1], "Europe/Dublin": [53.3, -6.3], "Europe/Lisbon": [38.7, -9.1], "Europe/Madrid": [40.4, -3.7],
  "Europe/Paris": [48.9, 2.4], "Europe/Brussels": [50.8, 4.4], "Europe/Amsterdam": [52.4, 4.9], "Europe/Berlin": [52.5, 13.4],
  "Europe/Zurich": [47.4, 8.5], "Europe/Rome": [41.9, 12.5], "Europe/Vienna": [48.2, 16.4], "Europe/Prague": [50.1, 14.4],
  "Europe/Copenhagen": [55.7, 12.6], "Europe/Oslo": [59.9, 10.8], "Europe/Stockholm": [59.3, 18.1], "Europe/Helsinki": [60.2, 24.9],
  "Europe/Warsaw": [52.2, 21], "Europe/Budapest": [47.5, 19], "Europe/Belgrade": [44.8, 20.5], "Europe/Athens": [38, 23.7],
  "Europe/Bucharest": [44.4, 26.1], "Europe/Sofia": [42.7, 23.3], "Europe/Kiev": [50.5, 30.5], "Europe/Kyiv": [50.5, 30.5],
  "Europe/Istanbul": [41, 29], "Europe/Moscow": [55.8, 37.6], "Europe/Riga": [56.9, 24.1], "Europe/Vilnius": [54.7, 25.3], "Europe/Tallinn": [59.4, 24.8],
  "Africa/Casablanca": [33.6, -7.6], "Africa/Lagos": [6.5, 3.4], "Africa/Cairo": [30, 31.2], "Africa/Johannesburg": [-26.2, 28],
  "Africa/Nairobi": [-1.3, 36.8], "Africa/Accra": [5.6, -0.2], "Africa/Algiers": [36.8, 3.1], "Africa/Addis_Ababa": [9, 38.7],
  "Asia/Jerusalem": [31.8, 35.2], "Asia/Beirut": [33.9, 35.5], "Asia/Riyadh": [24.7, 46.7], "Asia/Dubai": [25.2, 55.3], "Asia/Tehran": [35.7, 51.4],
  "Asia/Karachi": [24.9, 67], "Asia/Kolkata": [22.6, 80], "Asia/Calcutta": [22.6, 80], "Asia/Dhaka": [23.8, 90.4], "Asia/Kathmandu": [27.7, 85.3],
  "Asia/Colombo": [6.9, 79.9], "Asia/Tashkent": [41.3, 69.2], "Asia/Almaty": [43.2, 76.9], "Asia/Bangkok": [13.8, 100.5],
  "Asia/Ho_Chi_Minh": [10.8, 106.7], "Asia/Saigon": [10.8, 106.7], "Asia/Jakarta": [-6.2, 106.8], "Asia/Singapore": [1.4, 103.8],
  "Asia/Kuala_Lumpur": [3.1, 101.7], "Asia/Manila": [14.6, 121], "Asia/Hong_Kong": [22.3, 114.2], "Asia/Shanghai": [31.2, 121.5],
  "Asia/Taipei": [25, 121.6], "Asia/Seoul": [37.6, 127], "Asia/Tokyo": [35.7, 139.7],
  "Australia/Perth": [-32, 115.9], "Australia/Adelaide": [-34.9, 138.6], "Australia/Darwin": [-12.5, 130.8], "Australia/Brisbane": [-27.5, 153],
  "Australia/Sydney": [-33.9, 151.2], "Australia/Melbourne": [-37.8, 145], "Australia/Hobart": [-42.9, 147.3],
  "Pacific/Auckland": [-36.8, 174.8], "Pacific/Fiji": [-18.1, 178.4], "Pacific/Guam": [13.5, 144.8],
};

// Typical latitude where the zone isn't listed, by the first part of its name.
const REGION_LAT = { Europe: 49, America: 38, Asia: 30, Africa: 5, Australia: -30, Pacific: -15, Atlantic: 35, Indian: -12, Antarctica: -75, Arctic: 78 };

// Minutes ahead of UTC in a time zone at a moment.
export function zoneOffset(timeZone, date) {
  const read = (zone) => new Date(date.toLocaleString("en-US", { timeZone: zone, hour12: false })).getTime();
  return Math.round((read(timeZone) - read("UTC")) / 60_000);
}

// { lat, lon } for a time zone. Unlisted zones get a longitude from their
// standard-time offset (15° an hour) and a latitude typical of their region.
export function placeFor(timeZone, date = new Date()) {
  const known = PLACES[timeZone];
  if (known) return { lat: known[0], lon: known[1] };
  let jan = 0;
  let jul = 0;
  try {
    jan = zoneOffset(timeZone, new Date(Date.UTC(date.getUTCFullYear(), 0, 1, 12)));
    jul = zoneOffset(timeZone, new Date(Date.UTC(date.getUTCFullYear(), 6, 1, 12)));
  } catch {
    return { lat: 40, lon: (-date.getTimezoneOffset() / 60) * 15 };
  }
  let lat = REGION_LAT[(timeZone || "").split("/")[0]] ?? 35;
  if (jan > jul) lat = -Math.abs(lat) || -30; // summer time in January: southern hemisphere
  else if (jul > jan) lat = Math.abs(lat) || 40;
  return { lat, lon: Math.max(-180, Math.min(180, (Math.min(jan, jul) / 60) * 15)) };
}

// "spring", "summer", "autumn" or "winter", by the month, at that latitude.
export function seasonAt(date, timeZone, lat) {
  const month = Number(date.toLocaleString("en-US", { timeZone, month: "numeric" })); // 1 … 12
  const quarter = Math.floor((month % 12) / 3); // 0: December to February
  return ["winter", "spring", "summer", "autumn"][(quarter + (lat < 0 ? 2 : 0)) % 4];
}

// The sun's altitude (degrees above the horizon) and azimuth (degrees
// clockwise from north) at a place and moment. Good to a fraction of a degree.
export function sunAt(date, lat, lon) {
  const d = date.getTime() / DAY - 10957.5; // days since 2000-01-01 12:00 UTC
  const g = (357.529 + 0.98560028 * d) * RAD;
  const lambda = (280.459 + 0.98564736 * d + 1.915 * Math.sin(g) + 0.02 * Math.sin(2 * g)) * RAD;
  const tilt = (23.439 - 0.00000036 * d) * RAD;
  const ra = Math.atan2(Math.cos(tilt) * Math.sin(lambda), Math.cos(lambda));
  const dec = Math.asin(Math.sin(tilt) * Math.sin(lambda));
  const sidereal = (18.697374558 + 24.06570982441908 * d) * 15; // degrees, at Greenwich
  const hour = (sidereal + lon) * RAD - ra;
  const phi = lat * RAD;
  const altitude = Math.asin(Math.sin(phi) * Math.sin(dec) + Math.cos(phi) * Math.cos(dec) * Math.cos(hour));
  const fromSouth = Math.atan2(Math.sin(hour), Math.cos(hour) * Math.sin(phi) - Math.tan(dec) * Math.cos(phi));
  return { altitude: altitude / RAD, azimuth: (fromSouth / RAD + 180 + 360) % 360 };
}

// 0 = new moon, 0.5 = full, back to new at 1.
export function moonPhase(date) {
  const phase = ((date.getTime() - Date.UTC(2000, 0, 6, 18, 14)) / DAY / 29.530588853) % 1;
  return (phase + 1) % 1;
}

// Roughly where the moon is: it trails the sun by its phase, so it is where
// the sun was that fraction of a day ago.
export function moonAt(date, lat, lon) {
  return sunAt(new Date(date.getTime() - moonPhase(date) * DAY), lat, lon);
}

// ---- colours ------------------------------------------------------------------

// The sky by the sun's altitude. `sky` is five stops, top to bottom. The land
// is drawn in its daylight colours and mixed towards `tint` by `shade` (0 =
// daylight, 1 = all tint). `stars` is how visible the stars are. The 0° sky is
// the icon's own dusk.
const LOOKS = [
  { at: -18, sky: ["#05040f", "#0a0820", "#120e2e", "#1b1238", "#241640"], tint: "#0e0b2c", shade: 0.74, sun: "#ffe9a6", stars: 1 },
  { at: -8, sky: ["#0d0a24", "#1d1240", "#3a1c58", "#6a2a5c", "#a8433f"], tint: "#251548", shade: 0.64, sun: "#ffe9a6", stars: 0.75 },
  { at: -2, sky: ["#221238", "#40205e", "#b04a48", "#f08a3c", "#ffb23e"], tint: "#4a1f52", shade: 0.5, sun: "#ffe9a6", stars: 0.35 },
  { at: 1, sky: ["#2a1440", "#4a2466", "#e2522f", "#ffb23e", "#ffb23e"], tint: "#6b2647", shade: 0.4, sun: "#ffe9a6", stars: 0.25 },
  { at: 7, sky: ["#35508c", "#6f7fb8", "#e9a37a", "#ffc873", "#ffd88c"], tint: "#c0663f", shade: 0.18, sun: "#ffefba", stars: 0 },
  { at: 16, sky: ["#2462b0", "#4a8ad2", "#8fc0ec", "#c4e0f5", "#e3f0f6"], tint: "#ffffff", shade: 0, sun: "#fff6d0", stars: 0 },
  { at: 50, sky: ["#1b57a8", "#3c7fcd", "#7db4e8", "#b4d6f2", "#d6e9f5"], tint: "#ffffff", shade: 0, sun: "#fffbe6", stars: 0 },
];

const rgb = (hex) => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16));
export const mix = (a, b, t) => {
  const [x, y] = [rgb(a), rgb(b)];
  return "#" + x.map((v, i) => Math.round(v + (y[i] - v) * t).toString(16).padStart(2, "0")).join("");
};

export function lookFor(altitude) {
  if (altitude <= LOOKS[0].at) return { ...LOOKS[0] };
  const last = LOOKS[LOOKS.length - 1];
  if (altitude >= last.at) return { ...last };
  const i = LOOKS.findIndex((l) => l.at > altitude);
  const [a, b] = [LOOKS[i - 1], LOOKS[i]];
  const t = (altitude - a.at) / (b.at - a.at);
  return {
    at: altitude,
    sky: a.sky.map((c, j) => mix(c, b.sky[j], t)),
    tint: mix(a.tint, b.tint, t),
    shade: a.shade + (b.shade - a.shade) * t,
    sun: mix(a.sun, b.sun, t),
    stars: a.stars + (b.stars - a.stars) * t,
  };
}

// Everything the page needs to draw the sky at a moment in a time zone.
// (or, if `spot` { lat, lon } is given, there).
export function skyAt(date, timeZone, spot = null) {
  const place = spot ? { lat: spot.lat, lon: spot.lon } : placeFor(timeZone, date);
  const sun = sunAt(date, place.lat, place.lon);
  const moon = moonAt(date, place.lat, place.lon);
  const name = sun.altitude > 7 ? "day" : sun.altitude > -6 ? (sun.azimuth < 180 ? "dawn" : "dusk") : "night";
  return { place, sun, moon, phase: moonPhase(date), look: lookFor(sun.altitude), name };
}

// A colour as it is under cloud: greyer, cooler and a little darker. t 0..1.
export function dull(hex, t) {
  const [r, g, b] = rgb(hex);
  const light = (0.3 * r + 0.59 * g + 0.11 * b) * 0.84;
  return mix(hex, "#" + [0.94, 1, 1.1].map((k) => Math.min(255, Math.round(light * k)).toString(16).padStart(2, "0")).join(""), t);
}

// The look of the sky under `cloud` (0..1): duller, and the land with it.
export function underCloud(look, cloud) {
  const gloom = Math.max(0, (cloud - 0.3) / 0.7);
  if (!gloom) return look;
  const k = 0.2 * gloom; // how much of the land's colour goes to slate
  const shade = 1 - (1 - look.shade) * (1 - k);
  return { ...look, sky: look.sky.map((hex) => dull(hex, gloom * 0.85)), tint: mix(look.tint, "#56607a", (k * (1 - look.shade)) / shade), shade, stars: look.stars * (1 - gloom) };
}
