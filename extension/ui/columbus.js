// Columbus Day on the farm (docs/holidays.md).
//
// The Niña, the Pinta and the Santa María lie on the pond, the animals are the
// crew and the rancher is Columbus. At 10:12 the farm sinks out of sight, the
// ocean comes up in its place and they sail across it: fair winds, a storm, a
// crew that wants to turn back, a captain who doesn't, and land. Click a place
// on the farm and one of them goes to look at it, and draws it on the map in
// the corner. After dark a click on the sky joins the stars up. Double-click
// the barn and the captain asks who sails with him.

import { columbusDay, VOYAGE_AT, VOYAGE_SECONDS } from "../lib/holidays.js";
import { draw, drawRancher } from "./animals.js";
import { shaded } from "./shade.js";

const NS = "http://www.w3.org/2000/svg";
const n = (v) => v.toFixed(1);
const rand = (a, b) => a + Math.random() * (b - a);
const pick = (list) => list[Math.floor(Math.random() * list.length)];
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const unit = () => clamp(innerHeight / 800, 0.7, 1.35);
const smooth = (f) => f * f * (3 - 2 * f);
// How far t is from a to b, 0 … 1, gently at both ends.
const between = (t, a, b) => smooth(clamp((t - a) / (b - a), 0, 1));

// ---- the ships ---------------------------------------------------------------------
// In units: some 130 long, bow to the right, the water at y = 0, up to -150.

const SHIPS = {
  pinta: { name: "PINTA", hull: "#a9632f", trim: "#e3b341", flag: "#d8432a", size: 0.86 },
  santa: { name: "SANTA MARÍA", hull: "#8a4a26", trim: "#e3b341", flag: "#2f7a4a", size: 1 },
  nina: { name: "NIÑA", hull: "#b9743a", trim: "#fff1d0", flag: "#2f5fa8", size: 0.78 },
};
const CROSS = "M-3.4 -15 Q0 -13 3.4 -15 L2 -2.2 L15 -3.6 Q13 0 15 3.6 L2 2.2 L3.4 17 Q0 15 -3.4 17 L-2 2.2 L-15 3.6 Q-13 0 -15 -3.6 L-2 -2.2 Z";

// Its masts and sails, and what is in front of those on deck: its hull. c: a
// colour in the light. way: which way the wind blows (1: to the right). lit:
// its lanterns.
function ship(key, c, { way = 1, lit = false } = {}) {
  const { name, hull, trim, flag } = SHIPS[key];
  const wood = c("#6b4224");
  const cloth = c("#fff6e2", 0.15);
  const seam = `stroke="${c("#c9b48c", 0.1)}" stroke-width="1" fill="none" opacity="0.7"`;
  const pennant = (x, y, long, colour) => `<path class="pennant" transform="translate(${x} ${y}) scale(${way} 1)" d="M0 0 q${long * 0.3} -5 ${long * 0.6} 0 q${long * 0.2} 3 ${long * 0.4} -1 q${-long * 0.2} 7 ${-long * 0.4} 7 q${-long * 0.3} -4 ${-long * 0.6} 1 z" fill="shade(${c(colour, 0.2)})"/>`;
  const lamp = (x, y) => `<rect x="${x - 2.2}" y="${y - 3}" width="4.4" height="6" rx="1.4" fill="${lit ? "#ffd35a" : c("#e3b341")}"/>${lit ? `<circle cx="${x}" cy="${y}" r="26" fill="#ffd35a" opacity="0.16"/><circle cx="${x}" cy="${y}" r="13" fill="#ffd35a" opacity="0.28"/>` : ""}`;
  const back = `<path d="M-40 -28 V-104 M2 -16 V-146 M40 -18 V-102 M56 -24 L90 -44" stroke="${wood}" stroke-width="4" stroke-linecap="round" fill="none"/>
    <path d="M2 -124 L-60 -40 M2 -124 L62 -26 M40 -96 L88 -43 M-40 -100 L-64 -44" stroke="${wood}" stroke-width="0.9" fill="none" opacity="0.7"/>
    ${pennant(2, -147, 34, flag)}${pennant(40, -102, 22, "#ffd35a")}${pennant(-40, -104, 20, flag)}
    <path d="M-62 -50 L-24 -102 Q-13 -74 -24 -48 Q-42 -43 -62 -50 Z" fill="shade(${cloth})"/><path d="M-64 -48 L-22 -105" stroke="${wood}" stroke-width="2.6" stroke-linecap="round"/>
    <path d="M24 -88 H56 Q66 -67 58 -46 Q42 -40 24 -46 Q33 -67 24 -88 Z" fill="shade(${cloth})"/><path d="M36 -88 Q46 -67 38 -43" ${seam}/><path d="M21 -88 H59" stroke="${wood}" stroke-width="2.8" stroke-linecap="round"/>
    <path d="M-26 -112 H30 Q43 -83 33 -52 Q6 -44 -23 -52 Q-13 -83 -26 -112 Z" fill="shade(${cloth})"/><path d="M-10 -112 Q4 -82 -7 -48 M14 -112 Q28 -82 17 -48" ${seam}/><path d="M-30 -112 H34" stroke="${wood}" stroke-width="3" stroke-linecap="round"/>
    <path d="${CROSS}" transform="translate(9 -83) scale(1.25)" fill="${c("#c8202e", 0.15)}"/>
    <path d="M-7 -126 H11 L8.4 -117 H-4.4 Z" fill="shade(${c(hull)})"/>`;
  const front = `<path d="M-66 -44 L-34 -39 Q-31 -24 -24 -20 H34 Q42 -20 45 -30 L70 -36 Q66 6 42 13 H-42 Q-62 12 -66 -44 Z" fill="shade(${c(hull)})"/>
    <path d="M-65 -34 Q-34 -26 -26 -13 H40 Q56 -14 67 -24" fill="none" stroke="${c(trim, 0.15)}" stroke-width="2.6"/><path d="M-62 -14 Q-20 2 60 -10 M-56 0 Q-14 12 52 2" fill="none" stroke="${c("#4a2a16")}" stroke-width="1" opacity="0.55"/>
    <path d="M-67 -46 L-33 -41 M-24 -21 H34 M45 -32 L71 -38" stroke="${c(trim, 0.15)}" stroke-width="3" stroke-linecap="round" fill="none"/>
    ${[-57, -46].map((x) => `<rect x="${x}" y="-27" width="6.4" height="7" rx="1.4" fill="${lit ? "#ffe08a" : c("#4a2a16")}"/>`).join("")}
    <text x="6" y="0.4" text-anchor="middle" font-size="9.4" font-weight="800" font-family="Georgia, serif" fill="${c("#fff1d0", 0.3)}">${name}</text>
    ${lamp(-66, -52)}${lit ? lamp(68, -45) : ""}`;
  return { back, front };
}
// The three of them on the pond, whose middle is 0, 0 (see pond() in newtab.js).
export function fleet(c, { way, lit, still }) {
  return `<g class="fleet">${[["nina", -58, -5], ["santa", 0, -6], ["pinta", 58, -4]]
    .map(([key, x, y], i) => {
      const { back, front } = ship(key, c, { way, lit });
      return `<g transform="translate(${x} ${y}) scale(${0.46 * SHIPS[key].size + 0.05})"><g class="${still ? "" : "riding"}" style="animation-delay:-${i * 1.3}s">${back}${front}<path d="M-60 11 q30 5 60 0 q30 -5 58 0" fill="none" stroke="${c("#c9ecfb")}" stroke-width="5" stroke-linecap="round" opacity="0.8"/></g></g>`;
    })
    .join("")}</g>`;
}

// The expedition's own banner, 30 × 21 from 0, 0: a green cross on white, and
// an F and a Y for the king and the queen who sent them.
const banner = (c) => {
  const letter = (x, t) => `<text x="${x}" y="13.6" text-anchor="middle" font-size="8.4" font-weight="800" font-family="Georgia, serif" fill="${c("#2f7a4a", 0.3)}">${t}</text><path d="M${x - 3} 5.6 l0.2 -3 l1.5 1.4 l1.3 -2 l1.3 2 l1.5 -1.4 l0.2 3 z" fill="${c("#e3b341", 0.3)}"/>`;
  return `<rect width="30" height="21" fill="shade(${c("#fffdf6", 0.3)})"/><path d="M13 1 h4 v7.4 h7 v4 h-7 v8 h-4 v-8 h-7 v-4 h7 z" fill="${c("#2f9e4a", 0.25)}"/>${letter(5, "F")}${letter(25.2, "Y")}`;
};
// It flies from the barn, in the barn's units.
export const barnBanner = (c) => `<g class="barn-flag"><path d="M60 -2 V-46" stroke="${c("#8a5433")}" stroke-width="2"/><circle cx="60" cy="-47" r="2.2" fill="${c("#e3b341", 0.4)}"/><g transform="translate(61 -45)"><g class="cloth">${banner(c)}</g></g></g>`;
// … and where he came ashore, its foot at x, y.
export const planted = ({ x, y, u, c }) => `<g class="planted" transform="translate(${n(x)} ${n(y)}) scale(${n(1.25 * u)})"><path d="M0 0 V-62" stroke="${c("#8a5433")}" stroke-width="2.6" stroke-linecap="round"/><circle cy="-63.4" r="2.6" fill="${c("#e3b341", 0.4)}"/><g transform="translate(1 -61) scale(1.2)"><g class="cloth">${banner(c)}</g></g><path d="M-9 1 q9 -8 18 0 z" fill="shade(${c("#8a5a3a")})"/></g>`;

// ---- the map -------------------------------------------------------------------------
// 210 × 142. Each place on the farm: what it is called on it, where, which
// field you get to it from, and how it is drawn, about 0, 0.
const INK = "#5b3216";
export const PLACES = {
  barn: { name: "Barn Harbor", x: 38, y: 40, field: 0, d: "M-9 7 V-3 L0 -10 L9 -3 V7 Z M-3 7 V0 H3 V7" },
  silo: { name: "Silo Point", x: 80, y: 27, field: 0, d: "M-4 8 V-5 Q0 -12 4 -5 V8 Z M-4 0 H4" },
  tree: { name: "Apple Isle", x: 168, y: 30, field: 0, d: "M0 9 V1 M-8 0 Q-11 -9 -2 -10 Q8 -12 9 -3 Q10 3 0 2 Q-6 4 -8 0 Z M-3 -4 h0.1 M4 -5 h0.1" },
  hay: { name: "The Haylands", x: 40, y: 76, field: 1, d: "M-9 5 V-5 H6 Q11 0 6 5 Z M-9 -5 Q-13 0 -9 5 M-2 -5 Q2 0 -2 5" },
  rock: { name: "Boulder Sound", x: 100, y: 64, field: 1, d: "M-9 6 Q-9 -6 0 -7 Q9 -6 10 6 Z M-3 -2 Q0 -4 3 -3" },
  tulips: { name: "Tulip Bay", x: 83, y: 100, field: 1, d: "M-4 8 V-1 M-7 -7 L-4 -4 L-1 -7 V-3 Q-4 1 -7 -3 Z M5 8 V1 M2 -5 L5 -2 L8 -5 V-1 Q5 3 2 -1 Z" },
  fence: { name: "Fence Reef", x: 170, y: 66, field: 1, d: "M-11 -3 H11 M-11 2 H11 M-8 -7 V6 M0 -7 V6 M8 -7 V6" },
  pond: { name: "Duck Sea", x: 134, y: 90, field: 1, d: "M-11 5 q3 -3 6 0 q3 3 6 0 q3 -3 6 0 q2 2 4 0 M-5 0 Q-7 -6 0 -5 Q0 -10 4 -10 Q7 -10 6 -6 Q6 0 0 1 Z" },
  scarecrow: { name: "Cape Crow", x: 172, y: 104, field: 2, d: "M0 9 V-3 M-8 -1 H8 M-3 -6 a3 3 0 1 0 6 0 a3 3 0 1 0 -6 0 M-6 -8 H6 M-3 -8 L-2 -12 H2 L3 -8" },
  mushrooms: { name: "Mushroom Cay", x: 42, y: 110, field: 2, d: "M-3 7 V1 H2 V7 M-8 1 Q-7 -8 0 -8 Q7 -8 7 1 Z M-3 -4 h0.1 M3 -3 h0.1" },
};
const PARCHMENT = "M7 5 Q40 1 74 6 T140 4 T204 7 Q208 30 204 52 T206 98 T203 136 Q170 141 132 136 T66 139 T6 135 Q2 108 6 84 T4 40 T7 5 Z";
function mapOf(charted, { fresh, done }) {
  const ink = `fill="none" stroke="${INK}" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round"`;
  const places = Object.entries(PLACES)
    .filter(([key]) => charted.has(key) || done)
    .map(([key, p]) => `<g class="place${key === fresh ? " fresh" : ""}" transform="translate(${p.x} ${p.y})"><path pathLength="1" d="${p.d}" ${ink}/><text y="17" text-anchor="middle">${p.name}</text></g>`)
    .join("");
  const extras = done
    ? `<g class="finished" transform="translate(126 37)"><path d="M0 -17 L3.4 -3.4 L17 0 L3.4 3.4 L0 17 L-3.4 3.4 L-17 0 L-3.4 -3.4 Z" fill="${INK}" fill-opacity="0.16" stroke="${INK}" stroke-width="1.2"/><path d="M0 -17 L3.4 -3.4 L0 0 Z M17 0 L3.4 3.4 L0 0 Z M0 17 L-3.4 3.4 L0 0 Z M-17 0 L-3.4 -3.4 L0 0 Z" fill="${INK}"/><text y="-19.4" text-anchor="middle">N</text></g>
       <g class="finished" transform="translate(112 124)" ${ink}><path d="M-20 3 q4 -9 8 0 M-9 3 q4 -9 8 0 M2 3 q3 -13 9 -10 q4 2 0 4 q-3 1 -3 6 M10 -5 h0.1 M-26 3 q2 -4 4 -5 l-4 -2"/></g>`
    : `<text class="unknown" x="105" y="72" text-anchor="middle" opacity="${(0.5 * (1 - charted.size / 4)).toFixed(2)}">terra incognita</text>`;
  return shaded(`<svg xmlns="${NS}" viewBox="0 0 210 142" width="100%" height="100%"><path d="${PARCHMENT}" fill="shade(#f3dcab)"/><path d="${PARCHMENT}" fill="none" stroke="#c39a5c" stroke-width="3" opacity="0.6" transform="translate(3 2) scale(0.972)"/>${places}${extras}</svg>`);
}

// ---- the stars -----------------------------------------------------------------------
// Points in a square from -1 to 1, and which of them are joined.
const STARS = [
  { name: "the Ship", at: [[-0.9, 0.35], [-0.6, 0.8], [0.6, 0.8], [0.95, 0.3], [0, 0.35], [0, -0.9], [0.62, 0.05], [-0.5, 0.05]], lines: "0-1-2-3-4-0 4-5-6-4 5-7-4" },
  { name: "the Anchor", at: [[0, -0.9], [0.2, -0.72], [0, -0.52], [-0.2, -0.72], [0, 0.85], [-0.42, -0.3], [0.42, -0.3], [-0.75, 0.3], [0.75, 0.3]], lines: "0-1-2-3-0 2-4 5-6 7-4-8" },
  { name: "the Cow", at: [[-0.9, -0.1], [-0.72, -0.45], [-0.4, -0.35], [0.6, -0.3], [0.95, 0.1], [0.6, 0.25], [0.62, 0.85], [-0.3, 0.25], [-0.32, 0.85], [-0.62, 0.05], [-0.86, -0.75], [-0.52, -0.75]], lines: "9-0-1-2-3-5-7-9 3-4 5-6 7-8 1-10 1-11" },
  { name: "the Fish", at: [[-0.95, 0], [-0.35, -0.42], [0.4, -0.18], [0.92, -0.5], [0.92, 0.45], [0.4, 0.15], [-0.35, 0.42]], lines: "0-1-2-3-4-5-6-0 2-5" },
  { name: "the Hat", at: [[-0.95, 0.4], [-0.45, 0.2], [-0.3, -0.5], [0.3, -0.5], [0.45, 0.2], [0.95, 0.4], [0, 0.62]], lines: "0-1-2-3-4-5-6-0 1-4" },
  { name: "the Pig", at: [[-0.9, 0.05], [-0.62, -0.35], [-0.42, -0.7], [-0.25, -0.35], [0.55, -0.38], [0.8, 0], [1, -0.25], [0.55, 0.35], [0.52, 0.75], [-0.35, 0.35], [-0.38, 0.75]], lines: "0-1-2-3-4-5-7-9-0 5-6 7-8 9-10" },
];

// ---- the voyage ------------------------------------------------------------------------
// All of it goes by t, the seconds since 10:12, so that a page opened in the
// middle of it is in the middle of it.

const SEA = { up: [0, 3.6], down: [68, 72.5] }; // the ocean comes, and goes
const STORM = [18, 23, 38, 43]; // gathers, breaks out, passes, over
const LAND = 44; // comes into sight
const MOORED = 59; // by the shore
const ASHORE = [60, 61.6]; // he jumps
const storm = (t) => between(t, STORM[0], STORM[1]) * (1 - between(t, STORM[2], STORM[3]));
// How far below its place the sea still is, 0 … 1.
const ebb = (t) => 1 - between(t, ...SEA.up) + between(t, ...SEA.down);
const SKY = 0.585; // where the horizon is, down the page

// The waves, furthest first: how far down the page, how high and long (px, at
// a page 800 high) and how fast they come towards the ships.
const WAVES = [
  { y: 0.6, high: 2.4, long: 130, speed: 14, colour: "#86c9e4" },
  { y: 0.665, high: 4.4, long: 190, speed: 24, colour: "#58acd3" },
  { y: 0.745, high: 7, long: 260, speed: 38, colour: "#3a90c0" },
  { y: 0.83, high: 9.5, long: 330, speed: 54, colour: "#2876a8" },
  { y: 0.92, high: 12, long: 420, speed: 76, colour: "#1c5f8f" },
];
const swell = (at) => (Math.sin(at) + 0.22 * Math.sin(2 * at + 0.8)) / 1.1;

// Where each ship is, across the page, at some moments: [t, x(w, u)]. row: the
// wave it is on. k: how big.
const shore = (w, u) => w - 150 * u;
// Where that is on the farm: by the pond, clear of the scarecrow.
const flagAt = () => innerWidth * 0.77 - 150 * unit();
const COURSES = {
  pinta: { row: 1, k: 0.74, at: [[3, (w, u) => -190 * u], [16, (w, u) => w * 0.36 + 210 * u], [38, (w, u) => w * 0.44 + 200 * u], [54, (w, u) => w * 0.5 + 60 * u], [MOORED, (w, u) => shore(w, u) - 420 * u]] },
  nina: { row: 2, k: 0.84, at: [[5, (w, u) => -170 * u], [18, (w, u) => w * 0.34 - 200 * u], [38, (w, u) => w * 0.4 - 190 * u], [54, (w, u) => w * 0.48 - 220 * u], [MOORED, (w, u) => shore(w, u) - 590 * u]] },
  santa: { row: 3, k: 1.08, at: [[4, (w, u) => -190 * u], [17, (w) => w * 0.36], [38, (w) => w * 0.43], [54, (w, u) => w * 0.52], [MOORED, (w, u) => shore(w, u) - 232 * u]] },
};
function along(at, t, w, u) {
  if (t <= at[0][0]) return at[0][1](w, u);
  for (let i = 1; i < at.length; i++) if (t < at[i][0]) return at[i - 1][1](w, u) + (at[i][1](w, u) - at[i - 1][1](w, u)) * smooth((t - at[i - 1][0]) / (at[i][0] - at[i - 1][0]));
  return at.at(-1)[1](w, u);
}
// The log: from the Canaries it took them 36 days.
const LOG = [[5, "Day 1. Fair winds."], [10, "Day 9. Still no land."], [15, "Day 21. Weeds. No land."], [20, "Day 30. A storm."], [26, "Day 32. The crew wants to go home."], [31.5, "Day 33. We sail on."], [37, "Day 34. We sail on."], [42.5, "Day 35. Birds!"], [47.5, "Day 36. LAND!"]];
const dayAt = (t) => LOG.findLast(([at]) => t >= at)?.[1] ?? null;

// ---- when ------------------------------------------------------------------------------

const KEPT = "tabstead.columbus"; // { year, charted: [keys], done }

// now(), timeZone: the clock the holidays go by (null when off). layer: the
// animals' layer. sky: the birds', under everything on the page. farm(): the
// animals. barn(): { door, spot (where he stands, on the nearest field), hay
// (what one can hide behind: { x }) }. horizon(x), grounds: [y(x)] of each
// field. seen(x, y): whether a point on the page has nothing over it. light(hex,
// keep): a colour in the light. dark(): whether there are stars, clear():
// whether you can see them. gale(): how windy it is, 0 … 1.
// flock(): birds cross the sky. bolt(): lightning. empty(): birds that sit
// somewhere are off. logo(): where the logo is. redraw(): draw the scene again.
// weather(): the storm has begun, or is over.
export function startColumbus({ now, timeZone, layer, sky, farm, barn, horizon, grounds, seen, light, dark, clear, gale, flock, bolt, empty, logo, redraw, weather, still }) {
  let was = "";
  let charted = new Set();
  let done = false; // all of the map
  let map = null; // its element
  let trip = null; // the voyage, while it is on
  let last = null;
  let cameTo = null; // the farm he has come out on for it
  let muster = null;
  let squall = false;
  const patterns = []; // the constellations there are
  const opened = performance.now();

  const today = () => columbusDay(now(), timeZone);
  const into = (p = today()) => (p ? p.seconds - VOYAGE_AT : null);
  const running = (t) => t !== null && t >= 0 && t < VOYAGE_SECONDS;

  // ---- the map ----

  function recall(year) {
    let kept = {};
    try {
      kept = JSON.parse(localStorage.getItem(KEPT)) || {};
    } catch {
      // nothing kept
    }
    charted = new Set(kept.year === year && Array.isArray(kept.charted) ? kept.charted.filter((key) => PLACES[key]) : []);
    done = kept.year === year && !!kept.done;
  }
  function showMap(fresh = null) {
    if (!map) {
      map = document.createElement("div");
      map.className = "sea-map";
      layer.append(map);
    }
    map.innerHTML = mapOf(charted, { fresh, done });
    map.dataset.charted = done ? "all" : charted.size;
    placeMap();
  }
  function placeMap() {
    if (!map) return;
    const box = logo();
    const wide = Math.min(236 * unit(), box.left - 34);
    map.hidden = wide < 110;
    map.style.width = `${n(wide)}px`;
    map.style.height = `${n(wide * (142 / 210))}px`;
  }
  // What stands for each place, in the drawing.
  const drawn = (key) => [...document.querySelectorAll(`#scene [data-chart="${key}"]`)].map((el) => el.getBoundingClientRect()).filter((b) => b.width);
  // Whether you could click it anywhere.
  const inSight = (key) => drawn(key).some((b) => [0.15, 0.4, 0.6, 0.85].some((fx) => [0.15, 0.5, 0.85].some((fy) => seen(b.x + b.width * fx, b.y + b.height * fy))));
  function chart(key, year) {
    if (charted.has(key)) return false;
    charted.add(key);
    done = done || Object.keys(PLACES).every((k) => charted.has(k) || !inSight(k));
    localStorage.setItem(KEPT, JSON.stringify({ year, charted: [...charted], done }));
    showMap(key);
    return true;
  }
  const AT_EASE = ["walk", "graze", "nap", "look", "stand"];
  const free = (a) => !a.job && !a.slot && AT_EASE.includes(a.state);
  const going = new Map(); // place → who is on the way there
  function explore(key, box) {
    const f = farm();
    const { year } = today();
    if (still || !f) return void chart(key, year);
    if (going.has(key)) return;
    const { field, name } = PLACES[key];
    const mid = box.x + box.width / 2;
    const a = f.animals.filter((b) => free(b) && b.grown > 0.8).sort((p, q) => Math.abs(p.x - mid) + Math.abs(p.plane - field) * 150 - Math.abs(q.x - mid) - Math.abs(q.plane - field) * 150)[0];
    if (!a) return;
    // Beside it, where there is room, and a little way off.
    const off = box.width / 2 + 44;
    const side = mid - off < 34 ? 1 : mid + off > innerWidth - 34 ? -1 : Math.sign(a.x - mid) || 1;
    const finish = () => {
      if (going.get(key) !== a) return;
      going.delete(key);
      f.release(a, "look", 2);
    };
    const there = () =>
      f.pose(a, "spy", 1.7, () => {
        if (!today()) return finish();
        const whole = done;
        chart(key, year);
        f.say(a, `${name}!`);
        if (done && !whole) setTimeout(() => f.cheer(["the map is finished!", "hooray!", "we did it!"]), 1100);
        f.pose(a, "posted", 1.2, finish);
      });
    if (f.employ(a, { x: clamp(mid + side * off, 30, innerWidth - 30), plane: field, face: -side, speed: 150, there, lost: () => going.delete(key) })) going.set(key, a);
  }

  // ---- the stars ----

  // Near x, y, with none of it behind the page's boxes, if there is room.
  function inTheOpen(x, y) {
    const [rx, above, below] = [68 * unit(), 58 * unit(), 84 * unit()]; // its name is below it
    const within = (px, py) => [clamp(px, rx + 8, innerWidth - rx - 8), clamp(py, above + 8, horizon(px) - below)];
    const boxes = [...document.querySelectorAll(".sea-map, #logo, #bar, #panel, #weather .board, #grid .card, .empty-grid")].map((el) => el.getBoundingClientRect()).filter((b) => b.width);
    const open = ([px, py]) => boxes.every((b) => px + rx < b.left || px - rx > b.right || py + below < b.top || py - above > b.bottom);
    for (let off = 0; off < 260; off += 14)
      for (let i = 0; i < (off ? 12 : 1); i++) {
        const at = within(x + off * Math.cos((i * Math.PI) / 6), y + off * Math.sin((i * Math.PI) / 6));
        if (open(at)) return at;
      }
    return within(x, y);
  }
  function constellation(x, y) {
    if (!clear()) {
      const a = farm()?.animals.find(free);
      return void (a && farm().say(a, "too cloudy to steer by."));
    }
    const next = STARS.filter((s) => !patterns.some((p) => p.name === s.name));
    if (patterns.length >= STARS.length - 1) {
      const old = patterns.shift();
      old.el.classList.add("setting");
      setTimeout(() => old.el.remove(), 1600);
    }
    const it = pick(next);
    const r = 62 * unit();
    const el = document.createElementNS(NS, "svg");
    el.setAttribute("class", "constellation");
    const at = it.at.map(([px, py]) => [x + px * r, y + py * r * 0.8]);
    const lines = it.lines
      .split(" ")
      .map((path, i) => `<path pathLength="1" style="--late:${(i * 0.35).toFixed(2)}s" d="M${path.split("-").map((k) => at[k].map(n).join(" ")).join(" L")}"/>`)
      .join("");
    el.innerHTML = `${lines}${at.map(([px, py]) => `<circle cx="${n(px)}" cy="${n(py)}" r="${n(rand(1.9, 3.1) * unit())}"/>`).join("")}<text x="${n(x)}" y="${n(y + r * 0.8 + 24 * unit())}" text-anchor="middle" font-size="${n(12.5 * unit())}">${it.name}</text>`;
    sky.append(el);
    patterns.push({ name: it.name, el });
    farm()?.admire(3);
  }

  // ---- a click ----

  document.addEventListener("click", (e) => {
    const p = today();
    if (!p || trip || e.target.closest?.("#bar, #panel, #weather, #logo, .card, footer, .animal, button, a, input, select")) return;
    const [x, y] = [e.clientX, e.clientY];
    // The smallest thing there.
    const hit = Object.keys(PLACES)
      .flatMap((key) => drawn(key).map((b) => ({ key, b })))
      .filter(({ b }) => x > b.left - 8 && x < b.right + 8 && y > b.top - 8 && y < b.bottom + 8)
      .sort((p, q) => p.b.width * p.b.height - q.b.width * q.b.height)[0];
    if (hit) return void (charted.has(hit.key) || explore(hit.key, hit.b));
    if (dark() && y < horizon(x) - 20) constellation(...inTheOpen(x, y));
  });

  // ---- who sails with him? ----

  function call() {
    const f = farm();
    const t = into();
    if (t === null || !f || still || muster || (t > -75 && t < VOYAGE_SECONDS + 12)) return false;
    const { door, spot, hay } = barn();
    const me = { f, crew: [], shy: null };
    const timers = [];
    const later = (seconds, what) => timers.push(setTimeout(() => muster === me && what(), seconds * 1000));
    // One in the middle of a hop can't be asked; it is asked again once it is down.
    const ask = (seconds, go) => later(seconds, () => me.off || go() || ask(0.2, go));
    me.end = () => {
      if (muster !== me) return;
      muster = null;
      timers.forEach(clearTimeout);
      clearInterval(watch);
      for (const a of [...me.crew, me.shy]) if (a) f.release(a);
      if (farm() === f) f.captainOver();
    };
    const watch = setInterval(() => (farm() !== f || !f.rancher || !today()) && me.end(), 200);
    const place = (i) => spot + (88 + i * 58) * Math.max(0.8, unit());
    const line = (a, i, words) => f.employ(a, { x: Math.min(innerWidth - 34, place(i)), plane: 2, face: -1, speed: 165, there: () => f.pose(a, "aye", 40) && f.say(a, words) });
    const AYES = ["aye!", "aye aye!", "aye, captain!", "to the end of the world!"];
    muster = me;
    const begun = () => {
      const ready = f.animals.filter((a) => free(a) && a.grown > 0.8).sort((a, b) => Math.abs(a.x - spot) - Math.abs(b.x - spot));
      if (ready.length > 2) me.shy = ready.reduce((a, b) => (Math.abs(b.x - hay.x) < Math.abs(a.x - hay.x) ? b : a));
      me.crew = ready.filter((a) => a !== me.shy).slice(0, Math.min(4, Math.floor((innerWidth - spot - 60) / 60)));
      f.captain("scan", 2.6);
      later(1, () => f.captain(null, 0, "there is an ocean out there."));
      later(2.7, () => f.captain("point", 2.4, "who sails with me?"));
      if (me.shy) ask(3.4, () => f.employ(me.shy, { x: hay.x, plane: 1, face: 1, speed: 190, there: () => f.pose(me.shy, "cower", 60) }));
      me.crew.forEach((a, i) => ask(3.8 + i * 0.7, () => line(a, i, AYES[i % AYES.length])));
      const all = 11;
      if (me.shy) {
        later(all, () => f.captain("point", 2.2, "…and you, behind the hay?", Math.sign(hay.x - spot)));
        later(all + 2, () => f.say(me.shy, "…me?"));
        later(all + 3.8, () => f.captain(null, 0, "I need a brave one."));
        ask(all + 5.6, () => line(me.shy, me.crew.length, "AYE!"));
      }
      const end = me.shy ? all + 10.5 : all;
      let waits = 0;
      ask(end, () => {
        if (me.shy?.job && me.shy.state !== "aye" && ++waits < 40) return false; // not without the brave one
        me.off = true;
        f.captain("scan", 2.6, "westward!", 1);
        for (const a of [...me.crew, me.shy]) f.release(a);
        f.cheer(["westward!", "hooray!", "land ho!", "♪ heave, ho ♪"]);
        later(3, me.end);
        return true;
      });
    };
    if (!f.startSail(door, { at: spot, barrel: true, begun })) {
      me.end();
      return false;
    }
    return true;
  }

  // ---- the voyage ----

  // One of the crew, or the captain, in the units of its ship: its feet at x, y.
  function hand({ kind, skin, captain }, x, y, scale) {
    const el = document.createElement("div");
    el.className = captain ? "animal rancher captaining hand" : `animal ${kind} hand`;
    const [w, h] = captain ? [48, 64] : [64, 56];
    el.style.cssText = `--scale:${scale}; left:${n(x - (w * scale) / 2)}px; top:${n(y - h * scale)}px`;
    el.dataset.state = captain ? "captain" : "look";
    el.dataset.dir = "right";
    el.innerHTML = captain ? drawRancher() : draw(kind, skin);
    return el;
  }
  // Its words are not on the ship, which rolls and is in the dark of the storm,
  // but over everything there. sail() keeps them above its head.
  function say(el, words) {
    if (!trip || !el) return;
    const inView = (one) => {
      const b = one.getBoundingClientRect();
      return seen(b.x + b.width / 2, b.y + b.height / 2);
    };
    // Behind one of the cards: someone else you can see says it, or nobody.
    if (!inView(el)) el = el === trip.captain ? null : everyone().find((one) => inView(one) && !(performance.now() - one.spoke < 1800));
    if (!el) return;
    el.spoke = performance.now();
    let bubble = trip.calls.get(el);
    if (!bubble) {
      bubble = document.createElement("span");
      bubble.className = "says";
      trip.calls.box.append(bubble);
      trip.calls.set(el, bubble);
    }
    // Not on one of the cards: below it then.
    const head = el.getBoundingClientRect();
    const over = head.y - 6 - (el.dataset.lift || 0) * 19;
    bubble.under = [-30, 0, 30].some((dx) => !seen(head.x + head.width / 2 + dx, over));
    bubble.textContent = words;
    bubble.classList.toggle("slow", words.length > 12);
    bubble.classList.remove("show");
    void bubble.offsetWidth;
    bubble.classList.add("show");
  }

  function embark() {
    const u = unit();
    const c = light;
    const el = document.createElement("div");
    el.className = "voyage";
    const me = { el, u, w: innerWidth, h: innerHeight, waves: [], ships: {}, calls: new Map(), day: null, manned: 0 };
    const f = farm();
    const herd = (f?.animals ?? []).filter((a) => a.grown > 0.8).sort((a, b) => !!a.perch - !!b.perch).slice(0, 8);
    me.manned = herd.length;
    const svg = (cls, inner) => {
      const s = document.createElementNS(NS, "svg");
      s.setAttribute("class", cls);
      s.innerHTML = shaded(inner);
      return s;
    };
    // With cards down to where he stands, his ship is on the nearest wave.
    const cards = Math.max(0, ...[...document.querySelectorAll("#grid .card")].map((b) => b.getBoundingClientRect().bottom));
    const front = cards > me.h * WAVES[3].y - 115 * u ? 4 : 3;
    WAVES.forEach((wave, i) => {
      const [long, high] = [wave.long * u, wave.high * u];
      const wide = me.w + 2 * long;
      let d = "";
      for (let x = 0; x <= wide; x += 10) d += `${d ? " L" : "M"}${n(x)} ${n(-high * swell((x / long) * 2 * Math.PI))}`;
      const s = svg("wave", `<path d="${d} V${n(me.h * 1.4)} H0 Z" fill="shade(${c(wave.colour)})"/><path d="${d}" fill="none" stroke="${c("#eafaff", 0.2)}" stroke-width="${n((1.4 + i * 0.7) * u)}" opacity="${0.45 + i * 0.09}"/><path d="${d}" transform="translate(${n(long * 0.4)} ${n((12 + i * 7) * u)})" fill="none" stroke="${c("#bfe6f7")}" stroke-width="${n((1.6 + i * 0.6) * u)}" stroke-linecap="round" stroke-dasharray="${n(long * 0.22)} ${n(long * 0.5)} ${n(long * 0.1)} ${n(long * 0.18)}" opacity="0.4"/>`);
      el.append(s);
      me.waves.push({ ...wave, el: s, long, high });
      // Land, behind the waves nearest to you.
      if (i === 2) {
        me.land = svg("land", `<path d="M-250 40 Q-196 4 -120 -10 Q-60 -52 24 -56 Q110 -60 190 -26 L190 60 H-250 Z" fill="shade(${c("#f3d9a0")})"/><path d="M-96 -14 Q-50 -58 24 -62 Q110 -66 190 -34 L190 -8 Q90 -30 10 -22 Q-60 -14 -96 -14 Z" fill="shade(${c("#5fae4a")})"/>
          ${[[-22, -46, 1.05, -7], [44, -60, 1.3, 6], [104, -56, 0.9, 11]].map(([x, y, k, lean]) => `<g transform="translate(${x} ${y}) rotate(${lean}) scale(${k})"><path d="M-3 0 Q2 -34 -1 -70 H4 Q8 -34 5 0 Z" fill="shade(${c("#a9713a")})"/>${[-168, -138, -100, -62, -28, 8].map((a) => `<path transform="translate(1.5 -70) rotate(${a})" d="M0 0 Q18 -13 42 5 Q20 -2 0 5 Z" fill="shade(${c("#3f9a42")})"/>`).join("")}<circle cx="0" cy="-66" r="3.4" fill="shade(${c("#7d4e24")})"/><circle cx="5.4" cy="-65" r="3.2" fill="shade(${c("#7d4e24")})"/></g>`).join("")}
          <g class="staked">${planted({ x: -58, y: -30, u: 0.85, c })}</g>`);
        el.append(me.land);
      }
      for (const [key, course] of Object.entries(COURSES)) {
        if ((key === "santa" ? front : course.row) !== i) continue;
        const box = document.createElement("div");
        box.className = "ship";
        const look = ship(key, c, { way: 1, lit: false });
        const aboard = [];
        box.append(svg("rig", look.back));
        const crew = { santa: [0, 3, 6], pinta: [1, 4, 7], nina: [2, 5] }[key].map((k) => herd[k]).filter(Boolean);
        crew.forEach((a, k) => {
          // One of the Pinta's is up in the crow's nest.
          const nest = key === "pinta" && k === 0;
          const it = nest ? hand(a, 2, -118, 0.42) : hand(a, [-10, 18, 47][nest ? 0 : key === "pinta" ? k - 1 : k], k === 2 && key !== "pinta" ? -26 : -11, 0.58);
          if (nest) (it.dataset.state = "spy"), it.classList.add("lookout");
          it.dataset.lift = nest ? 0 : k % 2; // so that they don't talk over each other
          aboard.push(it);
          box.append(it);
        });
        if (key === "santa") {
          me.captain = hand({ captain: true }, -48, -34, 0.72);
          box.append(me.captain);
        }
        box.append(svg("hull", look.front));
        box.style.setProperty("--k", (course.k * u).toFixed(3));
        el.append(box);
        me.ships[key] = { ...course, row: i, el: box, crew: aboard };
      }
    });
    me.gloom = document.createElement("div");
    me.gloom.className = "gloom";
    me.log = document.createElement("div");
    me.log.className = "log";
    me.log.hidden = true;
    el.append(me.gloom, me.log);
    me.squall = document.createElement("div");
    me.squall.className = "squall";
    sky.append(me.squall);
    me.calls.box = document.createElement("div");
    me.calls.box.className = "calls";
    layer.append(el, me.calls.box);
    document.documentElement.classList.add("at-sea");
    trip = me;
    empty();
    requestAnimationFrame(sail);
    redraw(); // the ships have left the pond
  }
  function disembark() {
    if (!trip) return;
    trip.el.remove();
    trip.calls.box.remove();
    trip.squall.remove();
    trip = null;
    document.documentElement.classList.remove("at-sea");
    for (const el of layer.querySelectorAll(".dry")) el.classList.remove("dry");
    if (squall) (squall = false), weather();
  }

  // Everything where it is at t.
  function sail() {
    const me = trip;
    if (!me) return;
    const t = into();
    if (!running(t)) return;
    if (me.w !== innerWidth || me.h !== innerHeight) {
      disembark();
      return embark();
    }
    const { u, w, h } = me;
    const wild = storm(t);
    const rough = 0.8 + 0.5 * gale() + 1.5 * wild;
    const under = ebb(t) * (h * (1 - SKY) + 190 * u);
    const phase = (wave, x) => ((x + wave.speed * u * t) / wave.long) * 2 * Math.PI;
    const top = (row, x) => me.waves[row].y * h + under - me.waves[row].high * rough * swell(phase(me.waves[row], x));
    for (const wave of me.waves) {
      const shift = -wave.long + ((((-wave.speed * u * t) % wave.long) + wave.long) % wave.long) - 0;
      wave.el.style.transform = `translate(${n(shift)}px, ${n(wave.y * h + under)}px) scale(1, ${rough.toFixed(3)})`;
    }
    for (const it of Object.values(me.ships)) {
      const x = along(it.at, t, w, u);
      const half = 46 * it.k * u;
      const [a, b] = [top(it.row, x - half), top(it.row, x + half)];
      const pitch = clamp((Math.atan2(b - a, 2 * half) * 180) / Math.PI, -20, 20) * 0.95 + Math.sin(t * 1.3 + it.row) * (1 + 3 * wild);
      it.el.style.transform = `translate(${n(x)}px, ${n((a + b) / 2 + 3 * u)}px) rotate(${pitch.toFixed(2)}deg) scale(${(it.k * u).toFixed(3)})`;
      it.x = x;
      it.y = (a + b) / 2;
    }
    const near = between(t, LAND, 56);
    const lx = shore(w, u) + (1 - near) * 420 * u;
    const ly = me.waves[2].y * h + under + 34 * u;
    me.land.style.transform = `translate(${n(lx)}px, ${n(ly)}px) scale(${(u * 1.02).toFixed(3)})`;
    // Ashore in one jump.
    const jump = clamp((t - ASHORE[0]) / (ASHORE[1] - ASHORE[0]), 0, 1);
    if (jump > 0) {
      if (me.captain.parentNode !== me.el) {
        me.captain.style.left = me.captain.style.top = "0";
        me.captain.style.setProperty("--scale", (0.86 * u).toFixed(3));
        me.captain.classList.add("ashore");
        me.land.after(me.captain);
      }
      const santa = me.ships.santa;
      const from = [santa.x - 48 * santa.k * u, santa.y - 34 * santa.k * u];
      const to = [lx - 88 * u, ly - 18 * u];
      const cx = from[0] + (to[0] - from[0]) * jump;
      const cy = from[1] + (to[1] - from[1]) * jump - Math.sin(jump * Math.PI) * 90 * u;
      me.captain.style.transform = `translate(${n(cx - 24 * 0.86 * u)}px, ${n(cy - 64 * 0.86 * u)}px)`;
    }
    me.el.classList.toggle("claimed", t > ASHORE[1] + 0.6);
    me.gloom.style.opacity = (0.36 * wild).toFixed(3);
    me.squall.style.opacity = wild.toFixed(3);
    for (const [el, bubble] of me.calls) {
      const b = el.getBoundingClientRect();
      const half = bubble.offsetWidth / 2 + 8;
      bubble.style.left = `${n(clamp(b.x + b.width / 2, half, w - half))}px`;
      bubble.style.top = `${n(bubble.under ? b.bottom + 2 : b.y - 14 - (el.dataset.lift || 0) * 19)}px`;
    }
    const day = t < SEA.down[0] ? dayAt(t) : null;
    if (day !== me.day) {
      me.day = day;
      me.log.hidden = !day;
      if (day) me.log.textContent = day;
    }
    requestAnimationFrame(sail);
  }

  const crew = (key, k = 0) => trip?.ships[key].crew[k] ?? trip?.ships[key].crew[0];
  const everyone = () => Object.values(trip?.ships ?? {}).flatMap((s) => s.crew);
  const captain = (state, words) => {
    if (!trip) return;
    if (state) trip.captain.dataset.state = state;
    if (words) say(trip.captain, words);
  };
  const cheer = (words) =>
    everyone().forEach((el) =>
      setTimeout(() => {
        el.classList.remove("hop");
        void el.offsetWidth;
        el.classList.add("hop");
        say(el, pick(words));
      }, rand(0, 700))
    );
  // What happens at a moment of its own.
  const CUES = [
    [-13, (f) => f?.captain("point", 2.6, "all hands on deck!")],
    [-11.6, (f) => f?.animals.forEach((a) => free(a) && setTimeout(() => f.act(a, "aye", 3) && Math.random() < 0.6 && f.say(a, pick(["aye!", "aye aye!", "aye, captain!"])), rand(0, 900)))],
    [-6, (f) => f?.captain("scan", 3, "westward, into the unknown!")],
    [-1.6, (f) => (f?.captain("point", 4, "set sail!"), f?.cheer(["hooray!", "ahoy!", "bon voyage!"]))],
    [7, () => captain("scan", "steady as she goes!")],
    [11, () => say(crew("nina"), "♪ heave, ho ♪")],
    [13, () => say(crew("santa", 1), "ahoy!")],
    [16.6, () => captain("captain", "weather ahead!")],
    [22.4, () => bolt()],
    [24.4, () => say(crew("nina"), "turn back!")],
    [25.6, () => say(crew("santa"), "I want my barn!")],
    [27, () => (bolt(), say(crew("pinta", 1), "there's nothing out here!"))],
    [29, () => say(crew("santa", 1), "home! home!")],
    [31, () => captain("point", "three more days!")],
    [33.6, () => bolt()],
    [34.8, () => captain(null, "sail on!")],
    [36.6, () => say(crew("santa"), "…aye, captain.")],
    [40, () => captain("scan")],
    [42, () => flock()],
    [43, () => say(crew("nina"), "birds!")],
    [47.4, () => say(crew("pinta"), "TIERRA!")],
    [49, () => (captain("point", "land!"), cheer(["land!", "LAND!", "hooray!", "we made it!"]))],
    [ASHORE[0], () => captain("captain")],
    [ASHORE[1] + 0.8, () => captain("point", "a new world!")],
    [ASHORE[1] + 1.6, () => cheer(["hooray!", "yay!", "long live the captain!", "♪"])],
    [SEA.down[0] - 1, (f) => f?.captainAt(flagAt() - 36 * unit())],
    [SEA.down[1] + 0.8, (f) => (f?.captain("captain", 6, "what a voyage!"), f?.cheer(["again!", "hooray!", "home!", "land ho!"]))],
    [VOYAGE_SECONDS + 3, (f) => f?.captainOver()],
  ];

  function tick() {
    const p = today();
    const key = p ? `${p.year}` : "";
    layer.classList.toggle("columbus-time", !!p);
    if (key !== was) {
      was = key;
      muster?.end();
      disembark();
      last = null;
      cameTo = null;
      going.clear();
      for (const { el } of patterns.splice(0)) el.remove();
      if (p) {
        recall(p.year);
        showMap();
      } else {
        map?.remove();
        map = null;
        farm()?.captainOver();
      }
      redraw();
    }
    if (!p) return;
    placeMap();
    if (patterns.length && !dark()) for (const { el } of patterns.splice(0)) el.remove();
    if (still) return;
    const t = into(p);
    if (document.hidden || !barn()) return void (last = null);
    const f = farm();
    if (f && cameTo !== f && t > -24 && t < 58 && f.startSail(barn().door, { at: barn().spot })) cameTo = f;
    // Opened in the middle of it, the animals may not have been here yet.
    const hands = Math.min(8, f?.animals.filter((a) => a.grown > 0.8).length ?? 0);
    if (trip && trip.manned < hands && into(p) < 58 && performance.now() - opened < 5000) disembark();
    if (running(t) && !trip) embark();
    else if (!running(t) && trip) {
      disembark();
      redraw();
    }
    if (trip) {
      for (const a of f?.animals ?? []) a.el.classList.toggle("dry", !!a.perch);
      const wet = storm(t) > 0.4;
      if (wet !== squall) (squall = wet), weather();
      const landed = t > SEA.down[0] - 2;
      if (landed !== !!trip.landed) (trip.landed = landed), redraw();
      if (t > SEA.down[0]) document.documentElement.classList.remove("at-sea");
    }
    const from = last;
    last = t;
    if (from === null || t < from || t - from > 3) return;
    for (const [at, what] of CUES) if (at > from && at <= t) what(f);
  }

  queueMicrotask(tick); // once the page has what this returns, to draw from
  setInterval(tick, 200);
  addEventListener("resize", placeMap);
  return {
    get now() {
      return today();
    },
    // For the scene: { fleet: whether the ships are on the pond, landed: where
    // the banner stands since he came ashore, or null }, or null on any other day.
    get state() {
      const p = today();
      if (!p) return null;
      const t = into(p);
      return { fleet: still || !running(t) || !trip, landed: !still && t > SEA.down[0] - 2 ? flagAt() : null };
    },
    // Seconds into the voyage, below 0 before it.
    get into() {
      return into();
    },
    get trip() {
      return trip;
    },
    // Whether it is the storm's weather, not the real one.
    get squall() {
      return squall;
    },
    get charted() {
      return { places: [...charted], done };
    },
    get muster() {
      return muster;
    },
    // Double-clicking the barn.
    call,
  };
}
