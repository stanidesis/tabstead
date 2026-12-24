// New Year's Eve and Day on the farm (docs/holidays.md).
//
// All of December 31st the animals wear party hats and the barn has the
// coming year on a string of pennants. A firework goes up now and then, more
// as the evening goes on. Ten seconds before midnight the animals stop and
// look up; at midnight a volley goes up, they jump, and the rancher comes out
// to blow a party horn. The show thins out over twenty minutes. January 1st is
// the morning after: confetti in the grass, a few dropped hats, and animals
// that nap until noon.

import { newYear } from "../lib/holidays.js";

const SHOW_SECONDS = 20 * 60;
const COLOURS = ["#e2522f", "#ffd35a", "#2f7fb8", "#4f9a3d", "#c86bd0", "#fff4e2", "#ffb7d0", "#3a9c96"];

// The same scatter every time for a given year.
function seeded(seed) {
  return () => ((seed = (seed * 1664525 + 1013904223) >>> 0) / 4294967296);
}

// The pennants across the front of the barn, in the barn's own units (it is
// drawn 182 wide, its eaves at y = 64). c: a colour in the light of the sky.
export function pennants(year, c) {
  const flags = ["", ...String(year), ""];
  const from = -4;
  const span = 128;
  const sag = 7;
  const yAt = (x) => {
    const t = (x - from) / span;
    return 63 + sag * 4 * t * (1 - t);
  };
  const colours = ["#ffd35a", "#e2522f", "#2f7fb8", "#4f9a3d", "#c86bd0", "#ffd35a"]; // the year on the darker ones
  const step = span / flags.length;
  let line = "";
  for (let x = from; x <= from + span; x += 8) line += `${line ? " L" : "M"}${x} ${yAt(x).toFixed(1)}`;
  const hung = flags
    .map((digit, i) => {
      const x = from + step * (i + 0.5);
      const y = yAt(x);
      const fill = c(colours[i % colours.length], 0.45); // bright enough to make out at night
      const text = digit ? `<text x="${x.toFixed(1)}" y="${(y + 13).toFixed(1)}" text-anchor="middle" font-size="13" font-weight="800" fill="${c("#fff4e2", 0.45)}" style="font-family: var(--font)">${digit}</text>` : "";
      return `<path d="M${(x - 9.5).toFixed(1)} ${y.toFixed(1)} L${(x + 9.5).toFixed(1)} ${y.toFixed(1)} L${x.toFixed(1)} ${(y + 25).toFixed(1)} Z" fill="shade(${fill})" stroke="${c("#1c0e24", 0.6)}" stroke-opacity="0.25" stroke-width="0.8"/>${text}`;
    })
    .join("");
  return `<g class="pennants"><path d="${line}" fill="none" stroke="${c("#5b3216")}" stroke-width="1.4"/>${hung}</g>`;
}

// The morning after, on the two nearer hills: confetti, and a few party hats
// lying where they fell. `fields`: [{ y(x), depth }] where they may lie, each
// with how far down from its crest. u: the scene's scale.
export function aftermath(year, fields, u) {
  const next = seeded(year * 7919);
  const w = innerWidth;
  let out = "";
  for (let i = 0; i < 90; i++) {
    const { y, depth } = fields[i % fields.length];
    const x = next() * w;
    const at = y(x) + 5 * u + next() * Math.max(4, depth(x) - 12 * u);
    const colour = COLOURS[Math.floor(next() * COLOURS.length)];
    out += next() < 0.6
      ? `<rect x="${(x - 2.2 * u).toFixed(1)}" y="${(at - 1.2 * u).toFixed(1)}" width="${(4.4 * u).toFixed(1)}" height="${(2.4 * u).toFixed(1)}" fill="${colour}" transform="rotate(${Math.floor(next() * 180)} ${x.toFixed(1)} ${at.toFixed(1)})"/>`
      : `<circle cx="${x.toFixed(1)}" cy="${at.toFixed(1)}" r="${(1.5 * u).toFixed(1)}" fill="${colour}"/>`;
  }
  // Three hats on the near field, on their sides.
  const near = fields.at(-1);
  for (let i = 0; i < 3; i++) {
    const x = w * (0.18 + 0.3 * i + next() * 0.12);
    const y = near.y(x) + (10 + next() * 16) * u;
    const [cone, mark] = [COLOURS[i % 5], COLOURS[(i + 2) % 5]];
    const turn = next() < 0.5 ? 100 : -100;
    out += `<g transform="translate(${x.toFixed(1)} ${y.toFixed(1)}) rotate(${turn}) scale(${(u * 1.1).toFixed(2)})">
      <path d="M-6 0 L0 -17 L6 0 Z" fill="shade(${cone})"/><path d="M-6.3 0 h12.6" stroke="${mark}" stroke-width="1.8" stroke-linecap="round"/><circle cx="0" cy="-17" r="2.8" fill="shade(${mark})"/></g>`;
  }
  return `<g class="aftermath">${out}</g>`;
}

// How many seconds apart fireworks go up, on average, or 0 for none.
export function fireworkGap(ny) {
  if (!ny) return 0;
  if (ny.part === "eve") {
    if (ny.toMidnight <= 12) return 0; // the hush before the countdown
    if (ny.toMidnight <= 30 * 60) return 20;
    if (ny.hour >= 21) return 60;
    if (ny.hour >= 18) return 120;
    return 240;
  }
  if (ny.sinceMidnight < SHOW_SECONDS) return 0.5 + (ny.sinceMidnight / SHOW_SECONDS) * 5.5;
  if (ny.sinceMidnight < 3600) return 300;
  return 0;
}

// now(), timeZone: the clock the holidays go by (null when they are off). layer: the animals' layer, which wears
// the party. fireworks: see fireworks.js. farm(), barn(): the animals and
// where the barn's door is. redraw(): draw the scene again (a new year on the
// pennants, confetti in the morning); barn() also gives where he stands to
// blow his horn (spot). still: for those who would rather
// nothing moved. dark(): whether fireworks would show up against the sky.
export function startNewYear({ now, timeZone, layer, fireworks, farm, barn, redraw, still, dark }) {
  let was = newYear(now(), timeZone);
  let stillShown = null;

  function midnight(year) {
    if (document.hidden || still) return;
    for (let i = 0; i < 14; i++) setTimeout(() => fireworks.launch({ big: i % 3 === 0, height: 0.08 + Math.random() * 0.26 }), i * 180 + Math.random() * 150);
    setTimeout(() => farm()?.startle(0.85), 1700);
    setTimeout(() => barn() && farm()?.celebrate(barn().door, { words: `happy ${year}!`, at: barn().spot }), 2600);
  }

  function tick() {
    const ny = newYear(now(), timeZone);
    layer.classList.toggle("party-time", !!ny);
    if (ny?.part !== was?.part || ny?.year !== was?.year) {
      if (was?.part === "eve" && ny?.part === "day" && ny.sinceMidnight < 5) midnight(ny.year);
      redraw();
    }
    was = ny;
    // Every second of the countdown, so that those just landed look up too.
    if (ny?.part === "eve" && ny.toMidnight <= 10 && !still) farm()?.lookUp(ny.toMidnight + 2);

    const gap = fireworkGap(ny);
    if (still) {
      const show = gap > 0 && gap < 200 && dark();
      if (show !== stillShown) (stillShown = show) ? fireworks.stillLife(3) : fireworks.clear();
      return;
    }
    if (!gap || document.hidden) return;
    // This second's share, each at its own moment within it.
    let expected = 1 / gap;
    while (expected > 0) {
      if (Math.random() < Math.min(1, expected)) setTimeout(() => fireworks.launch(), Math.random() * 1000);
      expected -= 1;
    }
  }

  tick();
  setInterval(tick, 1000);
  addEventListener("resize", () => stillShown && fireworks.stillLife(3)); // a canvas forgets when resized
  return {
    get now() {
      return newYear(now(), timeZone);
    },
  };
}
