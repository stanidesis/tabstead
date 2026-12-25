// Valentine's Day on the farm (docs/holidays.md).
//
// All of February 14th the animals wear red and pink bows and the barn has a
// string of paper hearts across the front and a big one on its door, which
// glow after dark. Two animals that meet nuzzle under a heart; some are
// sweethearts, who go looking for each other and walk together for a while
// (see setLove() in animals.js). A second duck comes to the pond, and now and
// then the two swim up to each other, beak to beak, under a heart. At noon
// the rancher comes out with a red flower for the scarecrow, which holds it
// for the rest of the day.

import { valentinesDay, VALENTINE_NOON } from "../lib/holidays.js";

const RED = "#e2334f";
const PINK = "#ff8fb8";
const HEART = "M0 6 C-3.7 3.5 -5 1.7 -5 0 C-5 -1.5 -3.8 -2.6 -2.4 -2.6 C-1.4 -2.6 -0.5 -2 0 -1.1 C0.5 -2 1.4 -2.6 2.4 -2.6 C3.8 -2.6 5 -1.5 5 0 C5 1.7 3.7 3.5 0 6 Z";

// A heart r across (half of it), its middle at x, y.
const heartAt = (x, y, r, fill) => `<path d="${HEART}" transform="translate(${x.toFixed(1)} ${y.toFixed(1)}) scale(${(r / 5).toFixed(3)})" fill="${fill}"/>`;

// On the barn, in its own units (182 wide, eaves at y = 64, door 38–82 ×
// 84–148): hearts on a string under the eaves, red and pink by turns, and a
// big one on the door. lit: glowing, after dark. c: a colour in the light.
export function barnHearts({ c, lit }) {
  const from = -4;
  const span = 128;
  const yAt = (x) => {
    const t = (x - from) / span;
    return 63 + 8 * 4 * t * (1 - t);
  };
  let line = "";
  for (let x = from; x <= from + span; x += 8) line += `${line ? " L" : "M"}${x} ${yAt(x).toFixed(1)}`;
  const count = 9;
  const step = span / count;
  let hung = "";
  for (let i = 0; i < count; i++) {
    const x = from + step * (i + 0.5);
    const y = yAt(x) + 7;
    const fill = c(i % 2 ? PINK : RED, 0.45);
    if (lit) hung += `<circle cx="${x.toFixed(1)}" cy="${y.toFixed(1)}" r="9" fill="#ff7aa0" opacity="0.18"/>`;
    hung += `<path d="M${x.toFixed(1)} ${(yAt(x) + 0.5).toFixed(1)} v3" stroke="${c("#5b3216")}" stroke-width="0.8"/>${heartAt(x, y, 5.6, `shade(${fill})`)}`;
  }
  const door = `${lit ? `<circle cx="60" cy="114" r="24" fill="#ff7aa0" opacity="0.2"/>` : ""}${heartAt(60, 113, 14, `shade(${c(RED, 0.35)})`)}<path d="M51.5 108 q2 -4.5 6 -4" fill="none" stroke="${c("#ffd0dc", 0.4)}" stroke-width="2" stroke-linecap="round" opacity="0.8"/>`;
  return `<g class="valentine-decor"><path d="${line}" fill="none" stroke="${c("#5b3216")}" stroke-width="1.3"/>${hung}${door}</g>`;
}

// The scarecrow's flower, in its left hand, in the scarecrow's own units
// (its arms along y = -56, its hands at x = ±40).
export function scarecrowRose(c) {
  return `<g class="scarecrow-rose"><path d="M-42 -54 L-47 -71" stroke="${c("#4f9a3d")}" stroke-width="2.6" stroke-linecap="round"/><path d="M-44.5 -63 q-6 -3 -8 1 q5 2.4 8 -1 z" fill="${c("#4f9a3d")}"/>
    <circle cx="-48" cy="-74" r="6" fill="shade(${c("#d81e3c", 0.3)})"/><path d="M-50.6 -74.6 q2.6 -3 5.2 0 q-1.5 2.7 -3.8 1" fill="none" stroke="${c("#9e1230", 0.3)}" stroke-width="1.2"/></g>`;
}

// The pond's two ducks, in the pond's own units (it is drawn 192 wide, its
// middle at 0). duck: the drawing of one, facing right. clock: seconds, so
// that a redrawn pond carries on where it was.
export function pondPair(duck, clock) {
  const delay = `animation-delay:-${(clock % 26).toFixed(1)}s`;
  return `<g class="duck-pair">
    <g transform="translate(-30 -4)"><g class="duck-a" style="${delay}">${duck}</g></g>
    <g transform="translate(30 -4) scale(-1 1)"><g class="duck-b" style="${delay}">${duck}</g></g>
    <g transform="translate(0 -34)"><g class="duck-heart" style="${delay}">${heartAt(0, 0, 6.5, PINK)}</g></g>
  </g>`;
}

// now(), timeZone: the clock the holidays go by (null when off). layer: the
// animals' layer, which wears the bows. farm(): the animals. barn(): the
// barn's door. scarecrow(): where the rancher stands to give it the flower.
// redraw(): draw the scene again. still: with nothing to move.
export function startValentine({ now, timeZone, layer, farm, barn, scarecrow, redraw, still }) {
  let was = valentinesDay(now(), timeZone);
  let gave = null; // the year he last went to take the scarecrow a flower
  let given = null; // the year the scarecrow got it
  let held = false;
  // From when he has given it (or a while after noon, if nobody saw), the scarecrow holds the flower.
  const holding = (v) => !!v && (given === v.year || v.seconds >= VALENTINE_NOON + 120);

  function tick() {
    const v = valentinesDay(now(), timeZone);
    layer.classList.toggle("valentine-time", !!v);
    farm()?.setLove(!!v);
    if (!!v !== !!was || v?.year !== was?.year || holding(v) !== held) {
      held = holding(v);
      redraw();
    }
    was = v;

    // At noon (in the minute after, if he is busy just then), the scarecrow's flower.
    if (v && !still && !document.hidden && gave !== v.year && v.seconds >= VALENTINE_NOON && v.seconds < VALENTINE_NOON + 60) {
      const f = farm();
      const year = v.year;
      if (barn() && f && !f.rancher && f.court(barn().door, { at: scarecrow(), given: () => ((given = year), tick()) })) gave = year;
    }
  }

  tick();
  setInterval(tick, 1000);
  return {
    get now() {
      return valentinesDay(now(), timeZone);
    },
    get holding() {
      return held;
    },
    // Double-clicking the barn: he takes the scarecrow a flower too.
    given() {
      const v = valentinesDay(now(), timeZone);
      if (v) given = v.year;
      tick();
    },
  };
}
