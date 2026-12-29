// What the farm wears at Halloween (docs/holidays.md): one costume for each
// kind of animal, never quite what it takes itself for, and what the rancher
// and the scarecrow have on. Drawn on the frames in animals.js, shown only
// that day (newtab.css).

import { edge, LINE } from "./shade.js";

const part = (colour, width = 0.8) => `fill="shade(${colour})" stroke="${edge(colour)}" stroke-width="${width}" stroke-linejoin="round" stroke-linecap="round"`;
const stroke = (colour, width) => `fill="none" stroke="${colour}" stroke-width="${width}" stroke-linecap="round" stroke-linejoin="round"`;
const RAINBOW = ["#ff6b81", "#ffb23e", "#ffe15a", "#6fd08a", "#6fb7f0", "#b58cf0"];

// by, hy: the middle of its body, and of its head. horns: how its own are
// drawn. Returns the drawing in four layers: over its body, behind its head,
// on its face under the eyes, and over its head.
export function costume(kind, { by, hy, horns = "" }) {
  const wears = {
    // A wolf, in wool.
    sheep: () => ({
      body: `<path d="M13 ${by - 5} q-13 -6 -14 5 q0 9 8 8 q7 -2 8 -8 z" ${part("#7d828f")}/><path d="M-0.6 ${by + 5} q1 5 7 2.6 q-2 -4 -7 -2.6 z" fill="#f3f0ea"/>
        <path d="M9 ${by - 4} Q11 ${by - 20} 29 ${by - 20} Q46 ${by - 20} 50 ${by - 5} L49 ${by + 7} l-4 -3.4 l-3 5.4 l-4 -4.4 l-3.6 5 l-4 -5 l-4 5 l-4 -5 l-4 4.4 l-4 -5.6 l-3.4 2 Z" ${part("#7d828f")}/>
        <path d="M18 ${by - 13} l2 4 M26 ${by - 15} l1.6 4.4 M34 ${by - 13} l2 4 M22 ${by - 4} l1.6 4 M31 ${by - 5} l1.6 4 M40 ${by - 6} l1.4 4" ${stroke("#5a5f6c", 1.3)}/>`,
      head: `<path fill-rule="evenodd" d="M37 ${hy + 1} a13 13.4 0 1 1 26 0 a13 12.6 0 0 1 -26 0 Z M41.2 ${hy + 2.4} a8.8 8.6 0 1 0 17.6 0 a8.8 8.6 0 1 0 -17.6 0 Z" ${part("#7d828f")}/>
        <path d="M39.6 ${hy - 7} l-2.6 -12 l9.6 6 z M60.4 ${hy - 7} l2.6 -12 l-9.6 6 z" ${part("#7d828f")}/><path d="M40.6 ${hy - 10} l-1.4 -5.6 l4.4 2.8 z M59.4 ${hy - 10} l1.4 -5.6 l-4.4 2.8 z" fill="#4a4e5a"/>
        <path d="M43 ${hy - 5.4} l1.6 3.6 l1.7 -3.6 l1.9 3 l1.8 -3 l1.8 3 l1.9 -3 l1.7 3.6 l1.6 -3.6 z" fill="#fffdf8" stroke="#8a8f9c" stroke-width="0.4"/>
        <path d="M41.6 ${hy - 5.2} Q42.6 ${hy - 14.6} 50 ${hy - 15} Q57.4 ${hy - 14.6} 58.4 ${hy - 5.2} Q50 ${hy - 3.4} 41.6 ${hy - 5.2} Z" ${part("#a3a8b4")}/><ellipse cx="50" cy="${hy - 7.4}" rx="2.6" ry="1.9" fill="#1c0e24"/>
        <path d="M43.4 ${hy - 13.6} l4 1.6 M56.6 ${hy - 13.6} l-4 1.6" ${stroke("#ffd23a", 2)}/>`,
    }),
    // A hot dog.
    dog: () => ({
      body: `<path d="M5 ${by - 2} Q6 ${by - 17.6} 28 ${by - 17.6} Q51 ${by - 17.6} 53 ${by - 2} Z" ${part("#e2a65c")}/>
        <rect x="-3" y="${by - 11.6}" width="58" height="13" rx="6.5" ${part("#b5442b")}/><path d="M1 ${by - 7.6} q3 -3 8 -2.4" ${stroke("#e58a6a", 1.6)}/>
        <path d="M5 ${by - 5} q3.6 -6 7.2 0 t7.2 0 t7.2 0 t7.2 0 t7.2 0" ${stroke("#ffd23a", 2.8)}/>
        <path d="M4 ${by - 1} Q28 ${by + 4.6} 54 ${by - 1} Q55 ${by + 15.4} 29 ${by + 15.4} Q3 ${by + 15.4} 4 ${by - 1} Z" ${part("#efb96e")}/><path d="M11 ${by + 7} q17 5.4 34 1.4" ${stroke("#ffdca4", 2)}/>`,
    }),
    // A matador, with a red cape he has not thought through.
    bull: () => ({
      body: `<g clip-path="url(#b-bull)"><path d="M23 ${by - 16} H52 V${by + 15} H25 Q20 ${by} 23 ${by - 16} Z" ${part("#1f4a9c")}/><path d="M24 ${by - 14} Q20.6 ${by} 26 ${by + 14}" ${stroke("#ffcf3f", 2.6)}/></g>
        ${[[31, -8], [37, -9], [31, -1], [37, -1], [32, 6], [38, 6]].map(([x, y]) => `<circle cx="${x}" cy="${by + y}" r="1.5" fill="#ffcf3f"/>`).join("")}
        <path d="M34 ${by - 14.4} q7 -3 13 2 l-2 5.6 q-5 -3.6 -11 -1.6 z" ${part("#ffcf3f", 0.6)}/><path d="M35 ${by - 9} l-0.4 3 M38.6 ${by - 9.4} l0 3 M42 ${by - 8.4} l0.4 3" ${stroke("#e0a11f", 1.2)}/>
        <path d="M9 ${by - 12} Q17 ${by - 18} 27 ${by - 14} Q24 ${by} 27 ${by + 17} q-3 3 -6 0 q-3 3.4 -6.4 0 q-3.6 3 -7.6 -0.6 Q3 ${by} 9 ${by - 12} Z" ${part("#d3182c")}/><path d="M13 ${by - 10} Q10 ${by + 2} 12 ${by + 14} M20 ${by - 12} Q17 ${by + 2} 20 ${by + 14}" ${stroke("#9e0f1f", 1.3)}/>`,
      head: `<path d="M39.6 ${hy - 6.6} q-3.4 -3 -1.4 -6.4 q2.6 -3.4 6 -1.2 q5.8 2 11.6 0 q3.4 -2.2 6 1.2 q2 3.4 -1.4 6.4 q-10.4 4.4 -20.8 0 z" ${part("#2a2130")}/><path d="M41 ${hy - 8} q9 3.6 18 0" ${stroke("#4d4058", 1.2)}/>
        <path d="M50 ${hy + 12} l-5 -3 v6 z M50 ${hy + 12} l5 -3 v6 z" ${part("#2a2130", 0.5)}/>`,
    }),
    // A vampire.
    goat: () => ({
      back: `<path d="M35 ${hy + 13} Q27.6 ${hy - 3} 34.6 ${hy - 14} Q41 ${hy - 6} 50 ${hy - 4} Q59 ${hy - 6} 65.4 ${hy - 14} Q72.4 ${hy - 3} 65 ${hy + 13} Z" ${part("#2b2036")}/><path d="M37.4 ${hy + 11} Q31.6 ${hy - 2} 35.6 ${hy - 9} Q42 ${hy - 2} 50 ${hy} Q58 ${hy - 2} 64.4 ${hy - 9} Q68.4 ${hy - 2} 62.6 ${hy + 11} Z" fill="shade(#c8182e)"/>`,
      body: `<path d="M10 ${by - 9} Q24 ${by - 20} 47 ${by - 11} L51 ${by + 4} Q48 ${by + 14} 43 ${by + 17} q-3 -3.4 -6 0 q-3.4 -3.4 -6.6 0 q-3.4 -3.4 -6.6 0 q-3.4 -3.4 -6.6 0 q-3.4 -3 -6.6 0.6 Q2 ${by + 4} 10 ${by - 9} Z" ${part("#2b2036")}/><path d="M14 ${by + 12} Q11 ${by} 16 ${by - 9} M25 ${by + 12} Q22 ${by} 26 ${by - 12} M36 ${by + 12} Q34 ${by} 37 ${by - 11}" ${stroke("#453653", 1.3)}/>`,
      head: `<path d="M39.6 ${hy - 1} Q38.6 ${hy - 11.8} 50 ${hy - 11.8} Q61.4 ${hy - 11.8} 60.4 ${hy - 1} Q57.6 ${hy - 7} 53.4 ${hy - 6.6} L50 ${hy - 3.2} L46.6 ${hy - 6.6} Q42.4 ${hy - 7} 39.6 ${hy - 1} Z" ${part("#2b2036")}/><path d="M43 ${hy - 9} q5 -2.4 10 -1.2" ${stroke("#5b4a6b", 1.2)}/>
        <path d="M46.2 ${hy + 7.6} h2.6 l-1.3 4.2 z M51.2 ${hy + 7.6} h2.6 l-1.3 4.2 z" fill="#fffdf8" stroke="#b9a9b4" stroke-width="0.4"/>`,
    }),
    // A witch, broom and all.
    pig: () => ({
      body: `<path d="M22 ${by - 13} Q36 ${by - 19} 49 ${by - 9} L48 ${by + 8} l-4.6 -2.4 l-4 5 l-5 -4 l-5 4.6 l-4.6 -4.4 l-5 3 Q16 ${by - 4} 22 ${by - 13} Z" ${part("#5b3f86")}/>
        <path d="M8 ${by + 7.4} L62 ${by + 1}" ${stroke("#8a5a34", 2.8)}/><path d="M9 ${by + 5} L-9 ${by + 1} Q-13 ${by + 9} -10 ${by + 17} L9 ${by + 9.6} Z" ${part("#e3b341")}/><path d="M5 ${by + 5.4} l-13 0.6 M5 ${by + 7.4} l-14 4 M5 ${by + 9.4} l-12 6" ${stroke("#b8801a", 1)}/><path d="M6.4 ${by + 4} l1 7" ${stroke("#c8182e", 2)}/>`,
      head: `<path d="M41 ${hy - 8} Q45.6 ${hy - 18} 46.6 ${hy - 27} Q51.6 ${hy - 34} 62 ${hy - 28.6} Q56 ${hy - 28.4} 54.6 ${hy - 24} Q55.6 ${hy - 16} 59 ${hy - 8} Q50 ${hy - 4.6} 41 ${hy - 8} Z" ${part("#3d2c57")}/><path d="M42.4 ${hy - 11.4} Q50 ${hy - 8} 57.8 ${hy - 11.4} L59 ${hy - 8} Q50 ${hy - 4.4} 41 ${hy - 8} Z" fill="#f08a24"/><rect x="47" y="${hy - 11.2}" width="6" height="5" rx="1" ${stroke("#ffe15a", 1.4)}/>
        <path d="M34 ${hy - 8.6} Q50 ${hy - 3} 66 ${hy - 8.6} Q66.6 ${hy - 4.6} 50 ${hy - 4} Q33.4 ${hy - 4.6} 34 ${hy - 8.6} Z" ${part("#3d2c57")}/>`,
    }),
    // A unicorn, by way of a paper cone and some elastic.
    horse: () => ({
      back: `${RAINBOW.map((c, i) => `<path d="M${44.4 - i * 1.5} ${hy - 9 + i * 0.7} q-9 6 -${7 - i * 0.6} ${18 + i}" ${stroke(c, 2.8)}/>`).join("")}`,
      body: `${RAINBOW.slice(0, 5).map((c, i) => `<path d="M12 ${by - 6 + i} q-${12 - i * 1.7} 3 -${10 - i * 1.6} ${21 - i}" ${stroke(c, 2.6)}/>`).join("")}
        <path d="M23 ${by - 7} l1.9 4 l4.4 0.6 l-3.2 3.1 l0.8 4.4 l-3.9 -2.1 l-3.9 2.1 l0.8 -4.4 l-3.2 -3.1 l4.4 -0.6 z" ${part("#ff9ec4", 0.6)}/>`,
      head: `<path d="M44.6 ${hy - 9} Q39 ${hy + 2} 50 ${hy + 11} Q61 ${hy + 2} 55.4 ${hy - 9}" ${stroke("#1c0e24", 0.6)} opacity="0.6"/>
        <g transform="rotate(9 50 ${hy - 9})"><path d="M45 ${hy - 8} L50 ${hy - 28} L55 ${hy - 8} Q50 ${hy - 6} 45 ${hy - 8} Z" ${part("#ffd95e")}/><path d="M46 ${hy - 11.4} L54.6 ${hy - 13.4} M47 ${hy - 16} L53.2 ${hy - 18} M48.2 ${hy - 20.6} L52 ${hy - 22}" ${stroke("#ff8fb8", 1.8)}/></g>`,
    }),
    // A ghost. The horns were a problem.
    cow: () => ({
      body: `<path d="M8 ${by - 6} Q10 ${by - 18.6} 30 ${by - 18.6} Q48 ${by - 18.6} 51 ${by - 6} L54 ${by + 13} q-3.4 4.4 -6.8 0 q-3.4 4.4 -6.8 0 q-3.4 4.4 -6.8 0 q-3.4 4.4 -6.8 0 q-3.4 4.4 -6.8 0 q-3.4 4.4 -6.8 0 q-3.4 4 -7 -0.6 Q5 ${by + 2} 8 ${by - 6} Z" ${part("#fbfaff")}/><path d="M16 ${by - 8} Q13 ${by + 2} 15 ${by + 10} M27 ${by - 9} Q24 ${by + 2} 26 ${by + 11} M38 ${by - 6} Q36 ${by + 3} 38 ${by + 11}" ${stroke("#cfcbe0", 1.4)}/>`,
      face: `<path d="M37.4 ${hy + 1} Q36.4 ${hy - 13} 50 ${hy - 13} Q63.6 ${hy - 13} 62.6 ${hy + 1} L64.6 ${hy + 13} q-2.6 4 -5.2 0 q-2.4 4 -4.8 0 q-2.4 4 -4.8 0 q-2.4 4 -4.8 0 q-2.4 4 -4.8 0 q-2.4 3.4 -5 -0.4 Z" ${part("#fbfaff")}/><path d="M41.6 ${hy + 4} Q40.4 ${hy + 8} 41 ${hy + 11} M58.6 ${hy + 4} Q59.6 ${hy + 8} 59.2 ${hy + 11}" ${stroke("#cfcbe0", 1.2)}/>
        <ellipse cx="45.8" cy="${hy - 1.2}" rx="3.9" ry="4.7" fill="#2a1f33"/><ellipse cx="54.2" cy="${hy - 1.2}" rx="3.9" ry="4.7" fill="#2a1f33"/><ellipse cx="50" cy="${hy + 7}" rx="2.2" ry="2.8" fill="#2a1f33"/><ellipse cx="44" cy="${hy - 11.4}" rx="2.8" ry="1.3" fill="#2a1f33"/><ellipse cx="56" cy="${hy - 11.4}" rx="2.8" ry="1.3" fill="#2a1f33"/>${horns}`,
    }),
  }[kind]();
  const layer = (name) => (wears[name] ? `<g class="costume">${wears[name]}</g>` : "");
  return { body: layer("body"), back: layer("back"), face: layer("face"), head: layer("head") };
}
// What each of them says in it.
export const IN_CHARACTER = { sheep: ["aroo?", "grr. baa.", "baa… I mean grr."], dog: ["woof", "with mustard."], bull: ["olé!", "toro! …wait."], goat: ["bleh!", "I vant grass."], pig: ["hee hee!", "oinkus pocus"], horse: ["neigh", "I am very rare."], cow: ["boo", "booooo", "moo— boo."] };

// A pail for sweets, its handle in the animal's mouth.
export const pail = (hy) =>
  `<g class="pail"><path d="M42.6 ${hy + 9} q9 3.4 17 0" ${stroke("#3a2a4a", 1.8)}/><g transform="translate(51 ${hy + 10})"><path d="M-7.4 6 Q-7 -1.4 0 -1.4 Q7 -1.4 7.4 6" ${stroke("#3a2a4a", 1.2)}/><g class="loot"><rect x="-4.6" y="1.6" width="4.6" height="4" rx="1" fill="#6fb7f0" transform="rotate(-18)"/><circle cx="3" cy="3.6" r="2.3" fill="#ff6b81"/></g><path d="M-8 5 H8 L6.4 16.6 Q0 18.4 -6.4 16.6 Z" ${part("#f08a24", 0.6)}/><path d="M-4.6 9.4 l1.6 -2.4 l1.6 2.4 z M1.4 9.4 l1.6 -2.4 l1.6 2.4 z M-4.4 11.8 q4.4 3.6 8.8 0 q-1 3 -4.4 3 q-3.4 0 -4.4 -3 z" fill="#3a2a4a"/></g></g>`;

// The rancher: under a sheet, with his hat on; and a lantern to see by, and a
// crate of turnips for whoever calls.
export const bedsheet = `<g class="bedsheet"><g class="wings"><path d="M14 24 Q3 17 0.6 3 Q7 -0.6 10.4 7 Q13 14 20 19 Z" ${part("#fbfaff")}/><path d="M34 24 Q45 17 47.4 3 Q41 -0.6 37.6 7 Q35 14 28 19 Z" ${part("#fbfaff")}/></g>
    <path d="M12.6 17 Q12 4.6 25 4.6 Q38 4.6 37.4 17 L43 54 q-3.2 4.6 -6.2 0 q-3.2 4.6 -6.2 0 q-3.2 4.6 -6.2 0 q-3.2 4.6 -6.2 0 q-3.2 4.6 -6.2 0 q-3.2 4 -6.4 -0.6 Z" ${part("#fbfaff")}/><path d="M17 28 Q13.6 40 14 50 M25 30 Q23.6 42 25 51 M33 28 Q35 40 35.4 50" ${stroke("#cfcbe0", 1.5)}/>
    <ellipse cx="22.4" cy="17" rx="3.3" ry="4" fill="#2a1f33"/><ellipse cx="30" cy="17" rx="3.3" ry="4" fill="#2a1f33"/><circle cx="22.8" cy="17" r="1.1" fill="#fff"/><circle cx="30.4" cy="17" r="1.1" fill="#fff"/>
    <g transform="translate(0 -2)"><ellipse cx="25" cy="10" rx="15.5" ry="3.6" ${part("#b97b40")}/><path d="M16 10 q-0.5 -10.5 9 -10.5 q9.5 0 9 10.5 z" ${part("#d19455")}/><path d="M16.2 7.6 q8.8 2.6 17.6 0" ${stroke("#6b2647", 2.2)}/></g></g>`;
export const lanternHeld = `<g class="held-lantern"><path d="M33.6 30 Q42 29.4 45.6 21.4" ${stroke("#c23a24", 5.2)}/><circle cx="46" cy="20.4" r="2.8" ${part("#f2c79b", 0.6)}/><path d="M42.6 27 Q46 18.6 49.4 27" ${stroke("#3a3346", 1.3)}/><path d="M41.6 27 h8.8 l-1.4 -2.6 h-6 z M41.4 39.6 h9.2 v2.4 h-9.2 z" ${part("#3a3346", 0.5)}/><rect x="42.2" y="27" width="7.6" height="12.8" rx="1.4" fill="#ffe08a"/><path d="M46 37 q-3.4 -3 0 -7.4 q3.4 4.4 0 7.4 z" fill="#ff9a3e"/></g>`;
export const TURNIP = `<path d="M0 -5 Q-1.6 -10 -4.4 -11.6 M0 -5 Q0.4 -11 0 -13 M0 -5 Q2 -10 4.8 -11" ${stroke("#4c8f34", 2)}/><path d="M-6 -1.4 Q-5.6 -6 0 -6 Q5.6 -6 6 -1.4 Q5 4 0 7.6 Q-5 4 -6 -1.4 Z" fill="#fbf4ea" stroke="#a98bb0" stroke-width="0.6"/><path d="M-6 -1.4 Q-5.6 -6 0 -6 Q5.6 -6 6 -1.4 Q0 1 -6 -1.4 Z" fill="#b25fa8"/>`;
export const crate = `<g class="crate">${[[47, 47, -12], [55, 45.6, 6], [63, 47, 18]].map(([x, y, a]) => `<g transform="translate(${x} ${y}) rotate(${a})">${TURNIP}</g>`).join("")}<path d="M41 48.6 H69 L67.4 62 H42.6 Z" ${part("#b9803f")}/><path d="M41.8 53 H68.4 M42.4 57.6 H67.8" ${stroke("#8a5a34", 1.2)}/></g>`;

// The scarecrow, 106 high, his feet at 0, 0: as he always is on his post, or
// off it on legs of his own. c: a colour in the light. pose: what his arms do
// ("out", "point", "wave", "reach", "bow", "down"). post: whether he is on it.
// tilt: how far his head is over, degrees. glint: his eyes shine. hat: "his",
// "rancher's" (on top of his own) or "off".
export function strawman(c, { pose = "out", post = false, tilt = 0, glint = false, hat = "his", step = false } = {}) {
  const straw = c("#c9861f");
  const sleeve = (d, x, y, a) => `<path d="${d}" fill="none" stroke="${edge(c("#d8432a"))}" stroke-width="13.6" stroke-linecap="butt" stroke-linejoin="round"/><path d="${d}" fill="none" stroke="${c("#d8432a")}" stroke-width="12.4" stroke-linecap="butt" stroke-linejoin="round"/><path transform="translate(${x} ${y}) rotate(${a})" d="M0 -4 l9 -5 M0 0 h12 M0 4 l9 4" ${stroke(straw, 3.5)}/>`;
  const arms = {
    out: "",
    point: `${sleeve("M-10 -58 L-30 -58", -30, -58, 180)}${sleeve("M10 -58 L22 -40", 22, -40, 56)}`,
    wave: `${sleeve("M-10 -58 L-20 -40", -20, -40, 124)}<g class="waving">${sleeve("M10 -58 L26 -76", 26, -76, -52)}</g>`,
    reach: `${sleeve("M-10 -58 L-19 -40", -19, -40, 120)}<g class="tapping">${sleeve("M10 -58 L32 -61", 32, -61, -8)}</g>`,
    bow: `${sleeve("M-10 -58 L-27 -52", -27, -52, 168)}${sleeve("M8 -56 L14 -38", 14, -38, 78)}`,
    down: `${sleeve("M-10 -58 L-17 -38", -17, -38, 112)}${sleeve("M10 -58 L17 -38", 17, -38, 68)}`,
  }[pose];
  const shirt = pose === "out"
    ? `<path d="M-27,-66 h54 v16 h-13 v30 q-14,7 -28,0 v-30 h-13 z" fill="shade(${c("#d8432a")})"/><path d="M-40,-52 l-8,-9 M-40,-56 h-11 M-40,-60 l-8,6 M40,-52 l8,-9 M40,-56 h11 M40,-60 l8,6" ${stroke(straw, 3.5)}/>`
    : `<path d="M-14,-66 h28 q3 2 2 8 l-2 38 q-14,7 -28,0 l-2 -38 q-1 -6 2 -8 z" fill="shade(${c("#d8432a")})"/>`;
  const leg = (x, cls, turn) => `<g class="${cls}"><g transform="rotate(${turn} ${x} -22)"><path d="M${x - 6} -24 h12 l-1 17 h-10 z" fill="shade(${c("#4a5f86")})"/><path d="M${x - 4} -7 l-2 7 M${x} -7 v7 M${x + 4} -7 l3 7" ${stroke(straw, 3)}/></g></g>`;
  const brim = `<path d="M-22,-91 h44 l-8,-4 q-2,-17 -14,-17 q-12,0 -14,17 z" fill="shade(${c("#8a5a3a")})"/>`;
  const theirs = `<g transform="translate(1 -108) rotate(-9)"><ellipse rx="21" ry="4.6" fill="shade(${c("#b97b40", 0.6)})"/><path d="M-12 0 q-0.6 -14 12 -14 q12.6 0 12 14 z" fill="shade(${c("#d19455", 0.6)})"/><path d="M-12 -3 q12 3.4 24 0" ${stroke(c("#6b2647"), 3)}/></g>`;
  const eyes = glint ? `<path d="M-5,-84 v-3 M5,-84 v-3" stroke="#ffe15a" stroke-width="3" stroke-linecap="round"/><circle cx="-5" cy="-85.5" r="4.4" fill="#ffd23a" opacity="0.35"/><circle cx="5" cy="-85.5" r="4.4" fill="#ffd23a" opacity="0.35"/>` : `<path d="M-5,-84 v-3 M5,-84 v-3" ${stroke(LINE, 2.4)}/>`;
  return `${post ? `<path d="M0,0 V-78 M-34,-56 H34" ${stroke(c("#8a5a3a"), 5.5)}/>` : `<g class="legs">${leg(-6, "s1", step ? 16 : 2)}${leg(6, "s2", step ? -16 : -2)}</g>`}
    <g class="torso">${shirt}<path d="M-6,-50 v28 M7,-50 v28" ${stroke(c("#6b2647"), 3)}/>${arms}
      <g transform="rotate(${tilt} 0 -70)"><circle cx="0" cy="-82" r="14" fill="shade(${c("#ffe9a6")})"/>${eyes}<path d="M-5,-77 q5,4 10,0" ${stroke(LINE, 2.4)}/>${hat === "off" ? "" : brim}${hat === "rancher's" ? theirs : ""}</g></g>`;
}
// His post when he isn't on it.
export const barePost = (c) => `<g class="bare-post"><path d="M0,0 V-78 M-34,-56 H34" ${stroke(c("#8a5a3a"), 5.5)}/><path d="M-9 1 l4 -5 M-3 2 l1 -6 M6 1 l-2 -5 M12 2 l-5 -4" ${stroke(c("#c9861f"), 2.4)}/></g>`;

// A swan, as the duck sees it: in the duck's units, over it.
export const swanOver = (c) => `<g class="swan"><path d="M-6 -7 Q-24 -10 -22 -27 Q-10 -31 0 -20 Q5 -13 2 -6 Z" fill="shade(${c("#ffffff")})" stroke="${c("#c9d3e6")}" stroke-width="1"/><path d="M-17 -23 Q-8 -24 -3 -15 M-15 -17 Q-9 -17 -5 -11" ${stroke(c("#c9d3e6"), 1.4)}/>
    <path d="M17 -4 C37 -12 13 -30 24 -43 C29 -49 37 -46 36 -39" ${stroke(c("#c9d3e6"), 8)}/><path d="M17 -4 C37 -12 13 -30 24 -43 C29 -49 37 -46 36 -39" ${stroke(c("#ffffff"), 6.6)}/>
    <path d="M37 -44 l10 5.4 l-11 1.6 z" fill="shade(${c("#ff8a3a", 0.3)})"/><path d="M35 -45 l3.6 1.6 l-2 6 l-2 -1 z" fill="#1c0e24"/><circle cx="31.4" cy="-43" r="1.4" fill="#1c0e24"/><path d="M5 -8 Q14 -1 24 -7" ${stroke(c("#8a5433"), 1.2)}/></g>`;
