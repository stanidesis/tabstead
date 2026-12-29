// What there is to draw at Thanksgiving (docs/holidays.md): the turkey and what
// it hides in, the paper feathers the animals have made themselves, the
// rancher's net and what he really wants with it, the table, and the harvest
// that is out all week.

import { edge } from "./shade.js";

const NS = "http://www.w3.org/2000/svg";
const INK = "#1c0e24";
const n = (v) => v.toFixed(1);
const part = (colour, width = 0.8) => `fill="shade(${colour})" stroke="${edge(colour)}" stroke-width="${width}" stroke-linejoin="round" stroke-linecap="round"`;
const stroke = (colour, width) => `fill="none" stroke="${colour}" stroke-width="${width}" stroke-linecap="round" stroke-linejoin="round"`;

// ---- the turkey ----------------------------------------------------------------------
// On a 60 × 60 frame, facing right, its feet on y = 60. What it does goes by
// data-pose, and what it has on by its classes (newtab.css).

const plume = (turn, long, wide, colours) => {
  const [main, band, tip] = colours;
  return `<g transform="translate(21 41) rotate(${turn})"><path d="M0 0 Q${-wide} ${-long * 0.45} ${-wide} ${-long * 0.8} Q${-wide} ${-long} 0 ${-long} Q${wide} ${-long} ${wide} ${-long * 0.8} Q${wide} ${-long * 0.45} 0 0 Z" ${part(tip, 0.7)}/><path d="M0 0 Q${-wide} ${-long * 0.45} ${-wide} ${n(-long * 0.8)} Q0 ${n(-long * 0.96)} ${wide} ${n(-long * 0.8)} Q${wide} ${-long * 0.45} 0 0 Z" fill="${band}"/><path d="M0 0 Q${-wide} ${-long * 0.45} ${n(-wide * 0.96)} ${n(-long * 0.68)} Q0 ${n(-long * 0.84)} ${n(wide * 0.96)} ${n(-long * 0.68)} Q${wide} ${-long * 0.45} 0 0 Z" fill="shade(${main})"/></g>`;
};
const HAT = `<ellipse cx="0" cy="0" rx="12.4" ry="2.9" ${part("#b97b40")}/><path d="M-7.2 0 q-0.4 -8.4 7.2 -8.4 q7.6 0 7.2 8.4 z" ${part("#d19455")}/><path d="M-7 -1.9 q7 2.1 14 0" ${stroke("#6b2647", 1.8)}/>`;
const straws = (d, width = 1.6) => `<path d="${d}" ${stroke("#c9861f", width)}/>`;

export function drawTurkey() {
  const back = [-104, -80, -56, -32, -8, 16, 38].map((a) => plume(a, 34, 5.6, ["#8a4a26", "#f08a24", "#fff1d6"])).join("");
  const front = [-92, -68, -44, -20, 4, 27].map((a) => plume(a, 25, 4.8, ["#a85c2c", "#ffcf3f", "#d8432a"])).join("");
  const leg = (x, cls) => `<path class="leg ${cls}" d="M${x} 50 v8.4 h4.6 M${x} 58.4 h-2.4" ${stroke("#e8892a", 2.3)}/>`;
  const head = `<g class="head"><path d="M30 42 Q38 37 37 25 L46 25 Q48.6 40 37 48 Z" ${part("#7fb0cf")}/>
        <circle cx="42" cy="20" r="8" ${part("#9cc8df")}/><circle cx="37.6" cy="23.4" r="1.7" fill="#ff8fa3" opacity="0.6"/>
        <path d="M44.6 25.4 q4.6 1.6 3.6 8.6 q-1 4 -4 2.6 q-3 -2 -1.6 -6 q0.4 -3 2 -5.2 z" ${part("#d8322b", 0.6)}/>
        <path d="M46.4 20 l9 3.2 l-9 3.6 z" ${part("#ffb23e", 0.6)}/><path d="M46.6 23.3 h6" ${stroke("#c47a1a", 0.7)}/>
        <path d="M46.6 15.6 q4.4 1 4 5.6 q0 4.4 -2 4.6 q-2 -0.4 -1.4 -4 q0 -3 -2.4 -4.6 z" ${part("#e2453a", 0.6)}/>
        <g class="eye"><circle cx="38.8" cy="18.6" r="2.5" ${part("#fff", 0.5)}/><circle cx="45" cy="18.4" r="2.5" ${part("#fff", 0.5)}/><g class="pupil"><circle cx="39.4" cy="18.7" r="1.4" fill="${INK}"/><circle cx="45.6" cy="18.5" r="1.4" fill="${INK}"/></g></g>
        <g class="shut"><path d="M36.6 19 q2.2 1.8 4.4 0 M42.8 18.8 q2.2 1.8 4.4 0" ${stroke(INK, 1.1)}/></g>
        <g class="borrowed" transform="translate(41.4 13.4) rotate(-7)">${HAT}</g></g>`;
  // Two arms on a stick, a shirt and a hat: the other scarecrow.
  const crow = `<g class="crow-suit"><path d="M7 37 H56" ${stroke("#8a5a3a", 3)}/>${straws("M6 37 l-5 -5 M6 37 h-7 M6 37 l-5 4 M57 37 l5 -5 M57 37 h6 M57 37 l5 4", 2)}<g class="crow-arm"><path d="M44 32 h13 v9 h-13 z" ${part("#d8432a")}/></g>
        <path d="M6 32 h10 q14 -5 30 0 v9 h-5 l1.6 12 q-12 5 -26 0 l1.4 -12 h-12 z" ${part("#d8432a")}/><path d="M24 34 v17 M35 34 v17" ${stroke("#6b2647", 1.8)}/>
        <g transform="translate(41.4 13) rotate(4)"><path d="M-13.4 0 h26.8 l-5 -2.4 q-1.2 -9 -8.4 -9 q-7.2 0 -8.4 9 z" ${part("#8a5a3a")}/></g></g>`;
  const hay = `<g class="haystack"><path d="M1 54 Q-2 40 8 30 Q10 14 30 9 Q50 14 52 30 Q62 40 59 54 Q45 58.6 30 57 Q14 58.6 1 54 Z" ${part("#ffd35a")}/>
        ${straws("M8 50 l5 -9 M16 53 l3 -11 M27 54 l1 -9 M40 53 l-2 -10 M50 51 l-4 -9 M12 35 l6 -7 M44 27 l5 7 M24 20 l4 -6 M33 18 l5 4 M22 41 l3 -7 M36 42 l4 -7")}${straws("M1 54 l-6 1 M59 54 l6 1 M30 9 l-3 -5 M30 9 l4 -5 M8 30 l-5 -3 M52 30 l5 -3", 1.8)}
        <path d="M31 25 h17 q3 4.6 0 9.4 h-17 q-3 -4.6 0 -9.4 z" fill="#5b3216"/><g class="eye"><circle cx="36" cy="29.8" r="3" ${part("#fff", 0.5)}/><circle cx="43.4" cy="29.8" r="3" ${part("#fff", 0.5)}/><g class="pupil"><circle cx="36.8" cy="29.9" r="1.7" fill="${INK}"/><circle cx="44.2" cy="29.9" r="1.7" fill="${INK}"/></g></g></g>`;
  return `<svg xmlns="${NS}" viewBox="0 0 60 60" aria-hidden="true"><g class="whole">
      <g class="fan">${back}${front}</g>${leg(24, "l1")}${leg(31, "l2")}
      <g class="own"><path d="M8 40 Q10 28 26 29 Q40 30 41 41 Q40 54 25 54 Q10 53 8 40 Z" ${part("#7a4526")}/><path d="M31 33 Q41 35 40.6 43 Q38 52 28 53 Q36 44 31 33 Z" fill="shade(#9a5c34)"/>
        <g class="wing"><path d="M12 38 Q22 32 32 39 Q30 50 19 49 Q12 46 12 38 Z" ${part("#5f3219")}/><path d="M15 43 q6 3 13 -0.6 M16.6 46 q4 1.6 8 0" ${stroke("#c98f52", 1.2)}/></g>
        ${head}<g class="napkin"><path d="M35 34 Q41 38 47 33.6 L46 47 Q40 51 33.6 46 Z" ${part("#fffaf0", 0.6)}/><path d="M35 38.4 q6 3 11.4 0 M34.4 42.4 q6 3 11.4 0 M38.4 36.6 l-0.8 12 M42.4 36.4 l0.2 12" ${stroke("#d8432a", 1)}/></g></g>
      ${crow}${hay}</g></svg>`;
}

// ---- what the animals wear -----------------------------------------------------------
// Paper, crayon and too much tape. by, hy: the middle of its body and of its
// head. Nobody got it quite right: [how long each feather is, and whether
// somebody has been at it].

const PAPER = ["#d8432a", "#f08a24", "#ffcf3f", "#5f9a3d", "#8a4fa3", "#2f7fb8"];
const FEATHERS = {
  sheep: [[1], [1], [1], [1], [1]],
  cow: [[1.1], [0.8], [1.15], [0.85], [1.05]],
  bull: [[1.7]], // one, but it is a big one
  horse: [[1.1], [1.2], [1.3], [1.2], [1.1]],
  dog: [[1, 1], [1.1], [1, 1], [0.9], [1.1, 1]], // chewed
  pig: [[0.7], [1.1], [0.7], [1.1], [0.7]],
  goat: [[0.45, 1], [1.1], [0.4, 1], [0.5, 1]], // eaten
};
export function paperTail(kind, by, seed) {
  const list = FEATHERS[kind];
  const step = Math.min(27, 112 / list.length);
  return `<g class="paper-tail"><g transform="translate(15 ${by - 3})">${list
    .map(([size, bitten], i) => {
      const long = 19 * size;
      const wide = 3.9 * Math.min(1.5, size + 0.1);
      const colour = PAPER[(seed + i) % PAPER.length];
      const top = bitten ? `L${-wide} ${n(-long * 0.8)} l${n(wide * 0.6)} 2 l${n(wide * 0.5)} -3 l${n(wide * 0.5)} 3.4 L${wide} ${n(-long * 0.86)}` : `L${-wide} ${n(-long * 0.8)} Q0 ${n(-long * 1.25)} ${wide} ${n(-long * 0.8)}`;
      return `<g transform="rotate(${n(-58 + (i - (list.length - 1) / 2) * step)})"><path d="M-1.6 0 ${top} L1.6 0 Z" ${part(colour, 0.6)}/><path d="M0 -3 V${n(-long * 0.76)} M0 ${n(-long * 0.4)} l${n(-wide * 0.55)} -2.4 M0 ${n(-long * 0.4)} l${n(wide * 0.55)} -2.4 M0 ${n(-long * 0.62)} l${n(-wide * 0.5)} -2.2 M0 ${n(-long * 0.62)} l${n(wide * 0.5)} -2.2" ${stroke("#4a2238", 0.6)} opacity="0.55"/></g>`;
    })
    .join("")}</g></g>`;
}
// What holds it on; and on some a beak, with elastic.
export const tape = (by) => `<g class="paper-tail" fill="#fffdf2" fill-opacity="0.86" stroke="#d8cfae" stroke-width="0.4"><rect x="-6" y="-1.7" width="12" height="3.4" transform="translate(16 ${by - 4}) rotate(36)"/><rect x="-6" y="-1.7" width="12" height="3.4" transform="translate(16 ${by - 4}) rotate(-42)"/></g>`;
export const paperBeak = (hy) => `<g class="paper-beak"><path d="M40 ${hy - 2} Q44 ${hy + 1.6} 45.4 ${hy + 3} M60 ${hy - 2} Q56 ${hy + 1.6} 54.6 ${hy + 3}" ${stroke("#fffaf0", 0.7)}/><path d="M53 ${hy + 6} q4 1.6 3 7 q-1.4 3.6 -4 1.8 q-2 -2.4 -0.8 -5.4 z" ${part("#d8322b", 0.6)}/><path d="M44.4 ${hy + 2.2} L55.8 ${hy + 2.2} L51 ${hy + 11.4} Z" ${part("#ffb23e", 0.6)}/><path d="M46.4 ${hy + 4.6} h7.4" ${stroke("#c47a1a", 0.7)}/></g>`;

// ---- the rancher's -------------------------------------------------------------------

// In his hand, at 33.2, 11 of his frame when his arm is up.
export const netHeld = `<g class="net"><path d="M33.2 16 V-13" ${stroke("#8a5433", 2)}/><path d="M23 -20 Q21 -45 33 -50 Q46 -46 43.4 -20 Z" fill="#fffaf0" fill-opacity="0.34" stroke="#e8dfc8" stroke-width="0.7"/><path d="M26 -22 Q25 -38 33 -49 M33.2 -19 V-50 M40.4 -22 Q42 -38 33 -49 M22.6 -28 Q33 -24 43.8 -28 M22.8 -36 Q33 -32 43.8 -36 M26 -43 Q33 -40 41 -43" ${stroke("#e8dfc8", 0.8)}/><ellipse cx="33.2" cy="-19" rx="10.4" ry="3.6" ${stroke("#5a5266", 1.9)}/></g>`;
const HEART = "M0 2.2 C-3 0.2 -2.4 -2 -1.1 -2 Q-0.2 -2 0 -1 Q0.2 -2 1.1 -2 C2.4 -2 3 0.2 0 2.2 Z";
const card = (w, h) => `<rect x="${-w / 2}" y="${-h}" width="${w}" height="${h}" rx="0.8" ${part("#fffaf0", 0.6)}/><path transform="translate(0 ${n(-h * 0.52)}) scale(${n(w / 8)})" d="${HEART}" fill="#e2522f"/>`;
export const cardHeld = `<g class="card-held"><g transform="translate(33.2 10) rotate(-66)">${card(13, 16)}</g></g>`;
// All day it has been sticking out of his back pocket.
export const cardInPocket = `<g class="card-pocket"><g transform="translate(13.6 45) rotate(-14)">${card(9, 11)}</g><path d="M11.4 42.6 h6.4 v7.6 q-3.2 1.6 -6.4 0 z" ${part("#34507c", 0.6)}/></g>`;
// Got somebody.
export const netOver = `<g class="net-over"><path d="M7 33 Q5 6 14 -4 Q25 -12 36 -4 Q45 6 43 33 Q25 39 7 33 Z" fill="#fffaf0" fill-opacity="0.3" stroke="#e8dfc8" stroke-width="0.8"/><path d="M14 34 Q12 8 21 -7 M25 36 V-9 M36 34 Q38 8 29 -7 M6.4 22 Q25 28 43.6 22 M7 11 Q25 17 43 11 M10 1 Q25 6 40 1" ${stroke("#e8dfc8", 0.9)}/><path d="M7 33 Q25 39 43 33" ${stroke("#5a5266", 2)}/><path d="M43 34 L62 46" ${stroke("#8a5433", 2.2)}/></g>`;
export const CARD = `<svg xmlns="${NS}" viewBox="-10 -14 20 18">${card(13, 11)}</svg>`; // on the ground

// ---- the harvest ---------------------------------------------------------------------

// Corn stalks tied in a bundle, standing on 0, 0, 70 high.
export function cornShock({ x, y, k, c, i = 0 }) {
  const blade = (d, colour, width) => `<path d="${d}" fill="none" stroke="${c(colour)}" stroke-width="${width}" stroke-linecap="round" stroke-linejoin="round"/>`;
  const cob = (x, y, turn) => `<g transform="translate(${x} ${y}) rotate(${turn})"><path d="M-3 4 q-1 -12 3 -15 q4 3 3 15 z" fill="shade(${c("#ffcf3f")})"/><path d="M-4 5 q-2.6 -8 0.6 -11 q2 5 3.4 11 z M4 5 q2.6 -8 -0.6 -11 q-2 5 -3.4 11 z" fill="shade(${c("#a9b45a")})"/></g>`;
  return `<g class="shock" transform="translate(${n(x)} ${n(y)}) scale(${n(k * (i % 2 ? -1 : 1))} ${n(k)})">
      ${blade("M-9 0 Q-5 -30 -15 -62 M-3 0 Q-2 -34 -5 -69 M3 0 Q2 -34 6 -66 M9 0 Q5 -30 16 -58", "#c9a04a", 3.6)}
      ${blade("M-13 -52 q-12 -2 -15 9 M-4 -56 q-9 -10 -17 -8 M5 -54 q9 -10 17 -4 M14 -48 q11 -2 13 9 M-8 -34 q-14 -2 -17 8 M8 -36 q13 -4 17 5 M-6 -14 q-10 0 -13 7 M7 -16 q10 -1 13 7", "#b3a04c", 3.2)}
      ${blade("M-15 -62 l-3 -8 M-15 -62 l3 -8 M-5 -69 l-3 -7 M-5 -69 l3 -8 M6 -66 l-2 -8 M6 -66 l4 -7 M16 -58 l0 -8 M16 -58 l6 -6", "#e3c06a", 2)}
      ${cob(-8, -40, -16)}${cob(8, -45, 14)}
      <path d="M-9 -23 Q0 -18.6 9 -23" fill="none" stroke="${c("#c8402a", 0.2)}" stroke-width="4" stroke-linecap="round"/><path d="M0 -20 l-6 7 M0 -20 l5 8" stroke="${c("#c8402a", 0.2)}" stroke-width="2.4" stroke-linecap="round"/></g>`;
}
// Square bales, two and one on top, and a gourd, standing on 0, 0.
export function baleStack({ x, y, k, c }) {
  const bale = (x, y) => `<g transform="translate(${x} ${y})"><path d="M-25 -28 H25 V0 H-25 Z" fill="shade(${c("#eab23c")})"/><path d="M-25 -28 l6 -5 H31 l-6 5 z" fill="${c("#ffd973")}"/><path d="M25 -28 l6 -5 V-5 L25 0 z" fill="${c("#b8801f")}"/><path d="M-12 0 V-28 l6 -5 M12 0 V-28 l6 -5" fill="none" stroke="${c("#a8691a")}" stroke-width="2"/><path d="M-21 -20 h6 M-7 -22 h11 M-8 -9 h10 M15 -15 h6 M-21 -7 h5 M16 -5 h5 M-3 -15 h7" fill="none" stroke="${c("#c98f26")}" stroke-width="1.7" stroke-linecap="round"/></g>`;
  const gourd = `<g transform="translate(17 -61)"><path d="M-8 0 Q-13 -9 -5 -13 Q-4 -18 -1 -22 L3 -21 Q3 -16 6 -12 Q13 -7 8 0 Q0 3 -8 0 Z" fill="shade(${c("#f1c94f")})"/><path d="M-4 0 Q-7 -7 -1 -14 M4 0 Q7 -6 2 -13" fill="none" stroke="${c("#5f9a3d")}" stroke-width="1.5"/></g>`;
  return `<g class="bales" transform="translate(${n(x)} ${n(y)}) scale(${n(k)})" stroke-linejoin="round">${bale(-27, 0)}${bale(27, 0)}${bale(2, -28)}${gourd}<path d="M-54 0 l-8 2 M56 0 l9 1 M-30 1 l-6 3 M30 1 l7 3" stroke="${c("#c98f26")}" stroke-width="2" stroke-linecap="round"/></g>`;
}
export const LEAF = "M0 7 V3 M0 3.4 Q-3.4 5 -4.4 2.4 L-7 1.4 L-5 -0.6 L-6 -3.6 L-3 -3 L-2.4 -6 L0 -8 L2.4 -6 L3 -3 L6 -3.6 L5 -0.6 L7 1.4 L4.4 2.4 Q3.4 5 0 3.4 Z";
export const LEAVES = ["#d8432a", "#f08a24", "#ffb23e", "#b5541f", "#e3b341"];
// Those that have come down. [how far across, how far down the hill, field]
const LYING = [[0.03, 0.5, 1], [0.27, 0.25, 1], [0.41, 0.6, 1], [0.62, 0.8, 1], [0.86, 0.35, 1], [0.97, 0.7, 1], [0.84, 0.3, 0], [0.9, 0.55, 0], [0.95, 0.25, 0], [0.035, 0.4, 2], [0.2, 0.62, 2], [0.36, 0.72, 2], [0.5, 0.45, 2], [0.66, 0.66, 2], [0.79, 0.5, 2], [0.86, 0.72, 2]];
export const fallen = (field, { w, u, c, top, deep }) =>
  LYING.filter((l) => l[2] === field)
    .map(([fx, down], i) => `<path d="${LEAF}" transform="translate(${n(fx * w)} ${n(top(fx * w) + down * deep(fx * w))}) rotate(${(i * 97) % 360}) scale(${n(u * [0.7, 0.85, 1][field])} ${n(u * [0.4, 0.5, 0.62][field])})" fill="${c(LEAVES[(i * 3 + field) % LEAVES.length])}" stroke="${c("#6b3216")}" stroke-width="0.7"/>`)
    .join("");

// ---- dinner --------------------------------------------------------------------------
// The table, `wide` px, its feet on y = 0 and its top TABLE px higher; and at its
// right end the chair. There is no meat on it anywhere.

export const TABLE = 41;
export const CHAIR = { x: 40, seat: 27 }; // from the end of the table to the middle of the chair
const steam = (x, y) => `<path class="steam" d="M${x} ${y} q-3 -4 0 -8 t0 -8 M${x + 6} ${y - 1} q-3 -4 0 -8 t0 -7" fill="none" stroke="#fffaf0" stroke-width="1.5" stroke-linecap="round" opacity="0.6"/>`;
function dishes(c) {
  const wood = c("#a9713a");
  const tin = (rim) => `<path d="M-17 -6 h34 l-4 6 h-26 z" fill="shade(${c("#b9c0cc")})"/><path d="M-19 -6 q0 -3.4 3 -3 q2 -2 4.4 0 q2.2 -2 4.4 0 q2.2 -2 4.4 0 q2.2 -2 4.4 0 q2.2 -2 4.4 0 q2.4 -2 4.4 0 q2.6 -2 4.4 0 q3 -0.4 3 3 z" fill="shade(${c(rim)})"/>`;
  return {
    // Whole; half gone; and what is there the next morning.
    pumpkinpie: [
      `${tin("#d19455")}<path d="M-15 -8 q15 -7 30 0 z" fill="shade(${c("#d9731c")})"/><path d="M-4 -11 q-2 -6 4 -7 q6 1 4 7 q-4 2 -8 0 z" fill="shade(${c("#fffaf0")})"/>`,
      `${tin("#d19455")}<path d="M-15 -8 q8 -5 13 -4.6 l1 5 z" fill="shade(${c("#d9731c")})"/>`,
      `${tin("#d19455")}<path d="M-2 -7.6 l1.6 0.8 M5 -7 l2 0.4 M-9 -7.4 l1.4 0.8" stroke="${c("#d9731c")}" stroke-width="1.8" stroke-linecap="round"/>`,
    ],
    applepie: [
      `${tin("#e0a04e")}<path d="M-15 -8 q15 -13 30 0 z" fill="shade(${c("#e8b15f")})"/><path d="M-9 -11.6 l4 3.6 M-2 -14 l5 6 M5 -13.4 l5 4.6 M9 -11.6 l-4 3.6 M2 -14 l-5 6 M-5 -13.4 l-5 4.6" stroke="${c("#a8691a")}" stroke-width="1.4" stroke-linecap="round"/>${steam(-3, -17)}`,
      `${tin("#e0a04e")}<path d="M0 -8 l1 -6.6 q8 1 14 6.6 z" fill="shade(${c("#e8b15f")})"/>`,
      `${tin("#e0a04e")}<path d="M7 -7.8 l0.6 -4.6 q4 1 7 4.6 z" fill="shade(${c("#e8b15f")})"/>`,
    ],
    corn: [0, 1, 2].map((level) => `<ellipse cy="-2.4" rx="20" ry="3.6" fill="shade(${wood})"/>${[[-9, -6, -8], [8, -6, 6], [0, -11, -3]].slice(level === 2 ? 1 : 0, 3).map(([x, y, turn], i) => `<g transform="translate(${x} ${y}) rotate(${turn})"><rect x="-9.6" y="-3.2" width="19.2" height="6.4" rx="3.2" fill="shade(${c(level === 2 || (level && i === 1) ? "#f1e2b4" : "#ffcf3f")})"/><path d="M-7 -1 h14 M-7 1.3 h14" stroke="${c("#d99a1f")}" stroke-width="0.8" stroke-dasharray="1.5 1.1"/><path d="M-9.6 0 q-5 -4 -6.4 0 q1.4 3.4 6.4 1 z" fill="${c("#8cbf4e")}"/></g>`).join("")}`),
    bread: [
      `<rect x="-20" y="-4" width="40" height="4" rx="1.6" fill="shade(${wood})"/><path d="M-16 -4 q-4 -13 8 -13 h16 q12 0 8 13 z" fill="shade(${c("#d99a55")})"/><path d="M-7 -16.6 q3 3 2 6 M1 -16.8 q3 3 2 6 M9 -16 q2.6 3 1.6 6" fill="none" stroke="${c("#fbe2b4")}" stroke-width="1.8" stroke-linecap="round"/>`,
      `<rect x="-20" y="-4" width="40" height="4" rx="1.6" fill="shade(${wood})"/><path d="M0 -4 V-17 h8 q12 0 8 13 z" fill="shade(${c("#d99a55")})"/><path d="M0 -4 q-4 -13 0 -13 q4 3 3.4 13 z" fill="${c("#fbe2b4")}"/><path d="M-13 -4 l4 -3 l5 3 z" fill="${c("#fbe2b4")}"/>`,
      `<rect x="-20" y="-4" width="40" height="4" rx="1.6" fill="shade(${wood})"/><path d="M8 -4 V-12 q12 -4 9 8 z" fill="shade(${c("#d99a55")})"/><circle cx="-8" cy="-5" r="1" fill="${c("#fbe2b4")}"/><circle cx="-3" cy="-5" r="1.3" fill="${c("#fbe2b4")}"/>`,
    ],
    cranberries: [0, 1, 2].map((level) => `${level === 2 ? "" : [[-8, 0], [-3, 0], [3, 0], [8, 0], [-5, 4], [1, 4.4], [6, 3.6]].slice(0, level ? 4 : 7).map(([x, y]) => `<circle cx="${x}" cy="${-11 - y}" r="3" fill="shade(${c("#c81e3a")})"/>`).join("")}<path d="M-14 -11 h28 q-1 11 -9 11 h-10 q-8 0 -9 -11 z" fill="shade(${c("#fffaf0")})"/><path d="M-13 -7.6 h26" stroke="${c("#2f7fb8")}" stroke-width="1.6"/>`),
    carrots: [0, 1, 2].map((level) => `${level === 2 ? `<path d="M-6 -4 q-4 -7 -9 -6 M-6 -4 q-2 -8 -6 -10" fill="none" stroke="${c("#5f9a3d")}" stroke-width="2" stroke-linecap="round"/>` : [[-6, -5, -4], [2, -5, 5], [-2, -9.4, 0]].slice(0, level ? 1 : 3).map(([x, y, turn]) => `<g transform="translate(${x} ${y}) rotate(${turn})"><path d="M-8 -3 Q8 -3.6 17 0.6 Q6 3.6 -8 3 Z" fill="shade(${c("#f08a24")})"/><path d="M-8 0 q-6 -6 -10 -4 M-8 0 q-6 -1 -10 1 M-8 0 q-5 3 -9 5" fill="none" stroke="${c("#5f9a3d")}" stroke-width="2" stroke-linecap="round"/></g>`).join("")}<ellipse cy="-1.4" rx="20" ry="2.6" fill="shade(${c("#fffaf0")})"/>`),
    rolls: [0, 1, 2].map((level) => `${[[-8, -9], [0, -10], [8, -9], [-4, -14], [4, -14]].slice(0, [5, 2, 0][level]).map(([x, y]) => `<ellipse cx="${x}" cy="${y}" rx="5.4" ry="4.4" fill="shade(${c("#e8b15f")})"/>`).join("")}<path d="M-16 -9 h32 l-3 9 h-26 z" fill="shade(${c("#b8803f")})"/><path d="M-15 -6 h30 M-14 -3 h28 M-9 -9 l2 9 M0 -9 v9 M9 -9 l-2 9" stroke="${c("#8a5a2a")}" stroke-width="1"/>`),
  };
}
const MENU = ["pumpkinpie", "corn", "applepie", "carrots", "rolls", "cranberries", "bread", "pumpkinpie"];

// seats: how far along it everybody sits (px). level: 0 laid, 1 they have had
// some, 2 what is left. pumpkin: draws one, for the middle. missing: the slice
// nobody owns up to.
export function table({ wide, seats, level, c, u = 1, middle }) {
  const kinds = dishes(c);
  const cloth = c("#fff4e2");
  const check = c("#e2703a");
  const drop = 20;
  const waves = Array.from({ length: Math.round(wide / 24) }, () => wide / Math.round(wide / 24));
  const hem = waves.map((step) => `q${n(-step / 2)} 7 ${n(-step)} 0`).join(" ");
  const leg = (x) => `<path d="M${n(x)} ${-TABLE + 10} V0" stroke="${c("#8a5a34")}" stroke-width="6.4" stroke-linecap="round"/>`;
  const top = -TABLE;
  const between = seats.slice(1).map((x, i) => (x + seats[i]) / 2);
  const spots = between.length ? between : [wide / 2];
  const mid = Math.floor((spots.length - 1) / 2);
  const plate = (x) => `<ellipse cx="${n(x)}" cy="${top + 4.4}" rx="13" ry="3" fill="shade(${c("#fffdf8")})"/><ellipse cx="${n(x)}" cy="${top + 4.2}" rx="8.6" ry="1.8" fill="${c("#e6dccb")}"/>${level < 2 ? `<path d="M${n(x - 5)} ${top + 3.6} q2 -3 4 -0.6 q2 -3 4.6 0.4 z" fill="${c(["#8cbf4e", "#d9731c", "#ffcf3f"][Math.round(x) % 3])}"/>` : `<circle cx="${n(x - 3)}" cy="${top + 4}" r="0.9" fill="${c("#d99a55")}"/><circle cx="${n(x + 3)}" cy="${top + 4.4}" r="0.7" fill="${c("#d99a55")}"/>`}`;
  const chairX = wide + CHAIR.x;
  const chair = `<g class="chair"><path d="M${chairX - 19} ${-CHAIR.seat} V0 M${chairX + 19} ${-CHAIR.seat} V0 M${chairX - 19} -10 H${chairX + 19}" stroke="${c("#8a5433")}" stroke-width="4.4" stroke-linecap="round"/><path d="M${chairX + 20} ${-CHAIR.seat} V-84" stroke="${c("#8a5433")}" stroke-width="5" stroke-linecap="round"/><path d="M${chairX + 24} -84 q-9 -8 -8 4 V-46 q4 3 8 0 z" fill="shade(${c("#b8622a")})"/><rect x="${chairX - 23}" y="${-CHAIR.seat - 4}" width="46" height="6" rx="2.6" fill="shade(${c("#b8622a")})"/><path d="M${chairX - 20} ${-CHAIR.seat - 4} q20 -7 38 0 z" fill="shade(${c("#c8402a")})"/></g>`;
  return `<svg xmlns="${NS}" viewBox="-30 -120 ${n(wide + 130)} 130" width="${n(wide + 130)}" height="130" aria-hidden="true" stroke-linejoin="round">
      ${chair}
      <g class="spread">${leg(16)}${leg(wide - 16)}${wide > 420 ? leg(wide / 2) : ""}
        <path d="M0 ${top + 7} H${n(wide)} V${top + drop} ${hem} Z" fill="shade(${cloth})"/>
        <clipPath id="drop"><path d="M0 ${top + 7} H${n(wide)} V${top + drop} ${hem} Z"/></clipPath>
        <g clip-path="url(#drop)" fill="none" stroke="${check}" stroke-width="5" opacity="0.5"><path d="M0 ${top + 12} H${n(wide)} M0 ${top + 22} H${n(wide)}"/><path d="${Array.from({ length: Math.ceil(wide / 12) }, (_, i) => `M${i * 12 + 4} ${top + 6} V${top + 30}`).join(" ")}"/></g>
        <path d="M4 ${top - 1} H${n(wide - 4)} L${n(wide + 2)} ${top + 8} H-2 Z" fill="shade(${c("#fffaf0")})"/></g>
      ${[...seats, wide - 13].map(plate).join("")}
      ${spots.map((x, i) => `<g transform="translate(${n(x)} ${top + 3})"><g class="dish" data-dish="${i === mid ? "middle" : MENU[(i > mid ? i - 1 : i) % MENU.length]}" style="--i:${i}">${i === mid ? middle : kinds[MENU[(i > mid ? i - 1 : i) % MENU.length]][level]}</g></g>`).join("")}
    </svg>`;
}

// What he had been trying to give it all day.
export const INVITATION = `<svg xmlns="${NS}" viewBox="0 0 240 160"><path d="M8 8 h224 v144 h-224 z" fill="none" stroke="#e2703a" stroke-width="2" stroke-dasharray="7 4"/>
    ${[[20, 22, -30], [220, 22, 40], [20, 138, 200], [220, 138, 120]].map(([x, y, a], i) => `<path d="${LEAF}" transform="translate(${x} ${y}) rotate(${a}) scale(1.4)" fill="${LEAVES[i]}" stroke="#6b3216" stroke-width="0.6"/>`).join("")}
    <g text-anchor="middle" fill="#5b3216"><text x="120" y="38" font-size="15">Dear Turkey,</text><text x="120" y="67" font-size="21" fill="#c8402a">you're invited</text><text x="120" y="89" font-size="15">to Thanksgiving dinner.</text><text x="120" y="110" font-size="13">4 o'clock. We saved you a seat.</text><text x="120" y="137" font-size="11">(please stop running)</text></g></svg>`;

