// Hanukkah, drawn (docs/holidays.md): the menorah the animals built, the ladder
// on wheels, the barn's old lantern on its post, the dreidel, the chocolate
// coins and the scarves. What happens with them is in hanukkah.js.

import { edge } from "./shade.js";

const n = (v) => v.toFixed(1);
const stroke = (colour, width) => `fill="none" stroke="${colour}" stroke-width="${width}" stroke-linecap="round" stroke-linejoin="round"`;
const same = (hex) => hex;

// ---- the menorah ----

const GAP = 23; // between one lamp and the next
const BEAM = 92; // how high the beam is they stand on
export const MENORAH = { half: GAP * 4 + 12, tall: BEAM + 46 };
// Where the nth lamp stands, 1 to 8, from the middle of its foot: the first
// one on the right, as they are put there from right to left. 0: the helper,
// which is higher, in the middle.
export const lampAt = (i) => (i ? { x: (i <= 4 ? 5 - i : 4 - i) * GAP, y: -BEAM - 4 } : { x: 0, y: -BEAM - 19 });

// A flame, its foot at x, y; and the light round it, `glow` strong.
const flame = (x, y, k, glow = 0, late = 0) =>
  `<g transform="translate(${n(x)} ${n(y)}) scale(${n(k)})">${glow ? `<circle r="21" cy="-4" fill="#ffcf5a" opacity="${(glow * 0.17).toFixed(2)}"/><circle r="12" cy="-4" fill="#ffe08a" opacity="${(glow * 0.3).toFixed(2)}"/>` : ""}<g class="flicker" style="--late:${late}s"><path d="M0 0 Q-4.6 -3.4 0 -11.4 Q4.6 -3.4 0 0 Z" fill="#ff9a3e"/><path d="M0 -0.4 Q-2.4 -2.8 0 -7 Q2.4 -2.8 0 -0.4 Z" fill="#fff3b8"/></g></g>`;

// A small lantern standing at x, y.
function lamp(x, y, { c, lit, glow, late }) {
  const metal = c("#4a5f86", 0.15);
  return `<g transform="translate(${n(x)} ${n(y)})"><path d="M-4.4 -19.6 Q0 -27.4 4.4 -19.6" ${stroke(metal, 1.2)}/>
      <rect x="-5.2" y="-16.6" width="10.4" height="14.2" rx="1.6" fill="${lit ? "#ffe79a" : c("#d5e6ee", 0.1)}" ${lit ? "" : 'opacity="0.75"'}/>${lit ? "" : `<path d="M0 -3 V-6.4" stroke="${c("#6a6570")}" stroke-width="1.1"/><path d="M-3 -14 V-7" stroke="${c("#ffffff")}" stroke-width="1" opacity="0.6"/>`}
      ${lit ? flame(0, -3.4, 0.98, glow, late) : ""}
      <path d="M-6.2 -16 L-3.6 -20.4 H3.6 L6.2 -16 Z M-6.4 -3 H6.4 V0 H-6.4 Z" fill="shade(${metal})"/></g>`;
}

// Its foot at x, y. lit: which of the eight are; helper: "lit", "out", or null
// when somebody has it. glow: how much the lamps light up what is round them.
export function menorah({ x, y, k, c = same, lit = [], helper = "out", glow = 0 }) {
  const wood = c("#a9713a");
  const pale = c("#c48a4c");
  const rope = c("#efdcb0");
  // Straight arms, each pair starting lower down the post than the one inside it.
  const arms = [4, 3, 2, 1].map((i) => {
    const from = -BEAM + 6 + i * GAP * 0.72;
    return [-1, 1].map((s) => `<path d="M0 ${n(from)} L${n(s * i * GAP)} ${-BEAM + 2}" fill="none" stroke="${edge(i % 2 ? pale : wood)}" stroke-width="6.4" stroke-linecap="round"/><path d="M0 ${n(from)} L${n(s * i * GAP)} ${-BEAM + 2}" fill="none" stroke="${i % 2 ? pale : wood}" stroke-width="5.2" stroke-linecap="round"/>`).join("");
  }).join("");
  const tied = (x, y) => `<path d="M${n(x - 4.6)} ${n(y - 2.4)} l9.2 4.8 M${n(x - 4.6)} ${n(y + 2.4)} l9.2 -4.8 M${n(x - 4.8)} ${n(y)} h9.6" ${stroke(rope, 1.5)}/>`;
  return `<g class="menorah" transform="translate(${n(x)} ${n(y)}) scale(${k.toFixed(3)})" stroke-linejoin="round">
      <ellipse cx="0" cy="2" rx="34" ry="5" fill="#1c0e24" opacity="0.16"/>
      ${arms}
      <rect x="-5" y="${-BEAM - 14}" width="10" height="${BEAM + 16}" rx="3" fill="shade(${wood})" stroke="${edge(wood)}" stroke-width="0.8"/>
      <path d="M-24 3 Q-25 -7 -14 -8 Q-10 -14 -2 -10 Q8 -15 13 -8 Q25 -8 25 3 Z" fill="shade(${c("#a79db4")})"/><path d="M-9 3 Q-9 -6 2 -5.4 Q11 -5 11 3 Z" fill="shade(${c("#c3bacf")})"/>
      <rect x="${-GAP * 4 - 11}" y="${-BEAM - 4}" width="${GAP * 8 + 22}" height="7.4" rx="3.4" fill="shade(${pale})" stroke="${edge(pale)}" stroke-width="0.8"/>
      ${tied(0, -BEAM)}${[2, 4].map((i) => tied(-i * GAP, -BEAM) + tied(i * GAP, -BEAM)).join("")}
      <rect x="-8" y="${-BEAM - 19}" width="16" height="5" rx="1.6" fill="shade(${pale})" stroke="${edge(pale)}" stroke-width="0.8"/>
      ${[1, 2, 3, 4, 5, 6, 7, 8].map((i) => lamp(lampAt(i).x, lampAt(i).y, { c, lit: lit.includes(i), glow, late: -((i * 0.37) % 1.1) })).join("")}
      ${helper ? lamp(0, lampAt(0).y, { c, lit: helper === "lit", glow, late: -0.5 }) : ""}
    </g>`;
}

// The lamps in the pond: one streak each, about x, y, u big.
export const inThePond = ({ x, y, u, lit, helper }) =>
  `<g class="reflected" stroke-linecap="round">${[...lit.map((i) => lampAt(i).x * 0.5), ...(helper === "lit" ? [0] : [])]
    .map((dx, i) => `<path style="--late:${-((i * 0.53) % 2).toFixed(2)}s" d="M${n(x + dx * u)} ${n(y - (dx ? 7 : 11) * u)} v${n((dx ? 13 : 19) * u)}" stroke="#ffd970" stroke-width="${n(3 * u)}" stroke-dasharray="${n(3.4 * u)} ${n(3.6 * u)}" opacity="0.8"/>`)
    .join("")}</g>`;

// ---- a ladder on wheels, 26 wide ----

export const LADDER = 86; // how high
export function ladder(c = same) {
  const wood = c("#d3a566");
  const rungs = Array.from({ length: 7 }, (_, i) => `<path d="M-8 ${-10 - i * 11.6} h16" ${stroke(c("#a9713a"), 3)}/>`).join("");
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="-13 -90 26 92" aria-hidden="true">${rungs}<path d="M-8.6 -5 V-${LADDER} M8.6 -5 V-${LADDER}" ${stroke(edge(wood), 4.6)}/><path d="M-8.6 -5 V-${LADDER} M8.6 -5 V-${LADDER}" ${stroke(wood, 3.4)}/>
      ${[-8.6, 8.6].map((x) => `<g transform="translate(${x} -3)"><g class="wheel"><circle r="4.4" fill="${c("#c23a24")}"/><path d="M-3.4 0 h6.8 M0 -3.4 v6.8" stroke="${c("#fff4e2")}" stroke-width="1"/></g></g>`).join("")}</svg>`;
}

// ---- the barn's old lantern, on a post ----

// flameless: with nothing to show but smoke. 40 wide and 84 high, its foot in
// the middle at the bottom.
export const LANTERN = { wide: 48, tall: 84, x: 13, y: -47 }; // x, y: the flame, from its foot
export function oldLantern(c = same, glow = 0) {
  const wood = c("#8a5a3a");
  const metal = c("#3a3346", 0.1);
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="-24 -82 48 84" aria-hidden="true">
      <ellipse cx="-6" cy="1" rx="9" ry="2" fill="#1c0e24" opacity="0.18"/>
      <rect x="-9" y="-76" width="6.4" height="78" rx="2.6" fill="shade(${wood})"/><path d="M-6 -72 H13" ${stroke(wood, 4)}/><path d="M-5 -60 L4 -71" ${stroke(wood, 2.6)}/>
      <path d="M13 -72 v3" ${stroke(metal, 1.6)}/>
      <g class="swings"><path d="M6 -56 Q13 -76 20 -56" ${stroke(metal, 1.5)}/>
        <g class="halo"><circle cx="13" cy="-48" r="30" fill="#ffcf5a" opacity="${(glow * 0.16).toFixed(2)}"/><circle cx="13" cy="-48" r="18" fill="#ffe08a" opacity="${(glow * 0.28).toFixed(2)}"/></g>
        <rect class="glass" x="6.4" y="-57" width="13.2" height="17" rx="2.4" fill="${c("#c9d6dc")}" opacity="0.8"/><rect class="glass on" x="6.4" y="-57" width="13.2" height="17" rx="2.4" fill="#ffe79a"/>
        <g class="wick" transform="translate(13 -41.6)"><g class="flicker"><path d="M0 0 Q-4.8 -3.8 0 -12.4 Q4.8 -3.8 0 0 Z" fill="#ff9a3e"/><path d="M0 -0.4 Q-2.4 -3 0 -7.4 Q2.4 -3 0 -0.4 Z" fill="#fff3b8"/></g></g>
        <path class="smoke" d="M13 -46 q-4 -6 0 -11 t0 -12" ${stroke("#d9d3e2", 2)}/>
        <path d="M4.6 -57 L9 -62.6 H17 L21.4 -57 Z M4.8 -40.6 H21.2 L20 -33.4 H6 Z" fill="shade(${metal})"/><path d="M8.6 -37 h8.8" ${stroke(c("#ffd35a", 0.1), 1.3)}/></g></svg>`;
}

// ---- the dreidel ----

export const LETTER = {
  nun: { sign: "נ", name: "nun", means: "nothing" },
  gimel: { sign: "ג", name: "gimel", means: "take the lot" },
  hei: { sign: "ה", name: "hei", means: "take half" },
  shin: { sign: "ש", name: "shin", means: "put one in" },
  pei: { sign: "פ", name: "pei", means: "put one in" },
};
// It is drawn on a frame 60 wide and 92 high, standing on its point at the
// bottom in the middle. The sides that can be seen of a box turned by `turn`
// (in quarters, 0: letters[0] in front), as markup for its .sides.
const SIDES = ["#2f6fc4", "#f4f7ff", "#2f6fc4", "#f4f7ff"];
const INKS = ["#ffffff", "#2f6fc4", "#ffffff", "#2f6fc4"];
export function dreidelSides(turn, letters, c = same) {
  let out = "";
  for (let i = 0; i < 4; i++) {
    const a = ((turn - i) * Math.PI) / 2; // they are read from right to left
    if (Math.cos(a) <= -0.7) continue;
    const [l, r] = [Math.sin(a - Math.PI / 4), Math.sin(a + Math.PI / 4)].map((v) => 30 + v * 25.6);
    if (r - l < 0.6) continue;
    const m = (l + r) / 2;
    const [ld, rd] = [Math.cos(a - Math.PI / 4), Math.cos(a + Math.PI / 4)].map((v) => v * 2.6); // nearer edges hang lower
    const colour = `color-mix(in oklab, ${c(SIDES[i])} ${Math.round(76 + 24 * Math.max(0, Math.cos(a + 0.35)))}%, #1f2f66)`;
    out += `<path d="M${n(l)} ${n(26 + ld)} L${n(r)} ${n(26 + rd)} V${n(62 + rd)} L30 91 L${n(l)} ${n(62 + ld)} Z" fill="${colour}" stroke="${edge(c("#2f6fc4"))}" stroke-width="0.9" stroke-linejoin="round"/>
      <text transform="translate(${n(m)} 57) scale(${((r - l) / 36.2).toFixed(3)} 1)" text-anchor="middle" font-size="32" font-weight="700" fill="${c(INKS[i], 0.2)}">${LETTER[letters[i]].sign}</text>`;
  }
  return out;
}
export const dreidel = (c = same) => `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 60 92" aria-hidden="true"><g class="whole"><path d="M27 4 q3 -3 6 0 V25 h-6 z" fill="${c("#c48a4c")}" stroke="${edge(c("#c48a4c"))}" stroke-width="0.8"/><path d="M4.6 26 L30 17.4 L55.4 26 L30 32 Z" fill="${c("#8fb6ea")}" stroke="${edge(c("#2f6fc4"))}" stroke-width="0.8" stroke-linejoin="round"/><g class="sides"></g></g></svg>`;

// ---- chocolate coins ----

const COIN = (c, x, y, turn = 0) => `<g transform="translate(${n(x)} ${n(y)}) rotate(${turn})"><ellipse rx="6.4" ry="3.1" cy="1.3" fill="${c("#b57a14", 0.1)}"/><ellipse rx="6.4" ry="3.1" fill="${c("#ffd23f", 0.15)}"/><ellipse rx="4" ry="1.8" fill="none" stroke="${c("#d79a1e", 0.1)}" stroke-width="0.8"/></g>`;
// So many of them in stacks of five, its foot in the middle at 0, 0.
export function coins(many, c = same) {
  const shown = Math.min(many, 30);
  const stacks = Math.ceil(shown / 5);
  return Array.from({ length: shown }, (_, i) => {
    const stack = Math.floor(i / 5);
    return COIN(c, (stack - (stacks - 1) / 2) * 13.4 + ((i * 7) % 3) - 1, -(i % 5) * 2.7);
  }).join("");
}
export const coin = (c = same) => `<svg viewBox="-8 -5 16 11" aria-hidden="true">${COIN(c, 0, 0)}</svg>`;
// Lying in the grass of the nearest field: at so much of the width, so far down.
const DROPPED = [[0.27, 0.34], [0.335, 0.7], [0.39, 0.3], [0.62, 0.62], [0.665, 0.32], [0.715, 0.72], [0.835, 0.42], [0.86, 0.78]];
export const dropped = ({ w, u, c, top, deep }) => `<g class="gelt">${DROPPED.map(([x, down], i) => `<g transform="translate(${n(x * w)} ${n(top(x * w) + 8 * u + deep(x * w) * down)}) scale(${n(0.92 * u)})">${COIN(c, 0, 0, ((i * 29) % 40) - 20)}</g>`).join("")}</g>`;

// ---- what they wear ----

// Blue and white, knitted; which way round goes by `seed`. hy: how high the
// head is on the animal's frame.
export function knitted(hy, seed) {
  const [main, trim] = seed % 2 ? ["#2f6fc4", "#ffffff"] : ["#f6f9ff", "#2f6fc4"];
  const rim = edge("#2f6fc4");
  return `<g class="knit"><g class="scarf-end"><path d="M42 ${hy + 9} q-4 5 -2.4 15 l6.2 0.6 q-0.8 -8 2 -13.4 z" fill="${main}" stroke="${rim}" stroke-width="0.7" stroke-linejoin="round"/><path d="M39.6 ${hy + 14.6} l6 0.9 M39.2 ${hy + 19} l6.2 0.8" stroke="${trim}" stroke-width="2"/><path d="M40 ${hy + 24.4} v2.6 M42.6 ${hy + 24.8} v2.6 M45.2 ${hy + 24.8} v2.4" stroke="${main}" stroke-width="1.2" stroke-linecap="round"/></g>
      <path d="M41 ${hy + 7} q9 7 18 0" fill="none" stroke="${rim}" stroke-width="6.2" stroke-linecap="round"/><path d="M41 ${hy + 7} q9 7 18 0" fill="none" stroke="${main}" stroke-width="5" stroke-linecap="round"/><path d="M44.2 ${hy + 6.8} l-1.4 4.2 M50 ${hy + 8} v4.6 M56 ${hy + 6.8} l1.2 4" stroke="${trim}" stroke-width="2"/></g>`;
}
// … and the rancher's, on his own frame.
export const hisScarf = `<g class="knit"><path d="M17 27 l-3.4 14 l5.6 1 l2 -13 z" fill="#2f6fc4" stroke="${edge("#2f6fc4")}" stroke-width="0.7" stroke-linejoin="round"/><path d="M15.6 33 l5.2 1 M14.7 37.4 l5.2 0.9" stroke="#fff" stroke-width="1.8"/><path d="M15.4 25.4 q8.6 5.4 17.4 0" fill="none" stroke="${edge("#2f6fc4")}" stroke-width="6" stroke-linecap="round"/><path d="M15.4 25.4 q8.6 5.4 17.4 0" fill="none" stroke="#2f6fc4" stroke-width="4.8" stroke-linecap="round"/><path d="M19.4 25.4 l-0.8 4 M24 26 v4.4 M28.8 25.4 l0.8 4" stroke="#fff" stroke-width="1.8"/></g>`;
