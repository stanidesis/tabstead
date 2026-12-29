// What the farm wears on Veterans Day (docs/holidays.md): the rancher's old
// dress uniform, of no service in particular and a bit tight in the middle,
// and for the animals folded caps like the one that goes with it, each of them
// slightly wrong. Drawn on the frames in animals.js, shown only that day
// (newtab.css).

import { edge, LINE } from "./shade.js";

const part = (colour, width = 0.8) => `fill="shade(${colour})" stroke="${edge(colour)}" stroke-width="${width}" stroke-linejoin="round" stroke-linecap="round"`;
const stroke = (colour, width) => `fill="none" stroke="${colour}" stroke-width="${width}" stroke-linecap="round" stroke-linejoin="round"`;
const CLOTH = "#80804e";
const DEEP = "#5f6039";
const BRASS = "#e8bd4c";

// ---- the rancher's -------------------------------------------------------------------

export const trouser = (x) => `<g class="uniform"><rect x="${x - 0.2}" y="42.6" width="6.9" height="16.6" rx="3" ${part(DEEP)}/><path d="M${x - 0.6} 58.2 h6.6 q3.6 0.6 3.8 2.4 v1.4 h-10.8 q-0.6 -2.4 0.4 -3.8 z" ${part("#2e2433", 0.6)}/></g>`;
export const sleeve = (x, y, tall) => {
  const cuff = y < 20 ? y + 3.4 : y + tall - 4.4; // where the hand comes out
  return `<g class="uniform"><rect x="${x - 0.4}" y="${y < 20 ? y + 2 : y - 0.4}" width="6.3" height="${tall - 1.4}" rx="3" ${part(CLOTH)}/><path d="M${x - 0.3} ${cuff} h6.1" ${stroke(BRASS, 1.2)}/></g>`;
};
// Ribbons in colours that are nobody's, and what hangs from them.
const medal = (x, y, a, b, metal) => `<path d="M${x - 1.4} ${y} h2.8 v3.4 l-1.4 1.2 l-1.4 -1.2 z" fill="${a}"/><path d="M${x} ${y} v4.4" stroke="${b}" stroke-width="0.9"/><circle cx="${x}" cy="${y + 5.8}" r="1.6" ${part(metal, 0.4)}/>`;
export const coat = `<g class="uniform"><path d="M13 32.6 q0.8 -8.4 11 -8.4 q10.4 0 11 8.4 q5 7.2 2 14 l0.3 2.6 q-13.2 3 -26.4 0 l0.5 -2.6 q-1.6 -6.4 1.6 -14 z" ${part(CLOTH)}/><path d="M14.2 27.6 L19 24.6 M29 24.6 L33.8 27.6" ${stroke(DEEP, 3)}/>
    <path d="M19.6 24.8 q4.4 -1.8 8.8 0 l-4.4 8.6 z" ${part("#fffaf0", 0.5)}/><path d="M22.8 26.2 h2.4 l1 5.4 l-2.2 3 l-2.2 -3 z" fill="#3a3346"/>
    <path d="M18.6 24.8 l5.4 9.6 l5.6 -9.6" ${stroke(DEEP, 1.8)}/>
    <path d="M24.2 38.6 q-2 3.6 0.1 7.2 q2.2 -3.6 -0.1 -7.2 z" fill="#fffaf0"/><path d="M24 34.6 V38.8 M24.3 45.4 V50.6" ${stroke(DEEP, 0.9)}/>
    <path d="M22 41.6 l-4.4 -1.6 M22 42.8 l-4.8 0.8 M26.4 41.6 l4.8 -1.6 M26.4 42.8 l5.2 0.8" ${stroke(DEEP, 0.7)}/>
    ${[37.2, 42.2, 46.9].map((y) => `<circle cx="24.3" cy="${y}" r="1.25" ${part(BRASS, 0.4)}/>`).join("")}
    <path d="M13.6 46 q3.4 1.2 6.4 0.8 M28.4 46.8 q3.4 0.2 6.8 -1" ${stroke(DEEP, 1)}/>
    ${medal(28.3, 30.2, "#a23b3b", "#fffaf0", BRASS)}${medal(31.4, 30.4, "#3c6ea3", "#ffd35a", "#cfd3dc")}${medal(34.3, 31, "#3f8a4a", "#fffaf0", "#c98f52")}
    <g class="jar-medal"><path d="M15.6 28.4 h5.6 l-1.2 6 h-3.2 z" ${part("#d8432a", 0.5)}/><path d="M17.4 28.6 l0.6 5.6 M19.6 28.6 l-0.6 5.6 M15.9 30.6 h5" stroke="#fffaf0" stroke-width="0.7"/>${jarLid(18.4, 38.6, 5)}</g></g>`;
// The lid off a jar, scratched by a hoof.
function jarLid(x, y, r) {
  const k = r / 5;
  return `<circle cx="${x}" cy="${y}" r="${r}" ${part("#dfe3ea", 0.7)}/><circle cx="${x}" cy="${y}" r="${(r * 0.76).toFixed(1)}" fill="none" stroke="#9aa1b0" stroke-width="${(0.6 * k).toFixed(1)}"/><path transform="translate(${x} ${y}) scale(${k.toFixed(2)})" d="M0 2.2 C-3 0.2 -2.4 -2 -1.1 -2 Q-0.2 -2 0 -1 Q0.2 -2 1.1 -2 C2.4 -2 3 0.2 0 2.2 Z" fill="#d8432a"/>`;
}
export const peakedCap = `<g class="uniform"><path d="M9.8 3.4 Q11.4 -5.4 25 -5.8 Q38.8 -5.4 40.2 2.8 Q37 7 34.6 8.8 H15.6 Q12.8 7.4 9.8 3.4 Z" ${part(CLOTH)}/>
    <path d="M10.6 3.4 Q25 -1.6 39.6 2.8" ${stroke(DEEP, 0.9)}/><path d="M15.2 7 q9.8 2.6 19.6 0 l0.3 4 q-10 2.8 -20.2 0 z" ${part(DEEP, 0.6)}/>
    <path d="M16.2 10.8 Q27 14.2 35.2 10.6 Q41.4 12.4 42.2 15 Q31 11.8 17.4 14 Z" ${part("#2e2433", 0.6)}/><path d="M16 10.4 Q26 13.4 35.2 10.4" ${stroke(BRASS, 1.1)}/><circle cx="26.4" cy="3.4" r="2.5" ${part(BRASS, 0.5)}/></g>`;
// His hand up at the cap, which is in front of his face; and his sleeve round the
// folded flag.
export const salutes = `<g class="saluting"><path d="M33.4 29.4 L43.6 22.6 L37 13.4" ${stroke(edge(CLOTH), 6.6)}/><path d="M33.4 29.4 L43.6 22.6 L37 13.4" ${stroke(CLOTH, 5.4)}/><path d="M39.7 16.4 l-3.6 2.4" ${stroke(BRASS, 1.3)}/><path d="M37.4 14.6 L34.6 11.2" ${stroke("#f2c79b", 4.6)}/></g>`;
export const tucked = `<g class="uniform"><path d="M13.2 30 Q12.6 41.5 21.4 41" ${stroke(CLOTH, 5.6)}/><path d="M19.8 38.4 v5.2" ${stroke(BRASS, 1.2)}/></g>`;
// What he came out with, that morning.
export const BUCKET = `<path d="M-5.6 0 h11.2 l-1.5 11 q-4.1 1.4 -8.2 0 z" ${part("#a9b4c4", 0.6)}/><ellipse rx="5.6" ry="1.5" ${part("#6f7a8c", 0.5)}/><path d="M-5.4 -0.2 q5.4 -9 10.8 0" ${stroke("#5a6272", 0.9)}/>`;
export const bucketHeld = `<g class="bucket" transform="translate(13.6 48)">${BUCKET}</g>`;

// ---- the animals' --------------------------------------------------------------------

// A cap that folds flat, 24 wide, its middle at 0, 0, seen from the side it is
// worn on.
const FOLDED = `<path d="M-12 3.4 Q-11.4 -5.4 -1.4 -8.2 Q8.6 -9 12.4 -1.6 L11.4 4 Q0 7.2 -12 3.4 Z" ${part(CLOTH)}/><path d="M-12 3.4 Q-7.4 -3 2.6 -3.2 Q9 -3.2 12.4 -1.6 L11.4 4 Q0 7.2 -12 3.4 Z" ${part(DEEP, 0.7)}/><path d="M-11.6 2.6 Q-7 -3 2.6 -3.2 Q9 -3.2 12.2 -1.6" ${stroke(BRASS, 0.9)}/><circle cx="6.4" cy="1" r="1.7" ${part(BRASS, 0.4)}/>`;
// Somebody has been at it.
const EATEN = `<path d="M-12 3.4 Q-11.4 -5.4 -1.4 -8.2 L0.4 -5 L2.8 -5.6 L2.4 -2 L5.4 -1.4 L3.8 1.6 L6 4.8 Q-4 6.2 -12 3.4 Z" ${part(CLOTH)}/><path d="M-12 3.4 Q-7.4 -3 2.4 -3.2 L2.4 -2 L5.4 -1.4 L3.8 1.6 L6 4.8 Q-4 6.2 -12 3.4 Z" ${part(DEEP, 0.7)}/><path d="M-11.6 2.6 Q-7 -3 2.4 -3.2" ${stroke(BRASS, 0.9)}/><path d="M5.6 -1.4 l2.4 -1 M4 1.8 l2.8 0.6 M2.8 -5.4 l1.6 -1.4" ${stroke(CLOTH, 0.7)}/>`;
// hy: the middle of its head. How each has got it on: [x, y, turn, size].
const ON = {
  sheep: [50, -13.6, -6, 0.6], // a size too small
  cow: [58.6, -14, 34, 0.86], // on one horn
  bull: [50, -11.6, 3, 1], // the only one to have it right, but for the tag
  horse: [48.6, -11, -17, 0.95],
  dog: [54.6, -6.4, 21, 1.04], // over one eye
  pig: [50, -11.4, 180, 0.95], // which way up?
  goat: [50, -11.4, -7, 1], // half of it
};
const TAG = `<path d="M-10.6 2.6 q-4 1.6 -4.6 4.6" ${stroke("#fffaf0", 0.6)}/><path d="M-18.6 7 l4.6 -0.6 l1.2 5.6 l-4.8 0.8 z" ${part("#fffaf0", 0.5)}/><path d="M-16.8 9 l2.4 -0.4 M-16.4 10.8 l2.4 -0.4" ${stroke(LINE, 0.5)}/>`;
export function sideCap(kind, hy, salute) {
  const [x, y, turn, size] = ON[kind];
  const at = (x, y, turn, size, drawn) => `<g transform="translate(${x} ${(hy + y).toFixed(1)}) rotate(${turn}) scale(${size})">${drawn}</g>`;
  const own = kind === "goat" ? EATEN : `${FOLDED}${kind === "bull" ? TAG : ""}`;
  return `<g class="side-cap"><g class="as-worn">${at(x, y, turn, size, own)}</g><g class="neatly">${at(50, -11, -2, 1, own)}</g></g>
    <g class="lid-carried"><path d="M44 ${hy + 9} Q52 ${hy + 11.4} 58 ${hy + 9.6} L60 ${hy + 13}" ${stroke("#d8432a", 2)}/>${jarLid(60.4, hy + 17, 5.4)}</g>
    <g class="envelope"><g transform="translate(55 ${hy + 9.4}) rotate(-6)"><rect x="-8" y="-5" width="17" height="11" rx="1" ${part("#fffdf6", 0.6)}/><path d="M-7.6 -4.6 L0.5 1.6 L8.6 -4.6" ${stroke("#c9b9a2", 0.8)}/><path transform="translate(0.5 1.6) scale(0.9)" d="M0 2.2 C-3 0.2 -2.4 -2 -1.1 -2 Q-0.2 -2 0 -1 Q0.2 -2 1.1 -2 C2.4 -2 3 0.2 0 2.2 Z" fill="#d8432a"/></g></g>
    ${salute}`;
}
export const loneCap = (kind) => `<svg viewBox="-20 -12 40 24">${kind === "goat" ? EATEN : FOLDED}</svg>`; // in the air
