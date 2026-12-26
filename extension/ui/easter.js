// Easter on the farm (docs/holidays.md).
//
// On the Saturday, as the sun gets low, a rabbit comes and hides eggs, three
// at a time (rabbit.js). All of the Sunday there are a dozen painted ones
// about, in other places and other colours every year (eggPlaces() in
// lib/holidays.js), each somewhere there is seeing it: a click cracks one,
// and the chick follows an animal about until all are found and their mother
// comes for them (chicks.js). The animals wear bunny ears and bonnets, there
// are daffodils in the grass, and at a time that reads like the date they
// roll eggs down the hills (roll() in animals.js).

import { easterDay, eggPlaces, EGGS, RABBIT_EVERY, RABBIT_VISITS, rabbitComes, rollAt, rollWinner } from "../lib/holidays.js";
import { SPECIES_NAMES } from "./animals.js";
import { createChicks } from "./chicks.js";
import { tally } from "./fools.js";
import { createRabbit } from "./rabbit.js";
import { shaded } from "./shade.js";

const n = (v) => v.toFixed(1);

// ---- the eggs ---------------------------------------------------------------------

const SHAPE = "M0,0 c-5.2,0 -7.8,-4 -7.8,-8.8 c0,-6 3.8,-12.2 7.8,-12.2 c4,0 7.8,6.2 7.8,12.2 c0,4.8 -2.6,8.8 -7.8,8.8 z";
// [the egg, the pattern, the dots]
const PAINTS = [
  ["#ff8fbc", "#fffaf0", "#ffe27a"],
  ["#6fbdf0", "#ffe27a", "#fffaf0"],
  ["#ffd54a", "#ff6f9f", "#7a5cd0"],
  ["#b48cf0", "#fffaf0", "#ffd54a"],
  ["#7fd08a", "#ffe98a", "#ff7fa8"],
  ["#ff9560", "#fffaf0", "#6b3fa0"],
  ["#62cfc8", "#ff8fbc", "#fffaf0"],
  ["#f26d6d", "#ffe27a", "#fffaf0"],
];
const PATTERNS = [
  // zigzag
  (m, d) => `<path d="M-9,-9 l3,3.4 l3,-3.4 l3,3.4 l3,-3.4 l3,3.4 l3,-3.4" fill="none" stroke="${m}" stroke-width="2.2" stroke-linejoin="round"/>${[-5, 0, 5].map((x) => `<circle cx="${x}" cy="-14" r="1.2" fill="${d}"/><circle cx="${x * 0.8}" cy="-2.6" r="1.1" fill="${d}"/>`).join("")}`,
  // stripes
  (m, d) => `<path d="M-9,-14.4 q9,3.2 18,0 M-9,-5.4 q9,3.2 18,0" fill="none" stroke="${m}" stroke-width="2.4"/><path d="M-9,-9.8 q9,3.2 18,0" fill="none" stroke="${d}" stroke-width="1.7"/>`,
  // spots
  (m, d) => [[-3.6, -13.6, 1.9], [2.8, -16, 1.5], [3.8, -9.6, 2.1], [-3.4, -6.4, 2.2], [2.4, -3, 1.6]].map(([x, y, r], i) => `<circle cx="${x}" cy="${y}" r="${r}" fill="${i % 2 ? d : m}"/>`).join(""),
  // waves
  (m, d) => `<path d="M-9,-11.4 q2.2,-3.6 4.5,0 t4.5,0 t4.5,0 t4.5,0 M-9,-5 q2.2,-3.6 4.5,0 t4.5,0 t4.5,0 t4.5,0" fill="none" stroke="${m}" stroke-width="1.9"/><path d="M-9,-16.4 h18" stroke="${d}" stroke-width="1.7"/>`,
  // a flower
  (m, d) => `<g fill="${m}">${[0, 72, 144, 216, 288].map((a) => `<circle cx="${n(Math.sin((a * Math.PI) / 180) * 2.9)}" cy="${n(-9.6 - Math.cos((a * Math.PI) / 180) * 2.9)}" r="2"/>`).join("")}</g><circle cx="0" cy="-9.6" r="1.7" fill="${d}"/><path d="M-9,-3.4 h18 M-9,-16.6 h18" stroke="${d}" stroke-width="1.3"/>`,
  // slanting bands
  (m, d) => `<path d="M-10,-6 L6,-22 M-9,3 L10,-15" stroke="${m}" stroke-width="2.6"/><path d="M-10,-1.4 L9,-19.6" stroke="${d}" stroke-width="1.4"/>`,
];
const paint = (i, year) => ({ colours: PAINTS[(i * 3 + year * 5) % PAINTS.length], pattern: PATTERNS[(i * 5 + year + Math.floor(i / 6)) % PATTERNS.length] });

// The i-th egg of a year, its foot at 0, 0, about 16 wide and 21 high.
export function egg(i, year, c) {
  const { colours, pattern } = paint(i, year);
  const [main, mark, dot] = colours.map((hex) => c(hex, 0.35));
  return `<clipPath id="eggshape"><path d="${SHAPE}"/></clipPath><path d="${SHAPE}" fill="shade(${main})" stroke="${c("#4a2238")}" stroke-opacity="0.55" stroke-width="0.9"/><g clip-path="url(#eggshape)">${pattern(mark, dot)}<ellipse cx="-3" cy="-14.6" rx="1.7" ry="3.2" transform="rotate(22 -3 -14.6)" fill="#fff" opacity="0.45"/></g>`;
}
// What is left of it once the chick is out.
function shell(i, year, c) {
  const { colours } = paint(i, year);
  const main = c(colours[0], 0.35);
  const line = `stroke="${c("#4a2238")}" stroke-opacity="0.55" stroke-width="0.8" stroke-linejoin="round"`;
  return `<path d="M-7.6,-8 l2.6,2.4 l2.5,-2.8 l2.5,2.8 l2.5,-2.8 l2.5,2.8 l2.6,-2.4 c0.4,5 -2.6,8 -7.6,8 c-5,0 -8,-3 -7.6,-8 z" fill="shade(${main})" ${line}/>
    <g transform="translate(13 0) rotate(152)"><path d="M-6.4,0 l2.2,-2 l2.1,2.2 l2.1,-2.2 l2.1,2.2 l2.1,-2.2 l2.2,2 c-0.4,4.6 -2.8,8.4 -6.4,8.4 c-3.6,0 -6,-3.8 -6.4,-8.4 z" transform="translate(0 -1)" fill="shade(${main})" ${line}/></g>`;
}
// One in its place, for the scene. laid: { key, i, year, state, since }. spot:
// { x, y, k (its size), tilt }.
export function eggInPlace({ key, i, year, state, since }, { x, y, k, tilt = 0 }, c) {
  if (state === "shell") return `<g transform="translate(${n(x)} ${n(y)}) scale(${k.toFixed(2)})">${shell(i, year, c)}</g>`;
  const crack = state === "cracking" ? `<path d="M-7.6,-9 l3,2.4 l2.5,-3 l2.5,3 l2.5,-3 l2.6,3 l2.2,-2.4" fill="none" stroke="${c("#4a2238")}" stroke-width="1.1" stroke-linejoin="round" class="crack" style="animation-delay:-${since.toFixed(2)}s"/>` : "";
  return `<g data-egg="${key}" transform="translate(${n(x)} ${n(y)}) rotate(${tilt}) scale(${k.toFixed(2)})"><g class="egg ${state}" style="animation-delay:-${(since || 0).toFixed(2)}s">${egg(i, year, c)}${crack}</g></g>`;
}

// ---- the daffodils ------------------------------------------------------------------

const CLUMPS = (() => {
  let seed = 328;
  const next = () => ((seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 4294967296);
  const out = [];
  for (const [field, clumps] of [[0, 9], [1, 11], [2, 13]]) {
    for (let i = 0; i < clumps; i++) {
      const x = (i + 0.15 + next() * 0.7) / clumps;
      const d = next();
      const many = 2 + Math.floor(next() * 3);
      for (let j = 0; j < many; j++) out.push({ field, x, dx: (j - (many - 1) / 2) * 11 + next() * 4, d, dy: next() * 8, size: 0.85 + next() * 0.4, turn: next() * 20 - 10, pale: next() < 0.3 });
    }
  }
  return out.sort((a, b) => a.dy - b.dy);
})();
const PETALS = [0, 60, 120, 180, 240, 300].map((a) => `<path d="M0,0 q-3,-3 0,-7.4 q3,4.4 0,7.4 z" transform="rotate(${a})"/>`).join("");

// Those on one field. top(x): its crest; deep(x): how far down it shows.
// skip(x, y): somewhere they can't grow (the pond).
export function daffodils({ field, w, top, deep, u, c, skip = () => false }) {
  return `<g class="daffodils">${CLUMPS.filter((p) => p.field === field)
    .map((p) => {
      const x = p.x * w + p.dx * u;
      const y = top(x) + (field === 2 ? [20, 50, 76][Math.floor(p.d * 3)] : 20 * u + p.d * Math.max(0, deep(x) - 34 * u)) + p.dy * u * 0.7;
      if (skip(x, y)) return "";
      return `<g transform="translate(${n(x)} ${n(y)}) rotate(${n(p.turn)}) scale(${(p.size * u * [0.7, 0.9, 1.05][field]).toFixed(2)})"><path d="M0,0 V-15 M-1,0 q-4,-5 -4.4,-12 M1,0 q3.6,-4 4,-10" fill="none" stroke="${c("#3f8a35")}" stroke-width="1.7" stroke-linecap="round"/>
        <g transform="translate(0 -17)"><g fill="${c(p.pale ? "#fff3b8" : "#ffdc3e", 0.25)}">${PETALS}</g><circle r="2.7" fill="${c("#ff9a2e", 0.25)}"/><circle r="1.3" fill="${c("#e0701a", 0.2)}"/></g></g>`;
    })
    .join("")}</g>`;
}

// ---- when -------------------------------------------------------------------------

export const KEPT = "tabstead.easter"; // { year, found: [keys], done: all of them } so that the next new tab carries on
const HATCH = 0.75; // seconds from the click until the chick is out
const LINE_UP = 27; // seconds before the egg roll that they start to line up
const COME_OUT = 15; // … and that the rancher comes out with his flag
const VISIT_SECONDS = 25; // about as long as the rabbit takes

// now(), timeZone: the clock the holidays go by (null when off). layer: the
// animals' layer, which wears the ears. farm(): the animals. barn(): { door,
// spot }, the barn's door and where one coming out of it can be seen. place():
// where the sky is. grounds: the fields, furthest first, { y(x), scale }.
// spots(): where eggs can be, { key: { x, y, k, field, behind } or null };
// field 3 is the pond. hidden(): which of them there is no seeing. busy():
// something else is going on. redraw(): draw the scene again. still: with
// nothing to move.
export function startEaster({ now, timeZone, layer, farm, barn, place, grounds, spots, hidden, busy, redraw, still }) {
  const chicks = createChicks({ layer, farm, barn, grounds, still });
  const rabbit = createRabbit({ layer, farm, grounds });
  let was = null; // "2027 day"
  let places = []; // the dozen on this page
  let page = ""; // what the page looked like when they were settled
  let found = []; // this year's
  let cracking = new Map(); // key: since when (ms)
  let hid = new Set(); // on the Saturday, those the rabbit has hidden on this page
  let nudged = null; // { key, at }: clicked a day early
  let flock = null; // the animals that the chicks are with
  let fetchAt = Infinity; // when their mother comes (ms)
  let race = null; // { year, farm, stage } once they are called to the egg roll
  let cameo = null; // the rancher the rabbit has been to look at

  function recall(year) {
    let kept = null;
    try {
      kept = JSON.parse(localStorage.getItem(KEPT));
    } catch {}
    found = kept?.year === year && !kept.done && Array.isArray(kept.found) ? kept.found : []; // all found on another page: a new round
  }
  // Which dozen, once the cards are there, and again if the window or the
  // cards change (but not as a search pushes them about). True if others.
  function settle(year) {
    if (!document.getElementById("panel").hidden) return false;
    const looks = [year, innerWidth, innerHeight, document.querySelectorAll("#grid .card").length, !!document.querySelector("#weather .board")?.offsetWidth].join();
    if (looks === page) return false;
    page = looks;
    const before = places.join();
    places = eggPlaces(year, hidden());
    return places.join() !== before;
  }
  const left = () => places.filter((k) => !found.includes(k));
  const fieldOf = (spot) => (spot.field === 3 ? 1 : spot.field); // out of the pond onto its bank

  // The Saturday: which visits are over, and the one that is on.
  function eve(p, ms) {
    const t = (ms - rabbitComes(p.year, timeZone, place())) / 1000;
    const every = RABBIT_EVERY / 1000;
    const visit = Math.floor(t / every);
    const into = t - visit * every;
    const count = EGGS / RABBIT_VISITS;
    const those = (k) => places.slice(k * count, (k + 1) * count);
    let more = false;
    const hide = (key) => {
      if (hid.has(key)) return;
      hid.add(key);
      more = true;
    };
    for (let k = 0; k < Math.min(visit, RABBIT_VISITS); k++) those(k).forEach(hide);
    if (visit >= 0 && visit < RABBIT_VISITS && !rabbit.out) {
      const live = !still && !document.hidden && farm() && !busy();
      const todo = those(visit).filter((key) => !hid.has(key));
      if (todo.length && live && into < 5) {
        const at = spots();
        rabbit.visit(
          todo.filter((key) => at[key]).map((key) => ({ key, ...at[key], field: fieldOf(at[key]), svg: loose(places.indexOf(key), p.year, at[key].k) })),
          { hid: (key) => (hid.has(key) || (hid.add(key), redraw())) }
        );
      } else if (todo.length && (still || into >= (live ? 5 : VISIT_SECONDS))) todo.forEach(hide);
    }
    if (more) redraw();
  }
  // An egg on its own, in the air.
  const loose = (i, year, k) => `<svg viewBox="-12 -24 24 28" width="${n(24 * k)}" height="${n(28 * k)}" style="position:absolute;left:${n(-12 * k)}px;top:${n(-24 * k)}px;overflow:visible">${shaded(egg(i, year, (hex) => hex))}</svg>`;

  function eggRoll(p, f) {
    const at = rollAt(p.year);
    if (race && (race.farm !== f || race.year !== p.year)) race.stage = "over";
    if (race?.year !== p.year && f.animals.length > 1 && !f.rancher && !f.gathering && !chicks.hen && !busy() && p.seconds >= at - LINE_UP && p.seconds < at - 4) {
      race = { year: p.year, farm: f, stage: "line" };
      f.startLine(barn().spot + 66);
    }
    if (race?.stage === "line" && p.seconds >= at - COME_OUT && f.startRace(barn().door, { at: barn().spot })) race.stage = "marks";
    // On time, but not before most of them are at the line.
    if (race?.stage === "marks" && p.seconds >= at && (p.seconds > at + 8 || !f.animals.some((a) => a.slot && ["hurry", "land", "fall"].includes(a.state))) && f.roll(rollWinner(f.kinds(), p.year, SPECIES_NAMES))) race.stage = "over";
  }

  // Those found before this page, or before the animals came back.
  function flockTo(f) {
    chicks.clear();
    flock = f;
    if (!f) return;
    const at = spots();
    for (const key of places) if (found.includes(key) && at[key]) chicks.hatch({ x: at[key].x, y: at[key].y, field: fieldOf(at[key]), quiet: true });
    fetchAt = Infinity;
  }

  function tick() {
    const date = now();
    const p = easterDay(date, timeZone);
    const day = p?.part === "day" ? p : null;
    layer.classList.toggle("easter-time", !!day);
    const f = farm();
    const is = p ? `${p.year} ${p.part}` : null;
    if (is !== was) {
      rabbit.out?.end();
      chicks.clear();
      cracking = new Map();
      hid = new Set();
      found = [];
      flock = null;
      page = "";
      places = [];
      if (day) recall(p.year);
      was = is;
      if (p) settle(p.year);
      if (day) flockTo(f);
      redraw();
    } else if (p && settle(p.year)) {
      if (day && !chicks.hen) flockTo(f);
      redraw();
    }
    layer.classList.toggle("egg-rolling", !!f?.gathering?.race);
    if (!p) return;
    if (!day) return eve(p, date.getTime());
    if (flock !== f) flockTo(f);
    if (still || document.hidden || !f || !barn()) return;
    eggRoll(p, f);
    // Their mother, when nobody else is at the barn.
    if (performance.now() >= fetchAt && !f.rancher && !f.gathering && !busy() && chicks.fetch()) fetchAt = Infinity;
    // The rancher as a rabbit: the real one has a look.
    const r = f.rancher;
    if (r?.state === "bunny" && r !== cameo) {
      cameo = r;
      setTimeout(() => f.rancher === r && rabbit.stare(r.x + 74 * grounds[0].scale, r.x), 1300);
    }
  }

  document.addEventListener("click", (e) => {
    const p = easterDay(now(), timeZone);
    if (!p || e.target.closest("#bar, #panel, #weather, .card, footer, .animal, button, a, input")) return;
    // The smallest thing under the pointer.
    const hit = [...document.querySelectorAll("#scene [data-egg]")]
      .map((el) => ({ key: el.dataset.egg, box: el.getBoundingClientRect() }))
      .filter(({ box }) => e.clientX > box.left - 5 && e.clientX < box.right + 5 && e.clientY > box.top - 5 && e.clientY < box.bottom + 5)
      .sort((a, b) => a.box.width * a.box.height - b.box.width * b.box.height)[0];
    if (!hit) return;
    e.stopImmediatePropagation(); // not what is behind it too, on April Fools' Day
    const { key } = hit;
    if (p.part === "eve") {
      nudged = { key, at: performance.now() };
      redraw();
      tally(layer, e.clientX, e.clientY, "not till tomorrow!");
      return;
    }
    if (found.includes(key) || !places.includes(key)) return;
    found.push(key);
    const done = !left().length;
    localStorage.setItem(KEPT, JSON.stringify({ year: p.year, found, done }));
    const spot = spots()[key];
    const out = () => {
      cracking.delete(key);
      redraw();
      if (farm() && spot && flock === farm()) chicks.hatch({ x: spot.x, y: spot.y, field: fieldOf(spot) });
    };
    if (still) out();
    else {
      cracking.set(key, performance.now());
      redraw();
      setTimeout(out, HATCH * 1000);
    }
    const all = places.length;
    tally(layer, e.clientX, e.clientY, done ? (all === EGGS ? "all twelve!" : "all of them!") : `${all - left().length} of ${all}`);
    if (done) fetchAt = performance.now() + 4200;
  });

  queueMicrotask(tick); // once the page has what this returns, to draw from
  setInterval(tick, 250);
  return {
    get now() {
      return easterDay(now(), timeZone);
    },
    // The eggs there are just now, for eggInPlace().
    get laid() {
      const p = easterDay(now(), timeZone);
      if (!p) return [];
      const ms = performance.now();
      return places
        .map((key, i) => {
          const base = { key, i, year: p.year };
          if (p.part === "eve") return hid.has(key) && { ...base, state: nudged?.key === key && ms - nudged.at < 700 ? "nudged" : "whole", since: nudged ? (ms - nudged.at) / 1000 : 0 };
          if (cracking.has(key)) return { ...base, state: "cracking", since: (ms - cracking.get(key)) / 1000 };
          return { ...base, state: found.includes(key) ? "shell" : "whole", since: 0 };
        })
        .filter(Boolean);
    },
    chicks,
    rabbit,
  };
}
