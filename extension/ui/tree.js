// Christmas, drawn (docs/holidays.md): the tree and what hangs on it, the
// presents, the snow globe, the snowman (or what passes for one), the lights on
// the barn and the fence, and what everybody wears. The sleigh is in sleigh.js,
// what happens with it all in christmas.js.

import { edge } from "./shade.js";

const n = (v) => v.toFixed(1);
const same = (hex) => hex;
const INK = "#1c0e24";
const stroke = (colour, width) => `fill="none" stroke="${colour}" stroke-width="${width}" stroke-linecap="round" stroke-linejoin="round"`;
const solid = (colour, width = 0.7) => `fill="shade(${colour})" stroke="${edge(colour)}" stroke-width="${width}" stroke-linejoin="round"`;

// ---- what hangs on the tree ----

// One for each day until the 24th: the year's holidays in order, then the
// animals. what, where it is from, and what there is to say about it.
export const ORNAMENTS = [
  ["a party hat", "New Year's. there is still confetti in the silo."],
  ["the groundhog", "it saw its shadow. it always says that."],
  ["a red lantern", "Lunar New Year. mind the firecrackers."],
  ["a paper heart", "Valentine's Day. the scarecrow kept the flower."],
  ["a stovepipe hat", "Presidents' Day. it was on sale."],
  ["a shamrock", "St. Patrick's Day. nobody got the gold."],
  ["a moustache", "April Fools' Day. still not funny, he says."],
  ["a painted egg", "Easter. somebody missed one."],
  ["a flower", "Mother's Day. picked by hoof."],
  ["a poppy", "Memorial Day."],
  ["a necktie", "Father's Day. it's always a necktie."],
  ["a rocket", "the 4th of July. this one's the dud."],
  ["a very small ship", "Columbus Day. land ho."],
  ["a pumpkin", "Halloween. it moved. did you see it move?"],
  ["a medal", "Veterans Day. it's a jar lid. he cried anyway."],
  ["a turkey", "Thanksgiving. it asked to be up here."],
  ["an old lantern", "Hanukkah. good for one night. it's been on for a year."],
  ["a sheep", "made of cotton wool. the sheep isn't sure about that."],
  ["a cow", "it says moo if you squeeze it. don't squeeze it."],
  ["a bull", "he posed for this. he says he didn't."],
  ["a horse", "a noble likeness, says the horse."],
  ["a dog", "chewed a little. by the dog."],
  ["a goat", "the second one. nobody knows what happened to the first."],
  ["a pig", "it has wings. nobody remembers giving it wings."],
];
export const KIND_OF = { 18: "sheep", 19: "cow", 20: "bull", 21: "horse", 22: "dog", 23: "goat", 24: "pig" };

const eyes = (y = 10, gap = 2.6) => `<circle cx="${-gap}" cy="${y}" r="1" fill="${INK}"/><circle cx="${gap}" cy="${y}" r="1" fill="${INK}"/>`;
const ears = (c, colour, y = 7) => `<ellipse cx="-7.4" cy="${y}" rx="3.6" ry="2.1" transform="rotate(-24 -7.4 ${y})" ${solid(c(colour), 0.5)}/><ellipse cx="7.4" cy="${y}" rx="3.6" ry="2.1" transform="rotate(24 7.4 ${y})" ${solid(c(colour), 0.5)}/>`;
const nose = (c, colour) => `<ellipse cy="14.6" rx="4.2" ry="2.9" ${solid(c(colour), 0.5)}/><circle cx="-1.4" cy="14.4" r="0.6" fill="${INK}"/><circle cx="1.4" cy="14.4" r="0.6" fill="${INK}"/>`;
const face = (c, fur) => `<circle cy="11" r="7.2" ${solid(c(fur))}/>`;
const horns = (c, wide) => `<path d="M-4 5.6 q${-wide} -1 ${-wide * 0.7} -5 M4 5.6 q${wide} -1 ${wide * 0.7} -5" ${stroke(c("#f3e3c3"), 1.9)}/>`;
// Hung from 0, 0, about 20 wide and as high.
const HANGING = [
  (c) => `<path d="M-6.4 20 L0 3 L6.4 20 Z" ${solid(c("#c86bd0"))}/><path d="M-4.9 16 h9.8 M-3 11 h6" stroke="${c("#ffd35a")}" stroke-width="2"/><circle cy="3" r="2.4" fill="${c("#fff4e2")}"/>`,
  (c) => `<circle cx="-5.4" cy="5.4" r="2.2" ${solid(c("#7a4a2b"), 0.5)}/><circle cx="5.4" cy="5.4" r="2.2" ${solid(c("#7a4a2b"), 0.5)}/><circle cy="11" r="7.6" ${solid(c("#8f5f3a"))}/><ellipse cy="14" rx="4.8" ry="3.6" fill="${c("#dcb98c")}"/><ellipse cy="12" rx="1.6" ry="1.1" fill="${INK}"/><rect x="-1.6" y="15" width="3.2" height="3" rx="0.6" fill="${c("#ffffff")}"/>${eyes(8.6)}`,
  (c) => `<ellipse cy="10.6" rx="8.2" ry="7" ${solid(c("#d8202a"))}/><path d="M-3.4 4.4 q-3 6.2 0 12.4 M3.4 4.4 q3 6.2 0 12.4" ${stroke(c("#9e1220"), 0.7)}/><path d="M-3.4 3.4 h6.8 M-3.4 17.8 h6.8" ${stroke(c("#ffd35a"), 2)}/><path d="M0 18.6 v4.6" ${stroke(c("#ffd35a"), 1.6)}/>`,
  (c) => `<path d="M0 20.6 C-13 11 -8 2 0 8 C8 2 13 11 0 20.6 Z" ${solid(c("#e2334f"))}/><path d="M-5.6 8.6 q1 -2 3 -1.6" ${stroke(c("#ffd0dc"), 1.3)}/>`,
  (c) => `<rect x="-5.2" y="3.4" width="10.4" height="13" rx="1" ${solid(c("#3a3040"))}/><rect x="-5.2" y="12" width="10.4" height="3" fill="${c("#b83a24")}"/><rect x="-9" y="16" width="18" height="2.9" rx="1.4" ${solid(c("#3a3040"))}/>`,
  (c) => `<path d="M0 12 q1 6 4 8.6" ${stroke(c("#257a38"), 1.8)}/>${[[0, 7], [-4.8, 12.6], [4.8, 12.6]].map(([x, y]) => `<circle cx="${x}" cy="${y}" r="4.3" ${solid(c("#3fa34a"), 0.5)}/>`).join("")}`,
  (c) => `<circle cy="11" r="8" ${solid(c("#f2c79b"))}/><path d="M-9.6 12 q1 -4.4 5 -3.6 q3.4 0.4 4.6 2.4 q1.2 -2 4.6 -2.4 q4 -0.8 5 3.6 q-3.6 4.2 -9.6 0.8 q-6 3.4 -9.6 -0.8 z" ${solid(c("#6b3f22"), 0.5)}/>${eyes(7)}`,
  (c) => `<ellipse cy="11.6" rx="6.6" ry="8.6" ${solid(c("#7cc4f0"))}/><path d="M-6.2 10 l2.5 2.6 l2.5 -2.6 l2.4 2.6 l2.5 -2.6 l2.5 2.6" ${stroke(c("#fff4e2"), 1.7)}/><circle cx="-2" cy="6.6" r="1.1" fill="${c("#ffd35a")}"/><circle cx="2.4" cy="16.6" r="1.1" fill="${c("#ff8fb8")}"/>`,
  (c) => `${[0, 72, 144, 216, 288].map((a) => `<circle cx="${n(5 * Math.sin((a * Math.PI) / 180))}" cy="${n(11.4 - 5 * Math.cos((a * Math.PI) / 180))}" r="3.8" ${solid(c("#ff9ec4"), 0.5)}/>`).join("")}<circle cy="11.4" r="3" ${solid(c("#ffcf3f"), 0.5)}/>`,
  (c) => `<path d="M-8 10 q-2 -7 5 -6.6 q3 -1 6 0 q7 -0.4 5 6.6 q-1.4 9 -8 9 q-6.6 0 -8 -9 z" ${solid(c("#d92e1e"))}/><path d="M-6.6 9.6 q6.6 5 13.2 0" ${stroke(c("#a81f14"), 0.9)}/><circle cy="10.4" r="2.6" fill="${INK}"/>`,
  (c) => `<path d="M-3.4 3 h6.8 l-1.4 4.4 l3 10 l-5 4.6 l-5 -4.6 l3 -10 z" ${solid(c("#2b3f7e"))}/><path d="M-2.6 12 l5.6 -2.6 M-3.6 16.4 l8 -3.8" ${stroke(c("#ffd35a"), 1.5)}/>`,
  (c) => `<path d="M0 14 v9" ${stroke(c("#8a5433"), 1.4)}/><rect x="-3.8" y="7" width="7.6" height="11" rx="1" ${solid(c("#fff4e2"))}/><path d="M-3.8 10 h7.6 M-3.8 14.6 h7.6" stroke="${c("#c8102e")}" stroke-width="2"/><path d="M-5 7.6 L0 1.6 L5 7.6 Z" ${solid(c("#2b3f86"))}/>`,
  (c) => `<path d="M0 4 V16" ${stroke(c("#8a5433"), 1.4)}/><path d="M-6.6 5.6 q6.6 -2.4 13.2 0 q1.6 4 -0.4 7 q-6.2 -2 -12.4 0 q-2 -3 -0.4 -7 z" ${solid(c("#fffaf0"))}/><path d="M0 6 v5.6 M-3 8.6 h6" ${stroke(c("#c8102e"), 1.4)}/><path d="M-9 15 h18 q-1.4 6 -5 6 h-8 q-3.6 0 -5 -6 z" ${solid(c("#8a4a26"))}/>`,
  (c) => `<path d="M0 6 q-0.6 -3 1.6 -3.8" ${stroke(c("#4c8f34"), 1.8)}/><ellipse cy="12.6" rx="8.6" ry="7" ${solid(c("#f08a24"))}/><path d="M-4 6.6 q-3 6 0 12 M4 6.6 q3 6 0 12" ${stroke(c("#c4601a"), 0.8)}/><path d="M-4.6 10.6 l2.8 0 l-1.4 -2.6 z M4.6 10.6 l-2.8 0 l1.4 -2.6 z M-4.4 14 q4.4 3.6 8.8 0 l-1.6 2.6 h-5.6 z" fill="${INK}"/>`,
  (c) => `<path d="M-5 2.4 h10 l-2.2 8 h-5.6 z" ${solid(c("#a3262f"), 0.5)}/><path d="M-1.4 2.4 h2.8 l-0.6 8 h-1.6 z" fill="${c("#fff4e2")}"/><circle cy="15" r="6" ${solid(c("#d9d2c4"))}/><circle cy="15" r="3.8" ${stroke(c("#8b8699"), 0.8)}/><path d="M0 12.6 l0.8 1.7 l1.8 0.2 l-1.3 1.3 l0.3 1.8 l-1.6 -0.9 l-1.6 0.9 l0.3 -1.8 l-1.3 -1.3 l1.8 -0.2 z" fill="${c("#8b8699")}"/>`,
  (c) => `${[-52, -26, 0, 26, 52].map((a, i) => `<path d="M0 14 q-3.4 -6 0 -12 q3.4 6 0 12 z" transform="rotate(${a} 0 14)" ${solid(c(["#c4682a", "#e3b341", "#a3262f", "#e3b341", "#c4682a"][i]), 0.4)}/>`).join("")}<ellipse cy="16" rx="5" ry="5.6" ${solid(c("#8a5433"), 0.5)}/><circle cy="10.4" r="3" ${solid(c("#a86c40"), 0.5)}/><path d="M-0.9 11 h1.8 l-0.9 2 z" fill="${c("#ffb23e")}"/><path d="M0.8 11.6 q1.6 1 0.4 3" ${stroke(c("#d8432a"), 1.1)}/>${eyes(9.6, 1.2)}`,
  (c) => `<path d="M-4 7 Q0 -2 4 7" ${stroke(c("#4a4456"), 1.2)}/><rect x="-4.6" y="7" width="9.2" height="10" rx="1.4" fill="#ffe79a"/><path d="M0 15.6 q-3.4 -3 0 -7.4 q3.4 4.4 0 7.4 z" fill="#ff9a3e"/><path d="M-5.6 7.6 L-3 4.4 H3 L5.6 7.6 Z M-5.6 16.4 H5.6 L4.6 20.4 H-4.6 Z" ${solid(c("#4a4456"), 0.4)}/>`,
  (c) => `${[[-5.4, 6], [0, 3.8], [5.4, 6], [-7.4, 11], [7.4, 11], [-5.4, 16.6], [5.4, 16.6], [0, 18.6]].map(([x, y]) => `<circle cx="${x}" cy="${y}" r="3.5" ${solid(c("#fff4e2"), 0.5)}/>`).join("")}${ears(c, "#4b3550", 9)}<circle cy="11.4" r="5.8" ${solid(c("#4b3550"), 0.5)}/><ellipse cy="14.2" rx="3.4" ry="2.3" fill="${c("#6a4c70")}"/><circle cx="-2.3" cy="9.8" r="1.4" fill="${c("#ffffff")}"/><circle cx="2.3" cy="9.8" r="1.4" fill="${c("#ffffff")}"/><circle cx="-2.3" cy="9.8" r="0.8" fill="${INK}"/><circle cx="2.3" cy="9.8" r="0.8" fill="${INK}"/>`,
  (c) => `${horns(c, 2)}${ears(c, "#fffaf2")}${face(c, "#fffaf2")}<path d="M-6.4 8.4 q2 -5 6 -4.2 q0 5 -3.4 5.8 z" fill="${c("#2a1b2e")}"/>${eyes()}${nose(c, "#f7b6c2")}`,
  (c) => `${horns(c, 6)}${ears(c, "#8a5433", 8.4)}${face(c, "#8a5433")}${eyes()}${nose(c, "#e9c9a0")}<path d="M-1.6 16.6 a1.7 1.7 0 0 0 3.2 0" ${stroke(c("#ffb23e"), 1.2)}/>`,
  (c) => `<path d="M-5 6 l-0.6 -5.4 l4 3 z M5 6 l0.6 -5.4 l-4 3 z" ${solid(c("#d19455"), 0.5)}/>${face(c, "#d19455")}<path d="M-3 4.4 q3 -2.6 6 0 q-0.6 3.6 -3 4.8 q-2.4 -1.2 -3 -4.8 z" fill="${c("#5b3216")}"/>${eyes(10.4)}${nose(c, "#f0cfa0")}`,
  (c) => `${face(c, "#efc078")}<path d="M-6 5.6 q-5.6 1.6 -3.4 9.8 q4 -1.4 5.4 -6.2 z M6 5.6 q5.6 1.6 3.4 9.8 q-4 -1.4 -5.4 -6.2 z" ${solid(c("#a8672f"), 0.5)}/>${eyes()}${nose(c, "#fff1d6")}<path d="M-1 17 q1 3.6 2 0 z" fill="${c("#f47c8e")}"/>`,
  (c) => `<path d="M-3.6 5.4 q-1 -5 -5 -4.8 M3.6 5.4 q1 -5 5 -4.8" ${stroke(c("#b9a58c"), 1.9)}/>${ears(c, "#e3dbcf")}${face(c, "#e3dbcf")}<path d="M-2 16.6 q2 6 4 0 z" ${solid(c("#f6efe4"), 0.4)}/>${eyes()}${nose(c, "#f6efe4")}`,
  (c) => `<path d="M-6 12 q-9 -9 -12 -1.6 q0.4 4 4 3.6 q-1 3.4 3 3 q2.4 1.6 5 -1.6 z M6 12 q9 -9 12 -1.6 q-0.4 4 -4 3.6 q1 3.4 -3 3 q-2.4 1.6 -5 -1.6 z" ${solid(c("#ffffff"), 0.5)}/><path d="M-5.4 6 l-0.4 -4.6 l4 2.6 z M5.4 6 l0.4 -4.6 l-4 2.6 z" ${solid(c("#f7a9b8"), 0.5)}/>${face(c, "#f7a9b8")}${eyes()}<ellipse cy="14.2" rx="3.8" ry="2.7" ${solid(c("#ee8298"), 0.5)}/><circle cx="-1.3" cy="14.2" r="0.7" fill="${INK}"/><circle cx="1.3" cy="14.2" r="0.7" fill="${INK}"/>`,
];

// ---- the tree ----

export const TREE = { wide: 208, tall: 336, half: 98 }; // its foot in the middle, 10 from the bottom
const TIERS = [[-108, -14, 96], [-160, -64, 83], [-212, -116, 68], [-260, -170, 52], [-300, -226, 35]];
// Where the ornaments hang, five rows of them; they go up all over the place.
const ROWS = [[-243, 2, 13], [-194, 4, 34], [-142, 5, 49], [-90, 6, 63], [-40, 7, 77]];
const SPOTS = ROWS.flatMap(([y, many, half]) => Array.from({ length: many }, (_, i) => {
  const at = many === 1 ? 0 : (2 * i) / (many - 1) - 1;
  return [at * half, y + 9 * (1 - at * at) - 9];
}));
export const hangsAt = (i) => SPOTS[((i - 1) * 7 + 4) % 24]; // i: 1 to 24
const BULBS = ["#ff5a4a", "#ffd23f", "#4fd36a", "#4fb4ff", "#ff7fd0"];
export const bulb = (x, y, i, { c, on, r = 2.6 }) =>
  `${on ? `<circle class="xm-halo t${i % 3}" cx="${n(x)}" cy="${n(y)}" r="${n(r * 3)}" fill="${BULBS[i % 5]}" opacity="0.24"/>` : ""}<circle cx="${n(x)}" cy="${n(y)}" r="${n(r)}" fill="${on ? BULBS[i % 5] : c(BULBS[i % 5], 0.1)}"/>${on ? `<circle cx="${n(x)}" cy="${n(y)}" r="${n(r * 0.45)}" fill="#fffbe6"/>` : ""}`;

// hung: how many of the 24 are up; fresh: the one that has just gone up.
// star: whether the star is. snow: whether it is snowed on.
export function tree({ c: light = same, hung = 0, fresh = 0, star = false, on = false, snow = false }) {
  const c = (hex, keep = 0) => light(hex, on ? Math.max(keep, 0.42) : keep); // its own lights light it
  const greens = ["#2a6b42", "#2f7a4a", "#35854f", "#2f7a4a", "#3a8d55"];
  const tiers = TIERS.map(([top, low, half], i) => {
    const bumps = 5 - Math.floor(i / 2);
    const step = (2 * half) / bumps;
    let d = `M0 ${top} Q${n(half * 0.3)} ${n(top + (low - top) * 0.62)} ${half} ${low}`;
    for (let k = 0; k < bumps; k++) d += ` q${n(-step / 2)} ${n(13 - k * 0.6)} ${n(-step)} 0`;
    d += ` Q${n(-half * 0.3)} ${n(top + (low - top) * 0.62)} 0 ${top} Z`;
    const white = snow ? `<path d="M${n(half * 0.94)} ${low - 5} ${Array.from({ length: bumps }, () => `q${n(-step * 0.47)} 9 ${n(-step * 0.94)} 0`).join(" ")}" ${stroke(c("#f6faff"), 6)}/>` : "";
    return `<path d="${d}" ${solid(c(greens[i]))}/><path d="M${n(-half * 0.5)} ${n(low - 12)} q${n(half * 0.16)} -16 ${n(half * 0.3)} -34 M${n(half * 0.2)} ${n(low - 8)} q${n(-half * 0.04)} -12 ${n(-half * 0.12)} -22" ${stroke(c("#5aa56a"), 2.4)} opacity="0.5"/>${white}`;
  }).join("");
  let lamp = 0;
  const strings = [[-214, 31, 9], [-166, 46, 11], [-114, 60, 13], [-64, 76, 14], [-14, 84, 8]].map(([y, half, sag]) => {
    const many = Math.round(half / 7.6);
    const at = (f) => [half * f, y + sag * (1 - f * f)];
    const [a, b] = [at(-1), at(1)];
    return `<path d="M${n(a[0])} ${n(a[1])} Q0 ${n(y + 2 * sag)} ${n(b[0])} ${n(b[1])}" ${stroke(c("#1d4a2c"), 1.3)}/>${Array.from({ length: many }, (_, k) => bulb(...at((2 * k + 1) / many - 1), lamp++, { c, on })).join("")}`;
  }).join("");
  const things = Array.from({ length: Math.min(24, hung) }, (_, k) => {
    const [x, y] = hangsAt(k + 1);
    return `<g transform="translate(${n(x)} ${n(y)}) scale(1.12)"><g class="xm-orn${fresh === k + 1 ? " fresh" : ""}" data-orn="${k + 1}"><path d="M0 -3 V4" ${stroke(c("#e9c67a"), 0.9)}/>${HANGING[k](c)}</g></g>`;
  }).join("");
  const topper = star
    ? `<g transform="translate(0 -306)"><g class="xm-star${fresh === 25 ? " fresh" : ""}" data-orn="25"><circle r="32" fill="#ffe79a" opacity="0.13"/><circle r="22" fill="#ffe79a" opacity="0.16"/><path d="${Array.from({ length: 10 }, (_, i) => `${i ? "L" : "M"}${n(Math.sin((i * Math.PI) / 5) * (i % 2 ? 8 : 19))} ${n(-Math.cos((i * Math.PI) / 5) * (i % 2 ? 8 : 19))}`).join(" ")} Z" fill="#ffd23f" stroke="#d79a1e" stroke-width="1.2" stroke-linejoin="round"/><path d="M0 -13 L3 -4.4 L0 0 Z M-11 -4 L0 0 L-3 -5 Z" fill="#fff6c8" opacity="0.8"/></g></g>`
    : "";
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="-104 -326 208 336" aria-hidden="true">
      <ellipse cy="2" rx="62" ry="6" fill="${INK}" opacity="0.18"/>
      <rect x="-9" y="-26" width="18" height="28" rx="3" ${solid(c("#7a4a2b"))}/>
      ${tiers}${strings}${things}${topper}</svg>`;
}

// ---- the presents ----

// Who each is for, in the order they stand; "you" in the middle.
export const GIFTS = ["sheep", "horse", "bull", "cow", "you", "dog", "goat", "pig", "rancher"];
const WRAPS = {
  sheep: ["#c8344a", "#fff4e2", 24, 20], horse: ["#2f7fb8", "#ffd35a", 22, 25], bull: ["#4f9a3d", "#fff4e2", 27, 18], cow: ["#8a2f78", "#ffb7d0", 24, 22],
  you: ["#ffcf3f", "#c8344a", 26, 24], dog: ["#3a9c96", "#fff4e2", 23, 18], goat: ["#e8803a", "#fff4e2", 21, 22], pig: ["#ff9ec4", "#8a2f55", 25, 19], rancher: ["#b98a55", "#f3e6cf", 26, 21],
};
export const GIFT = { wide: 36, tall: 40 }; // its foot in the middle, 3 from the bottom
export function gift(who, c = same) {
  const [paper, ribbon, wide, tall] = WRAPS[who];
  const w = wide / 2;
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="-18 -37 36 40" aria-hidden="true"><ellipse cy="0.6" rx="${w + 2}" ry="2.4" fill="${INK}" opacity="0.2"/>
      <rect x="${-w}" y="${-tall}" width="${wide}" height="${tall}" rx="1.6" ${solid(c(paper, 0.12))}/><path d="M${-w} ${-tall * 0.42} H${w}" stroke="${c(ribbon, 0.12)}" stroke-width="3.4"/>
      <g class="xm-lid"><rect x="${-w - 1.4}" y="${-tall - 1.4}" width="${wide + 2.8}" height="6" rx="1.6" ${solid(c(paper, 0.12))}/><path d="M0 ${-tall - 1} q-10 -9 -9 -1.4 q1 4 9 1.4 q8 2.6 9 -1.4 q1 -7.6 -9 1.4 z" ${solid(c(ribbon, 0.12), 0.6)}/></g><path d="M0 ${-tall} V0" stroke="${c(ribbon, 0.12)}" stroke-width="3.4"/>
      <g transform="translate(${n(w - 4)} ${n(-tall + 7)}) rotate(14)"><path d="M-2 -3.4 H9 v7.6 H-2 L-5 0.4 Z" ${solid(c("#fffaf0", 0.1), 0.5)}/>${who === "you" ? `<path d="M3.4 2.8 q-5 -3.4 -2.4 -4.8 q1.6 -0.6 2.4 0.8 q0.8 -1.4 2.4 -0.8 q2.6 1.4 -2.4 4.8 z" fill="#d8202a"/>` : `<path d="M-0.4 -0.6 h7 M-0.4 1.8 h5" ${stroke("#8b8699", 0.9)}/>`}</g></svg>`;
}
export const wrapping = (who, c = same) => `<svg xmlns="http://www.w3.org/2000/svg" viewBox="-18 -37 36 40" aria-hidden="true"><path d="M-9 1 q-3 -5 1 -7 q2 -5 7 -2 q6 -3 7 2 q5 2 2 7 z" ${solid(c(WRAPS[who][0], 0.12), 0.6)}/><path d="M-5 -1 l4 -4 l3 3 l4 -3" ${stroke(c(WRAPS[who][1], 0.12), 1.2)}/></svg>`;

// ---- the snow globe ----

export const GLOBE = { wide: 76, tall: 76 }; // its foot in the middle at the bottom
const flakes = Array.from({ length: 26 }, (_, i) => {
  const a = i * 2.39996;
  const r = 23 * Math.sqrt((i + 0.5) / 26);
  return [r * Math.cos(a), -41 + r * Math.sin(a), 0.8 + (i % 3) * 0.35];
});
export const globe = (c = same) => `<svg xmlns="http://www.w3.org/2000/svg" viewBox="-38 -74 76 76" aria-hidden="true">
      <ellipse cy="-1" rx="30" ry="3.4" fill="${INK}" opacity="0.2"/>
      <defs><clipPath id="xm-ball"><circle cy="-41" r="27.4"/></clipPath></defs>
      <circle cy="-41" r="28" fill="${c("#bfe3f7", 0.3)}"/>
      <g clip-path="url(#xm-ball)"><path d="M-30 -30 Q-12 -38 4 -31 T30 -34 V-10 H-30 Z" fill="${c("#dfe9f6", 0.2)}"/>
        <g transform="translate(-13 -31)"><path d="M-8 0 V-9 L-4.6 -14 H4.6 L8 -9 V0 Z" ${solid(c("#d8432a", 0.15), 0.4)}/><path d="M-9 -8.6 L-5 -14.6 H5 L9 -8.6" ${stroke(c("#f6faff", 0.2), 2)}/><rect x="-3" y="-6" width="6" height="6" fill="${c("#ffe9a6", 0.3)}"/></g>
        <path d="M15 -52 l6.6 11 h-3 l5 8.6 h-17.2 l5 -8.6 h-3 z" ${solid(c("#2f7a4a", 0.15), 0.4)}/><circle cx="13" cy="-40" r="1.1" fill="#ff5a4a"/><circle cx="17.6" cy="-37" r="1.1" fill="#ffd23f"/><path d="M15 -55.4 l1 2.4 l2.4 0.2 l-1.8 1.6 l0.6 2.4 l-2.2 -1.4 l-2.2 1.4 l0.6 -2.4 l-1.8 -1.6 l2.4 -0.2 z" fill="#ffd23f"/>
        <path d="M-30 -24 Q-6 -31 30 -24 V-10 H-30 Z" fill="${c("#f8fbff", 0.2)}"/>
        <g class="xm-tiny">${[[-15, "#fff4e2", "#4b3550"], [-3, "#f7a9b8", "#f7a9b8"], [8, "#8a5433", "#8a5433"]].map(([x, body, head]) => `<g transform="translate(${x} -22)"><path d="M-3 0 v-3 M3 0 v-3" ${stroke(c(head), 1.4)}/><ellipse cy="-5" rx="5" ry="3.4" ${solid(c(body, 0.15), 0.4)}/><circle cx="4.8" cy="-7.4" r="2.6" ${solid(c(head, 0.15), 0.4)}/></g>`).join("")}</g>
        <g class="xm-flakes" fill="#ffffff">${flakes.map(([x, y, r], i) => `<circle class="xm-flake" style="--late:${-((i * 0.37) % 2.6).toFixed(2)}s; --to:${n(((i * 7) % 17) - 8)}px" cx="${n(x)}" cy="${n(y)}" r="${n(r)}"/>`).join("")}</g></g>
      <circle cy="-41" r="27.8" fill="none" stroke="${c("#ffffff", 0.3)}" stroke-width="1.6" opacity="0.8"/><path d="M-20 -52 q4 -9 13 -12" ${stroke("#ffffff", 3)} opacity="0.75"/>
      <path d="M-22 -17 H22 L26 -1 H-26 Z" ${solid(c("#7a3a2a", 0.1))}/><rect x="-14" y="-12.6" width="28" height="7.6" rx="1.4" fill="${c("#e3b341", 0.15)}"/><text y="-6.6" text-anchor="middle" font-family="system-ui, sans-serif" font-size="6" font-weight="800" fill="${c("#5b3216")}">HOME</text></svg>`;

// ---- the snowman ----

export const SNOWMAN = { wide: 92, tall: 118 };
const carrot = (c, x, y) => `<path d="M${x} ${y - 2} q8 0.4 14.6 3 q-7 1.6 -14.6 1.4 z" ${solid(c("#f0832a"), 0.5)}/>`;
const strawHat = (c, x, y, k = 1) => `<g transform="translate(${x} ${y}) scale(${k})"><ellipse rx="15.5" ry="3.6" ${solid(c("#b97b40"))}/><path d="M-9 0 q-0.5 -10.5 9 -10.5 q9.5 0 9 10.5 z" ${solid(c("#d19455"))}/><path d="M-8.8 -2.4 q8.8 2.6 17.6 0" ${stroke(c("#6b2647"), 2.2)}/></g>`;
const twigs = (c, y, d) => `<path d="M${-d} ${y} L${-d - 18} ${y - 12} M${-d - 12} ${y - 8} l-2 -8 M${d} ${y} L${d + 18} ${y - 15} M${d + 12} ${y - 10} l7 0" ${stroke(c("#6b4428"), 2.4)}/>`;
// Of snow: him, near enough.
export const snowman = (c = same) => `<svg xmlns="http://www.w3.org/2000/svg" viewBox="-46 -115 92 118" aria-hidden="true"><ellipse cy="0" rx="28" ry="4" fill="${INK}" opacity="0.16"/>
      <circle cy="-22" r="24" ${solid(c("#f4f8ff"))}/>${twigs(c, -54, 15)}<circle cy="-54" r="18" ${solid(c("#f8fbff"))}/><circle cy="-83" r="13.6" ${solid(c("#fbfdff"))}/>
      <path d="M-12 -71 q12 6 24 0" ${stroke(c("#d8432a"), 6)}/><path d="M8 -70 l4 15 l-7 1 l-2 -13 z" ${solid(c("#d8432a"), 0.5)}/>${[-60, -52, -44].map((y) => `<circle cy="${y}" r="1.9" fill="${INK}"/>`).join("")}
      <circle cx="-4.4" cy="-86" r="1.8" fill="${INK}"/><circle cx="4.4" cy="-86" r="1.8" fill="${INK}"/>${carrot(c, 0, -82)}<path d="M-8.4 -77 q2.4 -4 5.6 -2.4 q2 0.6 2.8 1.8 q0.8 -1.2 2.8 -1.8 q3.2 -1.6 5.6 2.4 q-4 2.6 -8.4 0.6 q-4.4 2 -8.4 -0.6 z" ${solid(c("#8a5433"), 0.5)}/>
      ${strawHat(c, 0, -94)}</svg>`;
// Not of snow. What goes over two sheep, one on the other: on the frame the
// top one is drawn on.
export const disguise = (c = same) => `<svg class="xm-over" xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 56" aria-hidden="true">${`<path d="M15 24 L-3 13 M3 17 l-3 -8 M46 32 L68 24 M61 26.4 l7 -6" ${stroke(c("#6b4428"), 2.2)}/>`}${[27, 33, 39].map((y) => `<circle cx="29" cy="${y}" r="1.7" fill="${INK}"/>`).join("")}<path d="M42.4 27.6 q8 6 16 0" ${stroke(c("#d8432a"), 4.6)}/><path d="M56 28 l4 11 l-5.4 1 l-2 -9.6 z" ${solid(c("#d8432a"), 0.5)}/>${carrot(c, 50, 23.4)}${strawHat(c, 50, 11.4, 0.9)}</svg>`;

// ---- the lights ----

// On the barn, on its own frame (see drawScene()); and a wreath on the door.
export function barnLights({ c = same, on = false }) {
  const along = (points, gap, from = 0) => {
    const out = [];
    let left = from;
    for (let i = 1; i < points.length; i++) {
      const [[x1, y1], [x2, y2]] = [points[i - 1], points[i]];
      const long = Math.hypot(x2 - x1, y2 - y1);
      for (; left <= long; left += gap) out.push([x1 + ((x2 - x1) * left) / long, y1 + ((y2 - y1) * left) / long]);
      left -= long;
    }
    return out;
  };
  const roof = [[-7, 66], [20, 25], [60, -2], [100, 25], [127, 66]];
  const dome = Array.from({ length: 9 }, (_, i) => [155 - 26 * Math.cos((i * Math.PI) / 8), 40 - 25.5 * Math.sin((i * Math.PI) / 8)]);
  const door = [[36, 148], [36, 82], [84, 82], [84, 148]];
  const wire = (points) => `<path d="M${points.map(([x, y]) => `${n(x)} ${n(y)}`).join(" L")}" ${stroke(c("#2c3a30"), 1.4)}/>`;
  const dots = [...along(roof, 11, 3), ...along(dome, 12, 5), ...along(door, 11, 6)];
  const leaves = Array.from({ length: 12 }, (_, i) => `<circle cx="${n(60 + 9 * Math.cos(i * 0.5236))}" cy="${n(106 + 9 * Math.sin(i * 0.5236))}" r="4" ${solid(c(i % 2 ? "#2f7a4a" : "#3a8d55"), 0.4)}/>`).join("");
  return `<g class="xm-lights${on ? " on" : ""}">${wire(roof)}${wire(dome)}${wire(door)}${dots.map(([x, y], i) => bulb(x, y, i, { c, on, r: 3.1 })).join("")}</g>
      <g class="xm-wreath">${leaves}${[0.6, 2.4, 4.1, 5.4].map((a) => `<circle cx="${n(60 + 9 * Math.cos(a))}" cy="${n(106 + 9 * Math.sin(a))}" r="1.5" fill="${c("#e2334f", 0.2)}"/>`).join("")}<path d="M60 115 q-8 -5 -7.6 0.6 q1 4 7.6 0 q6.6 4 7.6 0 q0.4 -5.6 -7.6 -0.6 z" ${solid(c("#c8344a"), 0.5)}/></g>`;
}
// … and along the fence, from post to post.
export function fenceLights({ posts, y, u, c = same, on = false }) {
  let lamp = 0;
  return `<g class="xm-lights${on ? " on" : ""}">${posts.slice(1).map((x2, i) => {
    const x1 = posts[i];
    const [y1, y2] = [y(x1), y(x2)];
    const at = (f) => [x1 + (x2 - x1) * f, y1 + (y2 - y1) * f + 28 * u * f * (1 - f)];
    return `<path d="M${n(x1)} ${n(y1)} Q${n((x1 + x2) / 2)} ${n((y1 + y2) / 2 + 14 * u)} ${n(x2)} ${n(y2)}" ${stroke(c("#2c3a30"), n(1.2 * u))}/>${[0.12, 0.37, 0.63, 0.88].map((f) => bulb(...at(f), lamp++, { c, on, r: 2.2 * u })).join("")}`;
  }).join("")}</g>`;
}
// The rancher's present, hung on the barn: on the barn's frame.
export const hungPhoto = (c = same) => `<g class="xm-hung" transform="translate(98 92)"><rect x="-9" y="-7.4" width="18" height="14.8" rx="1" ${solid(c("#c48a4c"), 0.6)}/><rect x="-7" y="-5.4" width="14" height="10.8" fill="${c("#2b3f7e", 0.1)}"/><circle cx="4.4" cy="-2.6" r="1.6" fill="#fff6cf"/><ellipse cx="-1.4" cy="1" rx="3.6" ry="2.3" fill="${c("#f7a9b8", 0.2)}"/><circle cx="2" cy="-0.2" r="1.8" fill="${c("#f7a9b8", 0.2)}"/></g>`;

// ---- what they wear ----

// A Santa hat, or antlers that somebody has made of cardboard: by `seed`. hy:
// how high the head is on the animal's frame.
export function christmasWear(hy, seed) {
  const y = hy - 8.4;
  const tilt = (seed % 13) - 6;
  if ((seed >>> 4) % 5 < 3) {
    const way = (seed >>> 8) % 2 ? 1 : -1;
    return `<g class="santahat" transform="translate(50 ${y}) scale(${way} 1) rotate(${tilt})"><path d="M-8.4 0 Q-6 -13.6 3 -14.6 Q11 -14.6 14.6 -5.4 L11.4 -4 Q8.4 -8.4 6 -8 Q8 -4 8.4 0 Z" ${solid("#d8202a")}/><path d="M-3.6 -3 Q-2 -9.6 3.4 -10.4" ${stroke("#9e1220", 0.9)} opacity="0.7"/><rect x="-10" y="-2.8" width="20" height="5.4" rx="2.7" ${solid("#fffdf8", 0.6)}/><circle cx="13.4" cy="-3.6" r="3.1" ${solid("#fffdf8", 0.6)}/></g>`;
  }
  const antler = (s) => `<path d="M${s * 5.4} -2 q${s * 1} -8 ${s * 7} -13 M${s * 6.6} -7.6 q${s * 5} -0.6 ${s * 7.6} -4 M${s * 9.4} -12 q${s * -2.4} -3 ${s * -1.8} -6.4"`;
  return `<g class="xm-antlers" transform="translate(50 ${y}) rotate(${tilt})"><path d="M-9 2 Q-11 ${n(hy - y + 6)} 0 ${n(hy - y + 10.6)} Q11 ${n(hy - y + 6)} 9 2" ${stroke(INK, 0.7)} opacity="0.55"/>${[-1, 1].map((s) => `${antler(s)} ${stroke(edge("#a9713a"), 4.4)}/>${antler(s)} ${stroke("#c08a50", 3.2)}/>`).join("")}<path d="M-9.6 1 Q0 -4.6 9.6 1" ${stroke("#c8344a", 2.8)}/></g>`;
}
// The rancher's, on his own frame.
export const hisHat = `<g class="santahat"><path d="M15.4 9.6 Q16 -5.4 26 -7 Q36 -7 40.4 4.4 L36.8 6 Q34 1 31.6 1.4 Q34 5 34.6 9.6 Z" ${solid("#d8202a")}/><rect x="13.4" y="6.4" width="23.4" height="6.2" rx="3.1" ${solid("#fffdf8", 0.6)}/><circle cx="39.2" cy="6.2" r="3.6" ${solid("#fffdf8", 0.6)}/></g>`;

// The sweaters. by: the middle of its body; legY: where its legs begin. None
// is the size of whoever it is for; the goat's never was a sweater for long.
const KNITS = {
  sheep: ["#c8344a", "#fff4e2", 0.6], cow: ["#2f7a4a", "#ffd35a", 1.16], bull: ["#2f7fb8", "#fff4e2", 0.5],
  horse: ["#8a2f78", "#ffb7d0", 0.72], dog: ["#e0a02a", "#8a2f55", 1.4], pig: ["#3a9c96", "#fff4e2", 1.1],
};
export function sweater(kind, by) {
  if (!KNITS[kind]) return "";
  const [main, trim, fit] = KNITS[kind];
  const half = Math.min(20.6, 20 * fit);
  const mid = 31;
  const deep = fit > 1 ? 14.4 + (fit - 1) * 17 : 14.4;
  const zig = (y) => {
    let d = "";
    for (let x = mid - half - 1, i = 0; x <= mid + half + 2; x += 3, i++) d += `${d ? "L" : "M"}${n(x)} ${n(y + (i % 2 ? 2.6 : 0))} `;
    return `<path d="${d}" ${stroke(trim, 1.3)}/>`;
  };
  // Too small and it is a band round the middle; too big and it hangs down.
  const shape = fit < 1
    ? `M${n(mid - half)} ${by - 15} H${n(mid + half)} V${by + 15} H${n(mid - half)} Z`
    : `M${n(mid - half)} ${by - 4} Q${n(mid - half)} ${by - 14.6} ${mid} ${by - 14.6} Q${n(mid + half)} ${by - 14.6} ${n(mid + half)} ${by - 4} L${n(mid + half - 0.6)} ${n(by + deep - 5)} Q${mid} ${n(by + deep + 3)} ${n(mid - half + 0.6)} ${n(by + deep - 5)} Z`;
  const rib = fit < 1 ? `<path d="M${n(mid - half + 1)} ${by - 15} V${by + 15} M${n(mid + half - 1)} ${by - 15} V${by + 15}" stroke="${trim}" stroke-width="2.4"/>` : `<path d="M${n(mid - half + 1.4)} ${n(by + deep - 6)} Q${mid} ${n(by + deep + 1.6)} ${n(mid + half - 1.4)} ${n(by + deep - 6)}" ${stroke(trim, 2.6)}/>`;
  return `<g class="xm-sweater"${fit < 1 ? ` clip-path="url(#b-${kind})"` : ""}><path d="${shape}" ${solid(main)}/>${zig(by - 9)}${zig(by + 5)}<path d="M${mid} ${by - 4.4} l3.4 5.4 h-6.8 z" fill="${trim}"/>${rib}</g>`;
}
// … and its sleeves, on a leg at x; so many pixels too long.
export function sweaterSleeve(kind, x, legY) {
  if (!KNITS[kind]) return "";
  const [main, trim, fit] = KNITS[kind];
  const long = fit < 1 ? 4 : fit > 1.3 ? 15 : 10;
  return `<g class="xm-sweater"><rect x="${x - 0.7}" y="${legY - 2}" width="7.4" height="${long + 2}" rx="2.4" ${solid(main, 0.6)}/><path d="M${x} ${legY + long - 1.6} h6" stroke="${trim}" stroke-width="2"/></g>`;
}
export const yarn = (hy) => `<g class="xm-yarn"><path d="M52 ${hy + 7} q7 3 5 9 q-3 6 2 9 q5 2 2 7" ${stroke("#e8803a", 1.8)}/><path d="M48 ${hy + 7.4} q-3 4 -1 8" ${stroke("#e8803a", 1.8)}/></g>`;
// For flying in.
export const goggles = (hy, up = true) => `<g class="xm-goggles" transform="translate(50 ${up ? hy - 7.4 : hy - 1.5})"><path d="M-10.4 1.6 Q0 -3.4 10.4 1.6" ${stroke("#5b3216", 2.6)}/>${[-4.4, 4.4].map((x) => `<circle cx="${x}" r="4" fill="#bfe3f7" fill-opacity="0.85" stroke="#8a5433" stroke-width="1.7"/><path d="M${x - 1.8} -0.6 q0.6 -1.6 2 -1.8" ${stroke("#ffffff", 0.9)}/>`).join("")}</g>`;
// The rancher's sweater, his cocoa, the string of bulbs, a baton and his present.
export const hisSweater = `<g class="xm-his-sweater"><path d="M12.4 32 q0 -8 11.6 -8 q11.6 0 11.6 8 l2 19 q-13.6 4 -27.2 0 z" ${solid("#2f7a4a")}/><path d="M12 36 l3 -2.4 l3 2.4 l3 -2.4 l3 2.4 l3 -2.4 l3 2.4 l3 -2.4 l3 2.4 M11.4 45 l3.2 -2.4 l3.2 2.4 l3.2 -2.4 l3.2 2.4 l3.2 -2.4 l3.2 2.4 l3.2 -2.4 l3 2.4" ${stroke("#fff4e2", 1.3)}/><path d="M24 37.4 l3 4.4 h-6 z" fill="#ffd35a"/><path d="M10.8 50 q13.2 3.6 26.4 0" ${stroke("#d8432a", 2.6)}/><path d="M17.4 26 q6.6 4 13.2 0" ${stroke("#d8432a", 3)}/></g>`;
const arm = (d, x, y) => `<path d="${d}" ${stroke("#c23a24", 5.2)}/><circle cx="${x}" cy="${y}" r="2.8" ${solid("#f2c79b", 0.6)}/>`;
export const MUG = `<path d="M9 1.6 q5 -0.6 4.6 3.4 q-0.6 3.6 -5 3" ${stroke("#fff4e2", 1.7)}/><path d="M0 0 h10 l-0.8 10 h-8.4 z" ${solid("#d8432a", 0.6)}/><path d="M0.4 3.4 h9.2" stroke="#fff4e2" stroke-width="1.8"/><ellipse cx="5" rx="5" ry="1.6" fill="#5b3216"/><circle cx="3.6" cy="-0.4" r="1.3" fill="#fffdf8"/><circle cx="6.4" cy="-0.2" r="1.2" fill="#fffdf8"/>`;
export const hisHands = `<g class="xm-cocoa">${arm("M33.6 30 Q42 33 44.4 27", 44.8, 26)}<g transform="translate(43 16.6)">${MUG}<path class="steam" d="M3 -4 q-2 -3 0 -5.6 M6.6 -4 q2 -3 0 -6" ${stroke("#ffffff", 1)}/></g></g>
      <g class="xm-string">${arm("M33.6 30 Q41 29 44 23", 44.4, 22)}<path d="M44.4 22 q3 14 -3 20 q-6 8 -12 8 q-10 1 -14 -7" ${stroke("#2c3a30", 1.2)}/>${[[46, 29], [44.4, 36], [40.4, 43], [34.6, 48.4], [27.4, 50.4], [19.8, 48.6]].map(([x, y], i) => `<circle class="b${i}" cx="${x}" cy="${y}" r="2.2" fill="${BULBS[i % 5]}"/>`).join("")}</g>
      <g class="xm-baton">${arm("M33.6 30 Q41 28 43.6 19", 44, 18)}<path d="M44 18 L52 4" ${stroke("#fffdf8", 1.4)}/></g>
      <g class="xm-photo">${arm("M33.6 30 Q40 33 43 29", 43.4, 28)}<g transform="translate(50 24) rotate(6)"><rect x="-10.6" y="-9" width="21.2" height="17" rx="1.2" ${solid("#c48a4c", 0.7)}/><rect x="-8.4" y="-6.8" width="16.8" height="12.6" fill="#2b3f7e"/><circle cx="5" cy="-3.4" r="2.2" fill="#fff6cf"/><path d="M-6.4 -1.6 q2.6 -3 3.8 0.6 z" fill="#ffffff"/><ellipse cx="-2" cy="1.2" rx="4.4" ry="2.8" fill="#f7a9b8"/><circle cx="2.2" cy="-0.4" r="2.3" fill="#f7a9b8"/></g></g>
      <g class="xm-letters">${arm("M33.6 30 Q40 32 43 27", 43.4, 26)}${[[-6, 3], [2, 0], [10, -4]].map(([a, dy]) => `<rect x="40" y="${15 + dy}" width="11.6" height="8.6" rx="0.8" transform="rotate(${a} 46 20)" ${solid("#fffaf0", 0.6)}/>`).join("")}<path d="M41.4 13.4 l5 3.4 l4.4 -4.6" ${stroke("#c9b890", 0.8)}/></g>`;
