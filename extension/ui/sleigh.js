// The sleigh on Christmas Eve, who is in it and who pulls it (see christmas.js).

import { draw } from "./animals.js";
import { edge, shaded } from "./shade.js";

const INK = "#1c0e24";
const stroke = (colour, width) => `fill="none" stroke="${colour}" stroke-width="${width}" stroke-linecap="round" stroke-linejoin="round"`;
const solid = (colour, width = 0.7) => `fill="shade(${colour})" stroke="${edge(colour)}" stroke-width="${width}" stroke-linejoin="round"`;
const n = (v) => v.toFixed(1);

// On the animals' own frame. cold: with a red nose.
const DEER = { body: "#a8744a", head: "#a8744a", legs: "#8a5a38", muzzle: "#ecd6b8", ears: "side", horns: "antlers", tail: "puff", tall: true };
export const reindeer = ({ cold = false } = {}) => draw("reindeer", "0-plain-bell", { bare: true, spec: cold ? { ...DEER, redNose: true } : DEER });

// The sleigh is drawn on a frame 100 wide and 76 high, its runners on the
// bottom, facing right; those who pull it go in front. All of it is SLEIGH.wide.
export const SLEIGH = { wide: 226, tall: 76 };
const sleigh = () => `<svg class="xm-hull" xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 76" aria-hidden="true">
      <path d="M8 34 Q2 14 16 9 Q22 2 30 8 Q40 6 40 16 Q44 26 38 38 Z" ${solid("#9a6a3c")}/><path d="M14 12 q8 5 18 0" ${stroke("#6b4428", 1.6)}/><path d="M20 8 l-3 -7 h9 l-1 7 z" ${solid("#4fb4ff", 0.5)}/><circle cx="32" cy="6" r="4" ${solid("#ffd35a", 0.5)}/>
      <g class="xm-santa"><path d="M42 48 Q40 24 54 23 Q68 24 67 48 Z" ${solid("#d8202a")}/><path d="M54 25 V48" stroke="#fffdf8" stroke-width="3.4"/><path d="M42 41 q12 4 25 0 v4.6 q-12 4 -25 0 z" fill="#2e2433"/><rect x="51.4" y="41.6" width="6" height="5" rx="1" fill="#e3b341"/>
        <circle cx="56" cy="15" r="8" ${solid("#f2c79b")}/><circle cx="53" cy="14" r="1.1" fill="${INK}"/><circle cx="59.4" cy="14" r="1.1" fill="${INK}"/><circle cx="56.6" cy="16.6" r="1.7" fill="#e88a7c"/>
        <path d="M47.4 14.6 Q47 30 57 31.6 Q66 30 65 14.6 Q63.6 19.6 59.6 18.6 Q56.6 17.4 53.4 18.6 Q49 19.6 47.4 14.6 Z" ${solid("#ffffff", 0.6)}/><path d="M53.6 21 q3 2 6 0" ${stroke("#b9a8b0", 1)}/>
        <path d="M46.6 11 Q46 -2 54 -4 Q44 -3 37.4 4.6 L40 7 Q42.6 4 44.4 5 Q43.6 8 46.6 11 Z M46.8 10 Q48 -4 56 -4 Q64.6 -3 65.4 10 Z" ${solid("#d8202a")}/><rect x="45" y="7.4" width="22" height="5.4" rx="2.7" ${solid("#fffdf8", 0.6)}/><circle cx="37.6" cy="6.6" r="3.2" ${solid("#fffdf8", 0.6)}/>
        <g class="xm-rein"><path d="M60 32 Q68 38 76 33" ${stroke("#d8202a", 6)}/><path d="M73 34.6 l2.6 -1" ${stroke("#fffdf8", 6.4)}/><circle cx="78.4" cy="32.4" r="3.2" fill="#2f7a4a"/></g></g>
      <path d="M6 38 Q0 22 10 22 Q18 24 18 36 Q20 44 32 44 H64 Q76 44 78 34 Q79 26 87 27 Q95 30 92 42 Q88 62 70 62 H28 Q10 60 6 38 Z" ${solid("#c8202c")}/><path d="M9 38 Q14 55 30 56.4 H69 Q83 56 88 42" ${stroke("#ffd35a", 2)}/><path d="M40 51 l2.4 -3 l2.4 3 l-2.4 3 z M54 51 l2.4 -3 l2.4 3 l-2.4 3 z" fill="#ffd35a"/>
      <path d="M24 62 V71 M44 62 V71 M66 62 V71" ${stroke("#b8801a", 3)}/><path d="M6 66 Q8 73 16 73 H78 Q96 72 97 56 Q96 50 91 53" ${stroke(edge("#e3b341"), 5)}/><path d="M6 66 Q8 73 16 73 H78 Q96 72 97 56 Q96 50 91 53" ${stroke("#e3b341", 3.6)}/>
    </svg>`;
const reins = `<svg class="xm-reins" xmlns="http://www.w3.org/2000/svg" viewBox="0 0 226 76" aria-hidden="true"><path d="M78 32 Q104 46 132 36 T196 36 M92 60 Q120 66 134 52 T198 52" ${stroke("#7a3a2a", 1.6)}/></svg>`;

// Its bottom in the middle is at x, y; q: how big; dir: which way (1: right);
// tilt: its nose down, in degrees. front(markup): somebody else in front.
export function createSleigh(layer) {
  const el = document.createElement("div");
  el.className = "xm-sleigh";
  el.innerHTML = `<div class="xm-rig">${shaded(sleigh())}<div class="xm-puller">${reindeer()}</div><div class="xm-puller lead">${reindeer({ cold: true })}</div>${reins}</div>`;
  layer.append(el);
  const s = {
    el,
    x: -400,
    y: 0,
    q: 1,
    dir: 1,
    tilt: 0,
    set front(markup) {
      el.querySelector(".lead").innerHTML = markup;
    },
    // Where somebody in it is on the page: "santa" or "lead".
    at(who) {
      const [dx, dy] = who === "santa" ? [-58, -78] : [83, -54];
      const a = (s.tilt * s.dir * Math.PI) / 180;
      const [x, y] = [dx * s.q * s.dir, dy * s.q];
      return { x: s.x + x * Math.cos(a) - y * Math.sin(a), y: s.y + x * Math.sin(a) + y * Math.cos(a) };
    },
    draw() {
      el.style.transform = `translate(${n(s.x)}px, ${n(s.y)}px) rotate(${n(s.tilt * s.dir)}deg) scale(${(s.q * s.dir).toFixed(3)}, ${s.q.toFixed(3)})`;
    },
  };
  s.draw();
  return s;
}

// The one with the cold, by the barn: its blanket and a thermometer, on the
// animals' frame.
export const poorly = () => shaded(`<svg class="xm-over" xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 56" aria-hidden="true"><path d="M12.4 17 Q29 9.6 44 17 Q47 28 45.4 37.4 Q29 42.4 11.4 37.4 Q9 27 12.4 17 Z" ${solid("#2f7fb8")}/><path d="M20 14 Q17.6 26 19.4 39.4 M30 13 Q29.4 26 30 40.4 M39 15 Q41.4 26 39.4 39.4 M10.8 23.4 Q29 29 45.8 23.8 M10.6 31.4 Q29 36.6 46 31.6" ${stroke("#ffd35a", 1.6)} opacity="0.85"/><path d="M53.6 21.6 L64 18" ${stroke("#ffffff", 2.6)}/><path d="M53.6 21.6 L59.4 19.6" ${stroke("#e2334f", 1.3)}/></svg>`);

// The star over the barn, about 0, 0.
export const bigStar = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="-100 -100 200 260" aria-hidden="true"><defs><radialGradient id="xm-shine"><stop offset="0" stop-color="#fffbe6" stop-opacity="0.8"/><stop offset="0.25" stop-color="#ffe79a" stop-opacity="0.32"/><stop offset="1" stop-color="#ffe79a" stop-opacity="0"/></radialGradient><linearGradient id="xm-beam" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#fff3b8" stop-opacity="0.5"/><stop offset="1" stop-color="#fff3b8" stop-opacity="0"/></linearGradient></defs>
      <path class="xm-beam" d="M-2 0 H2 L30 156 H-30 Z" fill="url(#xm-beam)"/><circle class="xm-shine" r="84" fill="url(#xm-shine)"/><path class="xm-rays" d="M0 -46 L4 -6 L34 0 L4 6 L0 74 L-4 6 L-34 0 L-4 -6 Z M-15 -15 L0 -5 L15 -15 L5 0 L15 15 L0 5 L-15 15 L-5 0 Z" fill="#fffbe6"/></svg>`;
