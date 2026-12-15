// The weather on the new tab page: a wooden sign with the forecast, hung from
// the top right corner, and what falls from the sky. The sky, clouds and land
// themselves are drawn by newtab.js.

import { h } from "./dom.js";
import { conditionsFor, degrees } from "../lib/weather.js";

const INK = "#1c0e24";
const CLOUD = "M0,40 q-22,-4 -16,-26 q-8,-24 18,-26 q10,-22 34,-10 q22,-14 36,6 q26,0 22,26 q14,22 -12,32 q-40,10 -82,-2 z"; // the same cloud as in the sky

// ---- pictures ------------------------------------------------------------------

const face = (x, y, k = 1) =>
  `<g transform="translate(${x} ${y}) scale(${k})" fill="none" stroke="${INK}" stroke-width="3" stroke-linecap="round"><path d="M-8,-3 v1.5 M8,-3 v1.5 M-5,5 q5,5 10,0"/></g>`;
const sun = (x, y, r) => {
  const rays = [0, 45, 90, 135, 180, 225, 270, 315].map((a) => `<path d="M0,${-r - 7} v-8" transform="rotate(${a})"/>`).join("");
  return `<g transform="translate(${x} ${y})"><g stroke="${INK}" stroke-width="9" stroke-linecap="round">${rays}</g><g stroke="#ffb23e" stroke-width="4.5" stroke-linecap="round">${rays}</g><circle r="${r}" fill="#ffd35a" stroke="${INK}" stroke-width="4"/></g>`;
};
const moon = (x, y, k) => `<path transform="translate(${x} ${y}) scale(${k})" d="M6,-24 A25,25 0 1 0 24,10 A20,20 0 0 1 6,-24 z" fill="#fff6cf" stroke="${INK}" stroke-width="4" stroke-linejoin="round"/>`;
const cloud = (x, y, k, fill) => `<path transform="translate(${x} ${y}) scale(${k})" d="${CLOUD}" fill="${fill}" stroke="${INK}" stroke-width="${4 / k}" stroke-linejoin="round"/>`;
const drop = (x, y, k = 1) => `<path transform="translate(${x} ${y}) scale(${k})" d="M0,-9 q8,10 0,15 q-8,-5 0,-15 z" fill="#6fbfe6" stroke="${INK}" stroke-width="3" stroke-linejoin="round"/>`;
const flake = (x, y) =>
  ["" + INK + ";6.5", "#ffffff;3"].map((s) => `<path transform="translate(${x} ${y})" d="M0,-7 V7 M-6,-3.5 L6,3.5 M-6,3.5 L6,-3.5" stroke="${s.split(";")[0]}" stroke-width="${s.split(";")[1]}" stroke-linecap="round"/>`).join("");
const bolt = `<path d="M44,50 l-12,17 h10 l-6,15 l19,-21 h-11 l8,-11 z" fill="#ffd35a" stroke="${INK}" stroke-width="3.5" stroke-linejoin="round"/>`;

const PICTURES = {
  clear: (night) => (night ? moon(42, 46, 1.15) + face(34, 52, 0.8) : sun(44, 44, 20) + face(44, 44)),
  partly: (night) => (night ? moon(56, 30, 0.75) : sun(56, 31, 15)) + cloud(16, 49, 0.6, "#fffaf0") + face(43, 56, 0.9),
  cloudy: () => cloud(37, 30, 0.45, "#b9b2c6") + cloud(12, 50, 0.68, "#fffaf0") + face(42, 57),
  fog: () => cloud(16, 36, 0.62, "#e4deee") + face(43, 43, 0.9) + [66, 77].map((y, i) => `<path d="M${16 + i * 8},${y} h50" stroke="${INK}" stroke-width="8" stroke-linecap="round"/><path d="M${16 + i * 8},${y} h50" stroke="#e4deee" stroke-width="3.5" stroke-linecap="round"/>`).join(""),
  drizzle: () => cloud(14, 37, 0.66, "#dcd6e6") + face(43, 44, 0.9) + drop(32, 72, 0.8) + drop(54, 75, 0.8),
  rain: () => cloud(14, 35, 0.66, "#b9b2c6") + face(43, 42, 0.9) + drop(26, 70) + drop(43, 77) + drop(60, 70),
  snow: () => cloud(14, 35, 0.66, "#fffaf0") + face(43, 42, 0.9) + flake(26, 70) + flake(44, 77) + flake(62, 70),
  storm: () => cloud(14, 34, 0.68, "#8d84a3") + face(28, 40, 0.8) + bolt + drop(20, 72, 0.8) + drop(66, 72, 0.8),
};

function picture(kind, night = false) {
  const el = h("span", { class: "picture", dataset: { kind } });
  el.innerHTML = `<svg viewBox="0 0 88 88" aria-hidden="true">${(PICTURES[kind] || PICTURES.cloudy)(night)}</svg>`;
  return el;
}

// ---- the sign --------------------------------------------------------------------

const dayName = (date) => new Date(date + "T12:00:00Z").toLocaleDateString(undefined, { weekday: "short", timeZone: "UTC" });

export function drawSign(el, weather, { night = false } = {}) {
  el.hidden = !weather;
  if (!weather) return el.replaceChildren();
  const { place, units, forecast: f } = weather;
  const [today, ...next] = f.days;
  el.replaceChildren(
    h(
      "div",
      { class: "board" },
      h(
        "div",
        { class: "now" },
        picture(f.kind, night),
        h("div", {}, h("div", { class: "temp" }, degrees(f.temp, units)), h("div", { class: "what" }, f.label))
      ),
      h("div", { class: "place", title: [place.name, place.region, place.country].filter(Boolean).join(", ") }, h("span", { class: "ellipsis" }, place.name), today ? h("span", { class: "range" }, `${degrees(today.high, units)} / ${degrees(today.low, units)}`) : null),
      h(
        "div",
        { class: "days" },
        next.map((d) => h("div", { class: "day", title: d.label }, h("b", {}, dayName(d.date)), picture(d.kind), h("span", { class: "high" }, degrees(d.high, units)), h("span", { class: "low" }, degrees(d.low, units))))
      ),
      h("a", { class: "credit", href: "https://open-meteo.com/", title: "Weather data by Open-Meteo.com (CC BY 4.0)" }, "Weather by Open-Meteo")
    )
  );
}

// ---- what falls --------------------------------------------------------------------

// Seeded, so the same weather always looks the same.
function scatter(count, seed, draw) {
  const next = () => ((seed = (seed * 1664525 + 1013904223) >>> 0) / 4294967296);
  return Array.from({ length: count }, () => draw(next)).join("");
}
const tile = (w, hgt, body) => `url("data:image/svg+xml,${encodeURIComponent(`<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${hgt}">${body}</svg>`)}")`;

// A sheet is one repeating tile that slides down by its own height for ever,
// which costs the page next to nothing. Nearer ones are bigger and faster.
function sheet(kind, near, count, slant) {
  const size = 260 + near * 90;
  const art =
    kind === "snow"
      ? scatter(count, 7 + near, (r) => `<circle cx="${(8 + r() * (size - 16)).toFixed(0)}" cy="${(8 + r() * (size - 16)).toFixed(0)}" r="${(1.8 + near * 1.1 + r() * 1.4).toFixed(1)}" fill="#fff" stroke="${INK}" stroke-opacity="0.28" stroke-width="1"/>`)
      : scatter(count, 19 + near, (r) => {
          const len = (kind === "drizzle" ? 7 : 15) + near * 5;
          const [x, y] = [(4 + r() * (size - 8)).toFixed(0), (4 + r() * (size - len - 8)).toFixed(0)];
          return `<path d="M${x},${y} v${len}" stroke="${INK}" stroke-opacity="0.3" stroke-width="${3.2 + near * 0.8}" stroke-linecap="round"/><path d="M${x},${y} v${len}" stroke="#bfe6fa" stroke-width="${1.5 + near * 0.6}" stroke-linecap="round"/>`;
        });
  const seconds = kind === "snow" ? 9 - near * 2 : (kind === "drizzle" ? 0.95 : 0.6) - near * 0.1;
  const el = h("div", { class: `sheet ${kind}` }, h("div", {}));
  el.style.cssText = `--slant:${slant.toFixed(1)}deg; --size:${size}px; --seconds:${seconds}s; opacity:${0.55 + near * 0.2}`;
  el.firstChild.style.backgroundImage = tile(size, size, art);
  return el;
}

// `slide`: the wind across the page, -1 (hard to the left) … 1.
export function drawFall(el, forecast, slide = 0) {
  if (!forecast) return el.replaceChildren();
  const { kind, fall } = forecast;
  const wet = kind === "drizzle" || kind === "rain" || kind === "storm";
  const parts = [];
  if (wet || kind === "snow") {
    const look = wet ? (kind === "drizzle" ? "drizzle" : "rain") : "snow";
    const slant = -slide * (look === "snow" ? 34 : 22);
    for (const near of fall > 0.55 ? [0, 1, 2] : [0, 1]) parts.push(sheet(look, near, Math.round((look === "snow" ? 9 : 8) + fall * 14 - near * 2), slant));
  }
  if (kind === "fog") parts.push(h("div", { class: "fog" }), h("div", { class: "fog low" }));
  el.replaceChildren(...parts);
}

// One bolt, and one soft flash of the sky with it.
export function lightning(el) {
  const x = Math.random() < 0.6 ? 4 + Math.random() * 28 : 66 + Math.random() * 12; // clear of the logo and the sign
  const strike = h("div", { class: "strike" });
  strike.innerHTML = `<svg viewBox="0 0 60 160" style="left:${x.toFixed(1)}%"><path d="M34,2 L10,70 H28 L14,158 L52,58 H33 L46,2 Z" fill="#fff3a0" stroke="${INK}" stroke-width="5" stroke-linejoin="round"/></svg>`;
  el.append(strike);
  setTimeout(() => strike.remove(), 1200);
  return strike;
}

// A made-up forecast, for trying the page out: newtab.html?weather=75 (a WMO code).
// `temp` (°C) is optional: newtab.html?weather=0&temp=34
export function sampleWeather(code, temp) {
  const found = conditionsFor(Number(code));
  const cold = found.kind === "snow";
  const day = (i) => new Date(Date.now() + i * 86_400_000).toISOString().slice(0, 10);
  return {
    place: { name: "Sampleton", region: "", country: "" },
    units: "c",
    forecast: {
      ...found,
      temp: temp ? Number(temp) : cold ? -2 : 14,
      cloud: { clear: 0.1, partly: 0.45, cloudy: 0.9, fog: 0.85, drizzle: 0.85 }[found.kind] ?? 1,
      wind: 24,
      windFrom: 250,
      snowLying: cold,
      days: [Number(code), 2, 61, 0].map((c, i) => ({ date: day(i), ...conditionsFor(c), high: (cold ? 1 : 17) - i, low: (cold ? -6 : 8) - i })),
    },
  };
}
