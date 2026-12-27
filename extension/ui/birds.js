// The birds that cross the sky, drawn as the farm's animals are: puffy, lit
// from the top left, and with a face that is turned to you.
//
// Songbirds go in loose little groups, all of a kind or mixed, a few quick
// beats up and then a dip with their wings folded. Geese keep a V, wings
// slow and one after another. A crow goes alone, and glides.

import { edge, shaded } from "./shade.js";

const INK = "#1c0e24";
const BIRDS = {
  bluebird: { body: "#5b9be0", wing: "#3f7cc4", belly: "#f2a067", beak: "#4a3550" },
  robin: { body: "#8a6248", wing: "#6e4a36", belly: "#ee6a35", beak: "#ffb23e", bib: true },
  goldfinch: { body: "#ffd23f", wing: "#4a3550", belly: "#ffe88a", beak: "#ff9a3e", cap: "#4a3550", bar: "#fff4e2" },
  crow: { body: "#4d4360", wing: "#3a3049", belly: "#5c5172", beak: "#ffb23e", tuft: true },
  goose: { body: "#fff4e2", wing: "#e3d6c6", belly: "#fffaf2", beak: "#ff9a3e", neck: true },
};
export const SONGBIRDS = ["bluebird", "robin", "goldfinch"];

const between = (a, b) => a + Math.random() * (b - a);
const pick = (list) => list[Math.floor(Math.random() * list.length)];
const n = (v) => Number(v.toFixed(1));

// Facing right, on a 74×60 frame. light(hex): that colour as it is at this
// time of day.
export function drawBird(kind, light = (hex) => hex) {
  const s = Object.fromEntries(Object.entries(BIRDS[kind]).map(([k, v]) => [k, typeof v === "string" ? light(v) : v]));
  const part = (colour, width = 0.8) => `fill="shade(${colour})" stroke="${edge(colour)}" stroke-width="${width}" stroke-linejoin="round" stroke-linecap="round"`;
  const [x, y, r] = s.neck ? [56, 17, 8.2] : [45, 20, 9.6]; // its head
  const cheek = light("#ff8fa3");
  const feet = light("#e07a1c");
  const wing = (at, colour, bar) =>
    `<path d="M${at + 9} 25 C${at + 12} 14 ${at + 3} 3 ${at - 8} -2 Q${at - 11} 1 ${at - 8} 5 Q${at - 13} 6 ${at - 11} 11 Q${at - 15} 13 ${at - 11} 18 Q${at - 10} 25 ${at} 27 Q${at + 6} 28 ${at + 9} 25 Z" ${part(colour)}/>${bar ? `<path d="M${at - 7} 15 Q${at} 17 ${at + 7} 14" fill="none" stroke="${bar}" stroke-width="2.4" stroke-linecap="round"/>` : ""}`;
  const eye = (at) => `<circle cx="${at}" cy="${y - 1.5}" r="2.6" ${part(light("#ffffff"), 0.5)}/><circle cx="${n(at + 0.4)}" cy="${y - 1.5}" r="1.5" fill="${INK}"/>`;
  return shaded(`<svg viewBox="0 0 74 60" aria-hidden="true"><g transform="translate(4 8)"><g class="whole">
      <g class="wing far">${wing(33, `color-mix(in srgb, ${s.wing} 80%, ${INK})`)}</g>
      <path d="M15 27 L1 21 Q0 25 3 27 L1 31 Q8 35 17 33 Z" ${part(s.wing)}/>
      <path d="M17 37 l-6 2 M21 39 l-6 3" stroke="${feet}" stroke-width="2" stroke-linecap="round"/>
      ${s.neck ? `<path d="M38 25 L${x} ${y}" stroke="${edge(s.body)}" stroke-width="10.6" stroke-linecap="round"/><path d="M36 25 L${x} ${y}" stroke="${s.body}" stroke-width="9" stroke-linecap="round"/>` : ""}
      <ellipse cx="29" cy="28" rx="16.5" ry="11.5" ${part(s.body)}/><path d="M22 38 Q30 27 45 28 Q43 39 29 39.4 Q25 39.4 22 38 Z" fill="shade(${s.belly})"/>
      <g class="head">
        ${s.tuft ? `<path d="M${x - 3} ${y - 8} q-3 -6 -7 -6 q3 3 2 7 z M${x + 1} ${y - 8.6} q-1 -5 -5 -7 q2 4 1 7 z" ${part(s.wing, 0.6)}/>` : ""}
        <circle cx="${x}" cy="${y}" r="${r}" ${part(s.body)}/>
        ${s.cap ? `<path d="M${x - 7.6} ${y - 5.8} Q${x} ${y - 14.4} ${x + 7.6} ${y - 5.8} Q${x} ${y - 7.6} ${x - 7.6} ${y - 5.8} Z" fill="shade(${s.cap})"/>` : ""}
        ${s.bib ? `<path d="M${x - 7} ${y + 6.4} Q${x} ${y + 1} ${x + 8} ${y + 5} Q${x + 3} ${y + 9.6} ${x} ${y + 9.6} Q${x - 4} ${y + 9.4} ${x - 7} ${y + 6.4} Z" fill="shade(${s.belly})"/>` : ""}
        <circle cx="${n(x - 5.6)}" cy="${y + 3}" r="1.9" fill="${cheek}" opacity="0.6"/><circle cx="${x + 7}" cy="${y + 3}" r="1.7" fill="${cheek}" opacity="0.6"/>
        ${eye(n(x - 2.8))}${eye(n(x + 4.6))}
        ${s.neck ? `<path d="M${x - 2.4} ${y + 3} Q${x + 2} ${y + 0.4} ${x + 10} ${y + 3.6} Q${x + 3} ${y + 8} ${x - 2.4} ${y + 3} Z" ${part(s.beak, 0.6)}/>` : `<path d="M${x - 1.8} ${y + 2.6} Q${x + 1} ${y + 0.6} ${x + 3.8} ${y + 2.6} L${x + 1.6} ${y + 7.4} Z" ${part(s.beak, 0.6)}/>`}
      </g>
      <g class="wing">${wing(27, s.wing, s.bar)}</g>
    </g></g></svg>`);
}

// How each lot flies. size: across, next to the frame it is drawn on. row,
// side: how far each is behind and beside the one before. beat: seconds; for
// songbirds and crows the whole of a few beats and a glide.
const WAYS = {
  songbirds: { count: [2, 5], size: [0.6, 0.92], row: [44, 66], side: [16, 40], seconds: [15, 22], beat: [1.25, 1.7], drift: 0.12 },
  geese: { count: [5, 9], size: [0.72, 1], row: [50, 54], side: [25, 28], seconds: [26, 34], beat: [1.1, 1.1], drift: 0.05 },
  crow: { count: [1, 1], size: [0.85, 1.1], row: [0, 0], side: [0, 0], seconds: [18, 24], beat: [3, 3.6], drift: 0.16 },
};
const lot = () => {
  const roll = Math.random();
  return roll < 0.62 ? "songbirds" : roll < 0.84 ? "geese" : "crow";
};

// Sends some across `layer`, and returns them; they are gone once over.
export function flyBy({ layer, light, way = lot(), count, fromLeft = Math.random() < 0.5, seconds }) {
  const w = WAYS[way];
  const u = Math.max(0.7, Math.min(1.35, innerHeight / 800));
  const size = between(...w.size) * u; // they are far off or near
  const many = count ?? Math.round(between(...w.count));
  const dir = fromLeft ? 1 : -1;
  const flock = document.createElement("div");
  flock.className = `flock ${way}`;
  if (!fromLeft) flock.classList.add("leftward");
  const all = pick(SONGBIRDS);
  const mixed = Math.random() < 0.5;
  const beat = between(...w.beat);
  let back = 0;
  for (let i = 0; i < many; i++) {
    const kind = way === "geese" ? "goose" : way === "crow" ? "crow" : mixed ? SONGBIRDS[(SONGBIRDS.indexOf(all) + i) % 3] : all;
    const row = Math.ceil(i / 2);
    const dx = -dir * row * between(...w.row) * size;
    const dy = (i % 2 ? 1 : -1) * row * between(...w.side) * size;
    back = Math.max(back, Math.abs(dx));
    const bird = document.createElement("div");
    bird.className = `bird ${kind}`;
    // In a V each beats a little after the one in front of it; else any how.
    const mine = way === "geese" ? beat : beat * between(0.92, 1.08);
    const late = way === "geese" ? 10 * beat - row * 0.16 : between(0, 4);
    bird.style.cssText = `left:${n(dx - 37 * size)}px; top:${n(dy - 30 * size)}px; width:${n(74 * size)}px; height:${n(60 * size)}px; --beat:${mine.toFixed(2)}s; --late:-${late.toFixed(2)}s`;
    bird.innerHTML = drawBird(kind, light);
    flock.append(bird);
  }
  layer.append(flock);
  const y = innerHeight * between(0.09, 0.36);
  const over = 60 * size;
  const [from, to] = fromLeft ? [-over, innerWidth + back + over] : [innerWidth + over, -back - over];
  const drift = between(-0.5, 0.5) * innerHeight * w.drift;
  const flight = flock.animate([{ transform: `translate(${n(from)}px, ${n(y)}px)` }, { transform: `translate(${n(to)}px, ${n(y + drift)}px)` }], { duration: (seconds ?? between(...w.seconds)) * 1000, easing: "linear" });
  flight.finished.then(() => flock.remove(), () => flock.remove());
  return flock;
}
