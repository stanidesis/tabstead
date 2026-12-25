// St. Patrick's Day on the farm (docs/holidays.md).
//
// All of March 17th the animals wear green, clover grows in the grass, the
// pond is dyed green, and a rainbow comes down on a pot of gold. Nobody gets
// the gold: when an animal, the rancher or a click comes too near, or ten
// minutes are up, the pot is gone, and turns up somewhere else with its
// rainbow. One animal has forgotten to wear green and gets pinched for it,
// until at noon it turns up in the biggest hat on the farm (setLucky() in
// animals.js). At 3:17 pm the rancher plays the fiddle and they step dance.
// One four-leaf clover is hidden in the grass, in a new place every year.

import { fourLeaf, JIG_AT, LUCKY_NOON, patricksDay } from "../lib/holidays.js";

const n = (v) => v.toFixed(1);
const BANDS = ["#ff5f5a", "#ff9d45", "#ffe45c", "#74dd72", "#74ccff", "#b98cff"];

const ARRIVE = 2.4; // seconds for the rainbow to come
const GO = 1.1; // … and to go

// Where the pot can stand: which field, and how far across the page. Clear of
// the hay, the pond and the scarecrow. The first few are at the sides, where
// there is room beside a full two rows of workspace cards.
export const POT_SPOTS = [
  { field: 2, x: 0.105 },
  { field: 1, x: 0.875 },
  { field: 1, x: 0.955 },
  { field: 2, x: 0.17 },
  { field: 1, x: 0.25 },
  { field: 2, x: 0.7 },
  { field: 1, x: 0.47 },
  { field: 2, x: 0.3 },
  { field: 1, x: 0.34 },
  { field: 2, x: 0.56 },
  { field: 1, x: 0.53 },
  { field: 2, x: 0.8 },
];

// ---- the rainbow and the pot --------------------------------------------------

// How the two come and go: { since } seconds since they came, or { going }.
const comes = (pot, what) => {
  const t = pot.going ?? pot.since;
  return `class="${what} ${pot.going !== undefined ? "going" : "coming"}" style="animation-delay:-${Math.min(t, 60).toFixed(2)}s"`;
};

// From behind the hill the pot is on, up over the page and down on the other
// side. x, y: its foot. w: the page's width. strength: 0 … 1. double: a
// second one outside it, its colours the other way round, as in real rain.
export function rainbow({ x, y, w, u, strength, double, pot }) {
  if (strength <= 0.02) return "";
  const way = x < w / 2 ? 1 : -1;
  const ry = y - 46 * u;
  const rx = Math.max(ry * 0.85, w * 0.44);
  const wide = 7.5 * u;
  const arc = (grow, colour, opacity) => `<path d="M${n(x - way * grow)} ${n(y + 60 * u)} V${n(y)} a${n(rx + grow)} ${n(ry + grow)} 0 0 ${way > 0 ? 1 : 0} ${n(way * 2 * (rx + grow))} 0 v${n(60 * u)}" stroke="${colour}" stroke-width="${n(wide + 0.8)}"${opacity ? ` opacity="${opacity}"` : ""}/>`;
  const bow = BANDS.map((colour, i) => arc((2.5 - i) * wide, colour)).join("");
  const outer = double ? `<g opacity="0.45">${BANDS.map((colour, i) => arc((9 + i) * wide, colour)).join("")}</g>` : "";
  return `<g ${comes(pot, "rainbow")}><g fill="none" opacity="${strength.toFixed(2)}">${bow}${outer}</g></g>`;
}

// The pot, its feet at x, y, k times its own size (about 60 across). lit:
// glowing, after dark.
export function potOfGold({ x, y, k, c, lit, pot }) {
  const gold = `shade(${c("#ffcf3f", lit ? 0.9 : 0.45)})`;
  const rim = c("#c98a1c", lit ? 0.7 : 0.3);
  const coin = (cx, cy, turn = 0) => `<ellipse cx="${cx}" cy="${cy}" rx="7" ry="4.6" transform="rotate(${turn} ${cx} ${cy})" fill="${gold}" stroke="${rim}" stroke-width="1"/>`;
  const heap = [[-14, -43, -12], [14, -43, 14], [-5, -45, 6], [6, -46, -8], [-9, -49, 10], [9, -49, -14], [0, -51, 0], [-2, -55, 18], [5, -54, -20]].map((a) => coin(...a)).join("");
  const iron = `shade(${c("#40384c")})`;
  const spark = (sx, sy, r, late) => `<path class="glint" style="animation-delay:-${late}s" transform="translate(${sx} ${sy}) scale(${r})" d="M0,-6 l1.5,4.5 l4.5,1.5 l-4.5,1.5 l-1.5,4.5 l-1.5,-4.5 l-4.5,-1.5 l4.5,-1.5 z" fill="#fffbe0"/>`;
  return `<g transform="translate(${n(x)} ${n(y)}) scale(${k.toFixed(3)})"><g ${comes(pot, "gold-pot")}>
      ${lit ? `<defs><radialGradient id="potglow"><stop offset="0" stop-color="#ffe08a" stop-opacity="0.6"/><stop offset="0.5" stop-color="#ffd35a" stop-opacity="0.26"/><stop offset="1" stop-color="#ffd35a" stop-opacity="0"/></radialGradient></defs><ellipse cx="0" cy="-40" rx="84" ry="66" fill="url(#potglow)"/>` : ""}
      <path d="M-17 -4 l-4 7 M17 -4 l4 7" stroke="${c("#40384c")}" stroke-width="6" stroke-linecap="round"/>
      ${heap}
      <path d="M-25 -38 Q-36 -2 0 0 Q36 -2 25 -38 Z" fill="${iron}"/>
      <rect x="-29" y="-43" width="58" height="8" rx="4" fill="${iron}"/>
      <path d="M-20 -29 q-4 12 4 20" fill="none" stroke="${c("#8a7f99")}" stroke-width="3" stroke-linecap="round" opacity="0.7"/>
      ${coin(24, 1, 8)}${coin(-31, 2, -6)}
      ${spark(-10, -57, 1, 0)}${spark(13, -52, 0.8, 0.9)}${spark(25, -4, 0.7, 1.7)}
    </g></g>`;
}

// ---- the clover ------------------------------------------------------------------

const LEAF = "M0 0 C-1.2 -2 -4.6 -3 -4.2 -5.8 C-3.9 -7.6 -1.2 -7.8 0 -5.8 C1.2 -7.8 3.9 -7.6 4.2 -5.8 C4.6 -3 1.2 -2 0 0 Z";
const leaves = (turns) => turns.map((a) => `<path d="${LEAF}" transform="rotate(${a})"/>`).join("");
const THREE = leaves([0, 118, 242]);
const FOUR = leaves([45, 135, 225, 315]);

// Where the clover grows, always the same: { field, x (of the page's width),
// d (0 … 1 down the field), size, turn, tone }.
const PATCHES = (() => {
  let seed = 317;
  const next = () => ((seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 4294967296);
  const out = [];
  for (const [field, patches] of [[0, 15], [1, 19], [2, 24]]) {
    for (let i = 0; i < patches; i++) {
      const x = (i + 0.15 + next() * 0.7) / patches;
      const d = next();
      const many = 2 + Math.floor(next() * 3);
      for (let j = 0; j < many; j++) out.push({ field, x, dx: (j - (many - 1) / 2) * 13 + next() * 5, d, dy: next() * 7, size: 0.8 + next() * 0.45, turn: next() * 60 - 30, tone: Math.floor(next() * 3) });
    }
  }
  return out;
})();
const TONES = ["#2f8f3e", "#3fa34a", "#257a38"];

// The clover on one field. top(x): its crest; deep(x): how far down it shows.
// skip(x, y): somewhere clover can't grow (the pond).
export function clover({ field, w, top, deep, u, c, skip = () => false }) {
  return `<g class="clover">${PATCHES.filter((p) => p.field === field)
    .map((p) => {
      const x = p.x * w + p.dx * u;
      const y = top(x) + (field === 2 ? [15, 47, 72][Math.floor(p.d * 3)] : 14 * u + p.d * Math.max(0, deep(x) - 30 * u)) + p.dy * u * 0.7;
      if (skip(x, y)) return "";
      return `<g transform="translate(${n(x)} ${n(y)}) rotate(${n(p.turn)}) scale(${(p.size * u * [0.75, 0.95, 1.1][field]).toFixed(2)})" fill="${c(TONES[p.tone])}"><path d="M0 0 q1 5 -1.4 8" fill="none" stroke="${c(TONES[p.tone])}" stroke-width="1.4" stroke-linecap="round"/>${THREE}</g>`;
    })
    .join("")}</g>`;
}

// The one with four leaves: where it is on the page this year.
export function fourLeafAt(year, { w, top }) {
  const { x, low } = fourLeaf(year);
  return { x: x * w, y: top(x * w) + (low ? 73 : 15) };
}
export function fourLeafClover({ x, y, u, c, found }) {
  const glow = found ? `<circle r="15" fill="#ffe08a" opacity="0.45"/><path d="M0,-19 l1.8,5 l5,1.8 l-5,1.8 l-1.8,5 l-1.8,-5 l-5,-1.8 l5,-1.8 z" transform="translate(9 -2)" fill="#fffbe0"/>` : "";
  // Ordinary ones on either side of it, to hide among.
  const beside = [[-12, 2, -14, 0], [12.5, -1, 20, 2], [21, 4, -8, 1]].map(([dx, dy, turn, tone]) => `<g transform="translate(${dx} ${dy}) rotate(${turn}) scale(0.95)" fill="${c(TONES[tone])}">${THREE}</g>`).join("");
  return `<g class="four-leaf${found ? " found" : ""}" transform="translate(${n(x)} ${n(y)}) scale(${(1.1 * u).toFixed(2)})">${beside}${glow}<path d="M0 0 q1 6 -1.4 9.5" fill="none" stroke="${c(TONES[1])}" stroke-width="1.5" stroke-linecap="round"/><g fill="${c(found ? "#5cc85f" : TONES[1], found ? 0.4 : 0)}">${FOUR}</g></g>`;
}

// ---- when ------------------------------------------------------------------------

const DANCE_SECONDS = 48;
const LINE_UP = 28; // seconds before the dance that they start to line up
const COME_OUT = 15; // … and that the rancher comes out with his fiddle

// now(), timeZone: the clock the holidays go by (null when off). layer: the
// animals' layer, which wears the green. farm(): the animals. barn(): the
// barn's door. at(spot): where a pot's spot is on the page: { x, y, k }.
// covered(spot): whether the workspace cards would hide a pot there.
// lucky(year): where the four-leaf clover is: { x, y }.
// redraw(): draw the scene again. still: with nothing to move.
export function startPatrick({ now, timeZone, layer, farm, barn, at, covered, lucky, redraw, still }) {
  let was = null;
  let pot = null; // { spot, since (ms), going (ms) or null } while there is one
  let next = performance.now() + 700; // when the next may come (ms): at first, once the cards are there
  let last = null; // the spot it was at last
  let slot = null; // which ten minutes it came in
  let chasing = false; // the rancher is after it: it waits for him
  let found = null; // the year the four-leaf clover was found
  let jig = null; // { year, farm, from (ms), stage } once they are called to dance

  // Somewhere new, in sight, with nobody near it.
  function choose() {
    const f = farm();
    const near = (s) => {
      const { x } = at(s);
      return f?.animals.some((a) => !a.perch && a.plane === s.field && Math.abs(a.x - x) < 150);
    };
    const seen = POT_SPOTS.filter((s) => !covered(s));
    const others = (seen.length > 1 ? seen : POT_SPOTS).filter((s) => s !== last && !(f?.gathering && s.field === 2));
    if (still) return others[0];
    const free = others.filter((s) => !near(s));
    const from = free.length ? free : others;
    return from.length ? from[Math.floor(Math.random() * from.length)] : POT_SPOTS.find((s) => s !== last);
  }
  function come() {
    pot = { spot: choose(), since: performance.now() - (still ? 60_000 : 0), going: null };
    last = pot.spot;
    redraw();
  }
  // Gone, and back somewhere else in a while.
  function go(wait = 5000 + Math.random() * 8000) {
    if (!pot || pot.going || still) return false;
    pot.going = performance.now();
    next = pot.going + GO * 1000 + wait;
    redraw();
    return true;
  }

  // Too near it: an animal on its field walking up to it, or one held over it.
  function tooNear() {
    const { x, y, k } = at(pot.spot);
    return farm()?.animals.find((a) =>
      a.state === "held" ? Math.hypot(a.x - x, a.y - 28 * a.scale - (y - 25 * k)) < 75 * k : a.onGround && !a.perch && a.plane === pot.spot.field && Math.abs(a.x - x) < 24 * k + 26 * a.scale
    );
  }

  function dance(p, f, ms) {
    if (jig && (jig.farm !== f || jig.year !== p.year)) jig = { ...jig, stage: "over" };
    if ((!jig || jig.year !== p.year) && !f.rancher && !f.gathering && f.animals.length > 1 && p.seconds >= JIG_AT - LINE_UP && p.seconds < JIG_AT + 25) {
      jig = { year: p.year, farm: f, from: ms, stage: "line", spot: f.lineUp(innerWidth / 2 + 30) };
    }
    if (jig?.stage === "line" && barn() && p.seconds >= JIG_AT - COME_OUT && f.fiddle(barn().door, { at: jig.spot, words: "thank you kindly!" })) jig.stage = "tune";
    if (jig?.stage === "tune" && p.seconds >= JIG_AT && ms - jig.from > 11_000 && f.jig(DANCE_SECONDS)) jig.stage = "over";
  }

  function tick() {
    const p = patricksDay(now(), timeZone);
    layer.classList.toggle("lucky-time", !!p);
    farm()?.setLucky(!p ? null : p.seconds < LUCKY_NOON ? "morning" : "afternoon");
    if (!p) {
      if (was) {
        pot = jig = slot = null;
        redraw();
      }
      was = p;
      return;
    }
    if (!was) redraw();
    was = p;
    const ms = performance.now();
    if (pot?.going && ms - pot.going > GO * 1000) {
      pot = null;
      redraw();
    }
    // Under the cards, when there is somewhere it wouldn't be.
    const hidden = pot && covered(pot.spot) && POT_SPOTS.some((s) => !covered(s));
    if (still) return void ((pot && !hidden) || ms < next || come());
    if (document.hidden) return;

    // Every ten minutes it moves on.
    const ten = Math.floor(p.seconds / 600);
    if (!pot && ms >= next) {
      slot = ten;
      come();
    } else if (pot && !pot.going && !chasing && ms - pot.since > ARRIVE * 1000) {
      const who = tooNear();
      if (who) {
        go();
        farm().baffle(who);
      } else if (ten !== slot || hidden) go(1500);
    }
    const f = farm();
    if (chasing && !f?.rancher) chasing = false;
    if (f) dance(p, f, ms);
  }

  // A click on the page: the four-leaf clover, or the pot.
  document.addEventListener("click", (e) => {
    const p = patricksDay(now(), timeZone);
    if (!p || e.target.closest("#bar, #panel, #weather, .card, footer, .animal, button, a, input")) return;
    const leaf = lucky(p.year);
    if (Math.hypot(e.clientX - leaf.x, e.clientY - leaf.y) < 16) {
      found = p.year;
      redraw();
      farm()?.cheer("lucky!");
    } else if (pot) {
      const { x, y, k } = at(pot.spot);
      if (Math.abs(e.clientX - x) < 34 * k && e.clientY < y + 6 && e.clientY > y - 64 * k) go();
    }
  });

  queueMicrotask(tick); // once the page has what this returns, to draw the pot from
  setInterval(tick, 250);
  return {
    get now() {
      return patricksDay(now(), timeZone);
    },
    // Where the pot is just now, and how long it has been there or been
    // going (seconds), for the scene.
    get pot() {
      if (!pot) return null;
      const ms = performance.now();
      return { spot: pot.spot, ...(pot.going ? { going: (ms - pot.going) / 1000 } : { since: (ms - pot.since) / 1000 }) };
    },
    get found() {
      return found;
    },
    // Double-clicking the barn: the rancher goes for the gold. It waits for
    // him, until he dives.
    seekGold(door) {
      const f = farm();
      if (!f || f.rancher) return false;
      if (!pot || pot.going) come();
      const { spot } = pot;
      chasing = f.goForGold(door, { at: at(spot).x, plane: spot.field, words: "every time…", dive: () => ((chasing = false), go()) });
      return chasing;
    },
  };
}
