// Presidents' Day on the farm (docs/holidays.md).
//
// All of the third Monday in February the animals wear stovepipe hats,
// tricorns or now and then a powdered wig (see presidentHat() in animals.js),
// the barn has a sale on under the flag, and there is bunting on the fence.
// Out on the skyline stands a mountain under a cloth. Before noon the rancher
// comes out in his stovepipe and over to watch, the cloth drops, and there carved in
// the rock are the faces of four of the farm's animals: the kinds there are
// most of (rushmoreFaces() in lib/holidays.js). He claps; the animals look up.

import { presidentsDay, UNVEIL_NOON, UNVEIL_SECONDS } from "../lib/holidays.js";

const RED = "#c8102e";
const BLUE = "#2b3f86";
const WHITE = "#fbf6ec";
const n = (v) => v.toFixed(1);

// ---- the mountain -------------------------------------------------------------

// How each kind is carved: its ears and horns, and what it has on its face.
const HEADS = {
  sheep: { ears: "side", wool: true },
  cow: { ears: "side", horns: "small" },
  bull: { ears: "side", horns: "big", ring: true },
  horse: { ears: "up", long: true, forelock: true },
  dog: { ears: "flop", nose: true },
  pig: { ears: "up", snout: true },
  goat: { ears: "side", horns: "back", beard: true },
};

// Both sides of something drawn on the left.
const pair = (left, right) => left + right;
const mirror = (svg) => `<g transform="scale(-1 1)">${svg}</g>`;

// A head in stone, about 44 high, its middle at 0, 0. s: the stone's
// colours in this light, { L: lit (Lc, the same for a stroke), M: the rock,
// D: shadow, K: deep cuts }.
function stoneHead(kind, s) {
  const h = HEADS[kind] || HEADS.cow;
  const long = !!h.long;
  // What stands out from the rock: lit, with its shadow down and to the right.
  const ears = {
    side: `<ellipse cx="-18" cy="-6" rx="8" ry="4.2" transform="rotate(-22 -18 -6)"/>`,
    up: long ? `<path d="M-8.5 -15 L-11 -30 L-1.5 -19 Z"/>` : `<path d="M-12.5 -11 L-15 -27 L-4 -17 Z"/>`,
    flop: "",
  }[h.ears];
  const horn = { small: "M-8 -16 q-5 -6 -1 -11", big: "M-10 -14 q-14 -3 -14 -16", back: "M-6 -16 q-3 -10 -12 -11" }[h.horns];
  const horns = horn ? `<path d="${horn}" fill="none" stroke-width="4.2" stroke-linecap="round"/>` : "";
  const flop = h.ears === "flop" ? `<path d="M-12 -14 q-11 2 -9 22 q8 -2 11 -12 z"/>` : "";
  const head = long ? `<ellipse cx="0" cy="-1" rx="13.5" ry="20"/>` : `<circle cx="0" cy="-2" r="${h.wool ? 15.5 : 17}"/>`;
  const wool = h.wool ? [[-14, -11, 6], [-9, -17.5, 6.5], [-2, -20.5, 6.5], [5, -20.5, 6.5], [11, -17.5, 6.5], [15, -11, 6]].map(([x, y, r]) => `<circle cx="${x}" cy="${y}" r="${r}"/>`).join("") : "";
  const outline = (fill, edge) => `<g fill="${fill}" stroke="${edge}">${pair(ears + horns, mirror(ears + horns))}${head}${pair(flop, mirror(flop))}${wool}</g>`;

  // The muzzle (or snout), and what is on it.
  const my = long ? 12 : h.snout ? 6 : 8;
  const [mx, mh] = long ? [10.5, 8] : h.snout ? [8.5, 6.5] : h.nose ? [9, 6.5] : [10, 7];
  const muzzle = `<ellipse cx="1" cy="${my + 1.6}" rx="${mx}" ry="${mh}" fill="${s.D}"/><ellipse cx="0" cy="${my}" rx="${mx}" ry="${mh}" fill="${s.L}"/>`;
  const nostrils = h.nose
    ? `<path d="M-3.5 ${my - 3.5} h7 q0 4 -3.5 4.5 q-3.5 -0.5 -3.5 -4.5 z" fill="${s.K}"/><path d="M0 ${my + 1} v2.5 M-4 ${my + 3.5} q4 3 8 0" fill="none" stroke="${s.D}" stroke-width="1.3" stroke-linecap="round"/>`
    : pair(`<ellipse cx="${h.snout ? -3 : -3.8}" cy="${my}" rx="1.5" ry="${h.snout ? 2.4 : 1.8}" fill="${s.K}"/>`, `<ellipse cx="${h.snout ? 3 : 3.8}" cy="${my}" rx="1.5" ry="${h.snout ? 2.4 : 1.8}" fill="${s.K}"/>`);
  const ey = long ? -7 : -5;
  // Eyes as on the real mountain: a hollow with a nub of rock left in it for the light to catch.
  const eye = (x) => `<ellipse cx="${x}" cy="${ey}" rx="3.2" ry="2.3" fill="${s.D}"/><circle cx="${x + 0.6}" cy="${ey - 0.3}" r="1" fill="${s.L}"/>`;
  const brows = `<path d="M-10 ${ey - 4} q4 -2.5 8 0 M2 ${ey - 4} q4 -2.5 8 0" fill="none" stroke="${s.D}" stroke-width="1.2" stroke-linecap="round"/>`;
  const beard = h.beard ? `<path d="M-3 ${my + 6} q4 15 8 0 z" fill="${s.D}"/><path d="M-4 ${my + 5} q4 15 8 0 z" fill="${s.L}"/>` : "";
  const ring = h.ring ? `<circle cx="0" cy="${my + 6.5}" r="3" fill="none" stroke="${s.K}" stroke-width="1.4"/>` : "";
  const forelock = h.forelock ? `<path d="M-5 -19 q5 -5 10 0 q-1 6 -5 8 q-4 -2 -5 -8 z" fill="${s.L}" stroke="${s.D}" stroke-width="0.8"/>` : "";
  const woolTop = h.wool ? `<path d="M-12 -12 q3 -3 6 -1 M-3 -16 q3 -3 6 -1 M6 -14 q3 -3 6 -1" fill="none" stroke="${s.D}" stroke-width="1" stroke-linecap="round" opacity="0.7"/>` : "";
  return `<g class="stone-face ${kind}">
      <path d="M-12 12 L-15 32 L15 32 L12 12 Z" fill="${s.M}"/>
      <g transform="translate(2.6 2)">${outline(s.D, s.D)}</g>
      ${outline(s.L, s.Lc)}
      ${woolTop}${brows}${eye(-6)}${eye(6)}${forelock}${muzzle}${nostrils}${ring}${beard}
    </g>`;
}

// Where the faces go on the mountain, and how big: further back first.
const SPOTS = [
  [2, 20, -91, 0.95],
  [1, -26, -100, 1.05],
  [0, -73, -93, 1.1],
  [3, 70, -95, 1.1],
];

// The mountain, its foot at x, y on the page and k times its own size, which
// is about 260 across and 158 high. stone(hex): a colour in this light and
// this far off. faces: the four kinds carved in it, left to right, or null
// while it is under its cloth. cloth: null once it is off; { since } as it
// falls, `since` seconds ago; {} before that.
export function rushmore({ x, y, k, stone, faces, cloth }) {
  const s = { L: `shade(${stone("#d9d3e1")})`, Lc: stone("#d9d3e1"), M: `shade(${stone("#aaa3b8")})`, D: stone("#857d95"), K: stone("#655e77") };
  const cliff = `<path d="M-130 16 L-118 -30 L-108 -70 L-96 -104 L-78 -132 L-50 -148 L-18 -154 L10 -150 L36 -158 L66 -150 L92 -128 L108 -96 L118 -54 L132 16 Z" fill="${s.M}"/>
    <path d="M-112 -40 l26 -6 M-80 -20 l40 -4 M40 -18 l46 4 M96 -30 l16 4 M-70 -140 l30 -8 M30 -150 l26 -2" fill="none" stroke="${stone("#d9d3e1")}" stroke-width="3" stroke-linecap="round" opacity="0.55"/>
    <path d="M-60 -12 l6 -26 M70 -10 l-4 -22 M-100 -60 l8 -18 M104 -70 l-6 -16" fill="none" stroke="${s.D}" stroke-width="2" stroke-linecap="round" opacity="0.8"/>`;
  // Where the rock was cut back to carve them.
  const niche = `<path d="M-108 -56 Q-110 -138 -40 -140 Q20 -144 66 -136 Q108 -128 108 -56 Z" fill="${s.D}" opacity="0.4"/>`;
  // The rock that came off, in a heap below.
  const talus = `<path d="M-104 16 q26 -40 84 -44 q62 -2 104 44 z" fill="shade(${stone("#c4bdd0")})"/>
    <path d="M-60 -6 h7 M-30 -16 h6 M10 -14 h8 M40 -6 h6 M-6 2 h7" stroke="${s.D}" stroke-width="2" stroke-linecap="round" opacity="0.6"/>`;
  const carved = faces ? SPOTS.map(([i, fx, fy, fk]) => `<g transform="translate(${fx} ${fy}) scale(${fk})">${stoneHead(faces[i], s)}</g>`).join("") : "";
  return `<g class="rushmore" transform="translate(${n(x)} ${n(y)}) scale(${k.toFixed(3)})" stroke-linejoin="round">
      ${cliff}${niche}${talus}${carved}${cloth ? drape(stone, cloth) : ""}
    </g>`;
}

// The cloth over the faces, roped down, with a rosette on it.
function drape(stone, { since }) {
  const col = (hex) => stone(hex, 0.6);
  let hem = "";
  for (let i = 0; i < 8; i++) hem += ` q-13.25 ${i % 2 ? 9 : 7} -26.5 0`;
  const folds = [-78, -52, -26, 0, 26, 52, 78].map((fx, i) => `M${fx} -146 q${i % 2 ? 4 : -4} 44 ${i % 2 ? -2 : 2} 88`).join(" ");
  const rope = (y1, y2) => `<path d="M-106 ${y1} Q0 ${y2} 106 ${y1}" fill="none" stroke="${col("#8a5a3a")}" stroke-width="2.4"/>`;
  const falling = since !== undefined;
  return `<g class="unveil-cloth${falling ? " drop" : ""}"${falling ? ` style="animation-delay:-${since.toFixed(2)}s"` : ""}>
      <path d="M-106 -142 Q0 -160 106 -142 L106 -56${hem} Z" fill="shade(${col("#efe4cc")})"/>
      <path d="${folds}" fill="none" stroke="${col("#c9b994")}" stroke-width="2.2" stroke-linecap="round" opacity="0.8"/>
      ${rope(-116, -104)}${rope(-82, -70)}
      <path d="M-3 -126 l-9 26 l6 -3 l3 6 z M3 -126 l9 26 l-6 -3 l-3 6 z" fill="${col(RED)}"/>
      <circle cx="0" cy="-128" r="11" fill="${col(BLUE)}"/><circle cx="0" cy="-128" r="7.5" fill="${col(WHITE)}"/><circle cx="0" cy="-128" r="4" fill="${col(RED)}"/>
    </g>`;
}

// ---- the barn, the fence, the hay ------------------------------------------------

// On the barn, in its own units (182 wide with the silo, eaves at y = 64,
// the roof's peak at 60, -2): a banner across the front, and the flag on a
// pole from the peak. c: a colour in the light.
export function barnSale({ c }) {
  const banner = `<g class="sale-banner">
      <path d="M2 64 L-2 60 M176 64 L180 60" stroke="${c("#8a5a3a")}" stroke-width="1.2"/>
      <path d="M4 64 Q90 68 176 64 L176 81 Q90 85 4 81 Z" fill="shade(${c(WHITE, 0.3)})"/>
      <path d="M4 64 Q90 68 176 64 M4 81 Q90 85 176 81" fill="none" stroke="${c(BLUE, 0.3)}" stroke-width="2.4"/>
      <text x="90" y="78.6" text-anchor="middle" textLength="158" lengthAdjust="spacingAndGlyphs" font-size="12.5" font-weight="900" font-family="system-ui, sans-serif" fill="${c(RED, 0.35)}">PRESIDENTS' DAY SALE</text>
    </g>`;
  const stripes = [0, 1, 2, 3, 4, 5, 6].map((i) => `<rect y="${n(i * (18 / 7))}" width="30" height="${n(18 / 7)}" fill="${c(i % 2 ? WHITE : RED, 0.3)}"/>`).join("");
  const stars = [[2.4, 2], [6.4, 2], [10.4, 2], [4.4, 4.4], [8.4, 4.4], [2.4, 6.8], [6.4, 6.8], [10.4, 6.8]].map(([sx, sy]) => `<circle cx="${sx}" cy="${sy}" r="0.75" fill="${c(WHITE, 0.3)}"/>`).join("");
  const flag = `<g class="barn-flag">
      <path d="M60 -2 V-46" stroke="${c("#9a94a6")}" stroke-width="2"/><circle cx="60" cy="-47" r="2.2" fill="${c("#ffd35a", 0.4)}"/>
      <g transform="translate(61 -45)"><g class="cloth">${stripes}<rect width="13" height="9.6" fill="${c(BLUE, 0.3)}"/>${stars}</g></g>
    </g>`;
  return `<g class="presidents-decor">${flag}${banner}</g>`;
}

// Red, white and blue bunting draped from the top rail between the posts.
// posts: where they are across the page; y(x): the top of the rail there.
export function bunting({ posts, y, u, c }) {
  let out = "";
  for (let i = 0; i + 1 < posts.length; i++) {
    const [x1, x2] = [posts[i], posts[i + 1]];
    const [y1, y2] = [y(x1), y(x2)];
    const mx = (x1 + x2) / 2;
    const my = (y1 + y2) / 2;
    const swag = (depth, fill) => `<path d="M${n(x1)} ${n(y1)} Q${n(mx)} ${n(my + 2 * depth * u)} ${n(x2)} ${n(y2)} Z" fill="${fill}"/>`;
    out += swag(17, `shade(${c(RED, 0.3)})`) + swag(11.5, c(WHITE, 0.3)) + swag(6, c(BLUE, 0.3));
  }
  return `<g class="bunting">${out}</g>`;
}

// A price tag hung on a bale of hay, in the bale's units.
export function priceTag(c, price, turn = 0) {
  return `<g class="price-tag" transform="rotate(${turn} 4 -82)">
      <path d="M4 -82 L6 -66" stroke="${c("#5b3216")}" stroke-width="1"/>
      <path d="M-6 -66 h22 v15 h-22 l-5 -7.5 z" fill="shade(${c(WHITE, 0.3)})" stroke="${c("#b8741a")}" stroke-width="0.8"/>
      <circle cx="-6.5" cy="-58.5" r="1.4" fill="${c("#b8741a")}"/>
      <text x="5.5" y="-54.3" text-anchor="middle" font-size="11" font-weight="800" font-family="system-ui, sans-serif" fill="${c(RED, 0.35)}">${price}</text>
    </g>`;
}

// A sign stuck in the ground, its foot at 0, 0.
export function saleSign(c) {
  const line = (y, words) => `<text x="0" y="${y}" text-anchor="middle" font-size="11" font-weight="900" font-family="system-ui, sans-serif" fill="${c(RED, 0.35)}">${words}</text>`;
  return `<g class="sale-sign" stroke-linejoin="round">
      <path d="M-24 0 V-30 M24 0 V-30" stroke="${c("#8a5a3a")}" stroke-width="4" stroke-linecap="round"/>
      <rect x="-40" y="-58" width="80" height="34" rx="3" fill="shade(${c(WHITE, 0.3)})" stroke="${c("#8a5a3a")}" stroke-width="2"/>
      ${line(-44, "EVERYTHING")}${line(-30.5, "MUST GO!")}
    </g>`;
}

// ---- when ------------------------------------------------------------------------

// What the cloth is doing at `p` (presidentsDay()): {} while it is on,
// { since } as it falls, null once it is off or with nothing to move.
export function clothAt(p, still) {
  if (!p || still || p.seconds >= UNVEIL_NOON + UNVEIL_SECONDS) return null;
  return p.seconds < UNVEIL_NOON ? {} : { since: p.seconds - UNVEIL_NOON };
}

// now(), timeZone: the clock the holidays go by (null when off). layer: the
// animals' layer, which wears the hats. farm(): the animals. barn(): the
// barn's door. spot(): where on the far field the rancher stands to watch,
// below the mountain.
// redraw(): draw the scene again. still: with nothing to move.
export function startPresidents({ now, timeZone, layer, farm, barn, spot, redraw, still }) {
  let was = presidentsDay(now(), timeZone);
  const phase = (p) => {
    const cloth = p && clothAt(p, still);
    return !p ? "" : !cloth ? "off" : cloth.since === undefined ? "on" : "falling";
  };
  let drawn = phase(was);
  let came = null; // the year he came out to watch
  let cued = null; // the year the cloth came off with the page open

  function tick() {
    const p = presidentsDay(now(), timeZone);
    layer.classList.toggle("presidents-time", !!p);
    if (phase(p) !== drawn || p?.year !== was?.year) {
      drawn = phase(p);
      redraw();
    }
    was = p;
    if (!p || still || document.hidden) return;
    const f = farm();
    // Before noon he comes out and over to watch.
    if (came !== p.year && f && barn() && !f.rancher && p.seconds >= UNVEIL_NOON - 24 && p.seconds < UNVEIL_NOON - 2) {
      if (f.celebrate(barn().door, { act: "unveil", hat: "top", words: "ta-da!", at: spot(), facing: innerWidth })) came = p.year;
    }
    // Off it comes, and as the faces show he claps and they look up.
    if (cued !== p.year && f && p.seconds >= UNVEIL_NOON && p.seconds < UNVEIL_NOON + 20) {
      cued = p.year;
      setTimeout(() => {
        farm()?.applaud();
        farm()?.admire(4.5);
      }, 1100);
    }
  }

  tick();
  setInterval(tick, 1000);
  return {
    get now() {
      return presidentsDay(now(), timeZone);
    },
  };
}
