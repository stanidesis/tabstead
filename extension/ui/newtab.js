// New tab page: the finder, recently used workspaces, and the farm.

import { debounce, h, send } from "./dom.js";
import { createFinder } from "./finder.js";
import { SPECIES_NAMES, startAnimals } from "./animals.js";
import { createRoost, flyBy } from "./birds.js";
import { drawFall, drawSign, lightning, sampleWeather } from "./weather.js";
import { LINE, shaded } from "./shade.js";
import { feelOf } from "../lib/weather.js";
import { mix, seasonAt, skyAt, underCloud, zoneOffset } from "../lib/sky.js";
import { christmas as christmasDay, columbusDay, easterDay, fathersDay, foolsDay, groundhogDay, halloween as halloweenDay, hanukkah as hanukkahDay, holidayChoice, holidayShift, independenceDay, lunarMainDay, lunarNewYear, memorialDay, mothersDay, newYear, patricksDay, presidentsDay, rushmoreFaces, thanksgiving as thanksgivingDay, UNVEIL_NOON, valentinesDay, veteransDay } from "../lib/holidays.js";
import { clover, fourLeafAt, fourLeafClover, potOfGold, rainbow, startPatrick } from "./patrick.js";
import { daffodils, eggInPlace, startEaster } from "./easter.js";
import { mendable, mendedBale, mendedDoor, mendedFence, mendedScarecrow, mendedSilo, mendedTree, mown, startFathers } from "./fathers.js";
import { barnBanner, fleet, planted, startColumbus } from "./columbus.js";
import { barePost, strawman, swanOver } from "./costumes.js";
import { papered, pumpkin, startHalloween } from "./halloween.js";
import { barnFans, firecracker, recordFlag, slice, SLICES, startIndependence } from "./independence.js";
import { BIG, mailbox, startVeterans } from "./veterans.js";
import { startThanksgiving } from "./thanksgiving.js";
import { startHanukkah } from "./hanukkah.js";
import { startChristmas } from "./christmas.js";
import { barnLights, fenceLights, hungPhoto } from "./tree.js";
import { dropped, inThePond, menorah } from "./menorah.js";
import { baleStack, cornShock, fallen } from "./turkey.js";
import { flagpole, POLE, poppies, startMemorial } from "./memorial.js";
import { duckFamily, HUNG, hungPortrait, meadow, mothersBanner, pickable, startMothers } from "./mothers.js";
import { carrots, doughnut, duckOver, googly, lolly, pencil, sharkFin, startFools, sunglasses, wrong } from "./fools.js";
import { barnSale, bunting, clothAt, priceTag, rushmore, saleSign, startPresidents } from "./presidents.js";
import { barnHearts, pondPair, scarecrowRose, startValentine } from "./valentine.js";
import { barnDecor, lantern, redPaper, startLunar } from "./lunar.js";
import { burrow, startGroundhog, WORDS } from "./groundhog.js";
import { createFireworks } from "./fireworks.js";
import { aftermath, pennants, startNewYear } from "./newyear.js";

const NS = "http://www.w3.org/2000/svg";
const scene = document.getElementById("scene");
// What stands on each hill, drawn a second time in among the animals so that
// they walk behind it: [far, middle, front].
const props = ["props-far", "props-mid", "props-front"].map((id) => document.getElementById(id));
const grid = document.getElementById("grid");
const panel = document.getElementById("panel");
const input = document.getElementById("query");
const MAX_CARDS = 8;

let windowId = null;
let reloadFinder = async () => null; // set once the finder is there; returns its data
let left = false; // this tab is on its way to another page

// ---- the scene ---------------------------------------------------------------
// The icon, wide: a far hill with the house on it, and the near field (where
// the animals end up) with its rows drawn as tab bars. The sky follows the
// real one: the sun crosses it through the day about where it is for you
// (your place is guessed from the time zone, nothing is looked up), and at
// night there are stars and the moon in its phase. With the weather turned on
// in Settings, it is the sky over the city chosen there, clouds and all.

// The hills on the skyline, far off.
const backY = (x) => innerHeight * (0.605 - 0.04 * Math.sin((x / innerWidth) * Math.PI * 2.3 + 1.2) - 0.018 * Math.sin((x / innerWidth) * Math.PI * 5.3 + 0.4));
const farY = (x) => innerHeight * (0.66 - 0.05 * Math.sin((x / innerWidth) * Math.PI * 1.35 + 0.35));
const fieldDepth = () => Math.max(74, innerHeight * 0.11);
const groundY = (x) => innerHeight - fieldDepth() - 16 * Math.sin((x / innerWidth) * Math.PI * 1.1 + 0.45);

// For trying it out: newtab.html?at=2026-06-22T05:30&tz=Europe/Paris
const asked = new URLSearchParams(location.search);
const timeZone = asked.get("tz") || Intl.DateTimeFormat().resolvedOptions().timeZone;
const startedAt = Date.now();
function clockNow() {
  if (!asked.get("at")) return new Date();
  // `at` is a clock time in the zone; it then runs on from there.
  const wall = new Date(asked.get("at") + "Z");
  return new Date(wall.getTime() - zoneOffset(timeZone, wall) * 60_000 + (Date.now() - startedAt));
}
// Settings can turn the holidays off, or show one whatever the date (see
// holidayShift); a moment of one moves the whole page's clock.
let holidays = { page: 0, holiday: 0 };
let holidaysChosen = "";
const now = () => new Date(clockNow().getTime() + (holidays?.page || 0));
// The clock the holidays go by, null when they are off.
const holidayNow = () => holidays && new Date(now().getTime() + holidays.holiday);
async function loadHolidays() {
  const choice = holidayChoice((await chrome.storage.local.get("cfg")).cfg);
  if (JSON.stringify(choice) === holidaysChosen) return;
  holidaysChosen = JSON.stringify(choice);
  holidays = holidayShift(choice, clockNow(), timeZone, skyAt(clockNow(), timeZone, weather?.place.lat === undefined ? null : weather.place).place);
  drawScene();
}

let sky = skyAt(now(), timeZone);

// The real weather, if it was turned on in Settings: { place, units, forecast }.
let weather = asked.get("weather") ? sampleWeather(asked.get("weather"), asked.get("temp")) : null;
// How hard the wind blows across the page, -1 (to the left) … 1. You look
// towards the equator, so in the northern half of the world a west wind
// comes from the right.
function windAcross() {
  if (!weather) return 0;
  const { wind, windFrom } = weather.forecast;
  return Math.sin((windFrom * Math.PI) / 180) * (sky.place.lat >= 0 ? 1 : -1) * Math.min(1, wind / 45);
}

// The same stars every time.
const STARS = (() => {
  let seed = 20260611;
  const next = () => ((seed = (seed * 1664525 + 1013904223) >>> 0) / 4294967296);
  return Array.from({ length: 110 }, () => ({ x: next(), y: next() * 0.6, r: 0.6 + next() * 1.2, glow: 0.35 + next() * 0.65, twinkle: next() < 0.22, delay: next() * 6 }));
})();

// Where something in the sky is on the page. You look towards the equator:
// east is on the left in the northern half of the world, on the right in the
// southern. Height is how far it is above the far hill.
function inSky({ altitude, azimuth }, r) {
  const w = innerWidth;
  const signed = ((azimuth + 180) % 360) - 180; // east +90, north 0, west -90
  const across = Math.max(-0.08, Math.min(1.08, sky.place.lat >= 0 ? (azimuth - 90) / 180 : (signed + 90) / 180));
  const x = w * (0.1 + 0.8 * across);
  const horizon = farY(Math.max(0, Math.min(w, x)));
  const y = altitude >= 0 ? horizon - Math.sin((altitude * Math.PI) / 180) * (horizon - innerHeight * 0.09) : horizon - (altitude / 5) * r;
  return { x, y };
}

function moonShape(phase, r, flip) {
  const waxing = phase <= 0.5;
  const p = waxing ? phase : 1 - phase; // 0 new … 0.5 full
  const rx = Math.abs(Math.cos(p * 2 * Math.PI)) * r;
  const d = `M0 ${-r} A${r} ${r} 0 0 1 0 ${r} A${rx.toFixed(2)} ${r} 0 0 ${p < 0.25 ? 0 : 1} 0 ${-r} Z`;
  return { d, mirror: waxing === flip };
}

// Shapes shared with the logo, so the page and the logo are one drawing.
const INK = "#1c0e24";
const BLOB = "M0,40 q-22,-4 -16,-26 q-8,-24 18,-26 q10,-22 34,-10 q22,-14 36,6 q26,0 22,26 q14,22 -12,32 q-40,10 -82,-2 z"; // the sheep's fleece: clouds and treetops
const TUFT = "M0,0 q-3,-16 -10,-22 q9,2 12,12 q0,-14 4,-22 q4,8 3,22 q4,-9 12,-12 q-6,8 -8,22 z";
const SPARKLE = "M0,-15 l4,11 l11,4 l-11,4 l-4,11 l-4,-11 l-11,-4 l11,-4 z";
const RAY = '<polygon points="-14,-260 14,-260 0,0"/>';
const midY = (x) => innerHeight * (0.785 - 0.03 * Math.sin((x / innerWidth) * Math.PI * 1.7 + 2.1));
const CLOUDS = [
  { x: 0.06, y: 0.1, s: 1.5, t: 380 },
  { x: 0.3, y: 0.24, s: 1, t: 300 },
  { x: 0.55, y: 0.07, s: 1.2, t: 420 },
  { x: 0.78, y: 0.19, s: 1.7, t: 340 },
  { x: 0.93, y: 0.34, s: 0.9, t: 260 },
];
// With the real weather there are as many clouds as there should be, up to all of these.
const OVERCAST = [
  ...[2, 0, 3, 1, 4].map((i) => CLOUDS[i]),
  { x: 0.42, y: 0.15, s: 1.6, t: 360 },
  { x: 0.67, y: 0.05, s: 1.8, t: 400 },
  { x: 0.18, y: 0.03, s: 1.9, t: 410 },
  { x: 0.86, y: 0.05, s: 1.5, t: 370 },
  { x: 0.5, y: 0.3, s: 1, t: 280 },
  { x: 0.02, y: 0.28, s: 1.2, t: 310 },
  { x: 0.74, y: 0.31, s: 1.1, t: 290 },
  { x: 0.31, y: 0.07, s: 2, t: 430 },
  { x: 0.98, y: 0.14, s: 1.7, t: 390 },
];

let barnAt = null;
let groundhog = null; // Groundhog Day, see groundhog.js
let valentine = null; // Valentine's Day, see valentine.js
let patrick = null; // St. Patrick's Day, see patrick.js
let fools = null; // April Fools' Day, see fools.js
let easter = null; // Easter, see easter.js
let mothers = null; // Mother's Day, see mothers.js
let memorial = null; // Memorial Day, see memorial.js
let fathers = null; // Father's Day, see fathers.js
let july = null; // Independence Day, see independence.js
let columbus = null; // Columbus Day, see columbus.js
let halloween = null; // Halloween and the week before, see halloween.js
let veterans = null; // Veterans Day, see veterans.js
let thanksgiving = null; // Thanksgiving and that week, see thanksgiving.js
let hanukkah = null; // Hanukkah, see hanukkah.js
let christmas = null; // Christmas and the days up to it, see christmas.js
let inLight = (hex) => hex; // a colour in the light there is, see c() in drawScene()
let carved = null; // Presidents' Day: { year, faces } once the faces on the mountain are settled
// Where the groundhog's burrow is: on the front field, right of the middle.
const burrowX = () => innerWidth * 0.6;
// Where a pot of gold stands on the page, and how big: see POT_SPOTS in patrick.js.
function potAt({ field, x }) {
  const u = Math.max(0.7, Math.min(1.35, innerHeight / 800));
  const px = x * innerWidth;
  return { x: px, y: [farY, midY, groundY][field](px) + 5 * u, k: u * [0.62, 0.76, 0.9][field] };
}

// Where the flagpole stands on Memorial Day and Veterans Day, its foot, how big it is, and
// which way the flag flies (1: to the right): between the barn and the
// workspace cards. Where those are over the barn, on the nearest field, under
// them.
function poleAt() {
  const w = innerWidth;
  const u = Math.max(0.7, Math.min(1.35, innerHeight / 800));
  const cards = grid.querySelector(".card") ? grid.getBoundingClientRect() : null;
  const from = cards ? cards.left : Math.max((w - 880) / 2, barnAt.right + 110 * u);
  const gap = from - barnAt.right;
  if (gap > 26 * u) {
    const x = barnAt.right + Math.max(15 * u, Math.min(38 * u, gap * 0.48));
    const room = 52 * u;
    const across = windAcross();
    return { x, y: farY(x) + 5 * u, k: u, field: 0, way: from - x < room ? -1 : across < -0.12 ? -1 : 1 };
  }
  const x = w * 0.2;
  const y = groundY(x) + 6 * u;
  return { x, y, k: Math.max(0.42, Math.min(u, (y - cards.bottom - 8) / (POLE + 6))), field: 2, way: windAcross() < -0.12 ? -1 : 1 };
}

// Veterans Day: where the mailbox stands, its foot and how big: in front of
// the silo, or where the flagpole is on the nearest field, beside it.
function mailAt() {
  const u = Math.max(0.7, Math.min(1.35, innerHeight / 800));
  const mast = poleAt();
  if (mast.field === 0) {
    const x = barnAt.right - 34 * u;
    return { x, y: farY(x) + 10 * u, k: 0.72 * u, field: 0 };
  }
  const x = Math.min(innerWidth - 60 * u, mast.x + 74 * u);
  return { x, y: groundY(x) + 10 * u, k: 0.95 * u, field: 2 };
}

// Thanksgiving: where the harvest is, { x, y (its foot), k, field }: corn tied to
// posts of the fence, bales on the nearest field, and pumpkins round about.
function harvestSpots() {
  const w = innerWidth;
  const u = Math.max(0.7, Math.min(1.35, innerHeight / 800));
  const last = Math.floor((w * 0.36) / (44 * u));
  const on = (field, x, dy, k) => ({ field, x, y: [farY, midY, groundY][field](x) + dy * u, k: k * u });
  const bales = Math.max(62 * u, w * 0.13);
  return {
    // Not behind the scarecrow, nor under the rushes.
    shocks: [...new Set([0, Math.round(last * 0.5), last])].map((i) => w * 0.6 + i * 44 * u).filter((x) => Math.abs(x - w * 0.895) > 30 * u).map((x) => on(1, x, 8, 0.86)),
    bales: on(2, bales, 12, 1.02),
    pumpkins: [
      on(0, barnAt.right + 12 * u, 7, 0.8),
      on(1, w * 0.6 - 26 * u, 14, 0.85),
      on(1, w * 0.6 + 22 * u, 18, 0.62),
      on(2, bales + 78 * u, 17, 1.25),
      on(2, bales + 112 * u, 22, 0.85),
      on(2, w * 0.79, 14, 1.35),
      on(2, w * 0.79 + 34 * u, 20, 0.9),
    ],
  };
}

function drawScene() {
  const w = innerWidth;
  const vh = innerHeight;
  sky = skyAt(now(), timeZone, weather?.place.lat === undefined ? null : weather.place);
  globalThis.sky = sky;
  const { sun, moon, phase } = sky;
  const air = weather?.forecast;
  const cloud = air?.cloud ?? 0;
  const look = underCloud(sky.look, cloud);
  const seen = 1 - Math.max(0, (cloud - 0.45) / 0.55); // how much of the sun and moon comes through
  // Lying snow whitens whatever is out in it.
  const snowy = (hex, by) => (air?.snowLying ? mix(hex, "#f6faff", by) : hex);
  const [s0, s1, s2, s3, s4] = look.sky;
  document.body.style.background = `linear-gradient(180deg, ${s0} 0%, ${s1} 16%, ${s2} 50%, ${s3} 74%, ${s4} 100%) fixed`;
  document.documentElement.dataset.sky = sky.name;
  const ny = newYear(holidayNow(), timeZone);
  const lny = lunarNewYear(holidayNow(), timeZone);
  const val = valentinesDay(holidayNow(), timeZone);
  const pd = presidentsDay(holidayNow(), timeZone);
  const pat = patricksDay(holidayNow(), timeZone);
  const spring = easterDay(holidayNow(), timeZone)?.part === "day";
  const mum = mothersDay(holidayNow(), timeZone);
  const mem = memorial?.state; // Memorial Day
  const dad = fathers?.state; // Father's Day
  const usa = july?.state; // Independence Day, and the days before
  const sails = columbus?.state; // Columbus Day
  const boo = halloween?.state; // Halloween, and the week before
  const vets = veterans?.state; // Veterans Day
  const harvest = thanksgiving?.state ? harvestSpots() : null; // Thanksgiving, and the days around it
  const lamps = hanukkah?.state; // Hanukkah
  const xmas = christmas?.state; // Christmas, and December up to it
  // What can be drawn on the map that day (PLACES in columbus.js).
  const chart = (key, drawn) => (sails && drawn ? `<g data-chart="${key}">${drawn}</g>` : drawn);
  // What a bull can fix that day, as it is or as he left it.
  const mend = (key, drawn, how) => (dad ? mendable(key, dad.fixed[key] !== undefined ? how(drawn, c) : drawn) : drawn);
  const posies = mothers?.state ?? { picked: new Set(), wanted: new Set() }; // the flowers that are gone, on Mother's Day
  const off = fools?.wrong ?? new Set(); // on April Fools' Day, what isn't as it should be
  // Both at once: Lunar New Year keeps the barn on its own days, else it is
  // Valentine's Day's or Presidents' Day's.
  const lunarBarn = !!lny && (!(val || pd) || lunarMainDay(lny));

  const u = Math.max(0.7, Math.min(1.35, vh / 800)); // everything scales with the window's height
  const clock = Date.now() / 1000;
  const n = (v) => v.toFixed(1);
  const c = (hex, keep = 0) => mix(hex, look.tint, look.shade * (1 - keep)); // a colour in this light
  inLight = c;
  const dark = sun.altitude < 4;

  const top = (fn, dy = 0) => {
    let d = `M-20 ${n(fn(0) + dy)}`;
    for (let x = 0; x <= w + 16; x += 16) d += ` L${Math.min(x, w + 20)} ${n(fn(Math.min(x, w)) + dy)}`;
    return d;
  };
  // A hill, with a lighter stroke just inside its crest as in the logo. Under
  // snow the further ones are bluer, or they would all be one white.
  const hill = (fn, fill, light, snow) => `
    <path d="${top(fn)} L${w + 20} ${vh + 20} L-20 ${vh + 20} Z" fill="shade(${c(air?.snowLying ? snow : fill)})"/>
    <path d="${top(fn, 15 * u)}" fill="none" stroke="${c(snowy(light, 0.97))}" stroke-width="${n(6 * u)}" stroke-linecap="round" stroke-dasharray="${n(120 * u)} ${n(46 * u)} ${n(210 * u)} ${n(70 * u)} ${n(60 * u)} ${n(90 * u)}" opacity="0.75"/>`;
  // How much the ground leans at x, in degrees: what stands on it leans the same way.
  const lean = (fn, px) => (Math.atan2(fn(px + 10) - fn(px - 10), 20) * 180) / Math.PI;
  // In a wind the tall grass sways.
  const breeze = Math.min(1, (air?.wind || 0) / 45);
  const sway = breeze > 0.2 ? ` class="sway" style="--bend:${n(3 + breeze * 9)}deg; --beat:${(2.6 - breeze * 1.3).toFixed(2)}s"` : "";
  // Deeper than the hill it is on, so that it shows.
  const tuft = (x, fn, size, fill) =>
    `<g transform="translate(${n(x * w)} ${n(fn(x * w) + 3 * u)}) rotate(${n(lean(fn, x * w))}) scale(${n(size * u)}) translate(-1.5 0)"><path d="${TUFT}"${sway} fill="${c(snowy(mix(fill, "#2f6b2c", 0.35), 0.35))}"/></g>`;
  const flower = (x, fn, dy, petal) => {
    if (air?.snowLying) return ""; // under the snow
    const px = x * w;
    const py = fn(px) + dy * u;
    const r = 4.6 * u;
    const petals = [0, 72, 144, 216, 288].map((a) => `<circle cx="${n(px + Math.cos((a * Math.PI) / 180) * r)}" cy="${n(py + Math.sin((a * Math.PI) / 180) * r)}" r="${n(r * 0.78)}"/>`).join("");
    const drawn = `<g fill="shade(${c(petal, 0.25)})">${petals}</g><circle cx="${n(px)}" cy="${n(py)}" r="${n(r * 0.7)}" fill="shade(${c("#ffd35a", 0.3)})"/>`;
    return mum ? pickable(`f${x}`, fn === midY ? 1 : 2, petal, drawn, posies) : drawn;
  };
  const tree = (x, size, apples) => {
    const px = x * w;
    const base = farY(px) + 4 * u;
    const k = size * u;
    const spots = [[20, 2], [52, -14], [66, 18], [34, 26], [6, 22]];
    const fruit = apples && off.has("carrots") ? wrong("carrots", carrots(spots, c)) : apples ? spots.map(([ax, ay]) => `<circle cx="${ax}" cy="${ay}" r="5.5" fill="shade(${c("#e2522f", 0.2)})"/>`).join("") : "";
    const drawn = `<path d="M-7,0 q3,-22 0,-46 h16 q-3,24 0,46 z" fill="shade(${c("#8a5a3a")})"/>
        <g transform="translate(-41 -96)">
          <path d="${BLOB}" fill="shade(${c(snowy("#4f9a3d", 0.72))})"/>
          <path d="M6,6 q8,-18 26,-12 M44,-14 q14,-8 26,2" fill="none" stroke="${c("#8cc152")}" stroke-width="5" stroke-linecap="round" opacity="0.8"/>
          ${apples ? `<g class="apples">${fruit}</g>` : ""}
        </g>`;
    return `<g transform="translate(${n(px)} ${n(base)}) scale(${n(k)})">
        ${apples ? chart("tree", mend("tree", drawn, mendedTree)) : drawn}
      </g>`;
  };

  // ---- sky ----
  const stars = look.stars > 0.02
    ? `<g id="stars" opacity="${look.stars.toFixed(2)}">${STARS.map((s, i) =>
        i % 9 === 0
          ? `<path d="${SPARKLE}" transform="translate(${n(s.x * w)} ${n(s.y * vh)}) scale(${n((0.35 + s.r * 0.3) * u)})" fill="#fff6cf" class="twinkle" style="animation-delay:-${s.delay.toFixed(1)}s"/>`
          : `<circle cx="${(s.x * w).toFixed(0)}" cy="${(s.y * vh).toFixed(0)}" r="${n(s.r * u)}" fill="#fff3cf" opacity="${s.glow.toFixed(2)}"${s.twinkle ? ` class="twinkle" style="animation-delay:-${s.delay.toFixed(1)}s"` : ""}/>`
      ).join("")}</g>`
    : "";

  // The logo's sun: warm middle, beams that turn slowly. Big and
  // low at the horizon, small and bright high up.
  const size = Math.min(w, vh);
  const high = Math.max(0, Math.min(1, (sun.altitude - 1) / 15));
  const sunR = size * (0.19 - 0.115 * high);
  const sunXY = inSky(sun, sunR);
  // The sunglasses on April Fools' Day: on the sun where you can see it, else
  // the scarecrow has them.
  const shadesOn = !off.has("shades") ? "" : sun.altitude > 5 && seen > 0.5 && !underPage(sunXY.x, sunXY.y, sunR * 0.8) ? "sun" : "scarecrow";
  const sunMark = sun.altitude > -7
    ? `<defs>
         <radialGradient id="sunfill"><stop offset="0" stop-color="#fff6cf"/><stop offset="0.7" stop-color="${look.sun}"/><stop offset="1" stop-color="#ffd35a"/></radialGradient>
         <radialGradient id="rayfade" gradientUnits="userSpaceOnUse" cx="0" cy="0" r="236"><stop offset="0.5" stop-color="#ffe9a6" stop-opacity="${(0.3 + 0.2 * high).toFixed(2)}"/><stop offset="1" stop-color="#ffe9a6" stop-opacity="0"/></radialGradient>
       </defs>
       <g opacity="${seen.toFixed(2)}" transform="translate(${n(sunXY.x)} ${n(sunXY.y)}) scale(${n(sunR / 132)})">
         <g id="sunrays" fill="url(#rayfade)" style="animation-delay:-${(clock % 180).toFixed(1)}s">${[0, 30, 60, 90, 120, 150, 180, 210, 240, 270, 300, 330].map((a) => `<g transform="rotate(${a})">${RAY}</g>`).join("")}</g>
         <circle r="132" fill="url(#sunfill)"/>
         ${shadesOn === "sun" ? wrong("shades", sunglasses(132, (hex) => hex)) : ""}
       </g>
       <circle id="sun" cx="${n(sunXY.x)}" cy="${n(sunXY.y)}" r="${n(sunR)}" fill="none"/>`
    : "";

  const moonR = size * 0.046;
  const moonXY = inSky(moon, moonR);
  const moonGlow = Math.max(0, Math.min(1, (3 - sun.altitude) / 9)) * (moon.altitude > -1 ? 1 : 0);
  const shape = moonShape(phase, moonR, sky.place.lat < 0);
  const lit = phase > 0.03 && phase < 0.97;
  const moonMark = moonGlow > 0.02
    ? `<g id="moon" opacity="${(moonGlow * seen).toFixed(2)}" transform="translate(${n(moonXY.x)} ${n(moonXY.y)})${shape.mirror ? " scale(-1 1)" : ""}">
         <defs><radialGradient id="moonglow"><stop offset="0.4" stop-color="#f6efd9" stop-opacity="${lit ? 0.24 : 0}"/><stop offset="1" stop-color="#f6efd9" stop-opacity="0"/></radialGradient></defs>
         <circle r="${n(moonR * 2.8)}" fill="url(#moonglow)"/>
         <circle r="${n(moonR)}" fill="#f6efd9" opacity="0.1"/>
         ${lit ? `<path d="${shape.d}" fill="shade(#fff6cf)"/>` : ""}
       </g>`
    : "";

  const heavy = air ? Math.max(0, (cloud - 0.5) / 0.5) * (air.fall ? 0.5 + air.fall * 0.5 : 0.35) : 0; // dark with rain
  const across = windAcross();
  const pace = air ? 1.5 - Math.min(1.1, air.wind / 45) : 1;
  const cloudFill = mix(mix(mix("#fffaf0", look.sky[3], dark ? 0.2 : 0.12), look.tint, look.shade * 0.85), dark ? "#2a2440" : "#8b8ba3", heavy * 0.75);
  const clouds = (air ? OVERCAST.slice(0, Math.round(cloud * OVERCAST.length)).map((cl) => ({ ...cl, t: Math.round(cl.t * pace) })) : CLOUDS).map(
    (cl) => `<g class="cloud" style="--x:${n(cl.x * w)}px; animation-duration:${cl.t}s; animation-direction:${across < -0.05 ? "reverse" : "normal"}; animation-delay:-${((cl.x * cl.t + clock) % cl.t).toFixed(1)}s" opacity="${look.stars > 0.6 && !air ? 0.5 : 0.92}">
        <g transform="translate(0 ${n(cl.y * vh)}) scale(${n(cl.s * u * 1.5)} ${n(cl.s * u * 0.8)})">
          <path d="${BLOB}" fill="shade(${cloudFill})"/>
          <path d="M4,4 q8,-16 24,-12" fill="none" stroke="#ffffff" stroke-width="${n(4 * u)}" stroke-linecap="round" opacity="${((dark ? 0.25 : 0.8) * (1 - heavy * 0.7)).toFixed(2)}" vector-effect="non-scaling-stroke"/>
        </g>
      </g>`
  ).join("");

  // ---- the farm on the far hill ----
  const kb = 0.66 * u;
  const hx = Math.max(14, (w - 880) / 2 - 150 * kb) * 0.45; // left of the workspace cards
  const hy = farY(hx + 60 * kb) - 146 * kb;
  // Where the barn is on the page, for the rancher who lives in it.
  barnAt = { left: hx - 8 * kb, right: hx + 182 * kb, top: hy - 6 * kb, bottom: hy + 152 * kb, door: { x: hx + 60 * kb, y: hy + 148 * kb, scale: 0.85 * kb } };
  globalThis.barnAt = barnAt;
  const windowGlow = dark ? "#ffe08a" : c("#ffe9a6");
  const barn = `<g transform="translate(${n(hx)} ${n(hy)}) scale(${n(kb)})">
      <g transform="translate(132 0)">
        ${chart("silo", usa ? (usa.silo === "away" ? "" : firecracker(c, { landed: usa.silo === "down" })) : off.has("pencil") ? wrong("pencil", pencil(c)) : mend("silo", `<rect x="0" y="34" width="46" height="114" fill="shade(${c("#f1e7cf")})"/>
        <path d="M-4,38 q27,-52 54,0 z" fill="shade(${c(snowy("#8a2f55", 0.9))})"/>
        <path d="M0,70 h46 M0,104 h46" stroke-width="4" stroke="${c("#c9b890")}"/>`, mendedSilo))}
      </g>
      <g${sails ? ' data-chart="barn"' : ""}>
        <rect x="8" y="58" width="104" height="90" fill="shade(${c("#d8432a")})"/>
        <polygon points="-6,64 20,24 100,24 126,64" fill="shade(${c(snowy("#6b2647", 0.88))})"/>
        <polygon points="20,24 60,-2 100,24" fill="shade(${c(snowy("#8a2f55", 0.95))})"/>
        <rect x="44" y="34" width="32" height="22" rx="4" fill="${windowGlow}"/>
        ${mend("door", `<g stroke="${c("#ffe9a6", 0.4)}" stroke-width="5" fill="none"><rect x="38" y="84" width="44" height="64"/><path d="M38,84 L82,148 M82,84 L38,148"/></g>`, mendedDoor)}
        ${ny ? pennants(ny.year, c) : ""}
        ${lunarBarn ? barnDecor({ c, lit: sun.altitude < 2 }) : ""}
        ${val && !lunarBarn ? barnHearts({ c, lit: sun.altitude < 2 }) : ""}
        ${pd && !lunarBarn ? barnSale({ c }) : ""}
        ${mum ? mothersBanner({ c }) : ""}
        ${usa ? barnFans(c) : ""}
        ${sails ? barnBanner(c) : ""}
        ${xmas ? barnLights({ c, on: xmas.lights }) + (xmas.photo ? hungPhoto(c) : "") : ""}
      </g>
      ${boo?.paper ? papered(c, boo.paper, boo.fresh === "paper") : ""}
      ${dark ? `<circle cx="60" cy="45" r="34" fill="#ffe08a" opacity="0.22"/>` : ""}
      ${mum && mothers?.shot ? hungPortrait(mothers.shot, { colour: look.tint, by: look.shade * 0.7 }) : ""}
    </g>`;
  // A roll of hay lying on its side: the round end towards you, with the
  // spiral it was rolled in, and the bands round it.
  const bale = (x, size, tag, key) => {
    const px = x * w;
    const drawn = `<path d="M-30,-84 H26 A30,42 0 0 1 26,0 H-30 Z" fill="shade(${c("#eaa932")})"/>
        <path d="M-2,-82 A30,42 0 0 1 -2,-2 M14,-82 A30,42 0 0 1 14,-2" fill="none" stroke="${c("#b8741a")}" stroke-width="4"/>
        <ellipse cx="-30" cy="-42" rx="30" ry="42" fill="shade(${c("#ffd35a")})"/>
        <path d="M-30,-42 m0,-6 a5,7 0 1 1 -1,13 a11,15 0 1 1 3,-28 a17,24 0 1 1 -6,44 a22,31 0 0 1 -12,-22" fill="none" stroke="${c("#c9861f")}" stroke-width="4"/>
        <path d="M-66,0 l-9,-9 M-58,2 l-5,-13 M52,1 l9,-10 M60,2 l12,-6" fill="none" stroke="${c("#c9861f")}" stroke-width="4"/>
        ${tag || ""}`;
    return `<g transform="translate(${n(px)} ${n(midY(px) + 5 * u)}) rotate(${n(lean(midY, px))}) scale(${n(size * u)})" stroke-linejoin="round" stroke-linecap="round">
        ${chart("hay", mend(key, drawn, mendedBale))}
      </g>`;
  };
  const treat = (x, size) => `<g transform="translate(${n(x * w)} ${n(midY(x * w) + 5 * u)}) rotate(${n(lean(midY, x * w))}) scale(${n(size * u)})">${wrong("doughnut", doughnut(c))}</g>`;
  const bush = (px, fn, size, berries) => {
    const fruit = berries ? [[14, 6], [40, -10], [62, 12], [30, 20]].map(([ax, ay]) => `<circle cx="${ax}" cy="${ay}" r="5" fill="shade(${c(berries, 0.2)})"/>`).join("") : "";
    return `<g transform="translate(${n(px)} ${n(fn(px) + 5 * u)}) scale(${n(size * u)} ${n(size * u * 0.72)}) translate(-41 -40)">
        <path d="${BLOB}" fill="shade(${c(snowy("#3f8a35", 0.72))})"/>
        <path d="M6,6 q8,-18 26,-12" fill="none" stroke="${c("#8cc152")}" stroke-width="5" stroke-linecap="round" opacity="0.8"/>
        ${fruit}
      </g>`;
  };
  const rock = (px, fn, size, eyes) =>
    `<g transform="translate(${n(px)} ${n(fn(px) + 4 * u)}) rotate(${n(lean(fn, px))}) scale(${n(size * u)})" stroke-linejoin="round" stroke-linecap="round">
        <path d="M-24,0 q-6,-20 12,-25 q20,-8 30,7 q12,8 5,18 z" fill="shade(${c("#b9b2c6")})"/>
        <path d="M-12,-17 q8,-5 16,-3" fill="none" stroke="${c("#e4deee")}" stroke-width="4"/>
        ${eyes ? wrong("rock", googly(c)) : ""}
      </g>`;
  const scarecrow = (px, fn, size, rose) => {
    const drawn = `<path d="M0,0 V-78 M-34,-56 H34" fill="none" stroke="${c("#8a5a3a")}" stroke-width="5.5"/>
        <path d="M-27,-66 h54 v16 h-13 v30 q-14,7 -28,0 v-30 h-13 z" fill="shade(${c("#d8432a")})"/>
        <path d="M-6,-50 v28 M7,-50 v28" fill="none" stroke="${c("#6b2647")}" stroke-width="3"/>
        <path d="M-40,-52 l-8,-9 M-40,-56 h-11 M-40,-60 l-8,6 M40,-52 l8,-9 M40,-56 h11 M40,-60 l8,6" fill="none" stroke="${c("#c9861f")}" stroke-width="3.5"/>
        <circle cx="0" cy="-82" r="14" fill="shade(${c("#ffe9a6")})"/>
        <path d="M-5,-84 v-3 M5,-84 v-3 M-5,-77 q5,4 10,0" fill="none" stroke="${LINE}" stroke-width="2.4"/>
        <path d="M-22,-91 h44 l-8,-4 q-2,-17 -14,-17 q-12,0 -14,17 z" fill="shade(${c("#8a5a3a")})"/>
        ${rose ? scarecrowRose(c) : ""}
        ${shadesOn === "scarecrow" ? `<g transform="translate(0 -82)">${wrong("shades", sunglasses(14, c, false))}</g>` : ""}`;
    return `<g transform="translate(${n(px)} ${n(fn(px) + 4 * u)}) scale(${n(size * u)})" stroke-linejoin="round" stroke-linecap="round">
        ${chart("scarecrow", mend("scarecrow", drawn, mendedScarecrow))}
      </g>`;
  };
  // A pond in the dip of the middle hill, with rushes and a duck on it (two
  // on Valentine's Day), dyed green, the duck a little too, on St. Patrick's Day.
  const duck = `<path d="M-15,0 q-3,-12 9,-11 q5,0 8,-5 q1,-9 9,-9 q8,1 7,9 l7,3 l-8,2 q-1,9 -9,11 q-13,3 -23,0 z" fill="shade(${c(pat ? "#d3f0c4" : "#fffaf0")})"/>
          <path d="M18,-13 l7,3 l-8,2 z" fill="shade(${c("#ffb23e", 0.3)})"/>
          <circle cx="12.5" cy="-18" r="1.4" fill="${INK}"/>`;
  const rushes = `<g class="rushes">
        <path d="M-84,4 q-3,-24 2,-44 M-72,8 q2,-22 -2,-36 M-94,2 q-6,-14 -4,-28" fill="none" stroke="${c("#4c8f34")}" stroke-width="3.5"/>
        <rect x="-86" y="-52" width="9" height="20" rx="4.5" fill="shade(${c("#8a5a3a")})"/>
        <rect x="-79" y="-40" width="8" height="17" rx="4" fill="shade(${c("#8a5a3a")})"/>
      </g>`;
  const atPond = (px, size, drawn) => `<g transform="translate(${n(px)} ${n(midY(px) + Math.max(34 * u, (groundY(px) - midY(px)) * 0.5))}) scale(${n(size * u)})" stroke-linejoin="round" stroke-linecap="round">${drawn}</g>`;
  const pond = (px, size) =>
    atPond(px, size, `
        <ellipse rx="96" ry="19" fill="shade(${c(pat ? "#2fb457" : "#6fbfe6")})"/>
        <path d="M-66,-5 q22,-9 50,-8 M18,9 q24,5 52,-3" fill="none" stroke="${c(pat ? "#a6efad" : "#c9ecfb")}" stroke-width="4" opacity="0.9"/>
        <ellipse cx="44" cy="-3" rx="15" ry="5" fill="shade(${c("#4f9a3d")})"/>
        ${rushes}
        ${off.has("fin") ? wrong("fin", sharkFin(c, clock)) : ""}
        ${off.has("duck") ? `<g transform="translate(-12 -4)">${wrong("duck", duckOver(duck, c("#6fbfe6"), c))}</g>` : val ? pondPair(duck, clock) : mum ? duckFamily(duck, clock, c) : sails ? "" : `<g transform="translate(-12 -4)">${duck}${boo?.day ? swanOver(c) : ""}</g>`}
      `);
  // Halloween: the pumpkins on a hill, and the scarecrow, wherever he is, in
  // front of what stands there or behind it.
  const patch = boo ? pumpkinSpots() : [];
  const pumpkins = (field) => patch.map((at, i) => (at.field === field ? pumpkin(at, boo.face(at.key, i), { c, lit: boo.lit(at.key), fresh: boo.fresh === at.key, i }) : "")).join("");
  const roaming = (field, behind = false) => {
    const at = boo?.crow;
    if (!at || at.field !== field || !!at.behind !== behind) return "";
    return `<g class="roaming" transform="translate(${n(at.x)} ${n(at.y)}) scale(${n(at.k * (at.face ?? 1))} ${n(at.k)})" stroke-linejoin="round" stroke-linecap="round">${strawman(c, { ...at, post: at.onPost, glint: dark && !at.hat })}</g>`;
  };
  // The harvest on a hill, and the leaves on the ground there.
  const reaped = (field) => {
    if (!harvest) return "";
    const here = (s) => s.field === field;
    return `<g class="harvest">${harvest.shocks.filter(here).map((s, i) => cornShock({ ...s, i, c })).join("")}${here(harvest.bales) && !lamps ? baleStack({ ...harvest.bales, c }) : ""}${harvest.pumpkins.filter((s) => here(s) && !(lamps && field === 2 && s.x < w * 0.5)) /* the menorah goes there */.map((s, i) => pumpkin({ ...s, key: `harvest-${field}-${i}` }, null, { c })).join("")}</g>`;
  };
  const littered = (field) => (!harvest || air?.snowLying ? "" : fallen(field, { w, u, c, top: [farY, midY, groundY][field], deep: [(x) => midY(x) - farY(x), (x) => groundY(x) - midY(x), fieldDepth][field] }));
  const post = () => (boo.crow?.onPost ? "" : `<g transform="translate(${n(w * 0.895)} ${n(groundY(w * 0.895) + 4 * u)}) scale(${n(0.95 * u)})" stroke-linejoin="round" stroke-linecap="round">${barePost(c)}</g>`);
  // Columbus Day: the ships, in front of the fence, and the duck in front of them.
  const moored = () => {
    const px = w * 0.77;
    return `<g transform="translate(${n(px)} ${n(midY(px) + Math.max(34 * u, (groundY(px) - midY(px)) * 0.5))}) scale(${n(0.9 * u)})" stroke-linejoin="round" stroke-linecap="round">
        ${sails.fleet ? fleet(c, { way: across < -0.1 ? -1 : 1, lit: sun.altitude < 2, still: stillPage }) : ""}<g transform="translate(26 13) scale(0.8)">${duck}</g>
      </g>`;
  };
  const mushroom = (px, fn, dy, size) =>
    air?.snowLying ? "" : `<g transform="translate(${n(px)} ${n(fn(px) + dy * u)}) scale(${n(size * u)})">
        <path d="M-4,0 q1,-8 0,-13 h8 q-1,5 0,13 z" fill="shade(${c("#fff6e8")})"/>
        <path d="M-14,-11 q2,-17 14,-17 q12,0 14,17 z" fill="shade(${c("#e2522f", 0.15)})"/>
        <circle cx="-5" cy="-18" r="2.2" fill="shade(${c("#fff6e8")})"/><circle cx="5" cy="-21" r="1.8" fill="shade(${c("#fff6e8")})"/><circle cx="7" cy="-14" r="1.6" fill="shade(${c("#fff6e8")})"/>
      </g>`;
  const tulip = (x, fn, dy, petal) => {
    if (air?.snowLying) return "";
    const px = x * w;
    const drawn = `<g transform="translate(${n(px)} ${n(fn(px) + dy * u)}) scale(${n(u)})" stroke-linejoin="round" stroke-linecap="round">
        <path d="M0,0 V-15 M0,-5 q-7,-1 -9,-9 M0,-3 q7,-1 9,-8" fill="none" stroke="${c("#4c8f34")}" stroke-width="2.6"/>
        <path d="M-7,-27 l3.5,5 l3.5,-6 l3.5,6 l3.5,-5 q2,14 -7,14 q-9,0 -7,-14 z" fill="shade(${c(petal, 0.25)})"/>
      </g>`;
    return mum ? pickable(`t${x}`, fn === midY ? 1 : 2, petal, drawn, posies) : drawn;
  };
  // The skyline: hills far enough off to take the sky's colour, with a few firs.
  const haze = (hex, by) => mix(c(hex), look.sky[3], by);
  const fir = (x, size) => {
    const px = x * w;
    return `<path d="M-1.5,2 h3 v-9 h-3 z M-9,-6 h18 l-9,-15 z M-7,-17 h14 l-7,-13 z" transform="translate(${n(px)} ${n(backY(px) + 2 * u)}) scale(${n(size * u)})" fill="shade(${haze(snowy("#2f7a4a", 0.35), 0.3)})"/>`;
  };
  const skyline = `<path d="${top(backY)} L${w + 20} ${vh + 20} L-20 ${vh + 20} Z" fill="shade(${haze(snowy("#7fbf8a", 0.8), 0.42)})"/>
    <path d="${top(backY, 11 * u)}" fill="none" stroke="${haze(snowy("#b9e3b0", 0.95), 0.42)}" stroke-width="${n(4 * u)}" stroke-linecap="round" stroke-dasharray="${n(90 * u)} ${n(60 * u)} ${n(150 * u)} ${n(80 * u)}" opacity="0.7"/>
    ${[[0.035, 1.1], [0.06, 0.8], [0.215, 0.9], [0.38, 1], [0.405, 0.75], [0.71, 0.9], [0.735, 1.15], [0.76, 0.8], [0.9, 1], [0.975, 0.85]].map(([x, k]) => fir(x, k)).join("")}`;
  // A fence along the middle hill, on the right.
  const fenceFrom = w * 0.6;
  const fenceTo = w * 0.96;
  const rail = (dy) => {
    let d = "";
    for (let x = fenceFrom; x <= fenceTo; x += 12) d += `${d ? " L" : "M"}${n(x)} ${n(midY(x) - dy * u)}`;
    return `<path d="${d}" fill="none" stroke="${c("#fff6cf")}" stroke-width="${n(4 * u)}" stroke-linecap="round"/>`;
  };
  let posts = "";
  const postXs = [];
  const mendedPost = dad?.fixed.fence !== undefined ? Math.max(1, Math.min(Math.floor((fenceTo - fenceFrom) / (44 * u)) - 1, dad.fixed.fence)) : null;
  for (let x = fenceFrom; x <= fenceTo; x += 44 * u) {
    postXs.push(x);
    if (postXs.length - 1 === mendedPost) continue;
    posts += off.has("lollies") ? lolly({ x, y: midY(x) + 6 * u, i: postXs.length, u, c }) : `<rect${dad ? ` data-fix="fence" data-post="${postXs.length - 1}"` : ""} x="${n(x - 4.5 * u)}" y="${n(midY(x) - 27 * u)}" width="${n(9 * u)}" height="${n(33 * u)}" rx="${n(3.5 * u)}" fill="shade(${c("#fff6cf")})"/>`;
  }
  // On the Lantern Festival, lanterns hang from the top rail between the posts.
  let hung = "";
  if (lny?.day === 15) for (let x = fenceFrom + 22 * u; x < fenceTo; x += 44 * u) hung += lantern(x, midY(x) - 20 * u, 5 * u, { c, lit: sun.altitude < 2, drop: 2 * u });
  // On Presidents' Day and Independence Day, bunting.
  const draped = (pd && !lunarBarn) || usa ? bunting({ posts: postXs, y: (x) => midY(x) - 21 * u, u, c }) : "";
  if (mendedPost !== null) posts += mendable("fence", mendedFence({ xs: postXs.slice(mendedPost - 1, mendedPost + 2), y: midY, u, c }), ` data-post="${mendedPost}"`);
  const fence = rail(10) + rail(20) + draped + (off.has("lollies") ? wrong("lollies", posts) : posts) + hung + (xmas ? fenceLights({ posts: postXs, y: (x) => midY(x) - 21 * u, u, c, on: xmas.lights }) : "");

  // Presidents' Day: the mountain on the skyline, right of the workspace
  // cards, and whose faces are on it, settled once it is first seen.
  let mountain = "";
  if (pd) {
    const cloth = clothAt(pd, stillPage);
    const covered = !!cloth && cloth.since === undefined;
    if (!covered && carved?.year !== pd.year) carved = { year: pd.year, faces: rushmoreFaces(farm?.kinds() || [], pd.year, SPECIES_NAMES) };
    const from = (w + 880) / 2;
    const wide = Math.max(215 * u, Math.min(300 * u, (w - from) * 0.92));
    const mx = Math.min((from + w) / 2, w - wide / 2 + 8 * u);
    const stone = (hex, keep = 0) => mix(c(snowy(hex, 0.4), keep), look.sky[3], 0.3);
    mountain = rushmore({ x: mx, y: backY(mx) + 12 * u, k: wide / 262, stone, faces: covered ? null : carved.faces, cloth });
  }

  // St. Patrick's Day: the rainbow, down behind the hill its pot of gold is
  // on (at night there is only the pot), and the clover.
  const gold = pat && patrick?.pot;
  const potOn = gold && potAt(gold.spot);
  const raining = (air?.fall || 0) > 0 && ["drizzle", "rain", "storm"].includes(air.kind);
  const daylight = Math.max(0, Math.min(1, (sun.altitude + 1) / 7));
  const bow = (field) =>
    gold && gold.spot.field === field ? rainbow({ x: potOn.x, y: potOn.y, w, u, strength: daylight * (raining ? 0.85 : air?.kind === "fog" ? 0.3 : 0.66), double: raining, pot: gold }) : "";
  const potOf = (field) => (gold && gold.spot.field === field ? potOfGold({ ...potOn, c, lit: sun.altitude < 0, pot: gold }) : "");
  const green = (hex, keep) => c(snowy(hex, 0.35), keep);
  const inPond = (x, y) => Math.hypot((x - w * 0.77) / (100 * u), (y - pondY) / (26 * u)) < 1;
  const poppyField = (field) =>
    !mem || air?.snowLying ? "" : poppies({
      field, w, u, c, clock,
      top: [farY, midY, groundY][field],
      deep: [(x) => midY(x) - farY(x), (x) => groundY(x) - midY(x), fieldDepth][field],
      skip: (x, y) => (field === 1 && inPond(x, y)) || (x > w - 185 && y > vh - 48),
      picked: mem.picked,
      closed: sun.altitude < 2,
      wind: stillPage ? 0 : air ? breeze : null,
    });
  // Independence Day: watermelon in the grass, and a flag at the day's record.
  const melons = (field) =>
    usa?.part !== "day" ? "" : slicesAt().filter((s) => s.field === field).map((s) => slice({ ...s, u, c, eaten: usa.eaten.has(s.key) })).join("") +
      (usa.record?.field === field ? recordFlag({ x: usa.record.x * w, y: [farY, midY, groundY][field](usa.record.x * w) + 7 * u, u, c, feet: usa.record.feet }) : "");
  const mast = mem || vets ? poleAt() : null;
  const stand = vets ? mailAt() : null;
  const mailOn = (field) => (stand?.field === field ? mailbox({ ...stand, c, letters: vets.letters }) : "");
  const flagOn = (field) => (mast?.field === field ? flagpole({ at: mast, flag: (mem || vets).flag, laid: mem?.laid ?? 0, size: vets ? BIG : 1, c, wind: air ? breeze : null, still: stillPage }) : "");
  const pondY = midY(w * 0.77) + Math.max(34 * u, (groundY(w * 0.77) - midY(w * 0.77)) * 0.5);
  // … or at Easter, daffodils, or on Mother's Day, flowers to pick, unless they are under snow.
  const grown = (field) =>
    !pat && ((!spring && !mum) || air?.snowLying) ? "" : (pat ? clover : mum ? meadow : daffodils)({
      field, w, u, c: green,
      top: [farY, midY, groundY][field],
      deep: [(x) => midY(x) - farY(x), (x) => groundY(x) - midY(x), fieldDepth][field],
      skip: (x, y) => (field === 1 && inPond(x, y)) || (!pat && x > w - 185 && y > vh - 48), // the pond; other flowers, where the buttons are
      state: posies,
    });

  // Easter: the eggs, each behind or in front of what stands on its hill.
  const eggAt = easter?.laid.length ? eggSpots() : {};
  const eggs = (field, behind = false) =>
    (easter?.laid ?? [])
      .filter(({ key }) => eggAt[key]?.field === field && !!eggAt[key].behind === behind)
      .map((laid) => eggInPlace(laid, eggAt[laid.key], c))
      .join("");

  // Trees stand to the right of the workspace cards, where they can be seen.
  const clear = Math.min(w - 60 * u, (w + 880) / 2 + 40 * u);
  const room = w - clear;
  // But for where the Christmas tree is.
  const taken = (px, half) => xmas?.tree.field === 0 && Math.abs(px - xmas.tree.x) < xmas.tree.half + half * u;
  const treeAt = (px, size, apples) => (taken(px, 30 * size) ? "" : tree(px / w, size, apples));
  const trees = room > 150 * u
    ? treeAt(clear + room * 0.3, 1.1, true) + treeAt(clear + room * 0.78, 0.8, false)
    : treeAt(0.955 * w, 0.85, true);

  const bar = (x1, x2, dy, tilt) => {
    const cx = ((x1 + x2) / 2) * w;
    const y = groundY(cx) + dy;
    return `<rect x="${(x1 * w).toFixed(0)}" y="${y.toFixed(0)}" width="${((x2 - x1) * w).toFixed(0)}" height="10" rx="5" fill="shade(${c("#ffb23e", 0.55)})" transform="rotate(${tilt} ${cx.toFixed(0)} ${y.toFixed(0)})"/>`;
  };
  const fireflies = look.stars > 0.5
    ? `<g id="fireflies">${STARS.slice(0, 10).map((s) => `<circle cx="${n(s.x * w)}" cy="${n(farY(s.x * w) + (0.15 + s.y) * (groundY(s.x * w) - farY(s.x * w)))}" r="${n(2.2 * u)}" fill="#fff3a0" class="firefly" style="animation-delay:-${s.delay.toFixed(1)}s"/>`).join("")}</g>`
    : "";

  // What stands on each hill. It is drawn with the hills, and again in among
  // the animals (see `props`), so that an animal on a hill walks behind it.
  const farGap = (w - 880) / 2 - (hx + 182 * kb); // between the barn and the workspace cards
  const standing = [
    `${eggs(0, true)}${trees}${roaming(0, true)}
     ${room > 150 * u && !taken(clear + room * 0.56, 20) ? bush(clear + room * 0.56, farY, 0.62, "#8a2f55") : ""}
     ${barn}
     ${flagOn(0)}${mailOn(0)}
     ${farGap > 64 * u && mast?.field !== 0 ? bush(hx + 182 * kb + Math.min(farGap * 0.5, 60 * u), farY, 0.5, null) : ""}
     ${tuft(0.27, farY, 1.1, "#6aa83a")}${tuft(0.5, farY, 0.9, "#6aa83a")}${tuft(0.63, farY, 1.2, "#8cc152")}${tuft(0.985, farY, 1, "#6aa83a")}${eggs(0)}${roaming(0)}${pumpkins(0)}${reaped(0)}`,
    `${eggs(1, true)}${chart("fence", fence)}${atPond(w * 0.77, 0.9, rushes) /* they are nearer than the fence, which is drawn again over the pond */}${potOf(1)}${roaming(1, true)}
     ${lamps ? "" /* the menorah stands in front of where they are */ : off.has("doughnut") && underCard(w * 0.178, midY(w * 0.178) - 30 * u) ? treat(0.105, 0.74) : bale(0.105, 0.74, pd && priceTag(c, "$5", -6), "bale") + (off.has("doughnut") ? treat(0.178, 0.7) : "")}${off.has("doughnut") || lamps ? "" : bale(0.172, 0.56, pd && priceTag(c, "$3", 5), "bale2")}
     ${rock(w * 0.025, midY, 0.9)}${chart("rock", rock(w * 0.565, midY, 0.7))}
     ${tuft(0.05, midY, 1.2, "#8cc152")}${tuft(0.4, midY, 1, "#4c8f34")}${tuft(0.56, midY, 1.3, "#8cc152")}${tuft(0.985, midY, 1.1, "#8cc152")}
     ${pd ? `<g transform="translate(${n(w * 0.042)} ${n(midY(w * 0.042) + 6 * u)}) scale(${n(u)})">${saleSign(c)}</g>` : ""}${eggs(1)}${melons(1)}${sails ? moored() : ""}${roaming(1)}${pumpkins(1)}${reaped(1)}`,
    `${eggs(2, true)}${potOf(2)}${off.has("scarecrow") ? wrong("scarecrow", scarecrow(w * 0.12, groundY, 0.95)) : boo?.day ? post() : scarecrow(w * 0.895, groundY, 0.95, val && valentine?.holding)}
     ${rock(w * 0.965, groundY, 1, off.has("rock"))}
     ${tuft(0.035, groundY, 1.4, "#6aa83a")}${vets ? "" : tuft(0.47, groundY, 1.2, "#3d7a2a") /* a bale goes there */}${tuft(0.935, groundY, 1.5, "#6aa83a")}${eggs(2)}${flagOn(2)}${mailOn(2)}${melons(2)}${sails?.landed ? planted({ x: sails.landed, y: groundY(sails.landed) + 6 * u, u, c }) : ""}${pumpkins(2)}${reaped(2)}${roaming(2)}${lamps ? menorah({ ...lamps, c }) : ""}`,
  ];

  scene.setAttribute("viewBox", `0 0 ${w} ${vh}`);
  scene.innerHTML = shaded(`
    ${stars}
    ${moonMark}
    ${sunMark}
    ${clouds}
    <g class="ashore">
    ${mountain}
    ${skyline}
    ${bow(0)}
    ${hill(farY, "#8fcf6a", "#bfe98f", "#cbd9ec")}
    ${grown(0)}${poppyField(0)}${littered(0)}
    ${standing[0]}
    ${lny?.day === 1 && lny.hour < 12 && lny.seconds > 20 ? redPaper(lny.year, hornSpot(), farY, u) : ""}
    ${bow(1)}
    ${hill(midY, "#6aa83a", "#8cc152", "#dfe9f6")}
    ${dad ? mown(lawnAt(), dad, u) : ""}
    ${grown(1)}${poppyField(1)}${littered(1)}
    ${standing[1]}
    ${chart("pond", pond(w * 0.77, 0.9))}${eggs(3)}${lamps?.lit.length ? inThePond({ ...lamps, x: w * 0.77 - 30 * u, y: midY(w * 0.77) + Math.max(34 * u, (groundY(w * 0.77) - midY(w * 0.77)) * 0.5), u }) : ""}
    ${flower(0.3, midY, 26, "#ffffff")}${flower(0.36, midY, 44, "#ffb7a8")}${flower(0.44, midY, 22, "#ffffff")}${flower(0.52, midY, 40, "#fff6cf")}${flower(0.08, midY, 36, "#ffb7a8")}${flower(0.57, midY, 20, "#ffb7a8")}
    ${chart("tulips", tulip(0.215, midY, 40, "#e2522f") + tulip(0.232, midY, 48, "#ffd35a"))}${tulip(0.925, midY, 44, "#c86bd0")}${tulip(0.94, midY, 36, "#e2522f")}
    ${bow(2)}
    ${hill(groundY, "#4c8f34", "#6aa83a", "#f6faff")}
    ${ny?.part === "day" ? aftermath(ny.year, [{ y: midY, depth: (x) => groundY(x) - midY(x) - 6 * u }, { y: groundY, depth: () => fieldDepth() }], u) : ""}
    ${groundhog?.phase ? burrow({ x: burrowX(), y: groundY(burrowX()), phase: groundhog.phase, c, snowy: !!air?.snowLying }) : ""}
    ${standing[2]}
    ${bar(0.1, 0.42, 30, -1.5)}${bar(0.52, 0.9, 26, 1)}${bar(0.24, 0.76, 54, 0)}
    ${chart("mushrooms", mushroom(w * 0.055, groundY, 24, 1) + mushroom(w * 0.07, groundY, 30, 0.7))}
    ${tulip(0.46, groundY, 24, "#ffb7a8")}${tulip(0.855, groundY, 26, "#ffd35a")}
    ${pat ? grown(2) + fourLeafClover({ ...fourLeafAt(pat.year, { w, top: groundY }), u, c: green, found: patrick?.found === pat.year }) : grown(2)}${poppyField(2)}${littered(2)}${lamps ? dropped({ w, u, c, top: groundY, deep: fieldDepth }) : ""}
    ${fireflies}</g>`);
  props.forEach((el, i) => {
    el.setAttribute("viewBox", `0 0 ${w} ${vh}`);
    el.innerHTML = shaded(standing[i]);
  });
  clipProps();
}

// Whether a spot in the sky (a circle) is behind something on the page.
function underPage(x, y, r) {
  return [...document.querySelectorAll("#logo, #bar, #panel, #grid .card, #weather .board")].some((el) => {
    const b = el.getBoundingClientRect();
    return b.width && b.right > x - r && b.left < x + r && b.bottom > y - r && b.top < y + r;
  });
}

// Whether a point on the page is under one of the workspace cards.
function underCard(x, y) {
  return [...grid.querySelectorAll(".card")].some((el) => {
    const b = el.getBoundingClientRect();
    return x > b.left - 10 && x < b.right + 10 && y > b.top - 6 && y < b.bottom + 6;
  });
}
// What could be wrong on April Fools' Day but would be under them.
function wrongOutOfSight() {
  const w = innerWidth;
  const u = Math.max(0.7, Math.min(1.35, innerHeight / 800));
  const tree = document.querySelector("#scene .apples")?.getBoundingClientRect();
  const pond = [w * 0.77, midY(w * 0.77) + Math.max(34 * u, (groundY(w * 0.77) - midY(w * 0.77)) * 0.5) - 6 * u];
  const at = {
    duck: pond,
    fin: pond,
    carrots: tree?.width ? [tree.x + tree.width / 2, tree.y + tree.height / 2] : null,
    doughnut: underCard(w * 0.178, midY(w * 0.178) - 30 * u) ? [w * 0.105, midY(w * 0.105) - 30 * u] : null,
    pencil: [barnAt.right - 20 * u, barnAt.top + 45 * u],
    lollies: [w * 0.93, midY(w * 0.93) - 14 * u],
    scarecrow: [w * 0.12, groundY(w * 0.12) - 55 * u],
    rock: [w * 0.965, groundY(w * 0.965) - 10 * u],
  };
  return Object.keys(at).filter((key) => at[key] && underCard(...at[key]));
}

// Where an egg can be hidden at Easter (EGG_PLACES in lib/holidays.js): its
// foot, its size, which hill it is on (3: the pond), and whether it is behind
// what stands there. null: there is no such place on this page.
function eggSpots() {
  const w = innerWidth;
  const u = Math.max(0.7, Math.min(1.35, innerHeight / 800));
  const kb = 0.66 * u;
  const [hx, hy] = [barnAt.left + 8 * kb, barnAt.top + 6 * kb];
  const clear = Math.min(w - 60 * u, (w + 880) / 2 + 40 * u); // as the trees in drawScene()
  const room = w - clear;
  const wide = room > 150 * u;
  const [treeX, treeK] = wide ? [clear + room * 0.3, 1.1 * u] : [w * 0.955, 0.85 * u];
  const ground = [farY, midY, groundY];
  const on = (field, x, dy = 0, more = {}) => ({ x, y: ground[field](x) + dy * u, k: u * [0.85, 1, 1.15][field], field, ...more });
  const post = w * 0.6 + 44 * u * Math.floor((w * 0.36 * 0.9) / (44 * u)); // a post of the fence
  const crow = w * (fools?.wrong.has("scarecrow") ? 0.12 : 0.895);
  return {
    roof: { x: hx + 60 * kb, y: hy + 1 * kb, k: 0.8 * u, field: 0 },
    tree: { x: treeX - 12 * treeK, y: farY(treeX) + 4 * u - 78 * treeK, k: 0.85 * u, field: 0, tilt: -12 },
    bush: wide ? on(0, clear + room * 0.56 - 27 * u, 3, { behind: true, tilt: -14 }) : null,
    "far-grass": on(0, w * 0.975, 5, { tilt: 10 }),
    "hay-top": on(1, w * 0.105 - 3 * u, 8.5 - 84 * 0.74),
    "hay-side": on(1, w * 0.172 + 34 * u, 4, { behind: true, tilt: 16 }),
    rock: on(1, w * 0.025 + 23 * u, 4, { behind: true, tilt: 14 }),
    "mid-rock": on(1, w * 0.565 - 18 * u, 4, { behind: true, tilt: -14 }),
    fence: on(1, post, -25),
    tulips: on(1, w * 0.2235, 47, { tilt: -8 }),
    "far-tulips": on(1, w * 0.9325, 43, { tilt: 8 }),
    pond: { x: w * 0.77 + 14 * u, y: midY(w * 0.77) + Math.max(34 * u, (groundY(w * 0.77) - midY(w * 0.77)) * 0.5) + 6 * u, k: 0.95 * u, field: 3, tilt: 12 },
    "mid-grass": on(1, w * 0.05 + 11 * u, 6, { tilt: 12 }),
    mushrooms: on(2, w * 0.0625, 31, { tilt: -6 }),
    scarecrow: on(2, crow, 4 - 106 * 0.95, { tilt: 6 }),
    "near-rock": on(2, Math.min(w - 12, w * 0.965 + 25 * u), 4, { behind: true, tilt: 16 }),
    "corner-grass": on(2, w * 0.035 + 11 * u, 6, { tilt: 14 }),
    "near-grass": on(2, w * 0.935 - 13 * u, 6, { tilt: -12 }),
    furrow: { ...on(2, w * 0.3), y: groundY(w * 0.3) + 34 },
    "far-furrow": { ...on(2, w * 0.68), y: groundY(w * 0.68) + 30 },
  };
}
function eggsOutOfSight() {
  const foot = document.querySelector("footer").getBoundingClientRect();
  return Object.entries(eggSpots())
    .filter(([, at]) => !at || underPage(at.x, at.y - 9 * at.k, 9 * at.k) || (at.x > foot.left - 14 && at.x < foot.right + 14 && at.y > foot.top - 2 && at.y - 18 * at.k < foot.bottom))
    .map(([key]) => key);
}

// Halloween: where the pumpkins are, { key, field, x, y (its foot), k }: on the
// posts of the fence, by the barn, and two big ones on the nearest field.
function pumpkinSpots() {
  const w = innerWidth;
  const u = Math.max(0.7, Math.min(1.35, innerHeight / 800));
  const posts = [];
  for (let x = w * 0.6; x <= w * 0.96; x += 44 * u) if (Math.abs(x - w * 0.895) > 34 * u) posts.push(x); // the scarecrow is in front of some
  const many = Math.min(6, Math.ceil(posts.length / 2));
  const fence = Array.from({ length: many }, (_, i) => posts[Math.round((i * (posts.length - 1)) / Math.max(1, many - 1))]);
  return [
    ...fence.map((x, i) => ({ key: `fence-${i}`, field: 1, x, y: midY(x) - 25 * u, k: 0.92 * u })),
    { key: "barn", field: 0, x: barnAt.right + 12 * u, y: farY(barnAt.right + 12 * u) + 7 * u, k: 0.8 * u },
    { key: "big", field: 2, x: w * 0.6, y: groundY(w * 0.6) + 12 * u, k: 1.6 * u },
    { key: "small", field: 2, x: w * 0.455, y: groundY(w * 0.455) + 8 * u, k: 1.25 * u },
  ];
}
// … and where the scarecrow may be: on his post, looking your way or pointing;
// off it, a little nearer the barn each time; and back as if nothing had
// happened. In the order he goes in.
function crowSpots() {
  const w = innerWidth;
  const u = Math.max(0.7, Math.min(1.35, innerHeight / 800));
  const on = (field, x, more) => ({ field, x, y: [farY, midY, groundY][field](x) + 4 * u, k: u * [0.66, 0.8, 0.95][field], ...more });
  const home = (more) => on(2, w * 0.895, { onPost: true, ...more });
  return [
    home({ pose: "out", tilt: -15 }),
    home({ pose: "point", tilt: -8 }),
    on(2, w * 0.84, { pose: "down", tilt: 7 }),
    on(2, w * 0.7, { pose: "reach", step: true, face: -1 }),
    on(1, w * 0.545, { pose: "out" }),
    on(2, w * 0.37, { pose: "wave", tilt: 12 }),
    on(1, w * 0.172 + 14 * u, { pose: "down", tilt: 14, behind: true }),
    on(0, barnAt.right - 2 * u, { pose: "point", face: 1, tilt: 10, behind: true }),
    home({ pose: "out" }),
  ];
}

// ---- Zen mode ------------------------------------------------------------------
// Just the farm: the logo, the weather sign, the search box and the workspaces
// fade away. The button in the corner turns it on and off, for new tabs too;
// typing brings it all back on this one. zen.js starts a page in it.

const zenButton = document.getElementById("toggle-zen");
const zen = () => document.documentElement.classList.contains("zen");
let zenTimer = null;
function setZen(on) {
  const page = document.documentElement;
  clearTimeout(zenTimer);
  page.classList.add("zen-fade");
  page.classList.remove("zen-still");
  void page.offsetWidth; // so that what was hidden fades in from where it is
  page.classList.toggle("zen", on);
  zenTimer = setTimeout(() => {
    page.classList.remove("zen-fade");
    page.classList.toggle("zen-still", on);
  }, on ? 1250 : 500);
  nameZen();
  // Rain falls, and what is on the hills shows, where the boxes were.
  clipProps();
  clipFall();
  if (!on) input.focus();
}
function nameZen() {
  zenButton.textContent = zen() ? "Leave Zen mode" : "Zen mode";
}
nameZen();
zenButton.addEventListener("click", () => {
  localStorage.setItem("tabstead.zen", zen() ? "off" : "on");
  setZen(!zen());
});
document.addEventListener("keydown", (e) => {
  if (!zen() || e.altKey) return;
  const mod = e.metaKey || e.ctrlKey;
  const typed = e.key.length === 1 && !mod && !(e.key === " " && document.activeElement.matches("button"));
  if (typed || (mod && e.key.toLowerCase() === "v")) setZen(false); // with the search box ready for it
});

// ---- the weather ---------------------------------------------------------------
// The sign in the corner and what falls from the sky. Rain, snow and fog are
// in front of the whole farm but not of the search box, the cards or the sign.

const sign = document.getElementById("weather");
const fall = document.getElementById("fall");

function drawWeather() {
  drawScene();
  drawSign(sign, weather, { night: sky.name === "night" });
  document.documentElement.toggleAttribute("data-snow", !!weather?.forecast.snowLying && sky.sun.altitude > 4);
  document.documentElement.dataset.weather = weather?.forecast.kind || "";
  // Out at sea on Columbus Day there is a storm of its own.
  drawFall(fall, columbus?.squall ? { ...weather?.forecast, kind: "rain", fall: 0.9 } : weather?.forecast, windAcross());
  // The animals dress for it, and feel it.
  const feel = feelOf(weather?.forecast);
  for (const name of ["bundled", "snowy", "windy"]) fall.parentElement.classList.toggle(name, feel[name]);
  clipFall();
}

function clipFall() {
  if (!fall.childElementCount) return;
  const holes = (zen() ? [] : [document.getElementById("bar"), sign.firstElementChild, ...grid.querySelectorAll(".card")])
    .map((el) => el?.getBoundingClientRect())
    .filter((b) => b?.width)
    .map(({ left: x, top: y, width: wide, height: high }) => {
      const r = 14;
      return `M${x + r} ${y} h${wide - 2 * r} a${r} ${r} 0 0 1 ${r} ${r} v${high - 2 * r} a${r} ${r} 0 0 1 ${-r} ${r} h${-(wide - 2 * r)} a${r} ${r} 0 0 1 ${-r} ${-r} v${-(high - 2 * r)} a${r} ${r} 0 0 1 ${r} ${-r} Z`;
    });
  fall.style.clipPath = `path(evenodd, "M0 0 H${innerWidth} V${innerHeight} H0 Z ${holes.join(" ")}")`;
}

async function loadWeather() {
  if (asked.get("weather")) return;
  const next = await send("weather").catch(() => weather);
  if (JSON.stringify(next) === JSON.stringify(weather)) return;
  weather = next;
  drawWeather();
}

// The copies of what stands on the hills are above the page's boxes, as the
// animals are. Where the workspace cards are they are cut away, so that only
// the drawing under the cards shows there.
function clipProps() {
  const box = grid.getBoundingClientRect();
  const hole = !zen() && box.width && box.height ? ` M${box.left - 6} ${box.top - 6} H${box.right + 6} V${box.bottom + 6} H${box.left - 6} Z` : "";
  const cut = `path(evenodd, "M0 0 H${innerWidth} V${innerHeight} H0 Z${hole}")`;
  for (const el of props) el.style.clipPath = cut;
  const layer = document.getElementById("animals");
  layer.style.setProperty("--cut", cut); // for others that need it
  // The ocean on Columbus Day goes behind each of the page's boxes.
  const holes = [...document.querySelectorAll("html:not(.zen) :is(#bar, #panel, #weather .board, #grid .card)")]
    .map((el) => el.getBoundingClientRect())
    .filter((b) => b.width && b.height)
    .map((b) => {
      const r = 14;
      return `M${b.x + r} ${b.y} h${b.width - 2 * r} a${r} ${r} 0 0 1 ${r} ${r} v${b.height - 2 * r} a${r} ${r} 0 0 1 ${-r} ${r} h${-(b.width - 2 * r)} a${r} ${r} 0 0 1 ${-r} ${-r} v${-(b.height - 2 * r)} a${r} ${r} 0 0 1 ${r} ${-r} Z`;
    });
  layer.style.setProperty("--sea", `path(evenodd, "M0 0 H${innerWidth} V${innerHeight} H0 Z ${holes.join(" ")}")`);
}
const clipped = new ResizeObserver(() => {
  clipProps();
  clipFall();
});
clipped.observe(grid);
clipped.observe(panel); // it pushes the cards down

// ---- birds ---------------------------------------------------------------------
// Now and then a few birds cross the sky (see birds.js), from sunrise to
// sunset; at night they are asleep. Not in rain and snow, and not for those
// who would rather nothing moved.

const birdLayer = document.getElementById("birds");
function flyBirds(options = {}) {
  const look = underCloud(sky.look, weather?.forecast.cloud ?? 0);
  return flyBy({ layer: birdLayer, light: (hex) => mix(hex, look.tint, look.shade), season: season(), ...options });
}
globalThis.flyBirds = flyBirds;
const season = () => seasonAt(now(), timeZone, sky.place.lat);
const birdsAwake = () => sky.sun.altitude > 0;
globalThis.birdsAwake = birdsAwake;
const tooRough = () => (weather?.forecast.fall || 0) > 0.3; // they sit out rain and snow

// Where a bird can sit: along the fence, on the barn's roof and the silo, on
// the search box, the crow on the scarecrow's hat, and at night the owl on
// top of the barn (or of the silo, when there is something up there). Not where the page covers it, nor in front of what
// the day has put there.
function birdSpots() {
  if (!barnAt) return [];
  const w = innerWidth;
  const u = Math.max(0.7, Math.min(1.35, innerHeight / 800));
  const kb = 0.66 * u;
  const drawn = (v) => Number(v.toFixed(1)); // the scale things are drawn at, see n() in drawScene()
  const wrongs = fools?.wrong ?? new Set();
  const eggs = easterDay(holidayNow(), timeZone);
  const mended = fathers?.state?.fixed ?? {}; // on Father's Day, nobody sits on that
  const covers = [...document.querySelectorAll("html:not(.zen) :is(#logo, #bar, #panel, #grid .card, #weather .board)")].map((el) => el.getBoundingClientRect()).filter((b) => b.width);
  const seen = ({ x, y, k }) => x > 24 && x < w - 24 && !covers.some((b) => b.right > x - 26 * k && b.left < x + 30 * k && b.bottom > y - 46 * k && b.top < y + 4);
  const spots = [];
  const crow = w * (wrongs.has("scarecrow") ? 0.12 : 0.895);
  const roamer = halloween?.state?.crow; // undefined but on Halloween
  const carvings = halloween?.state ? pumpkinSpots().filter((s) => s.field === 1).map((s) => s.x) : thanksgiving?.state ? harvestSpots().shocks.map((s) => s.x) : [];
  const eggPost = w * 0.6 + 44 * u * Math.floor((w * 0.36 * 0.9) / (44 * u)); // see eggSpots()
  for (let i = 0; w * 0.6 + i * 22 * u <= w * 0.96; i++) {
    const x = w * 0.6 + i * 22 * u; // the posts, and halfway between them
    if (Math.abs(x - crow) < 36 * u || carvings.some((at) => Math.abs(x - at) < 26 * u) || (eggs && Math.abs(x - eggPost) < 24 * u) || (wrongs.has("lollies") && i % 2 === 0) || Math.abs(i / 2 - mended.fence) < 1.4) continue;
    spots.push({ key: `fence-${i}`, place: "fence", x, y: midY(x) - (i % 2 ? 21.4 : 26.6) * u, k: 0.5 * u, z: 4 });
  }
  if (!fools?.visiting) {
    const flag = presidentsDay(holidayNow(), timeZone) || columbus?.state || eggs;
    for (const [i, [x, y]] of [[37, 12.6], [83, 12.6], [60, -2], [155, 11.6]].entries()) {
      if ((i === 2 && flag) || (i === 3 && (wrongs.has("pencil") || mended.silo || july?.state))) continue;
      const owls = !birdsAwake() && i === (flag ? 3 : 2);
      spots.push({ key: `roof-${i}${owls ? "-owl" : ""}`, place: owls ? "peak" : "roof", x: barnAt.left + 8 * kb + x * drawn(kb), y: barnAt.top + 6 * kb + y * drawn(kb), k: (owls ? 0.58 : 0.42) * u, z: 2 });
    }
  }
  // Unless there is an egg on it, or it is not itself.
  if (!(eggs && easter?.laid.some(({ key }) => key === "scarecrow")) && (roamer === undefined || (roamer?.onPost && !roamer.hat && !roamer.tilt)))
    spots.push({ key: `hat-${Math.round(crow)}`, place: "hat", x: crow, y: groundY(crow) + 4 * u - 111.3 * drawn(0.95 * u), k: 0.66 * u, z: 6 });
  const box = document.getElementById("bar").getBoundingClientRect();
  const onBox = [];
  for (let i = 0, x = box.left + 34; !zen() && !input.value && x < box.right - 34; i++, x += 24) onBox.push({ key: `box-${i}`, place: "box", x, y: box.top + 1, k: 0.56 * Math.min(1.1, Math.max(0.9, u)), z: 8 });
  return [...spots.filter(seen), ...onBox];
}

const stillPage = matchMedia("(prefers-reduced-motion: reduce)").matches;
(function nextBirds(first) {
  setTimeout(() => {
    if (!tooRough() && !columbus?.trip && !memorial?.hushed && !veterans?.skyTaken && !document.hidden && !stillPage && birdsAwake() && birdLayer.childElementCount < 2) flyBirds();
    nextBirds(false);
  }, (first ? 5 + Math.random() * 10 : 28 + Math.random() * 50) * 1000);
})(true);

(function nextBolt() {
  setTimeout(() => {
    if (weather?.forecast.kind === "storm" && !document.hidden && !stillPage) {
      lightning(birdLayer);
      farm?.startle();
    }
    nextBolt();
  }, (9 + Math.random() * 16) * 1000);
})();

// ---- holidays ------------------------------------------------------------------
// See docs/holidays.md.

// Where the rancher stands to blow his horn: out from behind the barn, and
// short of the workspace cards.
function hornSpot() {
  const cards = grid.getBoundingClientRect().left;
  return Math.max(barnAt.door.x + 70, Math.min(barnAt.right + 28, cards - 26));
}

// Where the rancher stands to give the scarecrow its flower: just left of it.
function scarecrowSpot() {
  const u = Math.max(0.7, Math.min(1.35, innerHeight / 800));
  return innerWidth * 0.895 - 60 * u;
}

// Where the rancher stands to watch the mountain unveiled: on the far field,
// just right of the workspace cards, under it.
function mountainSpot() {
  const u = Math.max(0.7, Math.min(1.35, innerHeight / 800));
  return Math.min(innerWidth - 40, (innerWidth + 880) / 2 + 20 * u);
}

// Where the visitors come on April Fools' Day: over the field just right of
// the barn, near enough for a fishing rod from its roof.
function visitAt() {
  const u = Math.max(0.7, Math.min(1.35, innerHeight / 800));
  const x = barnAt.right + 96 * u;
  return { x, y: groundY(x) - 205 * u, ground: groundY(x), roof: { x: barnAt.door.x, y: barnAt.top + 4 * u }, u };
}

// Father's Day: where a bull stands to fix each thing (see MENDABLE in
// fathers.js), on which field, and which way he faces. post: which post of the
// fence.
function mendSpots(post = 1) {
  const w = innerWidth;
  const u = Math.max(0.7, Math.min(1.35, innerHeight / 800));
  const kb = 0.66 * u;
  const hx = barnAt.left + 8 * kb;
  const clear = Math.min(w - 60 * u, (w + 880) / 2 + 40 * u); // as the trees in drawScene()
  const room = w - clear;
  const [treeX, treeK] = room > 150 * u ? [clear + room * 0.3, 1.1 * u] : [w * 0.955, 0.85 * u];
  const inside = (x) => Math.max(30, Math.min(w - 30, x));
  const postX = w * 0.6 + 44 * u * Math.max(1, Math.min(Math.floor((w * 0.36) / (44 * u)) - 1, post));
  return {
    door: { x: inside(hx + 60 * kb + 50), plane: 0, face: -1 },
    silo: { x: inside(hx + 155 * kb - 50), plane: 0, face: 1 },
    tree: { x: inside(treeX - 42 * treeK - 12), plane: 0, face: 1 },
    fence: { x: inside(postX - 52), plane: 1, face: 1 },
    bale: { x: inside(w * 0.105 + 34 * u + 40), plane: 1, face: -1 },
    bale2: { x: inside(w * 0.172 + 26 * u + 40), plane: 1, face: -1 },
    scarecrow: { x: inside(w * 0.895 - 24 * u - 46), plane: 2, face: 1 },
  };
}
// Where the grill stands: somewhere on the nearest field with room for those
// round it that isn't in front of the cards, or at least where it isn't
// itself; `over` where there is no such place. fixed: an x it has to stay at.
// beside: room for one more to the left of it, if there is any to be had.
function grillAt(fixed, beside = 38) {
  const cards = [...document.querySelectorAll(".card")].map((el) => el.getBoundingClientRect());
  const clear = (x, left, right, up) => !cards.some((box) => box.right > x - left && box.left < x + right && box.bottom > groundY(x) - up && box.top < groundY(x) + 6);
  const xs = Array.from({ length: 12 }, (_, i) => innerWidth * (0.24 + i * 0.03));
  const x = fixed ?? xs.find((x) => clear(x, 150, 100, 165)) ?? xs.find((x) => clear(x, 150, 100, 115)) ?? xs.find((x) => clear(x, beside, 38, 100)) ?? xs.find((x) => clear(x, 38, 38, 86)) ?? xs[0];
  return { x, y: groundY(x) + 4, k: 1.15, over: !clear(x, 38, 38, 86) };
}
// Independence Day: where the slices of watermelon lie (SLICES in
// independence.js): { key, field, x, y }, y its foot. Not where the pond is.
function slicesAt() {
  const w = innerWidth;
  const u = Math.max(0.7, Math.min(1.35, innerHeight / 800));
  return SLICES.map(({ key, field, x, dy }) => {
    const deep = field === 1 ? groundY(x * w) - midY(x * w) : fieldDepth();
    return { key, field, x: x * w, y: [farY, midY, groundY][field](x * w) + Math.min(dy * u, deep * 0.62) };
  });
}
// … and what the rancher mows: the middle of the field in between the hay and
// the fence, y(x, f) being f of the way down it.
function lawnAt() {
  return { from: innerWidth * 0.3, to: innerWidth * 0.585, plane: 1, y: (x, f) => midY(x) + f * (groundY(x) - midY(x)) };
}

// How much is in the way of seeing fireworks: 0 … 1, over 0.6 for nothing
// but the cloud lighting up.
function muffled() {
  const air = weather?.forecast;
  if (!air) return 0;
  if (air.kind === "fog" || (air.fall || 0) > 0.3) return 1;
  if (air.cloud >= 0.9) return 0.7;
  return Math.max(0, ((air.cloud - 0.5) / 0.4) * 0.5);
}

// After dark a burst lights up the farm a little in its colour.
function lightUp({ x, y, colour, size }) {
  if (sky.sun.altitude > -4 || stillPage || birdLayer.querySelectorAll(".glow").length > 4) return;
  const wide = muffled() > 0.6;
  const glow = h("div", { class: "glow" });
  glow.style.background = `radial-gradient(${wide ? "ellipse 70% 45%" : `circle ${(size * 4).toFixed(0)}px`} at ${x.toFixed(0)}px ${y.toFixed(0)}px, color-mix(in srgb, ${colour} ${wide ? 22 : 30}%, transparent), transparent)`;
  birdLayer.append(glow);
  setTimeout(() => glow.remove(), 950);
}

const fireworks = createFireworks({
  canvas: document.getElementById("fireworks"),
  horizon: backY,
  dark: () => sky.sun.altitude < -4,
  muffled,
  wind: windAcross,
  onBurst(burst) {
    lightUp(burst);
    // Now and then one makes a few of them jump, unless they have their ear
    // defenders on.
    if (!july?.muffs && Math.random() < 0.3) farm?.startle(0.2);
  },
});
globalThis.fireworks = fireworks;

// ---- recent workspaces ---------------------------------------------------------

const plural = (n, word) => `${n} ${word}${n === 1 ? "" : "s"}`;

let shown = null; // what the cards were last drawn from
let saving = null; // the unsaved workspace whose card is a form just now

function drawGrid(data) {
  shown = data;
  if (saving && !data.workspaces.some((w) => w.id === saving && w.unsaved)) saving = null;
  // Not while you are typing a name; the cards catch up when you are done.
  if (saving && grid.querySelector("form")) return;
  // What had the focus keeps it, wherever its card goes.
  const had = document.activeElement?.closest("#grid .cell") && { ws: document.activeElement.closest(".cell").dataset.ws, save: document.activeElement.matches(".save") };
  const list = data.workspaces
    .filter((w) => !w.archived)
    .sort((a, b) => b.recent - a.recent || a.name.localeCompare(b.name))
    .slice(0, innerHeight < 720 ? MAX_CARDS / 2 : MAX_CARDS); // one row when there's no room for two
  if (!list.length) {
    grid.replaceChildren(h("div", { class: "empty-grid" }, "No workspaces yet. Open the TabStead side panel to make one."));
    return;
  }
  const was = new Map([...grid.children].filter((el) => el.matches("div.cell")).map((el) => [el.dataset.ws, el]));
  const cells = list.map((w) => {
    const here = w.id === data.currentWorkspace;
    const links = w.links.reduce((n, g) => n + g.items.length, 0);
    if (w.id === saving) return saveForm(w, data.sections);
    const info = [w.unsaved ? "Not saved" : null, w.open ? `${plural(w.tabCount, "tab")} open` : plural(w.tabCount, "tab"), links ? plural(links, "saved link") : null].filter(Boolean).join(" · ");
    const card = h(
      "button",
      {
        class: `card${w.open ? " open" : ""}${here ? " here" : ""}`,
        dataset: { perch: "" },
        title: here ? "This window" : w.open ? "Go to its window" : "Open here",
        onclick: async (e) => {
          await send("open", { wsId: w.id, windowId, newWindow: e.metaKey || e.ctrlKey || e.shiftKey });
          leave();
        },
      },
      h("span", { class: "name" }, w.icon ? h("span", { class: "icon" }, w.icon) : null, h("span", { class: "ellipsis" }, w.name)),
      h("span", { class: "info ellipsis" }, info),
      // Shorter on an unsaved one, to leave room for its button.
      h("span", { class: "where" }, w.unsaved ? (here ? "This window" : w.open ? "Another window" : "Closed") : here ? "Open in this window" : w.open ? "Open in another window" : w.section || "Closed")
    );
    const cell = h(
      "div",
      { class: `cell${w.unsaved ? " unsaved" : ""}`, dataset: { ws: w.id } },
      card,
      w.unsaved ? h("button", { class: "save", title: "Name it and put it in a section", "aria-label": `Save ${w.name}`, onclick: () => editSave(w.id) }, "Save") : null
    );
    return was.has(w.id) ? redone(was.get(w.id), cell) : cell;
  });
  if (cells.length !== grid.children.length || cells.some((el, i) => el !== grid.children[i])) grid.replaceChildren(...cells);
  if (had) {
    const cell = [...grid.children].find((el) => el.dataset.ws === had.ws);
    (cell?.querySelector(had.save ? ".save" : ".card") || cell?.querySelector(".card") || input).focus();
  }
}

// A workspace keeps its card for as long as it is there, and only what is on it
// changes: there may be animals standing on it, or on their way to it.
function redone(cell, anew) {
  const [card, next] = [cell, anew].map((el) => el.querySelector(".card"));
  cell.className = anew.className;
  card.className = next.className;
  card.title = next.title;
  card.replaceChildren(...next.childNodes);
  const [save, nextSave] = [cell, anew].map((el) => el.querySelector(".save"));
  if (save && nextSave) save.setAttribute("aria-label", nextSave.getAttribute("aria-label"));
  else if (save) save.remove();
  else if (nextSave) cell.append(nextSave);
  return cell;
}

// Turn a card into the form that saves its workspace, or (null) back again.
function editSave(wsId) {
  const was = saving;
  saving = wsId;
  grid.querySelector("form")?.remove();
  drawGrid(shown);
  const form = grid.querySelector("form");
  if (form) form.elements.name.select();
  else [...grid.children].find((el) => el.dataset.ws === was)?.querySelector(".card")?.focus();
}

function saveForm(w, sections) {
  const name = h("input", { type: "text", name: "name", value: w.name, placeholder: "Workspace name", spellcheck: false, autocomplete: "off", "aria-label": "Workspace name" });
  const section = h("select", { "aria-label": "Section", title: "Section" }, sections.map((s) => h("option", { value: s.id }, s.name)));
  return h(
    "form",
    {
      class: "cell card",
      dataset: { ws: w.id, perch: "" },
      onsubmit: async (e) => {
        e.preventDefault();
        await send("saveWorkspace", { wsId: w.id, name: name.value.trim() || w.name, sectionId: section.value });
        shown = await reloadFinder();
        editSave(null);
      },
      onkeydown: (e) => {
        if (e.key !== "Escape") return;
        e.preventDefault();
        editSave(null);
      },
    },
    name,
    h("div", { class: "row" }, section, h("button", { class: "save", type: "submit" }, "Save"), h("button", { class: "cancel", type: "button", title: "Cancel", "aria-label": "Cancel", onclick: () => editSave(null) }, "✕"))
  );
}

// Close this tab once it has sent you somewhere else (unless it was replaced).
async function leave() {
  if (left) return;
  const me = await chrome.tabs.getCurrent().catch(() => null);
  if (!me) return;
  const others = await chrome.tabs.query({ windowId: me.windowId });
  if (others.length > 1) chrome.tabs.remove(me.id).catch(() => {});
}

// ---- animals -------------------------------------------------------------------

let farm = null;
const toggle = document.getElementById("toggle-animals");
const animalsOn = () => localStorage.getItem("tabstead.animals") !== "off";

function setAnimals() {
  farm?.stop();
  farm = null;
  toggle.textContent = animalsOn() ? "Hide animals" : "Show animals";
  if (!animalsOn()) return;
  farm = startAnimals({
    layer: document.getElementById("animals"),
    // Three fields, furthest first: the hill the barn is on, the one with the
    // fence, and the one in front.
    grounds: [
      { y: farY, scale: 0.78 },
      { y: midY, scale: 0.96 },
      { y: groundY, scale: 1.15 },
    ],
    near: 1.15,
    count: Math.max(4, Math.min(8, Math.round(innerWidth / 240))),
    still: matchMedia("(prefers-reduced-motion: reduce)").matches,
    // At night, and the morning after New Year's Eve.
    sleepy: () => sky.name === "night" || (newYear(holidayNow(), timeZone)?.part === "day" && newYear(holidayNow(), timeZone).hour < 12),
    feel: () => feelOf(weather?.forecast),
    pest: () => roost.pest(),
  });
  globalThis.farm = farm;
}

// A secret: double-click the barn and the rancher comes out after the animals.
// On New Year's Eve and Day he blows his party horn first; on Groundhog Day
// he reads out the forecast in his top hat; at Lunar New Year he sets off
// firecrackers; on Valentine's Day he takes the scarecrow a flower; on
// Presidents' Day he salutes the mountain in his stovepipe hat; on St.
// Patrick's Day he goes for the pot of gold; on April Fools' Day they go for
// him; at Easter he is a rabbit; on Mother's Day his mother comes out too; on
// Memorial Day he runs after nobody, and lays a poppy at the flagpole; on
// Father's Day he mows the lawn; on Independence Day he reads out a declaration;
// on Columbus Day he asks who sails with him; at Halloween he is a ghost; on
// Veterans Day he marches them across the hill; at Thanksgiving there is a
// parade, and the day after he looks for his hat; at Hanukkah he
// brings out a dreidel he carved; in December, and at Christmas, he conducts a
// carol.
document.addEventListener("dblclick", (e) => {
  if (!farm || !barnAt || e.target.closest("#bar, #panel, .card, footer, .animal")) return;
  if (e.clientX < barnAt.left || e.clientX > barnAt.right || e.clientY < barnAt.top || e.clientY > barnAt.bottom) return;
  if (fools?.visiting) return; // he is up on the roof
  const ny = newYear(holidayNow(), timeZone);
  const lny = lunarNewYear(holidayNow(), timeZone);
  const pd = presidentsDay(holidayNow(), timeZone);
  if (memorialDay(holidayNow(), timeZone)) memorial?.call();
  else if (mothersDay(holidayNow(), timeZone)) mothers?.call();
  else if (fathersDay(holidayNow(), timeZone)) fathers?.call();
  else if (independenceDay(holidayNow(), timeZone)?.part === "day") july?.call();
  else if (columbusDay(holidayNow(), timeZone)) columbus?.call();
  else if (halloweenDay(holidayNow(), timeZone)?.part === "day") halloween?.call();
  else if (veteransDay(holidayNow(), timeZone)) veterans?.call();
  else if ((thanksgivingDay(holidayNow(), timeZone)?.part ?? "week") !== "week") thanksgiving?.call();
  else if (easterDay(holidayNow(), timeZone)?.part === "day") {
    farm.celebrate(barnAt.door, { chaseAfter: true, act: "bunny", hat: "bunny", words: "hop hop!", at: hornSpot() });
  } else if (foolsDay(holidayNow(), timeZone)) farm.turnTables(barnAt.door);
  else if (patricksDay(holidayNow(), timeZone)) patrick?.seekGold(barnAt.door);
  else if (valentinesDay(holidayNow(), timeZone) && !lunarMainDay(lny)) {
    farm.court(barnAt.door, { chaseAfter: true, at: scarecrowSpot(), given: () => valentine?.given() });
  } else if (pd && !lunarMainDay(lny)) {
    // He salutes the mountain, then after them.
    farm.celebrate(barnAt.door, { chaseAfter: true, act: "salute", hat: "top", words: pd.seconds < UNVEIL_NOON ? "wait till noon!" : "magnificent!", at: hornSpot(), facing: innerWidth });
  } else if (lny) {
    // Firecrackers, then after them.
    farm.celebrate(barnAt.door, { chaseAfter: true, act: "crackers", words: lny.day === 15 ? "happy lantern festival!" : "happy new year!", at: hornSpot() });
  } else if (groundhogDay(holidayNow(), timeZone)) {
    const words = groundhog?.forecast ? WORDS[groundhog.forecast] : "not yet!";
    farm.celebrate(barnAt.door, { chaseAfter: true, act: "read", hat: "top", words, at: hornSpot() });
  } else if (!ny && hanukkahDay(holidayNow(), timeZone, sky.place) && (christmasDay(holidayNow(), timeZone)?.part ?? "advent") === "advent") hanukkah?.call();
  else if (christmasDay(holidayNow(), timeZone)) christmas?.call();
  else if (ny) farm.celebrate(barnAt.door, { chaseAfter: true, words: `happy ${ny.year}!`, at: hornSpot() });
  else farm.chase(barnAt.door);
});

toggle.addEventListener("click", () => {
  localStorage.setItem("tabstead.animals", animalsOn() ? "off" : "on");
  setAnimals();
});
document.getElementById("open-settings").addEventListener("click", () => chrome.runtime.openOptionsPage());

// ---- start ---------------------------------------------------------------------

setAnimals(); // before the first drawing: the mountain on Presidents' Day carves who is on the farm
drawWeather();
loadWeather();
addEventListener("resize", () => {
  drawScene();
  clipFall();
});
setInterval(loadWeather, 10 * 60_000);
chrome.storage.onChanged.addListener((changes) => (changes.weather || changes.cfg) && loadWeather());
chrome.storage.onChanged.addListener((changes) => changes.cfg && loadHolidays());
setInterval(drawScene, 60_000); // the sky moves on
document.addEventListener("visibilitychange", () => {
  if (document.hidden) return;
  drawScene();
  loadWeather();
});
startNewYear({
  now: holidayNow,
  timeZone,
  layer: document.getElementById("animals"),
  fireworks,
  farm: () => farm,
  barn: () => barnAt && { door: barnAt.door, spot: hornSpot() },
  redraw: () => drawScene(),
  still: stillPage,
  dark: () => sky.sun.altitude < -4,
});
startLunar({
  now: holidayNow,
  timeZone,
  layer: document.getElementById("animals"),
  sky: birdLayer,
  fireworks,
  farm: () => farm,
  barn: () => barnAt && { door: barnAt.door, spot: hornSpot() },
  place: () => sky.place,
  sunUp: () => sky.sun.altitude,
  fields: [midY, groundY],
  weather: () => weather?.forecast || null,
  wind: windAcross,
  redraw: () => drawScene(),
  still: stillPage,
});
valentine = startValentine({
  now: holidayNow,
  timeZone,
  layer: document.getElementById("animals"),
  farm: () => farm,
  barn: () => barnAt && { door: barnAt.door },
  scarecrow: scarecrowSpot,
  redraw: () => drawScene(),
  still: stillPage,
});
startPresidents({
  now: holidayNow,
  timeZone,
  layer: document.getElementById("animals"),
  farm: () => farm,
  barn: () => barnAt && { door: barnAt.door },
  spot: mountainSpot,
  redraw: () => drawScene(),
  still: stillPage,
});
patrick = startPatrick({
  now: holidayNow,
  timeZone,
  layer: document.getElementById("animals"),
  farm: () => farm,
  barn: () => barnAt && { door: barnAt.door },
  at: potAt,
  covered: (spot) => {
    const { x, y, k } = potAt(spot);
    return [...grid.querySelectorAll(".card")].some((el) => {
      const card = el.getBoundingClientRect();
      return card.right > x - 30 * k && card.left < x + 30 * k && card.bottom > y - 45 * k && card.top < y;
    });
  },
  lucky: (year) => fourLeafAt(year, { w: innerWidth, top: groundY }),
  redraw: () => drawScene(),
  still: stillPage,
});
easter = startEaster({
  now: holidayNow,
  timeZone,
  layer: document.getElementById("animals"),
  farm: () => farm,
  barn: () => barnAt && { door: barnAt.door, spot: hornSpot() },
  place: () => sky.place,
  grounds: [
    { y: farY, scale: 0.78 },
    { y: midY, scale: 0.96 },
    { y: groundY, scale: 1.15 },
  ],
  spots: eggSpots,
  hidden: eggsOutOfSight,
  busy: () => !!fools?.visiting,
  redraw: () => drawScene(),
  still: stillPage,
});
mothers = startMothers({
  now: holidayNow,
  timeZone,
  layer: document.getElementById("animals"),
  farm: () => farm,
  barn: () => barnAt && { door: barnAt.door },
  grounds: [
    { y: farY, scale: 0.78 },
    { y: midY, scale: 0.96 },
    { y: groundY, scale: 1.15 },
  ],
  hangsAt: () => {
    const kb = 0.66 * Math.max(0.7, Math.min(1.35, innerHeight / 800));
    return { x: barnAt.left + (8 + HUNG.x) * kb, y: barnAt.top + (6 + HUNG.y) * kb, w: HUNG.w * kb, h: HUNG.h * kb };
  },
  seen: (x, y) => x > 0 && x < innerWidth && y < innerHeight && !underPage(x, y, 3),
  redraw: () => drawScene(),
  still: stillPage,
});
memorial = startMemorial({
  now: holidayNow,
  timeZone,
  layer: document.getElementById("animals"),
  farm: () => farm,
  barn: () => barnAt && { door: barnAt.door },
  pole: poleAt,
  place: () => sky.place,
  birds: () => roost,
  seen: (x, y) => x > 0 && x < innerWidth && y < innerHeight && !underPage(x, y, 3),
  redraw: () => drawScene(),
  still: stillPage,
});
fathers = startFathers({
  now: holidayNow,
  timeZone,
  layer: document.getElementById("animals"),
  farm: () => farm,
  barn: () => barnAt && { door: barnAt.door },
  spots: mendSpots,
  lawn: lawnAt,
  grill: grillAt,
  nearest: 2,
  wet: () => (weather?.forecast.fall || 0) > 0,
  redraw: () => drawScene(),
  still: stillPage,
});
globalThis.fathers = fathers;
july = startIndependence({
  now: holidayNow,
  timeZone,
  layer: document.getElementById("animals"),
  sky: birdLayer,
  fireworks,
  farm: () => farm,
  barn: () => {
    if (!barnAt) return null;
    const kb = 0.66 * Math.max(0.7, Math.min(1.35, innerHeight / 800));
    const k = Number(kb.toFixed(1)); // as it is drawn, see n() in drawScene()
    return { door: barnAt.door, spot: hornSpot(), box: barnAt, silo: { x: barnAt.left + 8 * kb + 132 * k, y: barnAt.top + 6 * kb, k } };
  },
  rack: (x) => grillAt(x, 100),
  ready: () => grid.childElementCount > 0, // the cards are there
  horizon: backY,
  grounds: [farY, midY, groundY],
  slicesAt,
  seen: (x, y) => x > 0 && x < innerWidth && y < innerHeight && !underPage(x, y, 3),
  light: (hex, keep) => inLight(hex, keep),
  dark: () => sky.sun.altitude < -4,
  place: () => sky.place,
  redraw: () => drawScene(),
  still: stillPage,
});
globalThis.july = july;
columbus = startColumbus({
  now: holidayNow,
  timeZone,
  layer: document.getElementById("animals"),
  sky: birdLayer,
  farm: () => farm,
  barn: () => barnAt && { door: barnAt.door, spot: innerWidth * 0.3, hay: { x: innerWidth * 0.172 - 4 } },
  horizon: backY,
  grounds: [farY, midY, groundY],
  seen: (x, y) => x > 0 && x < innerWidth && y < innerHeight && !underPage(x, y, 3),
  light: (hex, keep) => inLight(hex, keep),
  dark: () => sky.sun.altitude < -4,
  clear: () => (weather?.forecast.cloud ?? 0) < 0.85 && !(weather?.forecast.fall > 0),
  gale: () => Math.min(1, (weather?.forecast.wind || 0) / 45),
  flock: () => flyBirds({ way: "geese", fromLeft: false }),
  bolt: () => lightning(birdLayer),
  empty: () => roost.scare(),
  logo: () => document.getElementById("logo").getBoundingClientRect(),
  redraw: () => drawScene(),
  weather: drawWeather,
  still: stillPage,
});
globalThis.columbus = columbus;
halloween = startHalloween({
  now: holidayNow,
  timeZone,
  layer: document.getElementById("animals"),
  sky: birdLayer,
  farm: () => farm,
  barn: () => {
    if (!barnAt) return null;
    const kb = 0.66 * Math.max(0.7, Math.min(1.35, innerHeight / 800));
    return { door: barnAt.door, x: barnAt.left + 8 * kb, y: barnAt.top + 6 * kb, k: Number(kb.toFixed(1)) }; // as it is drawn, see n() in drawScene()
  },
  grounds: [farY, midY, groundY],
  pumpkins: pumpkinSpots,
  post: () => ({ x: innerWidth * 0.895 }),
  hides: crowSpots,
  seen: (x, y) => x > 0 && x < innerWidth && y < innerHeight && !underPage(x, y, 3),
  light: (hex, keep) => inLight(hex, keep),
  dark: () => sky.sun.altitude < 0,
  moon: () => (sky.moon.altitude > 4 && (weather?.forecast.cloud ?? 0) < 0.8 ? inSky(sky.moon, 0) : null),
  rough: tooRough,
  place: () => sky.place,
  redraw: () => drawScene(),
  still: stillPage,
});
globalThis.halloween = halloween;
veterans = startVeterans({
  now: holidayNow,
  timeZone,
  layer: document.getElementById("animals"),
  farm: () => farm,
  barn: () => barnAt && { door: barnAt.door },
  pole: poleAt,
  mail: mailAt,
  grounds: [farY, midY, groundY],
  light: (hex, keep) => inLight(hex, keep),
  wet: () => (weather?.forecast.fall || 0) > 0,
  geese: flyBirds,
  place: () => sky.place,
  redraw: () => drawScene(),
  still: stillPage,
});
globalThis.veterans = veterans;
thanksgiving = startThanksgiving({
  now: holidayNow,
  timeZone,
  layer: document.getElementById("animals"),
  sky: birdLayer,
  farm: () => farm,
  barn: () => barnAt && { door: barnAt.door },
  grounds: [farY, midY, groundY],
  crow: () => innerWidth * 0.895,
  pond: () => ({ x: innerWidth * 0.77, y: midY(innerWidth * 0.77) - 12 }),
  light: (hex, keep) => inLight(hex, keep),
  dark: () => sky.sun.altitude < -4,
  tabs: () => (shown?.workspaces ?? []).filter((w) => !w.archived).reduce((sum, w) => sum + (w.tabCount || 0), 0),
  pumpkin: (c) => pumpkin({ key: "table", x: 0, y: 0, k: 0.86 }, null, { c }),
  place: () => sky.place,
  redraw: () => drawScene(),
  still: stillPage,
});
globalThis.thanksgiving = thanksgiving;
hanukkah = startHanukkah({
  now: holidayNow,
  timeZone,
  layer: document.getElementById("animals"),
  farm: () => farm,
  barn: () => barnAt && { door: barnAt.door },
  grounds: [farY, midY, groundY],
  light: (hex, keep) => inLight(hex, keep),
  glow: () => Math.max(0.3, Math.min(1, (8 - sky.sun.altitude) / 14)),
  cards: () => {
    const box = grid.getBoundingClientRect();
    return box.width && box.height ? box : null;
  },
  place: () => sky.place,
  redraw: () => drawScene(),
  still: stillPage,
});
globalThis.hanukkah = hanukkah;
christmas = startChristmas({
  now: holidayNow,
  timeZone,
  layer: document.getElementById("animals"),
  farm: () => farm,
  barn: () => {
    if (!barnAt) return null;
    const kb = 0.66 * Math.max(0.7, Math.min(1.35, innerHeight / 800));
    const k = Number(kb.toFixed(1)); // as it is drawn, see n() in drawScene()
    return { door: barnAt.door, box: barnAt, ridge: { x: barnAt.left + 8 * kb + 60 * k, y: barnAt.top + 6 * kb - 2 * k } };
  },
  grounds: [farY, midY, groundY],
  light: (hex, keep) => inLight(hex, keep),
  place: () => sky.place,
  cards: () => {
    const box = grid.getBoundingClientRect();
    return box.width && box.height ? box : null;
  },
  // Below the weather sign and the logo, where they are.
  overhead: (x1, x2) => Math.max(0, ...[...document.querySelectorAll("#logo, #bar, #panel, #weather .board")].map((el) => el.getBoundingClientRect()).filter((b) => b.width && b.right > x1 && b.left < x2).map((b) => b.bottom)),
  moon: () => (sky.moon.altitude > 8 && (weather?.forecast.cloud ?? 0) < 0.8 ? inSky(sky.moon, 0) : null),
  lying: () => !!weather?.forecast.snowLying,
  dawn: () => sky.sun.altitude < -4,
  trying: () => !!(holidays?.page || holidays?.holiday),
  // The lights of Hanukkah come first.
  busy: () => hanukkah?.duty?.name === "lighting" || (hanukkah?.into !== null && hanukkah?.into > -60 && hanukkah.into < 5),
  redraw: () => drawScene(),
  still: stillPage,
});
globalThis.christmas = christmas;
const roost = createRoost({
  layer: document.getElementById("animals"),
  spots: birdSpots,
  farm: () => farm,
  awake: birdsAwake,
  rough: () => tooRough() || !!columbus?.trip, // nor is there anywhere to land
  on: animalsOn,
  season,
  still: stillPage,
});
globalThis.roost = roost;
input.addEventListener("input", () => roost.scare("box")); // you are busy there
fools = startFools({
  now: holidayNow,
  timeZone,
  layer: document.getElementById("animals"),
  farm: () => farm,
  visitAt,
  hidden: wrongOutOfSight,
  redraw: () => drawScene(),
  still: stillPage,
});
groundhog = startGroundhog({
  now: holidayNow,
  timeZone,
  layer: document.getElementById("animals"),
  farm: () => farm,
  barn: () => barnAt && { door: barnAt.door },
  spot: () => ({ x: burrowX(), y: groundY(burrowX()) }),
  ground: groundY,
  place: () => sky.place,
  forecast: () => weather?.forecast || null,
  sunX: () => inSky(sky.sun, 0).x,
  dark: () => sky.sun.altitude < -2,
  redraw: () => drawScene(),
  still: stillPage,
  z: 5, // the front field's, as its animals
});
loadHolidays();

(async () => {
  windowId = (await chrome.windows.getCurrent()).id;
  const finder = createFinder({
    input,
    chip: document.getElementById("chip"),
    results: document.getElementById("results"),
    hints: document.getElementById("hints"),
    windowId,
    listWhenEmpty: false,
    escapeClears: true,
    // Addresses and searches load in this tab.
    goTo: (url, newWindow) => {
      if (newWindow) return send("openUrl", { url, newWindow: true });
      left = true;
      location.assign(url);
    },
    done: (item, how = {}) => {
      input.value = "";
      input.dispatchEvent(new Event("input"));
      // After a command, a new icon or a new name you are still here, and
      // after a split view, which this tab is half of.
      if (!how.split && !["command", "do-icon", "do-rename"].includes(item.kind)) leave();
    },
    // A split view is made with this tab.
    splitFrom: async () => (await chrome.tabs.getCurrent().catch(() => null))?.id,
    cancel: () => input.blur(),
    changed: ({ active }) => (panel.hidden = !active),
  });
  reloadFinder = () => finder.load();
  const reload = async () => {
    drawGrid(await finder.load());
    clipFall();
  };
  await reload();
  chrome.storage.onChanged.addListener(debounce(reload, 250));
  chrome.tabs.onUpdated.addListener(debounce((_id, info) => info.url && reload(), 400));
  document.addEventListener("keydown", (e) => {
    // Typing anywhere goes to the search box, except into another field, and
    // except for the space that presses a button.
    const on = document.activeElement;
    if (on.matches("input, select") || (e.key === " " && on.matches("button, a"))) return;
    if (e.key.length === 1 && !e.metaKey && !e.ctrlKey && !e.altKey) input.focus();
  });
  input.focus();
})();
