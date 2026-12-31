// Farm animals that drop in from the top of the page, land on whatever is
// below them, and wander about: along the tops of the page's elements, off
// their edges, and around the field at the bottom. Now and then one stops to
// graze, look at you, hop or nap. You can pick one up and drop it, and
// double-click one for a young one of its kind.
//
// There is also a rancher (chase()): he runs out of the barn after the
// animals, which bolt for the edges of the page, the faster the nearer he
// gets. With the field empty he tires and goes back in, and they creep back.
// On holidays he has other errands (celebrate(), attend()).
//
// They can be called to gather round a spot (gather()), to watch something
// there and cheer or droop at what they see (react()), until let go.
//
// On Valentine's Day (setLove()) two that meet nuzzle under a heart, and
// some are sweethearts, who go looking for each other and walk together.
//
// On St. Patrick's Day (setLucky()) one of them has forgotten to wear green,
// and the others go over and pinch it. They can be lined up (lineUp()) and
// step dance to the rancher's fiddle (fiddle(), jig()).
//
// On April Fools' Day (setFools()) they have each other's voices, and when the
// rancher comes out they chase him (turnTables()). One can be lifted off the
// ground (lift()).
//
// At Easter they line up on the furthest field (startLine()) and roll eggs
// down to the nearest with their noses (roll()).
//
// On Independence Day the rancher sets off fireworks (startShow(), showman())
// and reads out a declaration (declare()).
//
// On Columbus Day the rancher is their captain (startSail(), captain()).
//
// At Halloween they are in costume (costumes.js). An animal can be moved step
// by step by somebody else (steer()), and the rancher sent somewhere and told
// what to do there (send(), tell()).
//
// On Veterans Day the rancher is in uniform (uniform.js), and they salute,
// march behind him and carry him letters, all by the same means.
//
// At Thanksgiving they have paper feathers (turkey.js), and the rancher a net;
// thanksgiving.js has them at a table, and on the ropes of a balloon.
//
// At Hanukkah everyone has a blue and white scarf (menorah.js); hanukkah.js has
// him up a ladder, on top of a dreidel, and them dancing in a circle.
//
// On Mother's Day they are lined up for a portrait, which the rancher takes
// (startPortrait(), snap()), and his own mother comes for him (freeze()).
//
// On Father's Day (setDads()) the bulls are dressed for it, and can be given
// something to do somewhere (employ()), for some of which they stand up on
// their hind legs (UPRIGHT). The rancher mows the lawn (mow()).
//
// They feel the weather, if the page says what it is (feel()): in the cold
// they wear hats and scarves and shiver, in the rain they shake themselves
// dry, in the heat they sweat, and thunder makes them jump.
//
// The page marks elements animals may stand on with `data-perch`, and gives
// the shape of the ground as a function of x.

import { christmasWear, goggles, hisHands, hisHat, hisSweater, sweater, sweaterSleeve, yarn } from "./tree.js";
import { bedsheet, costume, crate, lanternHeld, pail } from "./costumes.js";
import { hisScarf, knitted } from "./menorah.js";
import { edge, LINE, shaded } from "./shade.js";
import { cardHeld, cardInPocket, netHeld, netOver, paperBeak, paperTail, tape } from "./turkey.js";
import { bucketHeld, coat, peakedCap, salutes, sideCap, sleeve, trouser, tucked } from "./uniform.js";

const NS = "http://www.w3.org/2000/svg";
const INK = "#1c0e24";

// How a part is painted: lit, with a faint edge, since a head is often the
// same colour as the body behind it.
export const part = (colour, width = 0.8) => `fill="shade(${colour})" stroke="${edge(colour)}" stroke-width="${width}" stroke-linejoin="round" stroke-linecap="round"`;
const line = (width = 1.1) => `fill="none" stroke="${LINE}" stroke-width="${width}" stroke-linejoin="round" stroke-linecap="round"`;

// Every animal is drawn on the same 64×56 frame, facing right, feet on y=54:
// four legs, a puffy body, and a round head that faces you.
const SPECIES = {
  sheep: { body: "#fff4e2", head: "#4b3550", legs: "#4b3550", muzzle: "#6a4c70", ears: "side", wool: true, tail: "puff", scale: 0.95, speed: 22, says: "baa" },
  cow: { body: "#fffaf2", head: "#fffaf2", legs: "#fffaf2", muzzle: "#f7b6c2", ears: "side", horns: "small", spots: "#2a1b2e", tail: "tuft", scale: 1.05, speed: 18, says: "moo" },
  bull: { body: "#8a5433", head: "#8a5433", legs: "#6e4127", muzzle: "#e9c9a0", ears: "side", horns: "big", ring: true, tail: "tuft", scale: 1.15, speed: 16, says: "hmph" },
  horse: { body: "#d19455", head: "#d19455", legs: "#b97b40", muzzle: "#f0cfa0", ears: "up", mane: "#5b3216", tail: "long", scale: 1.12, speed: 34, tall: true, says: "neigh" },
  dog: { body: "#efc078", head: "#efc078", legs: "#efc078", muzzle: "#fff1d6", ears: "flop", earColor: "#a8672f", tail: "wag", tongue: true, scale: 0.82, speed: 40, says: "woof" },
  pig: { body: "#f7a9b8", head: "#f7a9b8", legs: "#ec8fa2", muzzle: "#ee8298", ears: "up", snout: true, tail: "curl", scale: 0.88, speed: 20, says: "oink" },
  goat: { body: "#e3dbcf", head: "#e3dbcf", legs: "#cfc5b6", muzzle: "#f6efe4", ears: "side", horns: "back", beard: true, tail: "puff", scale: 0.86, speed: 28, says: "meh" },
};
export const SPECIES_NAMES = Object.keys(SPECIES);

// No two animals need look alike. A skin is a coat, a marking and something
// worn: 5 × 4 × 6 = 120 of them per species, so in a herd of sixteen of a kind
// you can expect to find about one pair of twins.
const COATS = {
  sheep: [
    {},
    { body: "#f3e6d0", head: "#2f2433", legs: "#2f2433", muzzle: "#4a3a4f" },
    { body: "#e9e2da", head: "#7a5a48", legs: "#7a5a48", muzzle: "#9a7763" },
    { body: "#5b4a52", head: "#2a1f2e", legs: "#2a1f2e", muzzle: "#4b3550" },
    { body: "#fde3c8", head: "#c98f6a", legs: "#c98f6a", muzzle: "#e2b08c" },
  ],
  cow: [
    {},
    { spots: "#8a5433" },
    { body: "#f6e3c5", head: "#f6e3c5", legs: "#f6e3c5", spots: "#a8672f" },
    { body: "#3a2a3d", head: "#3a2a3d", legs: "#3a2a3d", spots: "#fffaf2" },
    { body: "#d9a36a", head: "#d9a36a", legs: "#d9a36a", spots: "#fff4e2" },
  ],
  bull: [
    {},
    { body: "#3d2c33", head: "#3d2c33", legs: "#2c1f26" },
    { body: "#b5653a", head: "#b5653a", legs: "#96502b" },
    { body: "#d8c3a5", head: "#d8c3a5", legs: "#bfa888", muzzle: "#f3e3c3" },
    { body: "#6a6570", head: "#6a6570", legs: "#55505b" },
  ],
  horse: [
    {},
    { body: "#7a4a2b", head: "#7a4a2b", legs: "#5f3820", mane: "#2a1b1e" },
    { body: "#f1e6d6", head: "#f1e6d6", legs: "#d9cbb6", mane: "#bfae96", muzzle: "#e2c9b0" },
    { body: "#3b3340", head: "#3b3340", legs: "#2b2530", mane: "#1c0e24", muzzle: "#6a5f70" },
    { body: "#e8b04a", head: "#e8b04a", legs: "#cf9636", mane: "#fff1d6" },
  ],
  dog: [
    {},
    { body: "#fff4e2", head: "#fff4e2", legs: "#fff4e2", earColor: "#2a1b2e" },
    { body: "#8a5433", head: "#8a5433", legs: "#8a5433", earColor: "#5b3216", muzzle: "#e9c9a0" },
    { body: "#4a4350", head: "#4a4350", legs: "#4a4350", earColor: "#2a1f2e", muzzle: "#d8cfc4" },
    { body: "#f5d9b0", head: "#f5d9b0", legs: "#f5d9b0", earColor: "#d19455" },
  ],
  pig: [
    {},
    { body: "#fcd0c0", head: "#fcd0c0", legs: "#f0b3a0", muzzle: "#f29a8a" },
    { body: "#5a4650", head: "#5a4650", legs: "#473640", muzzle: "#8a6a78" },
    { body: "#d98f6a", head: "#d98f6a", legs: "#c2784f", muzzle: "#eaa98a" },
    { body: "#f9c6d8", head: "#f9c6d8", legs: "#f2a8c2", muzzle: "#ef8fb0" },
  ],
  goat: [
    {},
    { body: "#fffaf2", head: "#fffaf2", legs: "#ece2d2" },
    { body: "#a8825f", head: "#a8825f", legs: "#8d6a4a", muzzle: "#e9d5b8" },
    { body: "#4f4650", head: "#4f4650", legs: "#3d353f", muzzle: "#cfc5b6" },
    { body: "#d6b48c", head: "#d6b48c", legs: "#bf9a70" },
  ],
};
const MARKINGS = ["plain", "socks", "patch", "saddle"];
const WEARS = ["nothing", "bell", "bow", "flower", "bandana", "tag"];
export const SKIN_COUNT = COATS.sheep.length * MARKINGS.length * WEARS.length;

// A skin is written "coat-marking-wear", e.g. "2-socks-bell"; "0-plain-nothing"
// is the animal as first drawn.
export function skins(kind) {
  return COATS[kind].flatMap((_, coat) => MARKINGS.flatMap((marking) => WEARS.map((wear) => `${coat}-${marking}-${wear}`)));
}

function light(hex) {
  const n = parseInt(hex.slice(1), 16);
  return (0.299 * (n >> 16) + 0.587 * ((n >> 8) & 255) + 0.114 * (n & 255)) / 255 > 0.45;
}

// A hat and scarf for the cold. Which ones goes by the skin, so an animal has
// its own and keeps them. [main colour, trim]
const WOOLS = [["#e2522f", "#fff4e2"], ["#2f7fb8", "#ffd35a"], ["#4f9a3d", "#fff4e2"], ["#8a2f78", "#ffb7d0"], ["#ffb23e", "#8a2f55"], ["#3a9c96", "#fff4e2"]];
function skinHash(kind, skin) {
  let n = 0;
  for (const ch of kind + skin) n = (n * 31 + ch.charCodeAt(0)) >>> 0;
  n = Math.imul(n ^ (n >>> 15), 0x2c1b3c6d) >>> 0; // neighbouring skins, different wool
  return (n ^ (n >>> 12)) >>> 0;
}
function woollens(kind, skin, hy) {
  const n = skinHash(kind, skin);
  const [main, trim] = WOOLS[n % WOOLS.length];
  const style = (n >>> 8) % 3; // striped, plain with a patch, or with ear flaps
  const dome = `M41.6 ${hy - 6.5} q0.4 -12.5 8.4 -12.5 q8 0 8.4 12.5 z`;
  const flaps = style === 2 ? `<path d="M37.6 ${hy - 7} h4.6 v9.5 q-2.6 3 -4.6 0 z M57.8 ${hy - 7} h4.6 v9.5 q-2 3 -4.6 0 z" ${part(main)}/>` : "";
  const pattern = style === 0
    ? `<path d="M42.8 ${hy - 12.6} q7.2 -2.6 14.4 0" fill="none" stroke="${trim}" stroke-width="2.6"/>`
    : style === 1
      ? `<path d="M46 ${hy - 12} l2 -2 l2 2 l2 -2 l2 2" fill="none" stroke="${trim}" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"/>`
      : "";
  return {
    // Round the neck, with an end hanging down that flies in the wind.
    scarf: `<g class="winter"><g class="scarf-end"><path d="M42 ${hy + 9} q-4 5 -2.4 13.5 l6 0.6 q-0.6 -7 2 -12 z" ${part(main)}/><path d="M39.5 ${hy + 18.4} l6 0.7" stroke="${trim}" stroke-width="2"/></g>
      <path d="M41 ${hy + 7} q9 7 18 0" fill="none" stroke="${main}" stroke-width="5" stroke-linecap="round"/><path d="M44.2 ${hy + 6.8} l-1.4 4.2 M56 ${hy + 6.8} l1.2 4" stroke="${trim}" stroke-width="1.8"/></g>`,
    hat: `<g class="winter woolhat">${flaps}<path d="${dome}" ${part(main)}/>${pattern}<rect x="40" y="${hy - 9.6}" width="20" height="5" rx="2.5" ${part(trim)}/><circle cx="50" cy="${hy - 20}" r="3.5" ${part(trim)}/></g>`,
  };
}

// A party hat for New Year's Eve and Day, worn instead of whatever else goes
// on the head. Its colours, its pattern and how crooked it sits go by the
// skin, like the woollens. [cone, stripes or dots, pom-pom]
const PARTY = [["#2f7fb8", "#ffd35a", "#e2522f"], ["#e2522f", "#fff4e2", "#ffd35a"], ["#c86bd0", "#ffd35a", "#fff4e2"], ["#4f9a3d", "#ffb7d0", "#ffd35a"], ["#ffb23e", "#8a2f78", "#2f7fb8"], ["#3a9c96", "#fff4e2", "#e2522f"]];
function partyHat(kind, skin, hy) {
  const n = skinHash(kind, skin);
  const [main, mark, pom] = PARTY[(n >>> 4) % PARTY.length];
  const tilt = ((n >>> 10) % 25) - 12;
  const base = hy - 8.5;
  const tip = hy - 25;
  const at = (f) => [5.5 * (1 - f), base + (tip - base) * f]; // half its width, and the height, f of the way up
  const band = (f1, f2) => {
    const [w1, y1] = at(f1);
    const [w2, y2] = at(f2);
    return `<path d="M${50 - w1} ${y1} L${50 + w1} ${y1} L${50 + w2} ${y2} L${50 - w2} ${y2} Z" fill="${mark}"/>`;
  };
  const pattern = (n >>> 14) % 2 ? band(0.2, 0.34) + band(0.52, 0.64) : [[0.22, -2], [0.3, 2.4], [0.55, 0.4]].map(([f, dx]) => `<circle cx="${50 + dx}" cy="${at(f)[1]}" r="1.25" fill="${mark}"/>`).join("");
  return `<g class="party"><path d="M45 ${base} Q39.5 ${hy + 2} 50 ${hy + 10.8} Q60.5 ${hy + 2} 55 ${base}" fill="none" stroke="${INK}" stroke-width="0.6" opacity="0.55"/>
    <g transform="rotate(${tilt} 50 ${base})"><path d="M44.5 ${base} L50 ${tip} L55.5 ${base} Z" ${part(main, 0.7)}/>${pattern}<path d="M44.2 ${base} h11.6" stroke="${mark}" stroke-width="1.6" stroke-linecap="round"/><circle cx="50" cy="${tip}" r="2.6" ${part(pom, 0.6)}/></g></g>`;
}

// Lunar New Year: the year's animal wears a red collar with a gold coin.
const lunarCollar = (hy) =>
  `<g class="lunar"><path d="M41.5 ${hy + 7.2} q8.5 6.6 17 0" fill="none" stroke="#c8102e" stroke-width="3.4" stroke-linecap="round"/><circle cx="50" cy="${hy + 12.2}" r="2.9" ${part("#ffd35a", 0.6)}/><rect x="49" y="${hy + 11.2}" width="2" height="2" fill="#b8741a"/></g>`;

// Valentine's Day: a bow, red or pink, on top of the head or by an ear. Which
// colour and where goes by the skin, like the woollens, and it is worn over
// a woolly hat. [bow, knot]
const BOWS = [["#e2334f", "#ffb7c8"], ["#ff8fb8", "#e2334f"], ["#d6336c", "#ffd0dc"], ["#ff6f91", "#fff4e2"]];
function valentineBow(kind, skin, hy) {
  const n = skinHash(kind, skin);
  const [bow, knot] = BOWS[(n >>> 6) % BOWS.length];
  const [x, y, turn] = [[50, hy - 11, 0], [41.5, hy - 8.5, -24], [58.5, hy - 8.5, 24]][(n >>> 18) % 3];
  return `<g class="valentine" transform="translate(${x} ${y}) rotate(${turn})"><path d="M-0.8 0.6 l-2.4 5.2 M0.8 0.6 l2.4 5.2" stroke="${bow}" stroke-width="1.5" stroke-linecap="round"/><path d="M0 0 l-6.4 -4 q-1.8 4 0 8 z M0 0 l6.4 -4 q1.8 4 0 8 z" ${part(bow, 0.6)}/><circle r="1.9" ${part(knot, 0.5)}/></g>`;
}

// Presidents' Day: a stovepipe hat, a tricorn or now and then a powdered wig,
// worn instead of a woolly hat, a bow or a flower. Which goes by the skin,
// like the woollens, except that a goat, having the beard for it, always
// wears the stovepipe.
function presidentHat(kind, skin, hy) {
  const n = skinHash(kind, skin);
  const roll = (n >>> 22) % 8;
  const which = kind === "goat" ? "stovepipe" : roll < 2 ? "wig" : roll < 5 ? "stovepipe" : "tricorn";
  const y = hy - 8;
  const hat = {
    stovepipe: `<ellipse cx="50" cy="${y - 1}" rx="9.5" ry="2.2" ${part("#2e2433")}/><path d="M43.6 ${y - 1.5} l0.8 -15 q5.6 -1.6 11.2 0 l0.8 15 q-6.4 1.8 -12.8 0 z" ${part("#2e2433")}/><path d="M43.9 ${y - 5.6} q6.1 1.6 12.2 0 l0.12 2.6 q-6.2 1.7 -12.44 0 z" fill="#5b4a63"/>`,
    tricorn: `<path d="M37.5 ${y - 5} Q50 ${y + 3.5} 62.5 ${y - 5} Q61.5 ${y - 11.5} 56 ${y - 11.5} Q50 ${y - 17} 44 ${y - 11.5} Q38.5 ${y - 11.5} 37.5 ${y - 5} Z" ${part("#2e2433")}/><path d="M37.5 ${y - 5} Q50 ${y + 3.5} 62.5 ${y - 5}" fill="none" stroke="#e3b341" stroke-width="1.3" stroke-linecap="round"/><circle cx="42.6" cy="${y - 6.6}" r="1.8" ${part("#fbf6ec", 0.5)}/>`,
    wig: `<path d="M39.6 ${hy - 1} q-1.2 -13 10.4 -13.4 q11.6 0.4 10.4 13.4 q-2.6 -6.4 -10.4 -6.8 q-7.8 0.4 -10.4 6.8 z" ${part("#f4f1ea", 0.6)}/><g ${part("#f4f1ea", 0.6)}><circle cx="39" cy="${hy - 0.5}" r="2.7"/><circle cx="39.2" cy="${hy + 4.2}" r="2.5"/><circle cx="61" cy="${hy - 0.5}" r="2.7"/><circle cx="60.8" cy="${hy + 4.2}" r="2.5"/></g><path d="M44 ${hy - 10.4} q3 -1.6 6 0 q3 -1.6 6 0" fill="none" stroke="#d9d2c4" stroke-width="0.9" stroke-linecap="round"/>`,
  }[which];
  return `<g class="president ${which}">${hat}</g>`;
}

// St. Patrick's Day: a green bowler with a buckle, shamrocks on springs, or a
// big green bow tie (worn with a woolly hat, if it is cold). Which goes by
// the skin, like the woollens.
const GREENS = [["#2f9e4a", "#1d6b34"], ["#48b04f", "#257a38"], ["#1f8a55", "#135c3a"]];
const SHAMROCK = [0, 118, 242].map((a) => `<path d="M0 0 C-1.2 -2 -4.6 -3 -4.2 -5.8 C-3.9 -7.6 -1.2 -7.8 0 -5.8 C1.2 -7.8 3.9 -7.6 4.2 -5.8 C4.6 -3 1.2 -2 0 0 Z" transform="rotate(${a})"/>`).join("");
function luckyWear(kind, skin, hy) {
  const n = skinHash(kind, skin);
  const [main, band] = GREENS[(n >>> 5) % GREENS.length];
  const roll = (n >>> 19) % 8;
  const which = roll < 4 ? "bowler" : roll < 6 ? "boppers" : "tie";
  const y = hy - 8;
  const spring = (x, dx) => `<path d="M${x} ${y - 1} q${-dx / 2} -5 ${dx} -9" fill="none" stroke="${band}" stroke-width="1.3" stroke-linecap="round"/><g transform="translate(${x + dx} ${y - 11}) rotate(${dx * 4}) scale(0.72)" ${part(main, 0.8)}>${SHAMROCK}</g>`;
  const wear = {
    bowler: `<g transform="rotate(${((n >>> 9) % 17) - 8} 50 ${y})"><path d="M42.6 ${y - 1.5} q-0.8 -12.5 7.4 -12.5 q8.2 0 7.4 12.5 z" ${part(main)}/><path d="M42.5 ${y - 5.4} q7.5 1.8 15 0 l0.1 3.6 q-7.6 1.9 -15.2 0 z" fill="${band}"/><path d="M38 ${y - 2.6} q12 4.4 24 0 q0.6 3.4 -12 3.7 q-12.6 -0.3 -12 -3.7 z" ${part(main)}/><rect x="47.4" y="${y - 5.3}" width="5.2" height="4.4" rx="0.8" fill="none" stroke="#ffcf3f" stroke-width="1.4"/></g>`,
    boppers: `${spring(45.5, -3)}${spring(54.5, 3)}<path d="M40.4 ${hy - 4.6} Q41 ${y - 3.4} 50 ${y - 3.4} Q59 ${y - 3.4} 59.6 ${hy - 4.6}" fill="none" stroke="${main}" stroke-width="2.4" stroke-linecap="round"/>`,
    tie: `<path d="M50 ${hy + 12} l-8.4 -4.6 q-2 4.6 0 9.2 z M50 ${hy + 12} l8.4 -4.6 q2 4.6 0 9.2 z" ${part(main)}/><circle cx="50" cy="${hy + 12}" r="2.3" ${part(band, 0.5)}/>`,
  }[which];
  // The one who forgot makes up for it at noon.
  const huge = `<g class="hugehat"><path d="M36.5 ${y + 1} L34 ${y - 31} q16 -5 32 0 L63.5 ${y + 1} z" ${part("#2f9e4a")}/><path d="M36 ${y - 8} q14 4 28 0 l-0.5 9 q-13.5 3.6 -27 0 z" fill="#1d6b34"/><path d="M26 ${y - 1} q24 8 48 0 q2.4 5.6 -24 6.4 q-26.4 -0.8 -24 -6.4 z" ${part("#2f9e4a")}/><rect x="44.6" y="${y - 7.4}" width="10.8" height="9" rx="1.4" fill="none" stroke="#ffcf3f" stroke-width="2.4"/><g transform="translate(50 ${y - 17}) scale(1.05)" fill="#a6efad">${SHAMROCK}</g></g>`;
  return `<g class="lucky ${which}">${wear}</g>${huge}`;
}

// April Fools' Day: everyone is the rancher, in his straw hat and a big fake
// moustache, worn instead of a woolly hat, a bow or a flower. How crooked the
// two sit, and the colour of the moustache, go by the skin.
const WHISKERS = ["#8a5433", "#3a2430", "#c4682a", "#d9d2c4"];
function rancherDisguise(kind, skin, hy) {
  const n = skinHash(kind, skin);
  const y = hy - 8;
  const at = hy + (kind === "pig" ? 8.4 : 7.6);
  const hair = kind === "goat" ? WHISKERS[n % 3] : WHISKERS[(n >>> 7) % WHISKERS.length];
  return `<g class="fools"><g class="fools-hat" transform="rotate(${((n >>> 11) % 17) - 8} 50 ${y})"><ellipse cx="50" cy="${y}" rx="15" ry="3.5" ${part("#b97b40")}/><path d="M41.4 ${y} q-0.5 -10 8.6 -10 q9.1 0 8.6 10 z" ${part("#d19455")}/><path d="M41.6 ${y - 2.3} q8.4 2.5 16.8 0" fill="none" stroke="#6b2647" stroke-width="2.1"/></g>
    <path d="M50 ${at - 0.8} q-4.6 -3.4 -8 0.5 q-2 2.2 -4.6 0.7 q1.6 4.6 6.2 4 q4.2 -0.5 6.4 -3 q2.2 2.5 6.4 3 q4.6 0.6 6.2 -4 q-2.6 1.5 -4.6 -0.7 q-3.4 -3.9 -8 -0.5 z" transform="rotate(${((n >>> 16) % 13) - 6} 50 ${at})" ${part(hair, 0.7)}/></g>`;
}

// Easter: bunny ears on a headband, or a straw bonnet with flowers tied under
// the chin, worn instead of a woolly hat, a bow or a flower. Which goes by the
// skin. [ribbon, flowers]
const SPRING = [["#ff8fb8", "#fff4e2"], ["#7cc4f0", "#ffd35a"], ["#b99cf0", "#ffb7d0"], ["#8fd18a", "#ffffff"]];
function easterWear(kind, skin, hy) {
  const n = skinHash(kind, skin);
  const [ribbon, petal] = SPRING[(n >>> 8) % SPRING.length];
  const y = hy - 8;
  if ((n >>> 21) % 2) {
    const ear = (x, turn) => `<g transform="translate(${x} ${y}) rotate(${turn})"><path d="M-3.4 0 q-3.6 -13 0.4 -21 q3 -4 6 0 q4 8 0.4 21 z" ${part("#fffaf4")}/><path d="M-1.3 -3 q-1.8 -9 0.4 -15 q0.9 -1.6 1.8 0 q2.2 6 0.4 15 z" fill="#ffb3c8"/></g>`;
    return `<g class="easter ears">${ear(45.4, -9 - ((n >>> 3) % 6))}${ear(54.6, 9 + ((n >>> 12) % 26))}<path d="M40.6 ${hy - 4.4} Q41 ${y - 2} 50 ${y - 2} Q59 ${y - 2} 59.4 ${hy - 4.4}" fill="none" stroke="${ribbon}" stroke-width="2.8" stroke-linecap="round"/></g>`;
  }
  const flower = (x, dy, r) => `<g transform="translate(${x} ${y + dy})">${[0, 72, 144, 216, 288].map((a) => `<circle cx="${(Math.cos((a * Math.PI) / 180) * r).toFixed(1)}" cy="${(Math.sin((a * Math.PI) / 180) * r).toFixed(1)}" r="${(r * 0.8).toFixed(1)}" ${part(petal, 0.35)}/>`).join("")}<circle r="${(r * 0.7).toFixed(1)}" fill="#ffb23e"/></g>`;
  return `<g class="easter bonnet"><path d="M41 ${y + 3} Q40 ${hy + 6} 48 ${hy + 11} M59 ${y + 3} Q60 ${hy + 6} 52 ${hy + 11}" fill="none" stroke="${ribbon}" stroke-width="1.8" stroke-linecap="round"/>
    <path d="M41.2 ${y - 1} q-0.4 -11 8.8 -11 q9.2 0 8.8 11 z" ${part("#f2d18a")}/><path d="M34.5 ${y + 3} q1 -8.5 15.5 -8.5 q14.5 0 15.5 8.5 q-6 -4 -15.5 -4 q-9.5 0 -15.5 4 z" ${part("#f2d18a")}/><path d="M41.2 ${y - 3.4} q8.8 -2.6 17.6 0" fill="none" stroke="${ribbon}" stroke-width="2.4"/>
    ${flower(43.6, -4.6, 2.1)}${flower(49.4, -6.2, 2.5)}${flower(55, -4.8, 1.9)}<path d="M50 ${hy + 11.4} l-5 -2.6 v5.2 z M50 ${hy + 11.4} l5 -2.6 v5.2 z" ${part(ribbon, 0.5)}/></g>`;
}
// The winner of the egg roll wears a rosette for the rest of the day.
const rosette = (by) => `<g class="rosette"><path d="M27.5 ${by + 2} l-3 10 l3.4 -1.6 l1.9 3 l1 -10 z M32 ${by + 2} l2.6 10 l-3.2 -1.8 l-2.2 2.8 l-0.4 -10 z" ${part("#2f7fb8", 0.5)}/>${Array.from({ length: 10 }, (_, i) => `<circle cx="${(29.6 + Math.cos(i * 0.628) * 4.6).toFixed(1)}" cy="${(by + Math.sin(i * 0.628) * 4.6).toFixed(1)}" r="2" fill="#2f7fb8"/>`).join("")}<circle cx="29.6" cy="${by}" r="4" ${part("#fff4e2", 0.5)}/><text x="29.6" y="${by + 2.4}" text-anchor="middle" font-size="6.6" font-weight="900" font-family="system-ui, sans-serif" fill="#e2522f">1</text></g>`;
// The egg it rolls, in front of its nose.
function rollEgg(kind, skin) {
  const n = skinHash(kind, skin);
  const [main, mark] = [["#ff9ec4", "#fffaf0"], ["#7cc4f0", "#ffe27a"], ["#ffd95e", "#ff7fa8"], ["#b99cf0", "#fffaf0"], ["#8fd18a", "#ffe27a"], ["#ff9d6b", "#fffaf0"]][(n >>> 9) % 6];
  return `<g class="rolled-egg"><g class="turning"><ellipse cx="69" cy="46" rx="6.6" ry="8.2" ${part(main, 0.6)}/><path d="M62.7 44 l2.1 2.6 l2.1 -2.6 l2.1 2.6 l2.1 -2.6 l2.1 2.6 l2 -2.4" fill="none" stroke="${mark}" stroke-width="1.7" stroke-linejoin="round"/><circle cx="67" cy="51" r="1.1" fill="${mark}"/><circle cx="71" cy="51" r="1.1" fill="${mark}"/><circle cx="69" cy="40.6" r="1.1" fill="${mark}"/></g></g>`;
}

// Mother's Day: a crown of flowers, seven at most, filled from the middle out.
// colours: what they are, for one that is drawn as it is; else the page sets
// them (see ui/young.js).
function flowerCrown(hy, colours) {
  const at = [0, -1, 1, -2, 2, -3, 3].map((i) => [50 + Math.sin(i * 0.4) * 11.4, hy - Math.cos(i * 0.4) * 11]);
  return `<g class="crown"><path d="M39.4 ${hy - 4} Q41 ${hy - 11.4} 50 ${hy - 11.4} Q59 ${hy - 11.4} 60.6 ${hy - 4}" fill="none" stroke="#4c8f34" stroke-width="2.4" stroke-linecap="round"/>${at
    .slice(0, colours?.length ?? 7)
    .map(([x, y], i) => `<g class="fl" transform="translate(${x.toFixed(1)} ${y.toFixed(1)})"><g ${colours ? `fill="${colours[i]}"` : `style="fill:var(--f${i})"`} stroke="#4a2238" stroke-opacity="0.35" stroke-width="0.4">${[0, 72, 144, 216, 288].map((d) => `<circle cx="${(Math.sin((d * Math.PI) / 180) * 2).toFixed(1)}" cy="${(-Math.cos((d * Math.PI) / 180) * 2).toFixed(1)}" r="1.75"/>`).join("")}</g><circle r="1.35" fill="#ffc52e"/></g>`)
    .join("")}</g>`;
}

// Father's Day: a necktie, never quite straight, on all but the bulls. Which
// one goes by the skin. [main colour, stripes or dots]
const TIES = [["#2b3f7e", "#ffd35a"], ["#a3262f", "#fff4e2"], ["#2f7a4a", "#ffd35a"], ["#6b2f86", "#ffb7d0"], ["#d97a1f", "#5b2a10"], ["#2f8fa8", "#fff4e2"]];
function necktie(kind, skin, hy) {
  const n = skinHash(kind, skin);
  const [main, mark] = TIES[(n >>> 6) % TIES.length];
  const pattern = (n >>> 15) % 2
    ? `<path d="M-3.4 9 l6.6 -3 M-3.9 13.4 l7.8 -3.6 M-3.4 17.4 l7.6 -3.6" stroke="${mark}" stroke-width="1.5"/>`
    : [[-0.8, 7], [1.2, 10.6], [-1.6, 13], [1, 16]].map(([x, y]) => `<circle cx="${x}" cy="${y}" r="0.95" fill="${mark}"/>`).join("");
  return `<g class="dads tie"><path d="M41.6 ${hy + 7} q8.4 6 16.8 0" fill="none" stroke="${main}" stroke-width="2" stroke-linecap="round"/><g transform="translate(50 ${hy + 10.2}) rotate(${((n >>> 11) % 27) - 13})"><path d="M-2 3.4 L-4.4 16.4 L0 20.6 L4.4 16.4 L2 3.4 z" ${part(main, 0.6)}/>${pattern}<path d="M-3 -0.6 h6 l-1.2 4.4 h-3.6 z" ${part(main, 0.6)}/></g></g>`;
}
// … and on the bulls, reading glasses pushed up on the head and forgotten
// there, and eyebrows, as long as they last (see the cookout).
const dadFace = (hy, dark) => `<g class="dads"><g class="brows" fill="none" stroke="${dark ? "#e6d9c6" : "#2a1626"}" stroke-width="2.3" stroke-linecap="round"><path d="M42.8 ${hy - 4.4} q2 -2.6 5.2 -1.6"/><path d="M57.2 ${hy - 4.4} q-2 -2.6 -5.2 -1.6"/></g>
    <g class="soot" fill="${dark ? "#c9c2cc" : "#241a26"}" opacity="0.62"><ellipse cx="45.6" cy="${hy - 4.4}" rx="4" ry="2.3" transform="rotate(-14 45.6 ${hy - 4.4})"/><ellipse cx="55.4" cy="${hy - 4.8}" rx="3.6" ry="2"/><ellipse cx="43.4" cy="${hy + 4}" rx="2.6" ry="1.8"/><ellipse cx="54.6" cy="${hy + 2.6}" rx="2.4" ry="1.4"/></g>
    <g transform="translate(50 ${hy - 10.4}) rotate(-5)"><path d="M-9.4 1.2 L-11 4.6 M9.4 1.2 L11 4.6" stroke="#4a2c1a" stroke-width="1.2" stroke-linecap="round"/><g fill="#e6f6fb" fill-opacity="0.72" stroke="#4a2c1a" stroke-width="1.4"><rect x="-9.2" y="-3" width="7.6" height="5.8" rx="2.6"/><rect x="1.6" y="-3" width="7.6" height="5.8" rx="2.6"/></g><path d="M-1.6 -0.8 q1.6 -1.2 3.2 0" fill="none" stroke="#4a2c1a" stroke-width="1.3"/></g></g>`;
// White socks pulled right up, and sandals. x: the left of the leg.
const sockAndSandal = (x) => `<g class="dads"><path d="M${x - 0.3} 43.6 h6.6 v8 a3.3 2.8 0 0 1 -6.6 0 z" ${part("#fffdf8", 0.6)}/><path d="M${x - 0.1} 45.3 h6.2" stroke="#d8432a" stroke-width="1.1"/><path d="M${x - 0.1} 47.1 h6.2" stroke="#2f5fa8" stroke-width="1.1"/><path d="M${x - 1.4} 53 h9.6 q1.4 0 1.2 1.7 h-11.4 q-0.6 -1.7 0.6 -1.7 z" ${part("#6b4224", 0.5)}/><path d="M${x + 0.2} 50.4 q3.4 1.5 6.6 2.4" fill="none" stroke="#8a5a34" stroke-width="1.8" stroke-linecap="round"/></g>`;
// His toolbox, its handle at 0, 0; and corn on the cob, a little burnt.
const TOOLBOX = `<g class="toolbox"><path d="M-5.4 4.6 v-3 q0 -1.8 1.8 -1.8 h7.2 q1.8 0 1.8 1.8 v3" fill="none" stroke="#7a7486" stroke-width="1.6"/><rect x="-9" y="4" width="18" height="9.4" rx="1.4" ${part("#d8432a", 0.6)}/><path d="M-9 7.4 h18" stroke="#8f2415" stroke-width="1"/><rect x="-1.8" y="6.2" width="3.6" height="2.6" rx="0.6" fill="#ffd35a"/></g>`;
export const CORN = `<path d="M-9.6 0.4 q-3.8 -3.2 -4.6 -0.4 q0.6 3 4.6 1.4 z" fill="#8cbf4e"/><rect x="-10" y="-3.3" width="20" height="6.6" rx="3.3" fill="#ffcf3f" stroke="#b8801a" stroke-width="0.7"/><path d="M-7 -1 h14 M-7 1.3 h14" stroke="#e0a11f" stroke-width="0.8" stroke-dasharray="1.5 1.1"/><path d="M-4.6 -3 l1.4 6 M1 -3.2 l1.4 6.2 M6 -2.8 l1 4.6" stroke="#3a2418" stroke-width="1.3" stroke-linecap="round" opacity="0.75"/>`;

// Shown only while the animal does the thing (see newtab.css): what flies off
// as it shakes itself, sweat, and breath in cold air.
const SPRAY = [[-30, -20], [-21, -33], [-7, -40], [9, -41], [23, -33], [32, -18], [-35, -5], [36, -3]]
  .map(([dx, dy], i) => `<path class="bead" style="--dx:${dx}px;--dy:${dy}px;--late:${((i * 3) % 5) * 0.06}s" d="M32 24 q4.4 5.6 0 8 q-4.4 -2.4 0 -8 z"/>`)
  .join("");
const sweat = (hy) => [[39.5, hy - 9, 0], [60.5, hy - 8, 0.45], [45, hy - 13, 0.9]].map(([x, y, late]) => `<path class="bead" style="--late:${late}s" d="M${x} ${y} q5 6.4 0 8.6 q-5 -2.2 0 -8.6 z"/>`).join("");
const breath = (hy) => [[59, 3, 0], [62, 2.4, 0.5]].map(([x, r, late]) => `<circle class="puff" style="--late:${late}s" cx="${x}" cy="${hy + 5}" r="${r}"/>`).join("");

// bare: without anything that is only shown at times (in a photograph).
// crown: the colours of the flowers in its crown, with that.
// upright: up on its hind legs, for a bull with something to do.
// spec: what it looks like, for one that isn't of SPECIES (a reindeer).
export function draw(kind, skin = "0-plain-nothing", { bare = false, crown = null, upright = false, spec = null, flies = false } = {}) {
  const [coat, marking, wear] = skin.split("-");
  const s = spec ?? { ...SPECIES[kind], ...COATS[kind][Number(coat)] };
  // Markings are a shade off the coat: darker on a light coat, paler on a dark one.
  const mark = light(s.body) ? `color-mix(in srgb, ${s.body} 58%, ${INK})` : `color-mix(in srgb, ${s.body} 45%, #fff4e2)`;
  const legH = s.tall ? 17 : 13;
  const legY = 54 - legH;
  const sock = (x) => (marking === "socks" ? `<path d="M${x} 48.5 h6 v2.5 a3 3 0 0 1 -6 0 z" ${part(mark)}/>` : "");
  const leg = (x, cls, fill) => `<g class="leg ${cls}"><rect x="${x}" y="${legY}" width="6" height="${legH}" rx="3" ${part(fill)}/>${sock(x)}${kind === "bull" && !bare ? sockAndSandal(x) : ""}${bare ? "" : sweaterSleeve(kind, x, legY)}</g>`;
  const far = `color-mix(in srgb, ${s.legs} 78%, ${INK})`;
  const by = s.tall ? 27 : 31; // body centre

  const tail = {
    puff: `<circle cx="10" cy="${by - 3}" r="4.5" ${part(s.body)}/>`,
    tuft: `<path d="M12 ${by - 4} q-7 4 -5 13" ${line()}/><circle cx="7" cy="${by + 10}" r="2.6" ${part(s.spots || INK)}/>`,
    long: `<path d="M12 ${by - 5} q-10 2 -8 20 q5 -6 9 -12 z" ${part(s.mane)}/>`,
    wag: `<path d="M12 ${by - 4} q-7 -5 -5 -13" fill="none" stroke="${s.body}" stroke-width="4.5" stroke-linecap="round"/>`,
    curl: `<path d="M12 ${by - 3} c-6 -1 -7 -8 -3 -8 c3 0 2 4 0 4" fill="none" stroke="${s.muzzle}" stroke-width="2.2" stroke-linecap="round"/>`,
  }[s.tail];

  const body = s.wool
    ? [[18, by - 5, 8], [27, by - 9, 9], [37, by - 8, 9], [44, by - 2, 8], [40, by + 6, 8], [30, by + 8, 9], [20, by + 5, 8], [14, by + 1, 6.5]]
        .map(([x, y, r]) => `<circle cx="${x}" cy="${y}" r="${r}" ${part(s.body)}/>`)
        .join("") + `<ellipse cx="29" cy="${by}" rx="15" ry="10" fill="shade(${s.body})"/>`
    : `<ellipse cx="30" cy="${by}" rx="19.5" ry="13.5" ${part(s.body)}/>`;
  const spots = s.spots
    ? `<g clip-path="url(#b-${kind})"><ellipse cx="22" cy="${by - 7}" rx="7" ry="5.5" fill="shade(${s.spots})"/><ellipse cx="36" cy="${by + 6}" rx="8" ry="5" fill="shade(${s.spots})"/><circle cx="14" cy="${by + 6}" r="4" fill="shade(${s.spots})"/></g>`
    : "";
  const saddle = marking === "saddle" ? `<g clip-path="url(#b-${kind})"><ellipse cx="29" cy="${by - 10}" rx="13" ry="8.5" fill="shade(${mark})"/></g>` : "";

  const hy = s.tall ? 15 : 20; // head centre
  const ears = {
    side: `<ellipse class="ear" cx="39.5" cy="${hy - 3}" rx="5" ry="3" transform="rotate(-25 39.5 ${hy - 3})" ${part(s.earColor || s.head)}/><ellipse class="ear" cx="60.5" cy="${hy - 3}" rx="5" ry="3" transform="rotate(25 60.5 ${hy - 3})" ${part(s.earColor || s.head)}/>`,
    up: `<path class="ear" d="M42 ${hy - 6} l-1 -9 l8 5 z" ${part(s.head)}/><path class="ear" d="M58 ${hy - 6} l1 -9 l-8 5 z" ${part(s.head)}/>`,
    flop: `<path class="ear" d="M41 ${hy - 7} q-8 2 -5 14 q6 -2 8 -9 z" ${part(s.earColor)}/><path class="ear" d="M59 ${hy - 7} q8 2 5 14 q-6 -2 -8 -9 z" ${part(s.earColor)}/>`,
  }[s.ears];
  const horns = {
    small: `<path d="M44 ${hy - 9} q-3 -5 0 -7" fill="none" stroke="#f3e3c3" stroke-width="3" stroke-linecap="round"/><path d="M56 ${hy - 9} q3 -5 0 -7" fill="none" stroke="#f3e3c3" stroke-width="3" stroke-linecap="round"/>`,
    big: `<path d="M43 ${hy - 8} q-9 -3 -7 -12" fill="none" stroke="#f3e3c3" stroke-width="3.2" stroke-linecap="round"/><path d="M57 ${hy - 8} q9 -3 7 -12" fill="none" stroke="#f3e3c3" stroke-width="3.2" stroke-linecap="round"/>`,
    back: `<path d="M45 ${hy - 9} q-2 -8 -8 -8" fill="none" stroke="#b9a58c" stroke-width="3" stroke-linecap="round"/><path d="M55 ${hy - 9} q2 -8 8 -8" fill="none" stroke="#b9a58c" stroke-width="3" stroke-linecap="round"/>`,
    antlers: `<path d="M45 ${hy - 9} q-1 -9 -8 -14 M43.4 ${hy - 15} q-5 0 -8 -3.6 M39.4 ${hy - 20.6} q2 -3 1.4 -6 M55 ${hy - 9} q1 -9 8 -14 M56.6 ${hy - 15} q5 0 8 -3.6 M60.6 ${hy - 20.6} q-2 -3 -1.4 -6" fill="none" stroke="#e0c49a" stroke-width="2.6" stroke-linecap="round"/>`,
  }[s.horns] || "";
  // A mane down the back of the neck (behind the head) and a forelock (in front of it).
  const mane = s.mane ? `<path d="M43 ${hy - 8} q-9 4 -8 17 q7 -3 9 -11 z" ${part(s.mane)}/>` : "";
  const forelock = s.mane ? `<path d="M45.5 ${hy - 9.5} q4.5 -4 9 0 q-1 5 -4.5 6.5 q-3.5 -1.5 -4.5 -6.5 z" ${part(s.mane)}/>` : "";
  const muzzle = s.snout
    ? `<ellipse class="muzzle" cx="50" cy="${hy + 4}" rx="5.5" ry="4" ${part(s.muzzle)}/><circle cx="48" cy="${hy + 4}" r="1" fill="${INK}"/><circle cx="52" cy="${hy + 4}" r="1" fill="${INK}"/>`
    : `<ellipse class="muzzle" cx="50" cy="${hy + 5}" rx="6.5" ry="4.5" ${part(s.muzzle)}/><circle cx="47.8" cy="${hy + 4.5}" r="0.9" fill="${INK}"/><circle cx="52.2" cy="${hy + 4.5}" r="0.9" fill="${INK}"/>`;
  const extras =
    (s.redNose ? `<circle cx="50" cy="${hy + 3}" r="3.1" ${part("#e23b34", 0.6)}/>` : "") +
    (s.ring ? `<path d="M47.5 ${hy + 8} a2.6 2.6 0 0 0 5 0" fill="none" stroke="#ffb23e" stroke-width="1.6" stroke-linecap="round"/>` : "") +
    (s.beard ? `<path d="M47 ${hy + 9} q3 7 6 0 z" ${part(s.muzzle)}/>` : "") +
    (s.tongue ? `<path class="tongue" d="M49 ${hy + 8} q1.5 5 3 0 z" ${part("#f47c8e", 0.5)}/>` : "");
  const patch = marking === "patch" ? `<path d="M59 ${hy - 4} q-4 -8 -10 -6 q1 7 6 8 z" fill="shade(${mark})"/>` : "";
  // Worn round the neck (drawn under the muzzle) or on the head (drawn over it).
  const neck = {
    bell: `<path d="M42.5 ${hy + 7.5} q7.5 5 15 0" fill="none" stroke="#e2522f" stroke-width="2.4" stroke-linecap="round"/><circle cx="50" cy="${hy + 12.5}" r="2.7" ${part("#ffb23e", 0.6)}/>`,
    bandana: `<path d="M42 ${hy + 7} q8 5 16 0 l-8 10 z" ${part("#4a2466")}/>`,
  }[wear] || "";
  const petals = [0, 72, 144, 216, 288].map((d) => `<circle cx="${58.5 + 2.7 * Math.cos((d * Math.PI) / 180)}" cy="${hy - 8 + 2.7 * Math.sin((d * Math.PI) / 180)}" r="2" ${part("#fff4e2", 0.45)}/>`).join("");
  const worn = {
    bow: `<path d="M50 ${hy - 10.5} l-6.5 -4 v8 z M50 ${hy - 10.5} l6.5 -4 v8 z" ${part("#e2522f", 0.6)}/><circle cx="50" cy="${hy - 10.5}" r="1.9" ${part("#ffb23e", 0.5)}/>`,
    flower: `${petals}<circle cx="58.5" cy="${hy - 8}" r="1.7" ${part("#ffb23e", 0.45)}/>`,
    tag: `<rect x="36.2" y="${hy - 2.5}" width="4.4" height="5.6" rx="1.2" ${part("#ffb23e", 0.55)}/>`,
  }[wear] || "";
  const wears = bare ? 0 : skinHash(kind, skin);
  const wool = bare ? { hat: "", scarf: "" } : woollens(kind, skin, hy);
  const dress = bare
    ? flies ? goggles(hy) : crown?.length ? flowerCrown(hy, crown) : ""
    : `${partyHat(kind, skin, hy)}${lunarCollar(hy)}${valentineBow(kind, skin, hy)}${presidentHat(kind, skin, hy)}${luckyWear(kind, skin, hy)}${rancherDisguise(kind, skin, hy)}${easterWear(kind, skin, hy)}${flowerCrown(hy)}${julyWear(kind, skin, hy)}${sailorCap(kind, skin, hy, s.legs)}${sideCap(kind, hy, foreleg(hy, s.legs))}${christmasWear(hy, wears >>> 6)}${kind === "pig" ? goggles(hy) : ""}${kind === "goat" ? yarn(hy) : ""}${kind === "bull" ? dadFace(hy, !light(s.head)) : necktie(kind, skin, hy)}`;
  const eye = (x) =>
    `<g class="eye"><circle cx="${x}" cy="${hy - 1.5}" r="2.6" ${part("#fff", 0.5)}/><circle class="pupil" cx="${x}" cy="${hy - 1.5}" r="1.5" fill="${INK}"/></g>`;

  const dressed = bare ? { body: "", back: "", face: "", head: "" } : costume(kind, { by, hy, horns });
  const head = `<g class="head">
        ${mane}${dressed.back}${ears}${horns}
        <circle cx="50" cy="${hy}" r="10.5" ${part(s.head)}/>
        ${s.spots ? `<path d="M41 ${hy - 4} q4 -8 10 -6 q-1 7 -6 8 z" fill="shade(${s.spots})"/>` : ""}
        <circle cx="42.5" cy="${hy + 3}" r="2" fill="#ff8fa3" opacity="0.55"/><circle cx="57.5" cy="${hy + 3}" r="2" fill="#ff8fa3" opacity="0.55"/>
        ${patch}${forelock}${dressed.face}${eye(46)}${eye(54)}
        <g class="${wear === "tag" ? "" : "fairwear"} on-neck">${neck}</g>${wool.scarf}${bare ? "" : knitted(hy, skinHash(kind, skin) >>> 5)}<g class="own-muzzle">${muzzle}${extras}</g><g class="${wear === "tag" ? "" : "fairwear"} on-head">${crown?.length ? "" : worn}</g>${wool.hat}${dress}${dressed.head}${bare ? "" : `${poppyInMouth(hy)}${pail(hy)}${holds(hy, kind)}${(skinHash(kind, skin) >>> 5) % 5 < 2 ? paperBeak(hy) : ""}`}
        ${bare ? "" : `<g class="sweating">${sweat(hy)}</g><g class="breath">${breath(hy)}</g>`}
      </g>`;
  if (upright) return shaded(standing({ s, far, by, leg, tail, head, mark, saddle: marking === "saddle" }));

  return shaded(`<svg xmlns="${NS}" viewBox="0 0 64 56" width="64" height="56" aria-hidden="true">
    <defs><clipPath id="b-${kind}"><ellipse cx="30" cy="${by}" rx="19.5" ry="13.5"/></clipPath></defs>
    ${bare ? "" : `<g class="spray">${SPRAY}</g>`}
    <g class="whole">
      ${leg(16, "l2", far)}${leg(37, "l1 fore", far)}
      ${bare ? "" : paperTail(kind, by, skinHash(kind, skin))}<g class="tail">${tail}</g>
      ${body}${spots}${saddle}${bare ? "" : tape(by)}${bare ? "" : sailorShirt(kind, by) + sweater(kind, by)}${dressed.body}
      ${leg(21, "l1", s.legs)}${leg(42, "l2 fore", s.legs)}
      ${head}
      ${bare ? "" : rosette(by)}
    </g>
    ${bare ? "" : rollEgg(kind, skin)}
  </svg>`);
}

// Memorial Day: the poppy it carries to the flagpole.
const POPPY = `<path d="M-6 -0.6 q-1.6 -4.8 2.2 -5.4 q3.8 -2 7.6 0 q3.8 0.6 2.2 5.4 q-1 5.4 -6 5.4 q-5 0 -6 -5.4 z" fill="#b8221a"/><path d="M-6 -1 q0.4 -2.4 3 -2 q3 1.8 6 0 q2.6 -0.4 3 2 q-0.6 5.8 -6 5.8 q-5.4 0 -6 -5.8 z" fill="#df3222"/><ellipse cy="-2" rx="2.5" ry="1.7" fill="#2a1626"/>`;
const poppyInMouth = (hy) => `<g class="mouthful"><path d="M41 ${hy + 10.2} Q52 ${hy + 7} 62 ${hy + 7.4}" fill="none" stroke="#3f7a33" stroke-width="1.7" stroke-linecap="round"/><g transform="translate(64.5 ${hy + 6.6}) scale(0.95)">${POPPY}</g></g>`;

// Independence Day: a straw boater with a red, white and blue band, a bandana
// with stars on it, or both; and after dark ear defenders, for the fireworks.
// A dog's are extra big.
const DEFENDERS = ["#e2522f", "#2f7fb8", "#ffb23e", "#4f9a3d", "#c86bd0"];
function julyWear(kind, skin, hy) {
  const n = skinHash(kind, skin);
  const y = hy - 8;
  const which = (n >>> 7) % 4; // 0, 1 both; 2 the hat; 3 the bandana
  const boater = `<g class="boater" transform="rotate(${((n >>> 11) % 19) - 9} 50 ${y})"><ellipse cx="50" cy="${y - 1}" rx="12.6" ry="2.7" ${part("#e9c67a")}/><path d="M42.6 ${y - 1.6} l0.2 -8.2 q7.2 -1.8 14.4 0 l0.2 8.2 q-7.4 1.9 -14.8 0 z" ${part("#f3d794")}/><path d="M42.7 ${y - 5.8} q7.3 1.9 14.6 0 v1.5 q-7.3 1.9 -14.7 0 z" fill="#c8102e"/><path d="M42.65 ${y - 4.3} q7.35 1.9 14.7 0 v1.3 q-7.35 1.9 -14.7 0 z" fill="#fbf6ec"/><path d="M42.6 ${y - 3} q7.4 1.9 14.8 0 v1.6 q-7.4 1.9 -14.8 0 z" fill="#2b3f86"/></g>`;
  const star = (x, dy, r) => `<path d="${Array.from({ length: 10 }, (_, i) => `${i ? "L" : "M"}${(x + Math.sin((i / 5) * Math.PI) * (i % 2 ? r * 0.42 : r)).toFixed(2)} ${(hy + dy - Math.cos((i / 5) * Math.PI) * (i % 2 ? r * 0.42 : r)).toFixed(2)}`).join(" ")} Z" fill="#fbf6ec"/>`;
  const bandana = `<g class="starry"><path d="M40.4 ${hy + 6.4} q9.6 6.4 19.2 0 l-7.6 13 q-2 1.8 -4 0 z" ${part("#2b3f86")}/><path d="M40.4 ${hy + 6.4} q9.6 6.4 19.2 0" fill="none" stroke="#c8102e" stroke-width="2.2" stroke-linecap="round"/>${star(46.6, 12.6, 1.7)}${star(53.4, 12.6, 1.7)}${star(50, 16.6, 1.7)}</g>`;
  const cup = (x) => `<ellipse cx="${x}" cy="${hy - 1.5}" rx="4" ry="6" ${part(DEFENDERS[(n >>> 3) % DEFENDERS.length])}/><ellipse cx="${x}" cy="${hy - 1.5}" rx="1.9" ry="3.6" fill="#fffaf0" opacity="0.55"/>`;
  const big = kind === "dog" ? `translate(50 ${hy}) scale(1.38) translate(-50 ${-hy})` : "";
  return `<g class="july"><g class="by-day">${which === 3 ? "" : boater}</g>${which === 2 ? "" : bandana}<g class="defenders" transform="${big}"><path d="M39.4 ${hy - 3} Q39 ${hy - 13.6} 50 ${hy - 13.6} Q61 ${hy - 13.6} 60.6 ${hy - 3}" fill="none" stroke="#3a3346" stroke-width="2.6" stroke-linecap="round"/>${cup(39)}${cup(61)}</g></g>`;
}

// Columbus Day: a striped shirt, a sailor's cap, a little to one side, and a
// spyglass while it looks through it. by: the middle of its body.
function sailorShirt(kind, by) {
  const stripes = [17.5, 23, 28.5, 34, 39.5, 45].map((x) => `<path d="M${x} ${by - 16} q-2.6 16 0 32" fill="none" stroke="#2f5fa8" stroke-width="2.3"/>`).join("");
  return `<g class="sailor" clip-path="url(#b-${kind})"><ellipse cx="33" cy="${by}" rx="18.5" ry="14.4" ${part("#fffaf0", 0.6)}/>${stripes}</g>`;
}
function sailorCap(kind, skin, hy, legs) {
  const n = skinHash(kind, skin);
  const y = hy - 8;
  return `<g class="sailor"><g class="cap" transform="rotate(${((n >>> 9) % 2 ? 1 : -1) * (5 + ((n >>> 13) % 9))} 50 ${y})"><path d="M42.8 ${y - 2} q-0.6 -7.6 7.2 -7.6 q7.8 0 7.2 7.6 z" ${part("#fffdf8")}/><path d="M41 ${y + 0.6} l0.5 -5.2 q8.5 2.6 17 0 l0.5 5.2 q-9 2.8 -18 0 z" ${part("#fffdf8")}/><path d="M42.2 ${y - 1.8} q7.8 2.2 15.6 0" fill="none" stroke="#2f5fa8" stroke-width="1.5"/></g>
    <g class="telescope" transform="translate(54 ${hy - 1.5}) rotate(-9)"><rect x="0" y="-1.9" width="7" height="3.8" rx="1" ${part("#8a5433", 0.6)}/><rect x="6.6" y="-2.4" width="7" height="4.8" rx="1" ${part("#e3b341", 0.6)}/><rect x="13" y="-3" width="8" height="6" rx="1.2" ${part("#8a5433", 0.6)}/><path d="M21 -3.2 v6.4" stroke="#e3b341" stroke-width="1.6"/></g>
    ${foreleg(hy, legs)}</g>`;
}
// A foreleg, up to the cap.
function foreleg(hy, legs) {
  const salute = `M46.5 ${hy + 17} L64.5 ${hy + 8} L59.5 ${hy - 4.4}`;
  return `<g class="salute" fill="none" stroke-linecap="round" stroke-linejoin="round"><path d="${salute}" stroke="${edge(legs)}" stroke-width="6.9"/><path d="${salute}" stroke="${legs}" stroke-width="5.7"/></g>`;
}

// Father's Day: what one carries or eats: corn, and for a bull his toolbox.
const holds = (hy, kind) => `<g class="corncob"><g transform="translate(51 ${hy + 9.4}) rotate(-7)">${CORN}</g></g>${kind === "bull" ? `<g class="carried"><path d="M41.6 ${hy + 9} q9 3.4 17.6 0" fill="none" stroke="#7a7486" stroke-width="2" stroke-linecap="round"/><g transform="translate(51 ${hy + 10.6})">${TOOLBOX}</g></g>` : ""}`;

// Up on its hind legs, forelegs for arms, in one of a few poses (which one
// goes by data-state, see newtab.css). On the same frame, but taller than it.
function standing({ s, far, leg, tail, head, mark, saddle }) {
  const arm = (d, fill = s.legs) => `<path d="${d}" fill="none" stroke="${edge(fill)}" stroke-width="6.9" stroke-linecap="round" stroke-linejoin="round"/><path d="${d}" fill="none" stroke="${fill}" stroke-width="5.7" stroke-linecap="round" stroke-linejoin="round"/>`;
  return `<svg xmlns="${NS}" viewBox="0 0 64 56" width="64" height="56" aria-hidden="true">
    <defs><clipPath id="b-up"><ellipse cx="31" cy="29" rx="13.5" ry="18"/></clipPath></defs>
    <g class="whole">
      <g transform="translate(6 8)">${tail}</g>
      ${leg(22, "l2", far)}${leg(33, "l1", s.legs)}
      <g class="pose far-side">${arm("M21.5 21 Q12.5 29 20.5 35.5", far)}</g>
      <ellipse cx="31" cy="29" rx="13.5" ry="18" ${part(s.body)}/>${saddle ? `<g clip-path="url(#b-up)"><ellipse cx="20" cy="20" rx="8" ry="12" fill="shade(${mark})"/></g>` : ""}
      <ellipse cx="34" cy="31" rx="8.4" ry="12.4" fill="#fff4e2" opacity="0.16"/>
      <g class="apron"><path d="M25.5 17 Q30 12 38.5 15 M20 32 L17.6 31" fill="none" stroke="#d9cfc0" stroke-width="1.6"/><path d="M25.4 17.6 h14 l0.8 9.6 q5.4 5.6 4.4 20.4 q-11.6 3.4 -23.6 0 q-0.8 -14.8 3.6 -20.4 z" ${part("#fffaf0", 0.6)}/><g font-family="system-ui, sans-serif" font-weight="900" text-anchor="middle" fill="#c2331f"><text x="32.8" y="34" font-size="6">GRILL</text><text x="32.8" y="40.4" font-size="6">BOSS</text></g></g>
      <g transform="translate(-14.5 -14.5)">${head}</g>
      <g class="pose arms-folded">${arm("M43 21.5 Q49.5 31 38 32.4 L25 30.6", far)}${arm("M21.5 21.5 Q15 32 26 34 L40.5 30.4")}</g>
      <g class="pose arms-tongs">${arm("M41 22 Q50 25 56 13.4")}<g class="tongs" fill="none" stroke="#8b8699" stroke-width="1.9" stroke-linecap="round"><path class="t1" d="M56 12.4 L73 5.6 l2.8 1.6"/><path class="t2" d="M56 13.6 L74.6 13.2 l2.2 -2.2"/><circle cx="56.2" cy="13" r="3.5" ${part(s.legs, 0.6)}/></g></g>
      <g class="pose arms-hammer">${arm("M24 25 Q38 38 52 33.5", far)}<g class="swing">${arm("M41 22 Q50 23 55 13")}<g transform="translate(55 12) rotate(28)"><path d="M0 4 V-13" stroke="#b9803f" stroke-width="2.6" stroke-linecap="round"/><path d="M-4.6 -16.4 h8.2 q3 0 4 2.4 l-3.4 0.6 v1.8 h-8.8 z" ${part("#8b8699", 0.6)}/></g></g></g>
      <g class="pose arms-slap"><g class="swat">${arm("M41 22 Q50 26 60 21")}</g></g>
      <g class="beside" transform="translate(4 41)">${TOOLBOX}</g>
    </g>
  </svg>`;
}

// The rancher, on a 48×64 frame, facing right, boots on y=62.
const PINK = "#ff9ebf"; // his rabbit suit
// swap: { colour: another }, for somebody else of the same cut.
export function drawRancher({ swap = {} } = {}) {
  const leg = (x, cls, fill) =>
    `<g class="leg ${cls}"><rect x="${x}" y="43" width="6.5" height="19" rx="3.2" ${part(fill)}/><path d="M${x} 57.5 h6.5 v1.3 a3.2 3.2 0 0 1 -6.5 0 z" ${part("#5b3216")}/><g class="sneaker"><rect x="${x - 0.2}" y="52.6" width="6.9" height="5" ${part("#fffdf8", 0.5)}/><path d="M${x - 1} 57 h7.6 q4.4 0.8 4.6 3 v2 h-12.6 q-0.8 -3.4 0.4 -5 z" ${part("#ffffff", 0.6)}/><path d="M${x - 1.2} 61.2 h12.6" stroke="#c9c3d4" stroke-width="1.4"/></g><g class="suit"><rect x="${x - 0.8}" y="42" width="8.1" height="17" rx="4" ${part(PINK)}/><ellipse cx="${x + 5}" cy="59.4" rx="7.4" ry="3.6" ${part("#ffd9e6")}/></g>${trouser(x)}</g>`;
  const paw = (x, y) => `<g class="suit"><rect x="${x - 0.7}" y="${y}" width="6.9" height="${y < 20 ? 18 : 15}" rx="3.4" ${part(PINK)}/><circle cx="${x + 2.7}" cy="${y < 20 ? 11 : 42}" r="3.6" ${part("#ffd9e6")}/></g>`;
  const drawn = `<svg xmlns="${NS}" viewBox="0 0 48 64" width="48" height="64" aria-hidden="true">
    <g class="barrel"><path d="M10 44 q-3.4 9 0 18.6 q14 3 28 0 q3.4 -9.6 0 -18.6 z" ${part("#a9713a")}/><path d="M8.9 48.6 q15 3 30.2 0 M8.9 57.6 q15 3 30.2 0" fill="none" stroke="#5a5266" stroke-width="2"/><path d="M18 46 v17.4 M24 46.4 v17.6 M30 46 v17.4" stroke="#7d4e24" stroke-width="0.8" opacity="0.6"/><ellipse cx="24" cy="44" rx="14" ry="2.8" ${part("#c98f52")}/></g>
    <g class="whole">
      <g class="captain"><path d="M15 26 Q5 40 5.6 57 Q12 60.4 19 57.4 L31 57.4 Q36 59 39 56.6 Q38.6 40 33 26 Z" ${part("#a3202c")}/></g>
      ${leg(15.5, "l2", "#34507c")}${leg(25, "l1", "#3f5c8a")}
      <g class="arm back"><rect x="11" y="27" width="5.5" height="15" rx="2.7" ${part("#b83a24")}/>${bucketHeld}<circle cx="13.7" cy="42" r="2.7" ${part("#f2c79b")}/>${paw(11, 27)}${sleeve(11, 27, 15)}</g>
      ${cardInPocket}
      <circle class="suit" cx="11.5" cy="45" r="4.6" ${part("#fff6fa")}/>
      <rect x="13" y="25" width="22" height="23" rx="7.5" ${part("#d8432a")}/>
      <path d="M17.5 31 h13 v17 h-13 z" ${part("#3f5c8a")}/><path d="M18.5 31 l-2 -5.5 M29.5 31 l2 -5.5" fill="none" stroke="#3f5c8a" stroke-width="2.6" stroke-linecap="round"/>
      <circle cx="19.6" cy="33" r="1" fill="#ffb23e"/><circle cx="28.4" cy="33" r="1" fill="#ffb23e"/>
      <g class="captain"><path d="M12.6 32 q0.6 -7.6 11.4 -7.6 q10.8 0 11.4 7.6 l1.6 18 q-13 3.4 -26 0 z" ${part("#26356e")}/><path d="M24 25 V51" stroke="#e3b341" stroke-width="1.5"/><path d="M12.4 41.6 q11.6 3 23.2 0 v3.4 q-11.6 3 -23.2 0 z" fill="#5b3216"/><rect x="21.4" y="42" width="5.2" height="4.4" rx="0.8" fill="#e3b341"/><path d="M17.6 26.4 q6.4 5 12.8 0 q-1 -3.4 -6.4 -3.4 q-5.4 0 -6.4 3.4 z" ${part("#fffdf8", 0.6)}/></g>
      ${coat}${hisSweater}
      <g class="suit"><path d="M12 33 q0 -9 12 -9 q12 0 12 9 v9 q0 8 -12 8 q-12 0 -12 -8 z" ${part(PINK)}/><ellipse cx="25" cy="38" rx="7.4" ry="9" ${part("#fff0f5", 0.5)}/></g>
      <g class="arm front">${netHeld}${cardHeld}<rect x="30.5" y="11" width="5.5" height="18" rx="2.7" ${part("#d8432a")}/><g class="taper"><path d="M33.2 12 V-9" stroke="#8a5433" stroke-width="1.7" stroke-linecap="round"/><circle class="ember" cx="33.2" cy="-10" r="4.6" fill="#ffb23e" opacity="0.45"/><circle cx="33.2" cy="-10" r="2" fill="#fff4c2"/></g><circle cx="33.2" cy="11" r="3" ${part("#f2c79b")}/>${paw(30.5, 11)}${sleeve(30.5, 11, 18)}</g>
      <g class="flag"><path d="M33.2 14 V-22" stroke="#8a5433" stroke-width="1.8" stroke-linecap="round"/><g class="flying"><rect x="34" y="-22" width="24" height="16" fill="#fffaf0" stroke="#4a2238" stroke-width="0.6"/>${Array.from({ length: 12 }, (_, i) => `<rect x="${34 + (i % 3) * 8 + (Math.floor(i / 3) % 2) * 4}" y="${-22 + Math.floor(i / 3) * 4}" width="4" height="4" fill="#3a2430"/>`).join("")}</g></g>
      <g class="pole">
        <path d="M33.2 13 V-34 M33.2 -33 h12" stroke="#8a5433" stroke-width="1.8" stroke-linecap="round" fill="none"/>
        <path d="M45 -33 v3" stroke="#5b3216" stroke-width="0.8"/>
        <ellipse cx="45" cy="-16" rx="13.5" ry="12.5" ${part("#d8202a", 0.7)}/>
        <path d="M38.5 -28 q-6 12 0 24 M51.5 -28 q6 12 0 24" fill="none" stroke="#9e1220" stroke-width="0.7" opacity="0.6"/>
        <rect x="39" y="-31" width="12" height="3" rx="1" ${part("#ffd35a", 0.5)}/><rect x="39" y="-4.2" width="12" height="3" rx="1" ${part("#ffd35a", 0.5)}/>
        <path d="M45 -1.5 v7 M43.4 -1.3 v6 M46.6 -1.3 v6" stroke="#ffd35a" stroke-width="0.8"/>
        <circle cx="45" cy="-16" r="8.4" fill="#fff4e2" opacity="0.92"/>
        <text class="sign" x="45" y="-12.2" text-anchor="middle" font-size="11"></text>
      </g>
      <g class="crackers">
        <path d="M33.2 12 L50 -7" stroke="#8a5433" stroke-width="1.8" stroke-linecap="round"/>
        <path d="M50 -7 V42" stroke="#5b3216" stroke-width="0.6"/>
        ${Array.from({ length: 12 }, (_, i) => {
          const y = -5 + i * 3.9;
          const x = 50 + (i % 2 ? 1.5 : -1.5);
          const d = ((11 - i) * 0.27).toFixed(2);
          return `<g style="--d:${d}s"><rect class="ck" x="${x - 1.6}" y="${y}" width="3.2" height="3.5" rx="0.7" fill="#d8202a" stroke="#ffd35a" stroke-width="0.45"/><path class="pop" d="M${x} ${y - 4.5} l1.6 4.6 l4.6 1.6 l-4.6 1.6 l-1.6 4.6 l-1.6 -4.6 l-4.6 -1.6 l4.6 -1.6 z" fill="#fff4c2"/></g>`;
        }).join("")}
      </g>
      <g class="rose up">
        <path d="M33.2 10 V-1.5" stroke="#4f9a3d" stroke-width="1.3" stroke-linecap="round"/><path d="M33.2 4.5 q3.4 -3.2 5.6 -1.2 q-3 2.6 -5.6 1.2 z" fill="#4f9a3d"/>
        <circle cx="33.2" cy="-4" r="3.8" ${part("#d81e3c", 0.6)}/><path d="M31.5 -4.4 q1.7 -1.9 3.4 0 q-1 1.8 -2.5 0.6" fill="none" stroke="#9e1230" stroke-width="0.7"/>
        <circle cx="33.2" cy="11" r="3" ${part("#f2c79b")}/>
      </g>
      <g class="rose out">
        <path d="M47 20.5 L55.5 12.5" stroke="#4f9a3d" stroke-width="1.3" stroke-linecap="round"/><path d="M51 16.6 q4.4 0.2 5 3 q-3.8 0.4 -5 -3 z" fill="#4f9a3d"/>
        <circle cx="57.5" cy="10.2" r="4.8" ${part("#d81e3c", 0.6)}/><path d="M55.4 9.7 q2.1 -2.4 4.2 0 q-1.2 2.2 -3.1 0.8" fill="none" stroke="#9e1230" stroke-width="0.8"/>
        <circle cx="47" cy="20.5" r="2.2" ${part("#f2c79b", 0.6)}/>
      </g>
      <g class="camera">
        <path d="M58 24 L50 62 M61 24 V62 M64 24 L72 62" stroke="#8a5433" stroke-width="2" stroke-linecap="round"/>
        <rect x="51" y="9" width="16" height="15" rx="2" ${part("#5b3216")}/><path d="M67 11.5 h5 v10 h-5 z" ${part("#2e2433")}/><rect x="72" y="10" width="4" height="13" rx="1.4" ${part("#ffb23e", 0.6)}/>
        <path d="M61 9 V1" stroke="#8a5433" stroke-width="1.6"/><path d="M55 1 h13 l-1.6 -4.6 h-9.8 z" ${part("#c9c3d4", 0.6)}/>
        <g class="cloth"><path d="M53 7 Q36 1 17 5 Q9 9 11 29 Q24 34 38 28 Q48 27 53 25 Z" ${part("#3a2f44")}/><path d="M22 9 q-5 8 -3 19 M34 7 q3 9 1 20" fill="none" stroke="#5a4d66" stroke-width="1.2" stroke-linecap="round"/></g>
      </g>
      <g class="fiddle">
        <path d="M42 22.4 L55 14.6" stroke="#4a2238" stroke-width="2.2" stroke-linecap="round"/><path d="M54 13.2 l3.4 -0.6 l-0.6 3" fill="none" stroke="#4a2238" stroke-width="1.6" stroke-linecap="round"/>
        <g transform="translate(37 25.4) rotate(-31)"><path d="M-8 0 q0 -5.6 4.6 -5 q2.6 0.4 3.4 1.8 q0.8 -1.2 3 -1.4 q4.2 -0.2 4.2 4.6 q0 4.8 -4.2 4.6 q-2.2 -0.2 -3 -1.4 q-0.8 1.4 -3.4 1.8 q-4.6 0.6 -4.6 -5 z" ${part("#b8622a", 0.7)}/><path d="M-5 0 h16" stroke="#fff1d0" stroke-width="0.7"/><path d="M-0.6 -2.4 v4.8" stroke="#4a2238" stroke-width="0.8"/></g>
        <circle cx="50.5" cy="17.6" r="2.7" ${part("#f2c79b", 0.6)}/>
        <g class="bowing"><path d="M30 38.5 L43.5 9.5" stroke="#5b3216" stroke-width="1.3" stroke-linecap="round"/><path d="M31.4 38.8 L44.6 10.4" stroke="#fff6e8" stroke-width="0.7"/><path d="M16.5 28.5 Q17.5 40 29 37.6" fill="none" stroke="#c23a24" stroke-width="5.2" stroke-linecap="round"/><circle cx="30.4" cy="37.4" r="2.8" ${part("#f2c79b", 0.6)}/></g>
      </g>
      <g class="mower">
        <path d="M36 35 L58 54" stroke="#6a6570" stroke-width="2.2" stroke-linecap="round"/><path d="M33.6 31.6 l5 5.6" stroke="#2e2433" stroke-width="2.8" stroke-linecap="round"/>
        <g class="clippings" fill="#a5dc6c"><path d="M56 57 l-3 -1.6 l1 3 z"/><path d="M55 59 l-3.6 0 l2 2 z"/><path d="M57 56 l-1 -3.4 l-1.6 2.4 z"/></g>
        <path d="M54 58.6 q0 -6 5.6 -6 h15.4 q5 0 5.6 6 z" ${part("#d8432a")}/><rect x="61" y="46.6" width="11" height="6.6" rx="1.6" ${part("#4a4456")}/><path d="M63 46.6 v-2.4 h6.6 v2.4" fill="none" stroke="#2e2433" stroke-width="1.6"/>
        <circle cx="58.4" cy="59" r="3.5" ${part("#2e2433", 0.6)}/><circle cx="76.6" cy="59" r="3.5" ${part("#2e2433", 0.6)}/><circle cx="58.4" cy="59" r="1.2" fill="#c9c3d4"/><circle cx="76.6" cy="59" r="1.2" fill="#c9c3d4"/>
        <path d="M15.6 29.6 Q19 40 34 35.4" fill="none" stroke="#c23a24" stroke-width="5.2" stroke-linecap="round"/><circle cx="35.6" cy="34.8" r="2.8" ${part("#f2c79b", 0.6)}/>
      </g>
      <g class="handful">
        ${[[-4.5, -12, -16], [0.5, -15, 4], [5.5, -11.5, 20]].map(([x, y, a]) => `<path d="M47 20 L${47 + x} ${20 + y}" stroke="#257a38" stroke-width="1.2" stroke-linecap="round"/><g transform="translate(${47 + x} ${20 + y}) rotate(${a}) scale(0.72)" ${part("#3fa34a", 0.8)}>${SHAMROCK}</g>`).join("")}
        <circle cx="47" cy="20.5" r="2.6" ${part("#f2c79b", 0.6)}/>
      </g>
      <g class="poppy-held"><path d="M46.6 28 Q48 18 52.4 11" fill="none" stroke="#3f7a33" stroke-width="1.5" stroke-linecap="round"/><g transform="translate(52.8 9.6)">${POPPY}</g><circle cx="47" cy="20.5" r="2.6" ${part("#f2c79b", 0.6)}/></g>
      <g class="folded-flag"><path d="M14 41.5 L34.5 41.5 L24.2 28.5 z" ${part("#2b3f7e", 0.5)}/><g fill="#fffaf0"><circle cx="24.2" cy="33" r="0.9"/><circle cx="21" cy="37.2" r="0.9"/><circle cx="27.4" cy="37.2" r="0.9"/><circle cx="24.2" cy="38.8" r="0.9"/></g><path d="M13.2 30 Q12.6 41.5 22 41" fill="none" stroke="#c23a24" stroke-width="5.2" stroke-linecap="round"/>${tucked}<circle cx="23.6" cy="41" r="2.7" ${part("#f2c79b", 0.6)}/></g>
      ${lanternHeld}${crate}${hisHands}
      <g class="hat-at-heart">
        <g transform="translate(29 34) rotate(14)"><ellipse rx="8.6" ry="10" ${part("#b97b40")}/><ellipse cx="0.4" cy="-0.4" rx="5.7" ry="6.8" fill="#6b2647"/><ellipse cx="0.7" cy="-0.8" rx="4.9" ry="5.9" ${part("#d19455")}/><path d="M0.6 -4.6 q1.4 3.6 0 7.4" fill="none" stroke="#a9713a" stroke-width="1.1" stroke-linecap="round"/></g>
        <path d="M13.2 30 Q10.6 42 20.6 39.4" fill="none" stroke="#c23a24" stroke-width="5.2" stroke-linecap="round"/><circle cx="22.4" cy="39" r="2.8" ${part("#f2c79b", 0.6)}/>
      </g>
      <g class="scroll">
        <path d="M41.5 21 h11 v15 q-5.5 1.6 -11 0 z" ${part("#fff1d0", 0.6)}/>
        <path d="M43.5 24.5 h7 M43.5 27.5 h7 M43.5 30.5 h5" stroke="#8a5433" stroke-width="0.9" stroke-linecap="round" opacity="0.7"/>
        <rect x="40.5" y="19" width="13" height="3" rx="1.5" ${part("#e9c98f", 0.6)}/><rect x="40.5" y="35" width="13" height="3" rx="1.5" ${part("#e9c98f", 0.6)}/>
        <circle cx="47" cy="20.5" r="2.2" ${part("#f2c79b", 0.6)}/>
      </g>
      ${hisScarf}
      <g class="head">
        <g class="suit"><path d="M18 8 q-7 -15 -3 -23 q3.4 -4 6 0.4 q3.4 9 2.4 21 z M29 7 q0 -14 6 -20 q4.4 -2.6 5.6 2 q0.4 10 -6 20 z" ${part(PINK)}/><path d="M18.8 3 q-3.4 -10 -1.4 -15 q1 -1.6 1.8 0.2 q2 6 1.8 13.4 z M31.8 3 q0.8 -9 4.6 -13.4 q1.6 -1.2 1.8 0.6 q-0.4 7 -4.2 13.4 z" fill="#ffe3ec"/><circle cx="25" cy="16" r="12.6" ${part(PINK)}/></g>
        <circle cx="25" cy="17" r="9.5" ${part("#f2c79b")}/>
        <circle cx="19.5" cy="20" r="1.9" fill="#ff8fa3" opacity="0.55"/><circle cx="31.5" cy="20" r="1.9" fill="#ff8fa3" opacity="0.55"/>
        <g class="eye"><circle cx="23" cy="16.5" r="1.5" fill="${INK}"/><circle cx="29.5" cy="16.5" r="1.5" fill="${INK}"/></g>
        <path class="brow" d="M20.5 13.2 l4 1.6 M32 13.2 l-4 1.6" ${line()}/>
        <path d="M20.5 21.5 q3 -2.4 5.7 0 q2.8 -2.4 5.8 0 q-3 3 -5.8 0.6 q-2.7 2.4 -5.7 -0.6 z" ${part("#8a5433", 0.55)}/>
        <path class="sweat" d="M37 14 q2.4 3.6 0 5 q-2.4 -1.4 0 -5 z" ${part("#9fd8ff", 0.45)}/>
        <g class="hair"><path d="M15.6 15.4 q-1.6 -9.6 9.4 -10 q11.2 0.2 9.4 9.4 q-1 -3.6 -4 -4.4 q-6 1.6 -11.4 0.2 q-2.6 1.4 -3.4 4.8 z" ${part("#8a5433")}/><path d="M20 7.6 q4 -1.8 8.6 -0.6" fill="none" stroke="#b07a4e" stroke-width="1.2" stroke-linecap="round"/></g>
        <g class="strawhat">
          <ellipse cx="25" cy="10" rx="15.5" ry="3.6" ${part("#b97b40")}/>
          <path d="M16 10 q-0.5 -10.5 9 -10.5 q9.5 0 9 10.5 z" ${part("#d19455")}/>
          <path d="M16.2 7.6 q8.8 2.6 17.6 0" fill="none" stroke="#6b2647" stroke-width="2.2"/>
        </g>
        ${peakedCap}${hisHat}
        <g class="tophat">
          <ellipse cx="25" cy="9.6" rx="12" ry="2.8" ${part("#2e2433")}/>
          <path d="M17.6 9.4 l0.8 -17.4 q6.6 -2 13.2 0 l0.8 17.4 q-7.4 2.2 -14.8 0 z" ${part("#2e2433")}/>
          <path d="M17.9 5 q7.1 2 14.2 0 l0.15 3.2 q-7.25 2 -14.5 0 z" fill="#b83a24"/>
        </g>
        <g class="greenhat">
          <path d="M16.4 9.4 q-1 -13.4 8.6 -13.4 q9.6 0 8.6 13.4 z" ${part("#2f9e4a")}/>
          <path d="M16.3 4.8 q8.7 2.2 17.4 0 l0.1 4 q-8.8 2.2 -17.6 0 z" fill="#1d6b34"/>
          <path d="M11.6 7.6 q13.4 4.6 26.8 0 q0.8 4 -13.4 4.4 q-14.2 -0.4 -13.4 -4.4 z" ${part("#2f9e4a")}/>
          <rect x="22" y="4.4" width="6" height="5" rx="0.9" fill="none" stroke="#ffcf3f" stroke-width="1.6"/>
        </g>
        <g class="tricorn"><g ${part("#f4f1ea", 0.6)}><path d="M15.4 17 q-1.8 -10 9.6 -10.4 q11.4 0.4 9.6 10.4 q-2.4 -5.2 -9.6 -5.4 q-7.2 0.2 -9.6 5.4 z"/><circle cx="14.6" cy="17.4" r="2.7"/><circle cx="14.8" cy="22" r="2.5"/><circle cx="35.4" cy="17.4" r="2.7"/><circle cx="35.2" cy="22" r="2.5"/></g><path d="M8.6 6.6 Q25 16.4 41.4 6.6 Q40 -1.6 32.4 -1.4 Q25 -8.6 17.6 -1.4 Q10 -1.6 8.6 6.6 Z" ${part("#2e2433")}/><path d="M8.6 6.6 Q25 16.4 41.4 6.6" fill="none" stroke="#e3b341" stroke-width="1.7" stroke-linecap="round"/><circle cx="15.4" cy="4.4" r="2.4" ${part("#c8102e", 0.5)}/></g>
        <g class="captain"><path d="M15.4 14 q-1.2 -4.6 1 -7 h17.2 q2.2 2.4 1 7 q-1.4 -3.4 -3.4 -4 h-12.4 q-2 0.6 -3.4 4 z" ${part("#6b3f22", 0.5)}/><path d="M8.4 8.4 Q25 15.6 41.6 8.4 Q40.6 3 34 3.6 Q34 -5 25 -5 Q16 -5 16 3.6 Q9.4 3 8.4 8.4 Z" ${part("#26356e")}/><path d="M8.4 8.4 Q25 15.6 41.6 8.4" fill="none" stroke="#e3b341" stroke-width="1.8" stroke-linecap="round"/><path d="M17 4.4 Q8 -3 2 -1.6 Q3 -8 13 -5.4 Q18 -3.6 19 3 Z" ${part("#fffdf8", 0.6)}/><path d="M18 3.4 Q11 -3.4 4 -3" fill="none" stroke="#cfc6d8" stroke-width="0.9"/></g>
        <g class="spyglass"><path d="M29.4 17.4 L40.4 14.8" stroke="#8a5433" stroke-width="4" stroke-linecap="round"/><path d="M39.6 15 L49.4 12.6" stroke="#e3b341" stroke-width="5"/><path d="M48.6 12.8 L59 10.2" stroke="#8a5433" stroke-width="6.2"/><path d="M58.4 6.9 L60 13.2" stroke="#e3b341" stroke-width="1.8"/><path d="M33.6 30 Q43.4 27.4 41.4 18" fill="none" stroke="#c23a24" stroke-width="5" stroke-linecap="round"/><circle cx="41.2" cy="16.4" r="2.9" ${part("#f2c79b", 0.6)}/></g>
        <g class="hushers"><path d="M14.6 14 Q14 3.4 25 3.4 Q36 3.4 35.4 14" fill="none" stroke="#3a3346" stroke-width="2.6" stroke-linecap="round"/><ellipse cx="14.6" cy="16.5" rx="3.8" ry="5.4" ${part("#ffb23e")}/><ellipse cx="35.4" cy="16.5" rx="3.8" ry="5.4" ${part("#ffb23e")}/></g>
        <g class="horn">
          <g class="rolled"><path d="M32.5 22.4 q4.5 -0.6 4.5 2.6 a2.3 2.3 0 1 1 -3.2 -2.1" fill="none" stroke="#ffd35a" stroke-width="2.4" stroke-linecap="round"/></g>
          <g class="blown"><path d="M32.5 22.4 h13" stroke="#ffd35a" stroke-width="2.6" stroke-linecap="round"/><path d="M36 22.4 h2.2 M41 22.4 h2.2" stroke="#e2522f" stroke-width="2.6"/><path d="M45.5 22.4 l3 -2.6 M45.5 22.4 h3.6 M45.5 22.4 l3 2.6" stroke="#e2522f" stroke-width="1" stroke-linecap="round"/></g>
          <path d="M29.5 22.4 l3.6 -1.5 v3 z" ${part("#4f9a3d", 0.5)}/>
        </g>
        ${salutes}
      </g>
      ${bedsheet}${netOver}
    </g>
  </svg>`;
  return shaded(Object.entries(swap).reduce((svg, [from, to]) => svg.replaceAll(from, to), drawn));
}

const rand = (a, b) => a + Math.random() * (b - a);
const pick = (list) => list[Math.floor(Math.random() * list.length)];
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));

// States in which an animal is up on its hind legs.
const UPRIGHT = ["folded", "nodding", "tongs", "singed", "serve", "hammer", "slap"];
const AT_WORK = [...UPRIGHT, "posted", "munch", "aim", "spit", "stamp", "spy", "aye", "cower", "salute", "march", "posting", "kneel", "sing"]; // … and all in which it is where its job is

const GRAVITY = 1500; // px/s²
const MAX_ANIMALS = 40; // the page stays smooth, and there is room to walk
const YOUNG = 0.55; // how big a newborn is next to a grown one
const GROW_SECONDS = 45;
const SCARE = 460; // px: how near the rancher has to be for an animal to bolt
const RANCHER = { w: 48, h: 64, scale: 1.12, speed: 175 };
const W = 64;
const H = 56;

// layer: an element covering the page that the animals are put in.
// groundY(x): the y of the field's surface at x.
// grounds: instead of groundY, several fields one behind the other, furthest
//   first: [{ y(x), scale }]. Animals on a further one are drawn smaller.
// feel: what the weather is like for them, see feelOf() in lib/weather.js.
// near: how big an animal is up on the page's boxes and in your hand.
// count: how many animals to keep around. still: no movement at all.
//
// Things standing on a field (a fence, a tree) can be put in the same layer
// to have that field's animals walk behind them: animals are at z-index
// 2 × field + 1, so such things go at 2 × field + 2.
export function startAnimals({ layer, groundY, grounds, near = 1, count = 6, still = false, sleepy = () => false, feel = () => ({}), pest = () => null }) {
  const planes = grounds?.length ? grounds : [{ y: groundY, scale: 1 }];
  const FRONT = planes.length - 1;
  const zOf = (plane) => 2 * plane + 1;
  const TOP = 2 * planes.length + 2; // above everything that stands on a field
  const gy = (a) => planes[a.plane].y(a.x); // the ground under an animal, on its own field
  // Mostly the nearest field, some on the ones behind.
  const anyPlane = () => (Math.random() < 0.45 ? FRONT : Math.floor(Math.random() * planes.length));
  // The first field below a point: where something let go of there comes down.
  const planeBelow = (x, y) => {
    const i = planes.findIndex((p) => p.y(x) >= y);
    return i < 0 ? FRONT : i;
  };
  const animals = [];
  let pointer = { x: innerWidth / 2, y: innerHeight / 2 };
  let running = true;
  let last = performance.now();
  let frame = 0;
  let ids = 0;

  const perches = () =>
    [...document.querySelectorAll("html:not(.zen) [data-perch]")] // in Zen mode there is nothing up there
      .map((el) => ({ el, box: el.getBoundingClientRect() }))
      .filter((p) => p.box.width > 40 && p.box.height > 0);

  function setState(a, state, seconds) {
    if (UPRIGHT.includes(state) !== !!a.upright) stand(a, !a.upright);
    a.state = state;
    a.el.dataset.state = state;
    a.until = seconds ? a.clock + seconds : Infinity;
  }

  // Up on its hind legs, or down again: it is drawn anew.
  function stand(a, up) {
    a.upright = up;
    const next = document.createElement("div");
    next.innerHTML = draw(a.kind, a.skin, { upright: up });
    a.el.querySelector("svg").replaceWith(next.firstChild);
  }

  function face(a, dir) {
    a.dir = dir;
    a.el.dataset.dir = dir > 0 ? "right" : "left";
  }

  let quiet = false; // Memorial Day: nobody shouts, or jumps about
  // aloud: even then.
  function say(a, text, aloud = false) {
    if (quiet && !aloud) return;
    a.bubble.textContent = text;
    a.bubble.classList.toggle("slow", text.length > 16); // time to read it
    a.bubble.classList.remove("show");
    void a.bubble.offsetWidth;
    a.bubble.classList.add("show");
  }

  function spawn(kind, { x, y, onGround = false, skin, young = false, grown, plane } = {}) {
    grown ??= young ? YOUNG : 1;
    plane ??= anyPlane();
    kind ||= pick(SPECIES_NAMES);
    skin ||= pick(skins(kind));
    const species = SPECIES[kind];
    const el = document.createElement("div");
    el.className = `animal ${kind}`;
    el.dataset.skin = skin;
    el.innerHTML = draw(kind, skin);
    const bubble = document.createElement("span");
    bubble.className = "says";
    el.append(bubble);
    const a = {
      id: ++ids,
      kind,
      skin,
      species,
      grown, // 1 = full size
      plane, // which field it is on, or will come down on
      depth: planes[plane].scale, // how small the distance makes it
      scale: species.scale * grown * planes[plane].scale,
      lastTap: 0,
      el,
      bubble,
      x: x ?? rand(40, innerWidth - 40),
      y: y ?? -rand(20, 300),
      vx: 0,
      vy: 0,
      dir: 1,
      perch: null,
      onGround: false,
      clock: 0,
      until: Infinity,
      landed: 0,
      state: "fall",
    };
    el.style.setProperty("--scale", a.scale.toFixed(3));
    face(a, Math.random() < 0.5 ? 1 : -1);
    if (onGround) {
      a.y = gy(a);
      a.onGround = true;
      setState(a, still ? pick(["stand", "graze"]) : "walk", rand(2, 6));
    } else {
      setState(a, "fall");
    }
    el.addEventListener("pointerdown", (e) => grab(a, e));
    layer.append(el);
    animals.push(a);
    place(a);
    return a;
  }

  function remove(a) {
    if (a.slot) a.slot.who = null;
    if (a.sweet?.sweet === a) a.sweet.sweet = null;
    a.errand?.lost?.();
    a.errand = null;
    const job = a.job;
    a.job = null;
    job?.lost?.(a);
    a.el.remove();
    animals.splice(animals.indexOf(a), 1);
  }

  function place(a) {
    const s = a.scale;
    a.el.style.transform = `translate(${a.x - (W * s) / 2}px, ${a.y - H * s}px)`;
  }

  // ---- being picked up -------------------------------------------------------

  function grab(a, e) {
    if (still) return tapped?.(a);
    e.preventDefault();
    if (a.job?.steer) {
      const { lost } = a.job;
      a.job = null;
      a.aloft = false;
      lost?.(a);
    }
    a.el.setPointerCapture(e.pointerId);
    a.perch = null;
    a.onGround = false;
    setState(a, "held");
    const s = a.scale;
    const down = { x: e.clientX, y: e.clientY, t: performance.now() };
    let moved = 0;
    const grip = { dx: a.x - e.clientX, dy: a.y - e.clientY };
    let track = { x: e.clientX, y: e.clientY, t: performance.now(), vx: 0, vy: 0 };
    const move = (ev) => {
      const now = performance.now();
      const dt = Math.max(1, now - track.t) / 1000;
      track = { x: ev.clientX, y: ev.clientY, t: now, vx: (ev.clientX - track.x) / dt, vy: (ev.clientY - track.y) / dt };
      moved = Math.max(moved, Math.hypot(ev.clientX - down.x, ev.clientY - down.y));
      a.x = clamp(ev.clientX + grip.dx, (W * s) / 2, innerWidth - (W * s) / 2);
      a.y = ev.clientY + grip.dy;
      place(a);
    };
    const drop = () => {
      a.el.removeEventListener("pointermove", move);
      a.el.removeEventListener("pointerup", drop);
      a.el.removeEventListener("pointercancel", drop);
      a.vx = clamp(track.vx * 0.6, -700, 700);
      a.vy = clamp(track.vy * 0.6, -900, 900);
      a.plane = planeBelow(a.x, a.y - 2); // it comes down on the field under where you let go
      setState(a, "fall");
      // A quick press without dragging is a click; two of them make a young one.
      const now = performance.now();
      if (moved > 6 || now - down.t > 350) return (a.lastTap = 0);
      a.vx = 0;
      a.vy = 0;
      if (now - a.lastTap < 500) {
        a.lastTap = 0;
        breed(a);
      } else {
        a.lastTap = now;
        if (tapped) setTimeout(() => a.lastTap === now && a.state !== "held" && animals.includes(a) && tapped?.(a), 520); // not the first of two
      }
    };
    a.el.addEventListener("pointermove", move);
    a.el.addEventListener("pointerup", drop);
    a.el.addEventListener("pointercancel", drop);
  }

  // A young one of the same kind hops out beside its parent, in a skin of its
  // own, and grows up over the next while.
  function breed(a) {
    if (animals.length >= MAX_ANIMALS) {
      say(a, "no room!", true);
      return null;
    }
    say(a, "♥", true);
    const young = spawn(a.kind, { x: clamp(a.x - a.dir * 14, 30, innerWidth - 30), y: a.y - 4, young: true, plane: a.perch ? FRONT : a.plane });
    young.vy = -rand(240, 340);
    young.vx = -a.dir * rand(30, 90);
    return young;
  }

  // ---- behaviour -------------------------------------------------------------

  function land(a, perch) {
    a.through = false;
    a.perch = perch;
    a.onGround = !perch;
    a.vx = 0;
    a.vy = 0;
    a.landed = a.clock;
    setState(a, "land", 0.28);
  }

  // Now and then an animal does something about the weather.
  function minds(a) {
    const { cold, hot, wet, snowy } = feel();
    const doings = [cold && "shiver", (wet || snowy) && "shake", hot && "swelter"].filter(Boolean);
    if (!doings.length || Math.random() > 0.17) return false;
    const doing = pick(doings);
    let [seconds, word] = { shiver: [rand(1.4, 2.6), "brrr"], shake: [0.95, ""], swelter: [rand(3, 5.5), "phew"] }[doing];
    if (isDad(a)) word = doing === "shake" ? (snowy ? "roads'll be bad" : "we needed this.") : "who touched the thermostat?";
    setState(a, doing, seconds);
    if (word && Math.random() < (isDad(a) ? 0.75 : 0.4)) say(a, word);
    return true;
  }

  // Thunder: most of them jump, those asleep too. A firework far off makes
  // fewer of them jump: `share` is how many, about.
  function startle(share = 0.7) {
    if (still || hush != null) return;
    for (const a of animals) {
      if (["fall", "held", "flee", "creep", "leave", "lifted", "stare", "charge", "roll"].includes(a.state) || a.creepTo != null || a.job || Math.random() >= share) continue;
      a.perch = null;
      a.onGround = false;
      a.vx = 0;
      a.vy = -rand(170, 270);
      setState(a, "fall");
      say(a, "!");
    }
  }

  // Everyone standing stops and looks up at the sky for a while.
  function lookUp(seconds) {
    for (const a of animals) {
      if (!["walk", "graze", "nap", "look", "stand"].includes(a.state)) continue;
      setState(a, "look", seconds);
      a.skyward = a.clock + seconds;
    }
  }

  // ---- gathering round a spot --------------------------------------------------

  // { x, slots: [{ plane, x, who }] } while they are called to gather at x.
  let gathering = null;

  // In a ring round x: on the nearest field either side of it, and on the
  // field behind, just behind it. `clear`: stretches of the nearest field to
  // leave free, [[from, to]] (where the rancher will stand, a sign).
  // `centre`: an animal to stand at x itself. `up`: they look up, not at it.
  function gather(x, { clear = [], centre = null, up = false } = {}) {
    if (still) return;
    const slots = [];
    const near = planes[FRONT].scale;
    for (const d of [58, 104, 150, 196, 242]) for (const side of [1, -1]) slots.push({ plane: FRONT, x: x + side * d * near });
    if (FRONT > 0) {
      const behind = planes[FRONT - 1].scale;
      for (const d of [0, 46, 92, 138, 184]) for (const side of d ? [1, -1] : [1]) slots.push({ plane: FRONT - 1, x: x + side * d * behind });
    }
    gathering = {
      x,
      up,
      centre,
      slots: slots.filter((s) => s.x > 30 && s.x < innerWidth - 30 && (s.plane !== FRONT || clear.every(([from, to]) => s.x + 30 * near < from || s.x - 30 * near > to))),
    };
    if (centre) gathering.slots.push({ plane: FRONT, x, centre: true });
    for (const a of animals) if (["walk", "graze", "nap", "look", "stand", "shiver", "shake", "swelter", "nuzzle", "pair", "seek", "sneak", "pinch"].includes(a.state)) decide(a);
  }

  // A procession: the places are in a line behind the rancher on the nearest
  // field and go along with him, one just ahead of him for the year's animal.
  function startProcession(r) {
    const gap = 62 * planes[FRONT].scale;
    const slots = [{ plane: FRONT, honour: true, get x() { return r.x + 40 * r.depth; } }];
    for (let i = 1; i <= MAX_ANIMALS; i++) slots.push({ plane: FRONT, get x() { return r.x - i * gap; } });
    gathering = { x: null, moving: true, way: 1, slots, honour: r.honour || [] };
    for (const a of animals) if (["walk", "graze", "nap", "look", "stand", "shiver", "shake", "swelter", "creep", "nuzzle", "pair", "seek", "sneak", "pinch"].includes(a.state)) decide(a);
  }

  // St. Patrick's Day: a row across the nearest field with its middle at x
  // (those there is no room for, in one on the field behind), all facing the
  // same way, to dance when the music starts. Returns where the rancher can
  // stand, before the first of them.
  // `way`: which way they face, 1 for right.
  function lineUp(x, way = 1) {
    if (still) return null;
    const many = Math.min(MAX_ANIMALS, animals.length + coming.length); // with those still to drop in
    const slots = [];
    let left = many;
    let spot = x;
    for (const plane of FRONT ? [FRONT, FRONT - 1] : [FRONT]) {
      const gap = 74 * planes[plane].scale;
      const here = Math.min(left, Math.max(1, Math.floor((innerWidth - 230) / gap)));
      const row = Array.from({ length: here }, (_, i) => x + (i - (here - 1) / 2) * gap);
      if (plane === FRONT) spot = Math.max(44, row[0] - 78 * planes[plane].scale);
      slots.push(...row.sort((p, q) => Math.abs(p - x) - Math.abs(q - x)).map((at) => ({ plane, x: at })));
      left -= here;
      if (left <= 0) break;
    }
    gathering = { x, line: true, dancing: null, slots, way };
    for (const a of animals) if (["walk", "graze", "nap", "look", "stand", "shiver", "shake", "swelter", "creep", "sneak", "pinch"].includes(a.state)) (a.creepTo = null), decide(a);
    return spot;
  }
  const STEP_MS = 640; // one round of the steps
  const TURN_MS = STEP_MS * 8; // then they all turn
  function dance(a) {
    a.el.style.setProperty("--steps", `-${((performance.now() - gathering.dancing) % STEP_MS).toFixed(0)}ms`); // in time with the rest
    setState(a, "dance");
  }

  // Easter: a row on the furthest field from x rightwards, an egg each, for
  // the race. `most`: how many. Returns how many places there are.
  function startLine(x, most = 8) {
    if (still) return 0;
    const gap = 74 * planes[0].scale;
    const many = Math.min(most, animals.length + coming.length, Math.max(1, Math.floor((innerWidth * 0.72 - x) / gap)));
    gathering = { x, line: true, race: true, dancing: null, slots: Array.from({ length: many }, (_, i) => ({ plane: 0, x: x + i * gap })) };
    for (const a of animals) if (["walk", "graze", "nap", "look", "stand", "shiver", "shake", "swelter", "creep", "sneak", "pinch"].includes(a.state)) (a.creepTo = null), decide(a);
    return many;
  }
  // They're off: down over the fields to the nearest one, eggs before them.
  // `kind`: which kind wins. Returns those racing, the winner first, or null.
  function roll(kind) {
    if (!gathering?.race || rancher?.state !== "marks") return null;
    const racing = animals.filter((a) => a.slot && a.state === "watch");
    if (!racing.length) return null;
    const first = racing.find((a) => a.kind === kind) || racing[0];
    const across = Math.min(innerWidth * 0.3, innerWidth - 50 - Math.max(...racing.map((a) => a.x)));
    for (const a of racing) {
      a.race = { t: 0, from: a.x, across: across + rand(-16, 16), seconds: a === first ? 9 : rand(9.7, 12.5), beat: rand(0, 6.28), first: a === first };
      a.race.across = Math.min(a.race.across, innerWidth - 44 - a.x);
      a.el.classList.remove("champ");
      face(a, 1);
      setState(a, "roll");
      if (Math.random() < 0.4) say(a, pick(["!", "hup!", `${sound(a)}!`]));
    }
    rancherState("flag");
    rancherSay("roll!");
    return [first, ...racing.filter((a) => a !== first)];
  }
  function stepRoll(a, dt) {
    const r = a.race;
    r.t = Math.min(1, r.t + dt / r.seconds);
    // Now one is ahead, now another.
    const on = clamp(r.t + 0.075 * Math.sin(r.t * 9 + r.beat) * Math.sin(Math.PI * r.t), 0, 1);
    a.x = r.from + r.across * on;
    const [top, low] = [planes[0].y(a.x), planes[FRONT].y(a.x)];
    a.y = top + (low - top) * on;
    a.rolled = planes[0].scale + (planes[FRONT].scale - planes[0].scale) * on; // nearer, so bigger
    a.plane = 0;
    while (a.plane < FRONT && a.y >= planes[a.plane + 1].y(a.x)) a.plane++;
    if (r.t < 1) return;
    a.plane = FRONT;
    a.race = null;
    a.slot = null;
    a.landed = a.clock;
    if (r.first) {
      a.el.classList.add("champ");
      hop(a, 340);
      say(a, "I won!");
      if (rancher?.state === "flag") rancherSay(`the ${a.kind} wins!`);
    } else setState(a, "look", rand(2, 3.5));
    if (!animals.some((x) => x.state === "roll")) {
      disperse();
      setTimeout(() => cheer(["yay!", "hooray!", "♪"]), 500);
      if (rancher?.state === "flag") rancherState("flag", 2.5);
    }
  }

  // Someone near x looks over at it for so many seconds. Returns who.
  function glance(x, seconds) {
    const near = animals.filter((a) => !a.perch && ["walk", "graze", "look", "stand"].includes(a.state) && Math.abs(a.x - x) > 50).sort((a, b) => Math.abs(a.x - x) - Math.abs(b.x - x))[0];
    if (!near || Math.abs(near.x - x) > 520) return null;
    face(near, Math.sign(x - near.x));
    setState(near, "look", seconds);
    near.eyeing = near.clock + seconds;
    say(near, "?");
    return near;
  }
  // `a` stops and looks at what is at x for so many seconds, if it can.
  function attendTo(a, x, seconds) {
    if (!["walk", "graze", "look", "stand", "nap"].includes(a.state) || still) return false;
    face(a, Math.sign(x - a.x) || a.dir);
    setState(a, "look", seconds);
    a.eyeing = a.clock + seconds;
    return true;
  }

  // The nearest free place: on its own field if there is one, else any.
  function claim(a) {
    if (gathering.line) {
      const slot = gathering.slots.find((s) => !s.who); // from the middle out
      if (slot) slot.who = a;
      return slot || null;
    }
    if (gathering.moving) {
      // The year's animal goes in front; the rest in the order they come.
      const first = gathering.honour.includes(a.kind) && gathering.slots.find((s) => s.honour && !s.who);
      const slot = first || gathering.slots.find((s) => !s.honour && !s.who);
      if (slot) slot.who = a;
      return slot || null;
    }
    const free = gathering.slots.filter((s) => !s.who && !!s.centre === (a === gathering.centre));
    const mine = free.filter((s) => s.plane === (a.perch ? FRONT : Math.max(a.plane, FRONT - 1)));
    const slot = (mine.length ? mine : free)[0];
    if (slot) slot.who = a;
    return slot || null;
  }

  // Over to its place, then watch. True if it is gathering.
  function gatherTo(a) {
    if (!gathering || hunting()) return false;
    if (!a.slot || a.slot.who !== a) a.slot = claim(a);
    const slot = a.slot;
    if (!slot) return false;
    if (a.perch || a.plane !== slot.plane) {
      // Down off the box, or over to the next field towards its place.
      const to = a.perch ? slot.plane : a.plane + Math.sign(slot.plane - a.plane);
      const rise = a.perch ? 0 : gy(a) - planes[to].y(a.x);
      a.perch = null;
      a.plane = to;
      a.vy = rise > 0 ? -Math.sqrt(2 * GRAVITY * (rise + 26)) : -rand(160, 240);
      a.vx = (Math.sign(slot.x - a.x) || a.dir) * Math.max(a.species.speed * 2, 40) * a.depth;
      a.onGround = false;
      a.through = true; // past the page's boxes, down to the field
      setState(a, "fall");
      return true;
    }
    const dx = slot.x - a.x;
    if (Math.abs(dx) > 3) {
      face(a, Math.sign(dx));
      setState(a, "hurry", 30);
      return true;
    }
    if (gathering.moving) {
      face(a, gathering.way);
      setState(a, "hurry", 30);
      return true;
    }
    if (gathering.line) {
      face(a, gathering.way ?? 1);
      if (gathering.dancing) dance(a);
      else setState(a, "watch", rand(5, 9));
      return true;
    }
    face(a, Math.sign(gathering.x - a.x) || a.dir);
    setState(a, "watch", rand(5, 9));
    return true;
  }

  // What they make of what they saw: "cheer" (they jump for joy) or "droop".
  function react(mood) {
    if (still) return;
    for (const a of animals) {
      if (!a.slot || !["watch", "hurry"].includes(a.state)) continue;
      if (mood === "cheer") {
        a.vx = 0;
        a.vy = -rand(220, 320);
        a.onGround = false;
        setTimeout(() => a.state === "fall" && Math.random() < 0.55 && say(a, pick(["yay!", "♪", `${sound(a)}!`])), rand(0, 300));
        setState(a, "fall");
      } else {
        setState(a, "droop", rand(3.5, 5));
        if (Math.random() < 0.45) say(a, pick(["aww", "…", "brrr"]));
      }
    }
  }

  // Let them go about their day again.
  function disperse() {
    if (!gathering) return;
    gathering = null;
    for (const a of animals) {
      a.slot = null;
      a.landed = a.clock; // a while yet before it wanders off
      if (["watch", "hurry", "droop", "dance", "bow"].includes(a.state) || (a.state === "roll" && !a.race)) setState(a, "walk", rand(1, 4));
    }
  }

  // ---- Valentine's Day --------------------------------------------------------

  let love = false;
  const met = new Map(); // "id-id" → when that pair may nuzzle again (ms)
  const pairOf = (a, b) => (a.id < b.id ? `${a.id}-${b.id}` : `${b.id}-${a.id}`);
  const PAIR_WAIT = 120_000; // the same two, again
  const OWN_WAIT = 20_000; // the same one, with anybody

  // A heart that floats up from (x, y) and fades; `big` for sweethearts.
  // held: one that stays where it is (with nothing moving).
  function heart(x, y, { big = false, held = false } = {}) {
    const el = document.createElement("div");
    el.className = `love${big ? " big" : ""}${held ? " held" : ""}`;
    el.innerHTML = `<svg viewBox="0 0 20 18" aria-hidden="true"><path d="M10 17.2 C2.6 12.2 0 8.6 0 5.2 C0 2.2 2.4 0 5.2 0 C7.3 0 8.9 1.2 10 3 C11.1 1.2 12.7 0 14.8 0 C17.6 0 20 2.2 20 5.2 C20 8.6 17.4 12.2 10 17.2 Z"/><path d="M4.2 4.4 q1 -1.8 3 -1.6" fill="none" stroke="#fff" stroke-width="1.3" stroke-linecap="round" opacity="0.6"/></svg>`;
    el.style.left = `${x.toFixed(0)}px`;
    el.style.top = `${y.toFixed(0)}px`;
    el.style.zIndex = TOP + 1;
    layer.append(el);
    if (!held) setTimeout(() => el.remove(), 2600);
    return el;
  }
  // Over the middle of the two, a little above their heads.
  const between = (a, b) => [(a.x + b.x) / 2, Math.min(a.y - 46 * a.scale, b.y - 46 * b.scale)];

  // Both on the same box, or both on the same field.
  const together = (a, b) => (a.perch ? a.perch === b.perch : !b.perch && a.onGround && b.onGround && a.plane === b.plane);

  // Nose to nose: they face each other, close in, lean in, and a heart goes up.
  function nuzzle(a, b, sweet) {
    const way = Math.sign(b.x - a.x) || 1;
    const gap = 28 * (a.scale + b.scale); // cheek to cheek
    const mid = clamp((a.x + b.x) / 2, gap, innerWidth - gap);
    const now = performance.now();
    for (const [x, dir, to] of [[a, way, mid - (way * gap) / 2], [b, -way, mid + (way * gap) / 2]]) {
      face(x, dir);
      x.nuzzleTo = to;
      x.loveAt = now + OWN_WAIT;
      setState(x, "nuzzle", sweet ? 2.8 : 2.2);
    }
    a.with = b;
    b.with = a;
    met.set(pairOf(a, b), now + PAIR_WAIT);
    setTimeout(() => {
      if (a.state !== "nuzzle" || b.state !== "nuzzle") return;
      const [x, y] = between(a, b);
      heart(x, y, { big: sweet });
    }, 450);
  }

  // Done nuzzling: sweethearts on a field go off together; the rest turn
  // and go on their way.
  function afterNuzzle(a) {
    const b = a.with;
    a.with = null;
    const both = b?.with === a && b.state === "nuzzle";
    if (both && love && a.sweet === b && !a.perch && !b.perch) {
      const way = (a.x + b.x) / 2 < innerWidth / 2 ? 1 : -1; // the way there is more room
      const [lead, follow] = (b.x - a.x) * way > 0 ? [b, a] : [a, b];
      const seconds = rand(7, 11);
      for (const x of [lead, follow]) {
        face(x, way);
        setState(x, "pair", seconds);
      }
      lead.with = follow;
      follow.with = lead;
      lead.leads = true;
      follow.leads = false;
      lead.nextHeart = lead.clock + rand(2, 3.5);
      return;
    }
    if (both) {
      b.with = null;
      face(b, -b.dir);
      setState(b, "walk", rand(2, 5));
    }
    face(a, -a.dir);
    setState(a, "walk", rand(2, 5));
  }

  function endPair(a) {
    for (const x of [a, a.with]) {
      if (!x || x.state !== "pair") continue;
      x.with = null;
      x.landed = x.clock;
      setState(x, "walk", rand(2, 5));
    }
  }

  // Two meet when one walks up to the other (and neither is walking away).
  function meetings() {
    if (!love || still || gathering || hunting()) return;
    const now = performance.now();
    const free = animals.filter((a) => (a.loveAt ?? 0) <= now && a.grown >= 1 && ["walk", "seek", "look", "graze"].includes(a.state));
    for (let i = 0; i < free.length; i++) {
      for (let j = i + 1; j < free.length; j++) {
        const [a, b] = [free[i], free[j]];
        if (a.state === "nuzzle" || b.state === "nuzzle" || !together(a, b)) continue;
        const dx = b.x - a.x;
        if (Math.abs(dx) > 31 * (a.scale + b.scale)) continue;
        const way = Math.sign(dx) || 1;
        const going = (x) => x.state === "walk" || x.state === "seek";
        const towards = (x, dir) => !going(x) || x.dir === dir;
        if (!((going(a) && a.dir === way) || (going(b) && b.dir === -way)) || !towards(a, way) || !towards(b, -way)) continue;
        const sweet = a.sweet === b;
        if (!sweet && (met.get(pairOf(a, b)) ?? 0) > now) continue;
        // Not every time: now and then they just pass.
        if (!sweet && Math.random() > 0.7) {
          met.set(pairOf(a, b), now + 30_000);
          continue;
        }
        nuzzle(a, b, sweet);
      }
    }
  }

  // About one pair of sweethearts for every four grown animals.
  function matchmake() {
    for (const a of animals) if (a.sweet && !animals.includes(a.sweet)) a.sweet = null;
    const grown = animals.filter((a) => a.grown >= 1 && !["flee", "leave", "creep"].includes(a.state));
    let pairs = grown.filter((a) => a.sweet).length / 2;
    const single = grown.filter((a) => !a.sweet).sort(() => Math.random() - 0.5);
    while (pairs < Math.round(grown.length / 4) && single.length >= 2) {
      const a = single.pop();
      const b = single.pop();
      a.sweet = b;
      b.sweet = a;
      pairs++;
    }
  }

  // A sweetheart goes looking for the other: true if it set off.
  function seek(a) {
    const b = a.sweet;
    if (!love || !b || !animals.includes(b) || a.perch || !a.onGround || b.perch || !b.onGround || hunting()) return false;
    if ((a.loveAt ?? 0) > performance.now() || ["fall", "held", "flee", "leave", "nuzzle", "pair", "hurry", "watch", "creep"].includes(b.state)) return false;
    if (b.plane !== a.plane) {
      // Over to the next field towards it.
      const to = a.plane + Math.sign(b.plane - a.plane);
      const rise = gy(a) - planes[to].y(a.x);
      a.plane = to;
      a.vy = rise > 0 ? -Math.sqrt(2 * GRAVITY * (rise + 26)) : -rand(220, 300);
      a.vx = (Math.sign(b.x - a.x) || a.dir) * a.species.speed * a.depth;
      a.onGround = false;
      setState(a, "fall");
      return true;
    }
    if (Math.abs(b.x - a.x) < 31 * (a.scale + b.scale)) return false;
    setState(a, "seek", 14);
    return true;
  }

  // Valentine's Day, or not.
  function setLove(on) {
    if (on === love) return;
    love = on;
    if (!on) {
      for (const a of animals) {
        a.sweet = a.with = null;
        if (["nuzzle", "pair", "seek"].includes(a.state)) setState(a, "walk", rand(1, 3));
      }
      layer.querySelectorAll(".love").forEach((el) => el.remove());
    } else matchmake();
    posePairs();
  }

  // With nothing moving, two pairs stand face to face under a heart.
  function posePairs() {
    if (!still) return;
    layer.querySelectorAll(".love.held").forEach((el) => el.remove());
    if (!love) {
      for (const a of animals) if (a.state === "nuzzle") setState(a, "stand");
      return;
    }
    const by = [...animals].sort((p, q) => p.x - q.x);
    for (const [a, b] of [[by[0], by[1]], [by.at(-2), by.at(-1)]]) {
      if (!a || !b || a === b) continue;
      b.plane = a.plane;
      const scale = (x) => x.species.scale * x.grown * planes[a.plane].scale;
      const gap = 28 * (scale(a) + scale(b));
      const mid = clamp((a.x + b.x) / 2, gap + 20, innerWidth - gap - 20);
      a.x = mid - gap / 2;
      b.x = mid + gap / 2;
      face(a, 1);
      face(b, -1);
      setState(a, "nuzzle");
      setState(b, "nuzzle");
      const y = Math.min(gy(a) - 46 * scale(a), gy(b) - 46 * scale(b));
      heart(mid, y, { big: true, held: true });
    }
  }

  // ---- St. Patrick's Day --------------------------------------------------------

  let lucky = null; // "morning", while one has forgotten to wear green, or "afternoon"
  let odd = null; // the one who forgot
  let oddLost = 0; // since when it is nowhere to be seen (ms)

  // part: "morning", "afternoon" or null for any other day. Called every so often.
  function setLucky(part) {
    const was = lucky;
    lucky = part;
    if (!part) {
      if (was) for (const a of animals) a.el.classList.remove("forgot", "topper");
      odd = null;
      return;
    }
    if (!odd || !animals.includes(odd)) {
      // It ran off and is back, or it is gone for good and it is another's turn.
      const back = odd && animals.find((a) => a.kind === odd.kind && a.skin === odd.skin);
      if (back) odd = back;
      else if (!odd || performance.now() - (oddLost ||= performance.now()) > 30_000) odd = animals.find((a) => a.grown >= 1 && !["flee", "leave", "creep", "held"].includes(a.state)) || null;
      if (odd && animals.includes(odd)) oddLost = 0;
    }
    for (const a of animals) {
      a.el.classList.toggle("forgot", a === odd && part === "morning" && !still);
      a.el.classList.toggle("topper", a === odd && (part === "afternoon" || still));
    }
    // Noon: it shows off its hat.
    if (was === "morning" && part === "afternoon" && !still && animals.includes(odd) && !["held", "flee", "fall"].includes(odd.state)) {
      hop(odd, 300);
      say(odd, "ta-da!");
      for (const a of animals) {
        if (a === odd || !["walk", "graze", "nap", "look", "sneak", "pinch"].includes(a.state)) continue;
        face(a, Math.sign(odd.x - a.x) || a.dir);
        setState(a, "look", rand(2.5, 4));
        if (Math.random() < 0.6) setTimeout(() => a.state === "look" && say(a, pick(["ooh", "wow", "whoa"])), rand(500, 1500));
      }
    }
  }

  function hop(a, up, vx = 0) {
    a.perch = null;
    a.onGround = false;
    a.vx = vx;
    a.vy = -up;
    setState(a, "fall");
  }

  // Whether `a` could go and pinch the one who forgot.
  const pinchable = () => lucky === "morning" && !still && !!odd && animals.includes(odd) && !gathering && !hunting() && performance.now() > (odd.soreUntil ?? 0) && ["walk", "graze", "look", "nap"].includes(odd.state);
  function pinches() {
    if (!pinchable()) return;
    const now = performance.now();
    const a = animals.find((x) => x !== odd && now > (x.pinchedAt ?? -1e9) + 40_000 && ["walk", "look", "graze", "sneak"].includes(x.state) && together(x, odd) && Math.abs(x.x - odd.x) <= 32 * (x.scale + odd.scale));
    if (!a) return;
    const b = odd;
    a.pinchedAt = now;
    b.soreUntil = now + 14_000;
    const way = Math.sign(b.x - a.x) || 1;
    face(a, way);
    setState(a, "pinch", 1.5);
    say(a, "pinch!");
    setState(b, "look", 2);
    setTimeout(() => {
      if (a.state !== "pinch" || b.state !== "look") return;
      hop(b, 230, way * 45);
      say(b, "ow!");
    }, 650);
  }

  // Over to another field in a bound, towards x.
  function bound(a, to, x) {
    const rise = gy(a) - planes[to].y(a.x);
    a.plane = to;
    a.vy = rise > 0 ? -Math.sqrt(2 * GRAVITY * (rise + 26)) : -rand(220, 300);
    a.vx = (Math.sign(x - a.x) || a.dir) * a.species.speed * a.depth;
    a.onGround = false;
    setState(a, "fall");
  }

  // Goes over to pinch it: true if it set off.
  function sneak(a) {
    if (a === odd || !pinchable() || a.perch || !a.onGround || odd.perch || performance.now() < (a.pinchedAt ?? -1e9) + 40_000) return false;
    if (odd.plane !== a.plane) bound(a, a.plane + Math.sign(odd.plane - a.plane), odd.x);
    else setState(a, "sneak", 12);
    return true;
  }

  // The four-leaf clover is found, or the like: everyone about jumps for joy.
  // words: what they say, or a list to pick from.
  function cheer(words) {
    if (still) return;
    for (const a of animals) {
      if (!["walk", "graze", "nap", "look", "sneak", "pinch", "watch"].includes(a.state)) continue;
      setTimeout(() => {
        if (!["walk", "graze", "nap", "look", "sneak", "pinch", "watch"].includes(a.state)) return;
        hop(a, rand(220, 320));
        say(a, Array.isArray(words) ? pick(words) : words);
      }, rand(0, 450));
    }
  }

  // What it was looking at is gone.
  function baffle(a) {
    if (["walk", "graze", "look", "sneak"].includes(a.state)) setState(a, "look", 2.2);
    if (a.state !== "fall") say(a, pick(["hey!", "huh?", "?"]));
  }

  // A note that floats up from the fiddle.
  function note(x, y) {
    const el = document.createElement("div");
    el.className = "note";
    el.textContent = pick(["♪", "♫", "♩", "♬"]);
    el.style.cssText = `left:${x.toFixed(0)}px; top:${y.toFixed(0)}px; z-index:${TOP + 1}; --drift:${rand(-14, 34).toFixed(0)}px`;
    layer.append(el);
    setTimeout(() => el.remove(), 2300);
  }

  // ---- April Fools' Day ---------------------------------------------------------

  let voices = null; // { kind: whose sound it makes }
  // At Halloween, what they say goes with the costume: { kind: [words] }.
  let character = null;
  const setCharacter = (lines) => (character = lines);
  const sound = (a) => (character ? pick(character[a.kind]) : (voices ? SPECIES[voices[a.kind]] : a.species).says);
  // Each kind makes another's sound, or (null) its own again.
  function setFools(swap) {
    voices = swap;
  }
  // Its sound; now and then one with another's catches itself.
  function speak(a) {
    if (isDad(a) && Math.random() < 0.6) return say(a, pick(["welp.", "yep.", "mm-hm.", "where are my glasses?", "back in my day…"]));
    say(a, sound(a));
    if (voices && Math.random() < 0.25) setTimeout(() => a.state === "look" && voices && say(a, `…I mean ${a.species.says}`), 1200);
  }

  // The rancher comes out after them, and it goes the other way: they all turn
  // to look at him (stage "stare"), then go for him ("charge", towards `way`).
  let mob = null;
  const ROUSED = ["walk", "graze", "nap", "look", "stand", "shiver", "shake", "swelter", "creep", "leave"];
  function stare() {
    mob = { stage: "stare" };
    for (const a of animals) if (ROUSED.includes(a.state)) joinMob(a);
  }
  function joinMob(a) {
    if (!mob) return false;
    a.creepTo = null;
    setState(a, "stare");
    return true;
  }
  function charge(way) {
    mob = { stage: "charge", way };
    for (const a of animals) a.goAt = a.clock + rand(0, 0.45);
  }
  // Those he has yet to run past wait until he has, and then join in.
  const passed = (a) => (rancher.x - a.x) * mob.way > 70 * a.scale;
  function goForHim(a) {
    a.yellAt = a.clock + rand(1.2, 2.6);
    if (Math.random() < 0.75) say(a, pick(HIS_WORDS));
    if (a.perch) {
      a.perch = null;
      a.plane = FRONT;
      a.vx = mob.way * 150;
      a.vy = -150;
      a.through = true;
      return setState(a, "fall");
    }
    face(a, mob.way);
    a.pace = RANCHER.speed * rand(1.1, 1.28);
    setState(a, "charge");
  }
  // He is gone.
  function victory() {
    mob = null;
    for (const a of animals) {
      if (!["stare", "charge"].includes(a.state)) continue;
      a.landed = a.clock;
      setState(a, "look", rand(1.8, 3.4));
    }
    cheer(["yeehaw!", "ha!", "and stay out!", `${pick(SPECIES_NAMES.map((k) => SPECIES[k].says))}!`]);
  }

  // Up off the ground to `y`, slowly, and over to x; drop() lets it go again.
  function lift(a, { x, y }) {
    if (!animals.includes(a) || a.state === "held") return false;
    a.perch = null;
    a.onGround = false;
    a.liftTo = { x, y };
    setState(a, "lifted");
    return true;
  }
  function drop(a) {
    if (a.state !== "lifted") return;
    a.vx = a.vy = 0;
    a.through = true;
    setState(a, "fall");
  }

  // ---- Memorial Day ---------------------------------------------------------------

  const setQuiet = (on) => (quiet = on);

  // At three: for a minute they all stop where they are, facing the flag at x;
  // null: it is over.
  let hush = null;
  const SETTLES = ["walk", "graze", "nap", "look", "stand", "shiver", "shake", "swelter", "creep", "leave", "fetch", "pay"];
  function setHush(x) {
    if (still) return;
    hush = x;
    for (const a of animals) {
      if (x != null && SETTLES.includes(a.state)) standStill(a);
      else if (x == null && a.state === "hush") {
        // Not all at once.
        a.landed = a.clock;
        a.until = a.clock + rand(0.4, 3.5);
      }
    }
  }
  function standStill(a) {
    if (Math.abs(hush - a.x) > 4) face(a, Math.sign(hush - a.x));
    setState(a, "hush");
  }

  // The nearest animal that is free goes for the poppy at x, y (its foot) on
  // the field `plane`, picks it, takes it to the foot of the flagpole, lays it
  // there, and stands a moment. to(): where that is, { x, plane }. picked(),
  // laid(): when it does; lost(): it is gone, or was taken away. True if one
  // set off.
  function fetch(errand) {
    if (still || hush != null || gathering || hunting()) return false;
    const far = (a) => Math.abs(a.x - errand.x) + Math.abs((a.perch ? FRONT : a.plane) - errand.plane) * 170 + (a.perch ? 90 : 0);
    const free = animals.filter((a) => !a.errand && a.grown > 0.8 && ["walk", "graze", "look", "stand", "nap", "land"].includes(a.state));
    if (!free.length) return false;
    const a = free.reduce((best, b) => (far(b) < far(best) ? b : best));
    a.errand = { ...errand, has: false };
    goOn(a);
    return true;
  }
  // Where it is off to: beside the poppy, and then beside the pole.
  function headedFor(a) {
    const e = a.errand;
    if (!e.has) return { x: clamp(e.x + (e.side ??= Math.sign(a.x - e.x) || 1) * 21 * a.scale, 20, innerWidth - 20), plane: e.plane, at: e.x, sag: clamp(e.y - planes[e.plane].y(e.x) + 2, 0, 200) };
    const { x, plane } = e.to();
    e.berth ??= rand(27, 44);
    return { x: clamp(x + (e.side ??= Math.sign(a.x - x) || 1) * e.berth * planes[plane].scale, 20, innerWidth - 20), plane, at: x, sag: 0 };
  }
  // On with it.
  function goOn(a) {
    const to = headedFor(a);
    if (a.perch) {
      a.perch = null;
      a.plane = to.plane;
      a.vx = (Math.sign(to.x - a.x) || a.dir) * 60;
      a.vy = -rand(120, 170);
      a.onGround = false;
      a.through = true;
      return setState(a, "fall");
    }
    if (a.plane !== to.plane) {
      a.sag = 0;
      return bound(a, a.plane + Math.sign(to.plane - a.plane), to.x);
    }
    setState(a, "fetch");
  }
  function stepErrand(a, dt) {
    if (!a.errand) return setState(a, "walk", rand(1, 3));
    const to = headedFor(a);
    if (a.plane !== to.plane) return goOn(a);
    const dx = to.x - a.x;
    if (Math.abs(dx) > 1.5 && Math.sign(dx) !== a.dir) face(a, Math.sign(dx));
    a.x += Math.sign(dx) * Math.min(Math.abs(dx), Math.max(a.species.speed * 1.7, 50) * a.depth * dt);
    // Down the field to the flower, over the last stretch, and up again.
    const sag = to.sag * clamp(1 - (Math.abs(dx) - 6) / 120, 0, 1);
    a.sag = (a.sag || 0) + clamp(sag - (a.sag || 0), -70 * dt, 70 * dt);
    a.y = gy(a) + a.sag;
    if (Math.abs(dx) > 1 || Math.abs(a.sag - sag) > 1) return;
    face(a, Math.sign(to.at - a.x) || a.dir);
    setState(a, a.errand.has ? "lay" : "pluck", 1.5);
    const e = a.errand;
    setTimeout(() => {
      if (a.errand !== e || !["pluck", "lay"].includes(a.state)) return;
      if (a.state === "pluck") {
        Object.assign(e, { has: true, side: undefined });
        e.picked();
      } else {
        a.errand = null;
        e.laid();
      }
      a.el.classList.toggle("with-poppy", a.state === "pluck");
    }, 900);
  }

  // Those near x look up at the flag there for so many seconds.
  function regard(x, seconds, within) {
    for (const a of animals) {
      if (!["walk", "graze", "look", "stand"].includes(a.state) || Math.abs(a.x - x) > within) continue;
      face(a, Math.sign(x - a.x) || a.dir);
      setState(a, "look", seconds + rand(0, 2));
      a.regards = a.until;
    }
  }

  // ---- Father's Day --------------------------------------------------------------

  let dads = false;
  let tapped = null;
  const isDad = (a) => dads && a.kind === "bull";
  // on: whether it is the day. onTap(a): one was clicked (and not twice).
  function setDads(on, onTap = null) {
    dads = !!on;
    tapped = on ? onTap : null;
  }

  // `a` leaves what it is doing, goes to x on the field `plane`, and turns to
  // `face` there; job.there(a) once it has, each time (it may be picked up
  // meanwhile). From then on it does as pose() says, until release(). lost(a):
  // it was taken off the farm. True if it is on its way.
  const AT_EASE = ["walk", "graze", "nap", "look", "stand", "land", "shiver", "shake", "swelter", "watch", "hurry", "topple", "groan"];
  function employ(a, job) {
    if (still || !animals.includes(a) || (!a.job && !AT_EASE.includes(a.state))) return false;
    if (a.slot) a.slot.who = null;
    a.slot = null;
    a.job = job;
    toWork(a);
    return true;
  }
  function toWork(a) {
    const j = a.job;
    j.then = null;
    if (a.perch) {
      a.perch = null;
      a.plane = FRONT;
      a.vx = (Math.sign(j.x - a.x) || a.dir) * 60;
      a.vy = -rand(120, 170);
      a.onGround = false;
      a.through = true;
      return setState(a, "fall");
    }
    if (a.plane !== j.plane) return bound(a, a.plane + Math.sign(j.plane - a.plane), j.x);
    if (Math.abs(j.x - a.x) > 2) {
      face(a, Math.sign(j.x - a.x));
      return setState(a, "trudge");
    }
    if (j.face) face(a, j.face);
    setState(a, "posted");
    j.there?.(a);
  }
  // One of UPRIGHT or "posted", for so many seconds, then then(a).
  function pose(a, state, seconds, then) {
    if (!a.job || !AT_WORK.includes(a.state)) return false;
    a.job.then = then;
    setState(a, state, seconds);
    return true;
  }
  function release(a, state = "look", seconds = 1.5) {
    if (!a?.job) return;
    const steered = !!a.job.steer;
    a.job = null;
    a.landed = a.clock;
    if (a.aloft && animals.includes(a)) {
      // From up there, down to whatever is under it.
      Object.assign(a, { aloft: false, onGround: false, plane: FRONT, vx: 0, vy: 0 });
      return setState(a, "fall");
    }
    if (animals.includes(a) && (steered || AT_WORK.includes(a.state) || a.state === "trudge")) setState(a, state, seconds);
  }
  // From now on by(a, dt) moves it, each frame: its x and y, and with put() what
  // it looks as if it is doing; `aloft` while it is over the page's boxes. Until
  // release(), or it is picked up or taken off the farm: lost(a).
  function steer(a, by, lost, z) {
    if (still || !animals.includes(a) || (!a.job && !AT_EASE.includes(a.state))) return false;
    if (a.slot) a.slot.who = null;
    a.slot = null;
    a.job = { steer: by, lost, z };
    a.aloft = !!a.perch;
    a.perch = null;
    a.onGround = true;
    a.vx = a.vy = 0;
    setState(a, "posted");
    return true;
  }
  const put = (a, state, dir) => {
    if (dir && dir !== a.dir) face(a, dir);
    if (a.state !== state) setState(a, state);
  };
  // One that is about and has nothing on does something for so many seconds.
  function act(a, state, seconds) {
    if (still || a.job || a.slot || !["walk", "graze", "nap", "look", "stand"].includes(a.state)) return false;
    setState(a, state, seconds);
    return true;
  }
  // A line for food: along the nearest field from x to the right, facing left,
  // and those there is no room for on the field behind.
  function queueUp(x) {
    if (still) return;
    const slots = [];
    for (const plane of FRONT ? [FRONT, FRONT - 1] : [FRONT]) for (let at = x; at < innerWidth - 30; at += 64 * planes[plane].scale) slots.push({ plane, x: at });
    gathering = { x, line: true, dancing: null, slots, way: -1 };
    for (const a of animals) if (!a.job && ["walk", "graze", "nap", "look", "stand", "shiver", "shake", "swelter", "groan", "topple"].includes(a.state)) (a.creepTo = null), decide(a);
  }
  // It has its corn, and eats it.
  function feast(a, seconds) {
    a.el.classList.add("corned");
    if (["watch", "look", "walk", "graze", "posted"].includes(a.state)) setState(a, "feast", seconds);
    setTimeout(() => a.el.classList.remove("corned"), (seconds + 4) * 1000);
  }

  function decide(a) {
    if (joinMob(a)) return;
    if (a.job) return toWork(a);
    if (gatherTo(a)) return;
    if (hush != null) return standStill(a);
    if (a.errand) return goOn(a);
    if (minds(a)) return;
    if (lucky === "morning" && Math.random() < 0.2 && sneak(a)) return;
    if (a.sweet && Math.random() < 0.3 && seek(a)) return;
    if (sleepy() && Math.random() < 0.4) return setState(a, "nap", rand(9, 22)); // it's night
    const roll = Math.random();
    if (roll < 0.24) return setState(a, "graze", rand(2.5, 6));
    if (roll < 0.44) {
      setState(a, "look", rand(1.8, 4));
      if (Math.random() < 0.45) speak(a);
      return;
    }
    if (roll < 0.52) return setState(a, "nap", rand(5, 11));
    if (roll < 0.62 && quiet) return setState(a, "graze", rand(3, 7));
    if (roll < 0.62) {
      a.vy = -rand(260, 380);
      a.vx = a.dir * a.species.speed * 1.6 * a.depth;
      a.perch = null;
      a.onGround = false;
      return setState(a, "fall");
    }
    if (roll < 0.69 && a.onGround && planes.length > 1 && !hunting()) {
      // Over to the next field, up the hill or down it.
      const to = a.plane === 0 ? 1 : a.plane === FRONT ? FRONT - 1 : a.plane + (Math.random() < 0.5 ? 1 : -1);
      const rise = gy(a) - planes[to].y(a.x); // how much higher on the page the other field is
      a.plane = to;
      a.vy = rise > 0 ? -Math.sqrt(2 * GRAVITY * (rise + 26)) : -rand(220, 300);
      a.vx = a.dir * a.species.speed * a.depth;
      a.onGround = false;
      return setState(a, "fall");
    }
    if (roll < 0.76) face(a, -a.dir);
    setState(a, "walk", rand(2.5, 8));
  }

  function step(a, dt, list) {
    a.clock += dt;
    if (a.state === "held") return;
    if (a.job?.steer) return a.job.steer(a, dt);

    if (a.state === "fetch") return stepErrand(a, dt);
    if (a.state === "trudge") {
      if (!a.job) return setState(a, "walk", rand(1, 3));
      const dx = a.job.x - a.x;
      a.x += Math.sign(dx) * Math.min(Math.abs(dx), (a.job.speed ?? 78) * a.depth * dt);
      a.y = gy(a);
      if (Math.abs(a.job.x - a.x) <= 2) toWork(a);
      return;
    }
    if (AT_WORK.includes(a.state)) {
      if (!a.job) return setState(a, "walk", rand(1, 3));
      a.y = gy(a);
      if (a.clock < a.until) return;
      a.until = Infinity;
      const { then } = a.job;
      a.job.then = null;
      return void then?.(a);
    }

    if (a.state === "fall") {
      a.sag = 0;
      const before = a.y;
      a.vy = Math.min(a.vy + GRAVITY * dt, 950);
      a.y += a.vy * dt;
      a.x += a.vx * dt;
      const half = (W * a.scale) / 2;
      if (a.x < half || a.x > innerWidth - half) {
        a.x = clamp(a.x, half, innerWidth - half);
        a.vx *= -0.5;
      }
      if (a.vy > 0) {
        // The highest thing we passed through on the way down.
        let hit = null;
        for (const p of a.through ? [] : list) {
          if (a.x < p.box.left + 4 || a.x > p.box.right - 4) continue;
          if (before <= p.box.top + 1 && a.y >= p.box.top && (!hit || p.box.top < hit.box.top)) hit = p;
        }
        const ground = gy(a);
        if (hit && hit.box.top < ground) {
          a.y = hit.box.top;
          land(a, hit.el);
        } else if (a.y >= ground) {
          a.y = ground;
          land(a, null);
        }
      }
      return;
    }

    if (a.state === "roll") {
      if (a.race) return stepRoll(a, dt);
      return setState(a, "walk", rand(1, 3));
    }
    if (a.state === "lifted") {
      a.x += clamp(a.liftTo.x - a.x, -30 * dt, 30 * dt);
      a.y += clamp(a.liftTo.y - a.y, -36 * dt, 36 * dt);
      return;
    }

    scare(a);

    if (a.state === "stare") {
      if (!mob || !rancher) setState(a, "walk", rand(1, 3));
      else {
        const dx = rancher.x - a.x;
        if (Math.abs(dx) > 8 && Math.sign(dx) !== a.dir) face(a, Math.sign(dx));
        if (mob.stage === "charge" && a.clock >= a.goAt && passed(a)) goForHim(a);
      }
    }

    // Closing in, nose to nose.
    if (a.state === "nuzzle" && a.nuzzleTo != null) a.x += clamp(a.nuzzleTo - a.x, -40 * dt, 40 * dt);

    // Standing on something: stay on it as it moves, fall if it goes away.
    if (a.perch) {
      const p = list.find((q) => q.el === a.perch);
      if (!p || a.x < p.box.left - 2 || a.x > p.box.right + 2) {
        a.perch = null;
        a.plane = FRONT;
        a.vy = 0;
        return setState(a, "fall");
      }
      a.y = p.box.top;
      if (a.state === "flee") {
        // Straight off the end of whatever it is standing on.
        a.x += a.dir * a.pace * dt;
        if (a.x <= p.box.left + 4 || a.x >= p.box.right - 4) {
          a.perch = null;
          a.plane = FRONT;
          a.vx = a.dir * a.pace;
          a.vy = -140;
          return setState(a, "fall");
        }
        return;
      }
      if (a.state === "walk") {
        a.x += a.dir * a.species.speed * dt;
        if (a.x <= p.box.left + 6 || a.x >= p.box.right - 6) {
          if (Math.random() < 0.6) {
            // Step off the edge.
            a.perch = null;
            a.plane = anyPlane();
            a.vx = a.dir * a.species.speed * 1.2;
            a.vy = -90;
            return setState(a, "fall");
          }
          a.x = clamp(a.x, p.box.left + 7, p.box.right - 7);
          face(a, -a.dir);
        }
      }
    } else {
      if (a.state === "flee") {
        a.x += a.dir * a.pace * a.depth * dt;
        a.y = gy(a);
        if (a.x < -W || a.x > innerWidth + W) {
          // Gone, for now.
          fled.push({ kind: a.kind, skin: a.skin, grown: a.grown, side: a.dir, plane: a.plane });
          remove(a);
        }
        return;
      }
      if (a.state === "charge") {
        a.y = gy(a);
        if (!mob || !rancher) return setState(a, "walk", rand(1, 3));
        // On his heels, but never quite, and not off the page after him.
        const most = (rancher.x - a.x) * mob.way - 58;
        a.x = clamp(a.x + mob.way * clamp(a.pace * dt, 0, Math.max(0, most)), 34 * a.scale, innerWidth - 34 * a.scale);
        if (a.clock >= a.yellAt) {
          a.yellAt = a.clock + rand(1.6, 3);
          say(a, pick(HIS_WORDS));
        }
        return;
      }
      if (a.state === "creep") {
        a.x += a.dir * Math.max(a.species.speed * 0.6, 24) * a.depth * dt;
        a.y = gy(a);
        if ((a.creepTo - a.x) * a.dir <= 0) {
          a.creepTo = null;
          a.landed = a.clock;
          return setState(a, "walk", rand(1.5, 4));
        }
        // Stop and look about before venturing further.
        if (a.clock >= a.until) setState(a, "look", rand(0.6, 1.3));
        return;
      }
      if (a.state === "seek") {
        const b = a.sweet;
        if (!love || !b || !animals.includes(b) || b.plane !== a.plane || b.perch || !b.onGround) setState(a, "walk", rand(1, 3));
        else {
          const dx = b.x - a.x;
          face(a, Math.sign(dx) || a.dir);
          a.x += a.dir * Math.max(a.species.speed * 1.5, 30) * a.depth * dt;
          // It sees the other coming, and waits.
          if (Math.abs(dx) < 150 * a.depth && ["walk", "graze"].includes(b.state)) {
            face(b, -a.dir);
            setState(b, "look", 4.5);
          }
          if (Math.abs(dx) <= 31 * (a.scale + b.scale)) {
            if (["look", "graze", "walk", "seek"].includes(b.state) && !hunting() && !gathering) nuzzle(a, b, true);
            else setState(a, "walk", rand(1, 3));
          }
        }
        a.y = gy(a);
        if (a.state === "seek" && a.clock < a.until) return;
      }
      if (a.state === "sneak") {
        if (!pinchable() || odd.plane !== a.plane || odd.perch || !odd.onGround) setState(a, "walk", rand(1, 3));
        else {
          face(a, Math.sign(odd.x - a.x) || a.dir);
          a.x += a.dir * Math.max(a.species.speed * 1.3, 28) * a.depth * dt;
        }
        a.y = gy(a);
        if (a.state === "sneak" && a.clock < a.until) return;
      }
      if (a.state === "pair") {
        const b = a.with;
        a.y = gy(a);
        if (!b || b.with !== a || b.state !== "pair" || b.plane !== a.plane) {
          a.with = null;
          return setState(a, "walk", rand(1.5, 4));
        }
        const v = Math.min(a.species.speed, b.species.speed) * a.depth;
        if (a.leads) {
          a.x += a.dir * v * dt;
          const half = (W * a.scale) / 2 + 30;
          if (a.x < half || a.x > innerWidth - half) {
            a.x = clamp(a.x, half, innerWidth - half);
            face(a, -a.dir);
          }
          if (a.clock >= a.nextHeart) {
            a.nextHeart = a.clock + rand(2.5, 4);
            const [x, y] = between(a, b);
            heart(x, y);
          }
        } else {
          // Beside it, a little behind.
          const dx = b.x - b.dir * 24 * ((a.scale + b.scale) / 2) - a.x;
          face(a, Math.abs(dx) > 3 ? Math.sign(dx) : b.dir);
          a.x += Math.sign(dx) * Math.min(Math.abs(dx), v * 1.7 * dt);
        }
        if (a.clock < a.until) return;
      }
      if (a.state === "hurry") {
        const dx = a.slot && gathering ? a.slot.x - a.x : 0;
        a.x += Math.sign(dx) * Math.min(Math.abs(dx), Math.max(a.species.speed * 2.2, 48) * a.depth * dt);
        a.y = gy(a);
        if (gathering?.moving && a.slot) {
          // In step with the procession, facing the way it goes; out of the page, it waits.
          if (Math.abs(dx) <= 3 && a.dir !== gathering.way) face(a, gathering.way);
          else if (Math.abs(dx) > 3 && Math.sign(dx) !== a.dir) face(a, Math.sign(dx));
          a.x = clamp(a.x, -W, innerWidth + W);
        } else if (Math.abs(dx) <= 3) decide(a);
        return;
      }
      if (a.state === "walk" || a.state === "leave") {
        a.x += a.dir * a.species.speed * (a.state === "leave" ? 1.5 : 1) * a.depth * dt;
        const half = (W * a.scale) / 2;
        if (a.state === "leave") {
          if (a.x < -W || a.x > innerWidth + W) {
            remove(a);
            return spawn();
          }
        } else if (a.x < half + 6 || a.x > innerWidth - half - 6) {
          a.x = clamp(a.x, half + 7, innerWidth - half - 7);
          face(a, -a.dir);
        }
      }
      if (a.sag && !["pluck", "hush"].includes(a.state)) a.sag = Math.max(0, a.sag - 40 * dt);
      a.y = gy(a) + (a.sag || 0);
      // After a good while in the field, wander off; a new one drops in.
      if (a.state === "walk" && a.clock - a.landed > a.stay && a !== odd && !a.stays) {
        face(a, a.x < innerWidth / 2 ? -1 : 1);
        return setState(a, "leave");
      }
    }

    if (a.clock >= a.until) {
      if (a.state === "nuzzle") return afterNuzzle(a);
      if (a.state === "pair") return endPair(a);
      if (a.state === "land") return gathering || mob || a.errand || a.job || hush != null ? decide(a) : setState(a, "walk", rand(1.5, 5));
      if (a.state === "lay") return setState(a, "pay", rand(3, 4.5)); // a moment there
      if (a.creepTo != null) return setState(a, "creep", rand(0.9, 1.8));
      decide(a);
    }
  }

  // ---- the rancher -----------------------------------------------------------

  const HIS_WORDS = ["git!", "shoo!", "hyah!", "come back here!"]; // or, on April Fools' Day, theirs
  let rancher = null;
  const fled = []; // the animals that ran off, to come back later
  let returns = []; // timers for their coming back
  const hunting = () => !!rancher && (rancher.state === "chase" || (rancher.state === "out" && rancher.plan === "chase"));

  // The rancher pushes animals away like the wrong end of a magnet: one that
  // he is coming for bolts for the nearest edge of the page that isn't past
  // him, and runs faster the nearer he is.
  function scare(a) {
    if (!hunting()) {
      if (a.state === "flee") setState(a, "walk", rand(1, 3)); // he has given up
      return;
    }
    const dx = a.x - rancher.x;
    const near = Math.abs(dx);
    // He only frightens the ones on the field he is on (those up on the page's
    // boxes count as the nearest field).
    if (a.state !== "flee" && (a.perch ? FRONT : a.plane) !== rancher.plane) return;
    if (a.state !== "flee") {
      const coming = rancher.state === "out" || Math.sign(dx) === rancher.dir || near < 90;
      if (near > SCARE || !coming) return;
      a.creepTo = null;
      setState(a, "flee");
      say(a, "!");
      const nearest = a.x < innerWidth / 2 ? -1 : 1;
      face(a, Math.sign(rancher.x - a.x) === nearest && near < SCARE ? -nearest : nearest);
    } else if (near < 70 && Math.sign(-dx) === a.dir) {
      face(a, -a.dir); // he got in the way
    }
    const panic = clamp(1 - near / SCARE, 0, 1);
    a.pace = Math.max(a.species.speed * 2.2, 70) + 300 * panic;
    const beat = (0.34 - 0.2 * panic).toFixed(1) + "s";
    if (a.beat !== beat) a.el.style.setProperty("--pace", (a.beat = beat));
  }

  function rancherSay(text) {
    rancher.bubble.textContent = text;
    rancher.bubble.classList.toggle("slow", text.length > 24);
    rancher.bubble.classList.remove("show");
    void rancher.bubble.offsetWidth;
    rancher.bubble.classList.add("show");
  }

  function rancherState(state, seconds) {
    rancher.state = state;
    rancher.el.dataset.state = state;
    rancher.until = seconds ? rancher.clock + seconds : Infinity;
  }

  // door: where the barn's door is on the page ({ x, y } of its foot) and how
  // big the rancher is standing in it (scale). False if he is already out.
  const chase = (door) => comeOut(door, "chase");

  // A holiday: he comes out, does something for it and goes back in, or
  // (chaseAfter) goes after the animals as usual. `words`: what he calls out.
  // `at`: where on the far field to stand, so he can be seen. `act`: "toot"
  // (New Year: he blows a party horn and waves) or "read" (Groundhog Day: he
  // reads out the forecast from a scroll), "salute" (Presidents' Day: he
  // salutes the mountain, which is towards `facing`) or "unveil" (Presidents'
  // Day: he watches the mountain until applaud(), then claps). `hat`: "top"
  // for a top hat, "green" for a green bowler.
  const celebrate = (door, { chaseAfter = false, words = "happy new year!", at, act = "toot", hat, facing } = {}) =>
    comeOut(door, chaseAfter ? `${act}-chase` : act, words, at, hat, facing);

  // `act: "bunny"`, `hat: "bunny"`: Easter, he is a rabbit, or thinks he is.

  // Presidents' Day: the cloth is off. He claps, now or as soon as he is in
  // his place.
  function applaud() {
    if (rancher?.act !== "unveil") return false;
    if (rancher.state === "watch") clap();
    else rancher.cue = true;
    return true;
  }
  function clap() {
    rancherState("clap", 3.8);
    rancherSay(rancher.words);
  }
  // Everyone standing looks up for a while, and some of them say so.
  function admire(seconds) {
    if (still) return;
    lookUp(seconds);
    for (const a of animals) if (a.state === "look" && Math.random() < 0.45) setTimeout(() => a.state === "look" && say(a, pick(["ooh", "wow", `${sound(a)}!`])), rand(300, 2200));
  }

  // Groundhog Day: he comes out in his top hat and goes to stand at `at` on
  // the nearest field, facing `facing`, and waits there to knock() and then
  // proclaim() the forecast; after that he goes back in.
  const attend = (door, { at, facing, hat = "top" }) => comeOut(door, "attend", "", at, hat, facing);
  function knock() {
    if (rancher?.state !== "wait") return false;
    rancherState("knock", 1.6);
    rancherSay("knock knock");
    return true;
  }
  function proclaim(words) {
    if (!rancher || !["wait", "knock"].includes(rancher.state)) return false;
    rancherState("read", 5);
    rancherSay(words);
    return true;
  }

  // Lunar New Year's parade: he comes out with a lantern on a pole (the
  // year's animal painted on it), down to the nearest field, and leads the
  // animals across it to `at`, there calls out `words`, and goes back in.
  // `honour`: the farm's animals that are the year's animal; one of them
  // walks just ahead of him.
  function lead(door, { at, words, lantern, honour = [] }) {
    if (!comeOut(door, "lead", words, at)) return false;
    rancher.honour = honour;
    rancher.el.classList.add("carrying");
    rancher.el.querySelector(".pole .sign").textContent = lantern || "";
    return true;
  }

  // Valentine's Day: he comes out with a red flower, down to the nearest
  // field and along it to `at` (by the scarecrow), holds it out to the right
  // and says `words`, and a heart pops up. Then back in, or (chaseAfter)
  // after the animals. given(): once the scarecrow has the flower.
  function court(door, { at, words = "be mine?", chaseAfter = false, given }) {
    if (!comeOut(door, chaseAfter ? "court-chase" : "court", words, at)) return false;
    rancher.el.classList.add("courting");
    rancher.given = given;
    return true;
  }

  // St. Patrick's Day, 3:17: he comes out with his fiddle, down to the nearest
  // field and along to `at`, before the animals lineUp() put in a row. When
  // jig() says so he plays for so many seconds and they dance; then they all
  // take a bow, he says `words`, and goes back in.
  function fiddle(door, { at, words }) {
    if (!comeOut(door, "fiddle", words, at, "green")) return false;
    rancher.el.classList.add("fiddling");
    return true;
  }
  function jig(seconds) {
    if (rancher?.state !== "ready" || !gathering?.line) return false;
    rancherState("fiddle", seconds);
    rancherSay("a one, a two…");
    gathering.dancing = performance.now();
    gathering.turned = 0;
    for (const a of animals) if (a.slot && a.state === "watch") dance(a);
    return true;
  }
  // Double-clicking the barn: he runs for the pot of gold at `at` on the field
  // `plane`, and dives. dive(): just as he does. He gets up with a handful of
  // clover, says `words`, and goes after the animals.
  function goForGold(door, { at, plane, words, dive }) {
    if (!comeOut(door, "gold-chase", words, at, "green")) return false;
    Object.assign(rancher, { goldPlane: plane, onDive: dive });
    rancherSay("the gold!");
    return true;
  }

  // April Fools' Day, double-clicking the barn: he storms out after them as
  // ever, and not one of them runs. They all look at him, and then they go
  // for him. He runs off the page, and once it is quiet tiptoes home.
  function turnTables(door) {
    if (!animals.length) return chase(door); // nobody to do it
    if (!comeOut(door, "fools")) return false;
    rancherSay("hey!");
    return true;
  }

  // Easter: he comes out with a flag and stands at `at` on the furthest field,
  // by the start, until roll().
  function startRace(door, { at }) {
    if (!comeOut(door, "marks", "on your marks…", at)) return false;
    rancher.el.classList.add("flagging");
    return true;
  }

  // Mother's Day: he comes out with a camera, down to the nearest field, and
  // sets it up at `at`, left of the animals lineUp() put in a row. snap(): he
  // ducks under the cloth; flash() a moment later, and after that he goes in.
  function startPortrait(door, { at, flash }) {
    if (!comeOut(door, "photo", "", at)) return false;
    rancher.el.classList.add("shooting");
    rancher.flash = flash;
    return true;
  }
  function snap() {
    if (rancher?.state !== "ready" || rancher.act !== "photo") return false;
    rancherState("duck", 2.6);
    rancherSay("say cheese!");
    return true;
  }
  // His mother has him: he stops where he is, and from then on is moved about
  // by ui/mama.js, until takeIn(). Returns him, or null if he can't be stopped
  // just now.
  function freeze() {
    if (!["chase", "tired"].includes(rancher?.state)) return null;
    rancherState("caught", 30);
    return rancher;
  }
  function takeIn() {
    if (!rancher) return;
    rancher.el.remove();
    rancher = null;
    comeBack();
  }

  // Memorial Day: he comes out to the flagpole at `at` on the field `plane`,
  // takes off his hat and stands there. haul(): he has the rope, for so many
  // seconds (last: and is done after that; folds: with the flag, which he
  // takes in). dismiss(): his hat goes on and he goes back in. folded: he
  // brings the flag with him. laid(): instead he has a poppy, and lays it.
  function flagDuty(door, { at, plane = 0, folded = false, laid = null }) {
    if (!comeOut(door, laid ? "lay" : "duty", "", at, null, at)) return false;
    const r = rancher;
    // By the pole, on the side he comes from.
    Object.assign(r, { toPlane: plane, onLay: laid });
    r.spot = at + (Math.sign(r.reach - at) || -1) * (laid ? 27 : 20) * planes[plane].scale;
    r.el.classList.add("solemn");
    r.el.classList.toggle("folded", folded);
    r.el.classList.toggle("with-poppy", !!laid);
    return true;
  }
  function haul(seconds, { last = true, folds = false } = {}) {
    if (rancher?.act !== "duty") return false;
    rancher.work = { seconds, last, folds, from: performance.now() };
    if (["honour", "haul"].includes(rancher.state)) startHaul();
    return true;
  }
  function startHaul() {
    const { seconds, from } = rancher.work;
    const left = seconds - (performance.now() - from) / 1000;
    rancher.el.classList.remove("folded");
    rancher.el.classList.add("bareheaded");
    if (left > 0.2) rancherState("haul", left);
  }
  function dismiss() {
    if (rancher?.act !== "duty") return;
    rancher.dismissed = true; // if he is still on his way there
    if (rancher.state === "honour") rancher.until = rancher.clock;
  }

  // Father's Day: he comes out with the mower, in very white shoes, over to
  // the field `plane`, and mows it from x `from` to `to`, there and back, `rows`
  // times: way(x, row) is the y of his feet. passed(row): one is done;
  // finished(): the last. He stands and looks at it until yell(), then goes in.
  function mow(door, { from, to, plane, rows, way, passed, finished }) {
    if (!comeOut(door, "mow", "", from)) return false;
    rancher.el.classList.add("mowing");
    rancher.lawn = { from, to, plane, rows, way, passed, finished, row: 0 };
    return true;
  }
  function yell(words, at) {
    if (rancher?.state !== "proud") return false;
    rancher.dir = Math.sign(at - rancher.x) || 1;
    rancher.el.dataset.dir = rancher.dir > 0 ? "right" : "left";
    rancherState("yell", 2.4);
    rancherSay(words);
    return true;
  }

  // Independence Day: he comes out with something to light fuses with, down to
  // the nearest field, and stands at `at` by his fireworks. showman(state,
  // seconds, words): there he does as he is told ("light", "puzzled",
  // "aghast"), and then looks up again; showOver(): goes back in.
  function startShow(door, { at }) {
    if (!comeOut(door, "show", "", at)) return false;
    rancher.el.classList.add("showman");
    return true;
  }
  function showman(state, seconds, words) {
    if (rancher?.act !== "show" || !["show", "light", "puzzled", "aghast"].includes(rancher.state)) return false;
    if (state) rancherState(state, seconds);
    if (words) rancherSay(words);
    return true;
  }
  function showOver() {
    if (rancher?.act !== "show") return;
    rancher.over = true; // if he is still on his way there
    if (["show", "light", "puzzled", "aghast"].includes(rancher.state)) cross(0, "back");
  }
  // Double-clicking the barn that day: in his tricorn he stands at `at` on the
  // furthest field to read something out. begun(): once he is there;
  // adjourn(): he has finished.
  function declare(door, { at, begun }) {
    if (!comeOut(door, "declare", "", at)) return false;
    rancher.el.classList.add("founding");
    rancher.begun = begun;
    return true;
  }
  function adjourn() {
    if (rancher?.state === "declaim") rancher.until = rancher.clock;
  }

  // Columbus Day: he comes out as their captain, down to the nearest field, and
  // stands at `at`, on a barrel or not. begun(): once he is there. captain(state,
  // seconds, words): there he does as he is told ("scan", "point"), and then
  // stands there again; captainOver(): goes back in; captainAt(x): he is there
  // instead, for when he has come ashore.
  function startSail(door, { at, barrel = false, begun }) {
    if (!comeOut(door, "sail", "", at)) return false;
    rancher.el.classList.add("captaining");
    rancher.barrel = barrel;
    rancher.begun = begun;
    return true;
  }
  const CAPTAIN = ["captain", "scan", "point"];
  function captain(state, seconds, words, face) {
    if (rancher?.act !== "sail" || !CAPTAIN.includes(rancher.state)) return false;
    if (face) (rancher.dir = face), (rancher.el.dataset.dir = face > 0 ? "right" : "left");
    if (state) rancherState(state, seconds);
    if (words) rancherSay(words);
    return true;
  }
  function captainAt(x) {
    if (rancher?.act !== "sail" || !CAPTAIN.includes(rancher.state)) return;
    rancher.x = clamp(x, 30, innerWidth - 30);
    rancher.y = planes[rancher.plane].y(rancher.x);
  }
  function captainOver() {
    if (rancher?.act !== "sail") return;
    rancher.over = true; // if he is still on his way there
    if (!CAPTAIN.includes(rancher.state)) return;
    rancher.el.classList.remove("on-barrel");
    cross(0, "back");
  }

  // He comes out and goes to stand at `at`, in `seconds` or at his own pace, on
  // the nearest field, and does there as he is told: tell(state, words, face)
  // (any state newtab.css has a look for), sendTo(x) somewhere else, sendIn()
  // back to the barn, `hurry` times as fast as he usually trudges. look: classes
  // for what he has on or with him. begun(): he is there. plane: another field
  // than the nearest. now: he is there already.
  function send(door, { at, seconds, look = "", begun, plane = FRONT, now = false }) {
    if (!comeOut(door, "told", "", at)) return false;
    rancher.toPlane = plane;
    if (look) rancher.el.classList.add(...look.split(" "));
    rancher.seconds = seconds;
    rancher.begun = begun;
    if (now) {
      Object.assign(rancher, { x: clamp(at, 30, innerWidth - 30), plane, depth: planes[plane].scale, scale: RANCHER.scale * planes[plane].scale });
      rancher.y = planes[plane].y(rancher.x);
      rancherState("told", 90);
      queueMicrotask(() => begun?.());
    }
    return true;
  }
  const told = () => rancher?.act === "told" && !["out", "cross", "back", "home"].includes(rancher.state);
  function tell(state, words, dir) {
    if (!told()) return false;
    if (dir) (rancher.dir = dir), (rancher.el.dataset.dir = dir > 0 ? "right" : "left");
    if (state) rancherState(state, 90);
    if (words) rancherSay(words);
    return true;
  }
  function sendTo(x, { seconds, begun } = {}) {
    if (!told()) return false;
    Object.assign(rancher, { walkTo: clamp(x, 30, innerWidth - 30), then: "told", seconds, begun });
    rancherState("stroll");
    return true;
  }
  function sendIn(hurry = 1) {
    if (rancher?.act !== "told") return;
    Object.assign(rancher, { over: true, hurry });
    if (told()) rancher.plane === 0 ? rancherState("back") : cross(0, "back");
  }

  // One of a kind drops in, if there is room.
  // from: { x, y, skin }, if it matters.
  const bring = (kind, from = {}) => (animals.length < MAX_ANIMALS ? spawn(kind, { y: -70, onGround: still, ...from }) : null);

  function comeOut(door, plan, words, at, hat, facing) {
    if (rancher || still) return false;
    if (plan !== "toot") {
      returns.forEach(clearTimeout);
      returns = [];
    }
    const el = document.createElement("div");
    el.className = "animal rancher";
    el.innerHTML = drawRancher();
    const bubble = document.createElement("span");
    bubble.className = "says";
    el.append(bubble);
    layer.append(el);
    const reach = clamp(door.x + 70, 40, innerWidth - 40); // where he gets to the field: the furthest one, the barn's
    rancher = { el, bubble, door, reach, plan, act: plan.split("-")[0], chaseAfter: plan.endsWith("-chase"), words, spot: at, facing, x: door.x, y: door.y, scale: door.scale, plane: 0, depth: planes[0].scale, dir: 1, clock: 0, until: Infinity, state: "out", shout: 1.2 };
    el.dataset.dir = "right";
    el.classList.toggle("dressed", hat === "top");
    el.classList.toggle("in-green", hat === "green");
    el.classList.toggle("in-suit", hat === "bunny");
    el.classList.toggle("crackling", rancher.act === "crackers");
    rancherState("out", 1.5);
    if (plan === "chase") rancherSay("hey!");
    return true;
  }

  // Between the barn door (t = 0) and the field (t = 1): further is smaller.
  function onPath(t) {
    const r = rancher;
    const ease = t * t * (3 - 2 * t);
    r.x = r.door.x + (r.reach - r.door.x) * ease;
    r.y = r.door.y + (planes[0].y(r.reach) - r.door.y) * ease;
    r.scale = r.door.scale + (RANCHER.scale * planes[0].scale - r.door.scale) * ease;
  }

  // Over to another field in a bound, then carry on with `next`.
  function cross(to, next) {
    const r = rancher;
    r.crossing = { fromY: r.y, fromDepth: r.depth, to, next };
    rancherState("cross", 0.7);
  }

  function stepRancher(dt) {
    const r = rancher;
    r.clock += dt;
    if (r.state === "out") {
      onPath(clamp(1 - (r.until - r.clock) / 1.5, 0, 1));
      if (r.clock >= r.until && r.plan === "chase") rancherState("chase");
      else if (r.clock >= r.until && r.plan === "lead") cross(FRONT, "lead");
      else if (r.clock >= r.until && ["fiddle", "photo"].includes(r.act)) {
        r.walkTo = clamp(r.spot, 40, innerWidth - 40);
        r.then = "ready";
        cross(FRONT, "stroll");
      } else if (r.clock >= r.until && ["duty", "lay"].includes(r.act)) {
        r.walkTo = clamp(r.spot, 24, innerWidth - 24);
        r.then = r.act;
        r.toPlane === r.plane ? rancherState("stroll") : cross(r.toPlane, "stroll");
      } else if (r.clock >= r.until && r.act === "mow") {
        r.walkTo = clamp(r.lawn.from, 24, innerWidth - 24);
        r.then = "mow";
        r.lawn.plane === r.plane ? rancherState("stroll") : cross(r.lawn.plane, "stroll");
      } else if (r.clock >= r.until && ["show", "sail", "told"].includes(r.act)) {
        r.walkTo = clamp(r.spot, 30, innerWidth - 30);
        r.then = r.act;
        (r.toPlane ?? FRONT) === r.plane ? rancherState("stroll") : cross(r.toPlane ?? FRONT, "stroll");
      } else if (r.clock >= r.until && r.act === "fools") {
        disperse();
        stare();
        r.walkTo = innerWidth * 0.46;
        r.then = "gulp";
        r.el.classList.add("storming");
        cross(FRONT, "stroll");
      } else if (r.clock >= r.until && r.act === "gold") {
        // Short of it, on the side he comes from.
        r.walkTo = clamp(r.spot - (Math.sign(r.spot - r.x) || 1) * 78 * planes[r.goldPlane].scale, 30, innerWidth - 30);
        r.then = "dive";
        r.el.classList.add("dashing");
        r.goldPlane === r.plane ? rancherState("stroll") : cross(r.goldPlane, "stroll");
      }
      else if (r.clock >= r.until && r.act === "court") {
        r.walkTo = clamp(r.spot, 40, innerWidth - 40);
        r.then = "offer";
        cross(FRONT, "stroll");
      }
      else if (r.clock >= r.until && r.plan === "attend") {
        // Down to the nearest field, and along it to his place.
        r.walkTo = clamp(r.spot, 40, innerWidth - 40);
        r.then = "wait";
        cross(FRONT, "stroll");
      } else if (r.clock >= r.until) {
        // Out from behind the barn, where he can be seen.
        r.walkTo = clamp(r.spot ?? r.reach + 110 * r.depth, 40, innerWidth - 40);
        r.then = r.act;
        rancherState("stroll");
      }
    } else if (r.state === "stroll") {
      const dir = Math.sign(r.walkTo - r.x) || 1;
      r.dir = dir;
      r.el.dataset.dir = dir > 0 ? "right" : "left";
      if (r.seconds) (r.pace = Math.abs(r.walkTo - r.x) / r.seconds), (r.seconds = null);
      r.x += dir * (r.pace ? r.pace / (RANCHER.speed * r.depth) : 1) * RANCHER.speed * (r.pace ? 1 : r.then === "dive" ? 1.1 : r.then === "gulp" ? 0.95 : ["wait", "offer", "unveil", "ready", "mow", "show", "sail", "told"].includes(r.then) ? 0.7 : 0.45) * r.depth * dt;
      r.y = planes[r.plane].y(r.x);
      if ((r.walkTo - r.x) * dir <= 0) {
        r.x = r.walkTo;
        r.pace = null;
        if (r.then === "told") {
          if (r.over) return r.plane === 0 ? rancherState("back") : cross(0, "back");
          rancherState("told", 90); // if nobody tells him anything, he goes back in
          r.begun?.();
        } else if (r.then === "gulp") {
          r.el.classList.remove("storming");
          rancherState("gulp", 1.9);
          setTimeout(() => rancher === r && r.state === "gulp" && rancherSay("uh-oh"), 650);
        } else if (r.then === "ready") {
          r.dir = 1;
          r.el.dataset.dir = "right";
          if (r.act === "photo") setTimeout(() => rancher === r && r.state === "ready" && rancherSay("hold still…"), 900);
          rancherState("ready", 60); // if nobody calls the tune, he goes back in
        } else if (r.then === "dive") {
          r.dir = Math.sign(r.spot - r.x) || r.dir;
          r.el.dataset.dir = r.dir > 0 ? "right" : "left";
          rancherState("dive", 0.5);
          r.onDive?.();
        } else if (r.then === "salute" || r.then === "unveil") {
          // Towards the mountain.
          r.dir = Math.sign((r.facing ?? r.x) - r.x) || 1;
          r.el.dataset.dir = r.dir > 0 ? "right" : "left";
          if (r.then === "salute") {
            rancherState("salute", 2.8);
            rancherSay(r.words);
          } else if (r.cue) clap();
          else rancherState("watch", 25); // if it doesn't come off, he claps anyway
        } else if (r.then === "duty" || r.then === "lay") {
          r.dir = Math.sign(r.facing - r.x) || 1;
          r.el.dataset.dir = r.dir > 0 ? "right" : "left";
          if (r.then === "lay") {
            rancherState("lay", 2);
            setTimeout(() => {
              if (rancher !== r) return;
              r.el.classList.remove("with-poppy");
              r.onLay?.();
            }, 1100);
          } else {
            r.el.classList.toggle("bareheaded", !r.el.classList.contains("folded"));
            rancherState("honour", r.dismissed ? 1 : 90); // if nothing comes of it, he goes back in
            if (r.work) startHaul();
          }
        } else if (r.then === "mow") {
          rancherState("mow");
        } else if (r.then === "show" || r.then === "declare") {
          r.dir = 1;
          r.el.dataset.dir = "right";
          if (r.over) return cross(0, "back");
          rancherState(r.then === "show" ? "show" : "declaim", r.then === "show" ? 420 : 90); // if nobody tells him it is over, he goes back in
          r.begun?.();
        } else if (r.then === "sail") {
          r.dir = 1;
          r.el.dataset.dir = "right";
          if (r.over) return cross(0, "back");
          r.el.classList.toggle("on-barrel", r.barrel);
          rancherState("captain", 150); // if nobody tells him it is over, he goes back in
          r.begun?.();
        } else if (r.then === "marks") {
          r.dir = 1;
          r.el.dataset.dir = "right";
          rancherState("marks", 60); // if there is no race, he goes back in
          rancherSay(r.words);
        } else if (["toot", "read", "crackers", "bunny"].includes(r.then)) {
          if (r.then === "bunny") (r.dir = 1), (r.el.dataset.dir = "right"); // where he can be seen
          rancherState(r.then, { toot: 3.4, read: 4.2, crackers: 3.8, bunny: 6.4 }[r.then]);
          rancherSay(r.words);
          if (r.then === "toot") startle(0.25);
          r.pops = r.then === "crackers" ? [0.5, 1.6, 2.7] : [];
        } else if (r.then === "offer") {
          r.dir = 1;
          r.el.dataset.dir = "right";
          rancherState("offer", 3.6);
          rancherSay(r.words);
          setTimeout(() => rancher === r && r.state === "offer" && heart(r.x + 34 * r.scale, r.y - 86 * r.scale, { big: true }), 700);
        } else if (r.then === "wait") {
          r.dir = Math.sign((r.facing ?? r.x) - r.x) || 1;
          r.el.dataset.dir = r.dir > 0 ? "right" : "left";
          rancherState("wait", 120); // if nobody calls on him, he gives up
        } else {
          r.el.dataset.dir = r.door.x > r.reach ? "right" : "left";
          rancherState("home", 2.4);
        }
      }
    } else if (r.act === "told" && told()) {
      if (r.clock >= r.until) sendIn();
    } else if (r.state === "haul") {
      if (r.clock >= r.until) {
        // Then a while to look at it; in the evening he takes it with him.
        r.el.classList.toggle("bareheaded", !r.work.folds);
        r.el.classList.toggle("folded", r.work.folds);
        rancherState("honour", r.work.folds ? 1.6 : r.work.last ? 5 : 30);
        r.work = null;
      }
    } else if (r.state === "lay") {
      if (r.clock >= r.until) {
        r.el.classList.add("bareheaded");
        rancherState("honour", 4.5);
      }
    } else if (r.state === "honour") {
      if (r.clock >= r.until) {
        r.el.classList.remove("bareheaded");
        if (r.plane !== 0) return cross(0, "back");
        r.walkTo = r.reach;
        r.then = "home";
        rancherState("stroll");
      }
    } else if (r.state === "mow") {
      const l = r.lawn;
      const end = l.row % 2 ? l.from : l.to;
      r.dir = Math.sign(end - r.x) || r.dir;
      r.el.dataset.dir = r.dir > 0 ? "right" : "left";
      r.x += r.dir * Math.min(Math.abs(end - r.x), 172 * r.depth * dt);
      const y = l.way(r.x, l.row);
      r.y += clamp(y - r.y, -60 * dt, 60 * dt);
      if (Math.abs(end - r.x) < 1) {
        const row = l.row++;
        l.passed?.(row);
        if (l.row >= l.rows) {
          rancherState("proud", 16); // if nobody spoils it, he goes back in
          rancherSay("now that's a lawn.");
          l.finished?.();
        }
      }
    } else if (r.state === "proud" || r.state === "yell") {
      if (r.clock >= r.until) cross(0, "back");
    } else if (["light", "puzzled", "aghast"].includes(r.state)) {
      if (r.clock >= r.until) rancherState("show", 420);
    } else if (r.state === "scan" || r.state === "point") {
      if (r.clock >= r.until) rancherState("captain", 150);
    } else if (r.state === "captain") {
      if (r.clock >= r.until) captainOver();
    } else if (r.state === "show") {
      if (r.clock >= r.until) cross(0, "back");
    } else if (r.state === "declaim") {
      if (r.clock >= r.until) {
        r.walkTo = r.reach;
        r.then = "home";
        rancherState("stroll");
      }
    } else if (r.state === "marks" || r.state === "flag") {
      if (r.state === "flag" && r.until === Infinity && !animals.some((a) => a.state === "roll")) r.until = r.clock + 2; // they were all taken away
      if (r.clock >= r.until) {
        disperse();
        rancherState("back");
      }
    } else if (r.state === "gulp") {
      if (r.clock >= r.until) {
        // Off the side where there are fewer of them.
        const left = animals.filter((a) => a.x < r.x).length;
        r.dir = left === animals.length - left ? (Math.random() < 0.5 ? -1 : 1) : left < animals.length - left ? -1 : 1;
        r.el.dataset.dir = r.dir > 0 ? "right" : "left";
        charge(r.dir);
        rancherState("bolt");
        rancherSay("aaah!");
      }
    } else if (r.state === "bolt") {
      r.x += r.dir * RANCHER.speed * 1.3 * r.depth * dt;
      r.y = planes[r.plane].y(clamp(r.x, 0, innerWidth));
      if (r.x < -60 || r.x > innerWidth + 60) {
        victory();
        rancherState("hide", 6);
      }
    } else if (r.state === "hide") {
      if (r.clock >= r.until) {
        // Back along the furthest field, a little way at a time.
        r.plane = 0;
        r.depth = planes[0].scale;
        r.scale = RANCHER.scale * r.depth;
        r.x = r.x < 0 ? -30 : innerWidth + 30;
        r.stops = [0.75, 0.35].map((f) => r.reach + (r.x - r.reach) * f);
        rancherState("tiptoe");
      }
    } else if (r.state === "tiptoe") {
      r.dir = r.reach > r.x ? 1 : -1;
      r.el.dataset.dir = r.dir > 0 ? "right" : "left";
      r.x += r.dir * RANCHER.speed * 0.5 * r.depth * dt;
      r.y = planes[0].y(clamp(r.x, 0, innerWidth));
      if (r.stops.length && (r.stops[0] - r.x) * r.dir <= 0) {
        r.stops.shift();
        rancherState("shh", 1.5);
        rancherSay("shh…");
      } else if ((r.reach - r.x) * r.dir <= 0) {
        r.el.dataset.dir = r.door.x > r.reach ? "right" : "left";
        rancherState("home", 2.4);
      }
    } else if (r.state === "shh") {
      if (r.clock >= r.until) rancherState("tiptoe");
    } else if (r.state === "duck") {
      if (r.clock >= r.until) {
        r.flash?.();
        rancherState("snapped", 2.6);
        setTimeout(() => rancher === r && rancherSay("got it!"), 700);
      }
    } else if (r.state === "snapped") {
      if (r.clock >= r.until) {
        disperse();
        cross(0, "back");
      }
    } else if (r.state === "caught" || r.state === "led") {
      if (r.clock >= r.until) r.plane === 0 ? rancherState("back") : cross(0, "back"); // she has let go of him
    } else if (r.state === "ready") {
      if (r.clock >= r.until) {
        disperse();
        cross(0, "back");
      }
    } else if (r.state === "fiddle") {
      if (r.clock >= (r.noteAt ?? 0)) {
        r.noteAt = r.clock + rand(0.35, 0.7);
        note(r.x + 22 * r.scale, r.y - 58 * r.scale);
      }
      if (r.clock >= r.until) {
        rancherState("bow", 2.8);
        rancherSay(r.words);
        if (gathering) gathering.dancing = null;
        for (const a of animals) if (a.state === "dance") (face(a, 1), setState(a, "bow", 2));
      }
    } else if (r.state === "bow") {
      if (r.clock >= r.until) {
        react("cheer");
        disperse();
        cross(0, "back");
      }
    } else if (r.state === "dive") {
      const t = clamp(1 - (r.until - r.clock) / 0.5, 0, 1);
      r.x = clamp(r.x + r.dir * 130 * r.depth * dt, 24, innerWidth - 24);
      r.y = planes[r.plane].y(r.x) - Math.sin(Math.PI * t) * 24 * r.depth;
      if (r.clock >= r.until) rancherState("sprawl", 1.5);
    } else if (r.state === "sprawl") {
      r.y = planes[r.plane].y(r.x);
      if (r.clock >= r.until) {
        rancherState("handful", 2.8);
        rancherSay(r.words);
      }
    } else if (r.state === "watch") {
      if (r.clock >= r.until) clap();
    } else if (r.state === "wait" || r.state === "knock") {
      if (r.clock >= r.until) r.state === "knock" ? rancherState("wait", 120) : cross(0, "back");
    } else if (r.state === "lead") {
      if (!gathering?.moving) startProcession(r);
      r.dir = 1;
      r.el.dataset.dir = "right";
      r.x += 40 * r.depth * dt;
      r.y = planes[r.plane].y(r.x);
      if (r.x >= r.spot) {
        rancherState("hail", 3.4);
        rancherSay(r.words);
        react("cheer");
      }
    } else if (r.state === "hail") {
      if (r.clock >= r.until) {
        disperse();
        cross(0, "back");
      }
    } else if (["toot", "read", "crackers", "offer", "salute", "clap", "handful", "bunny"].includes(r.state)) {
      if (r.state === "offer" && r.clock >= r.until) {
        // The scarecrow keeps the flower.
        r.el.classList.remove("courting");
        r.given?.();
      }
      // The firecrackers go off one after another, and every few the animals jump.
      while (r.pops?.length && r.until - r.clock <= 3.8 - r.pops[0]) {
        r.pops.shift();
        startle(0.4);
      }
      if (r.clock >= r.until && r.chaseAfter) {
        rancherState("chase");
        rancherSay("hey!");
      } else if (r.clock >= r.until && r.plane !== 0) {
        cross(0, "back");
      } else if (r.clock >= r.until) {
        r.walkTo = r.reach;
        r.then = "home";
        rancherState("stroll");
      }
    } else if (r.state === "chase") {
      const left = animals.filter((a) => a.state !== "held");
      const crow = left.length ? null : pest();
      if (crow) {
        // The crow on the scarecrow is next, which isn't impressed.
        if (r.plane !== FRONT) return cross(FRONT, "chase");
        const to = crow.x + (crow.x < 110 ? 62 : -62) * r.depth;
        r.dir = Math.sign(to - r.x) || 1;
        r.x += r.dir * Math.min(Math.abs(to - r.x), RANCHER.speed * r.depth * dt);
        r.y = planes[r.plane].y(r.x);
        if (Math.abs(to - r.x) < 1) {
          r.dir = Math.sign(crow.x - r.x) || 1;
          r.beat = 0;
          rancherState("shoo", 4.4);
        }
        r.el.dataset.dir = r.dir > 0 ? "right" : "left";
      } else if (!left.length) {
        rancherState("tired", 2.6);
        rancherSay("phew…");
      } else {
        const on = (a) => (a.perch ? FRONT : a.plane);
        const here = left.filter((a) => on(a) === r.plane);
        if (!here.length) {
          // Nobody left on this field: on to the nearest one with animals.
          const to = left.map(on).reduce((best, p) => (Math.abs(p - r.plane) < Math.abs(best - r.plane) ? p : best));
          return cross(to, "chase");
        }
        const target = here.reduce((best, a) => (Math.abs(a.x - r.x) < Math.abs(best.x - r.x) ? a : best));
        if (Math.abs(target.x - r.x) > 6) r.dir = target.x > r.x ? 1 : -1;
        r.el.dataset.dir = r.dir > 0 ? "right" : "left";
        r.x = clamp(r.x + r.dir * RANCHER.speed * r.depth * dt, 24, innerWidth - 24);
        r.y = planes[r.plane].y(r.x);
        if (r.act === "bunny") r.y -= Math.abs(Math.sin(r.clock * 6.5)) * 20 * r.depth;
        if (r.clock >= r.shout) {
          r.shout = r.clock + rand(2.2, 4);
          rancherSay(pick(r.act === "bunny" ? ["hop hop!", "boing!", "come back here!"] : HIS_WORDS));
        }
      }
    } else if (r.state === "shoo") {
      // "shoo!" "caw?" "SHOO!" and off it goes, when it feels like it.
      const beats = [[0, () => rancherSay("shoo!")], [1, () => pest()?.stare(r.x)], [2.3, () => rancherSay("SHOO!")], [3.2, () => pest()?.go(r.x)]];
      const t = 4.4 - (r.until - r.clock);
      while (r.beat < beats.length && t >= beats[r.beat][0]) beats[r.beat++][1]();
      if (r.clock >= r.until) rancherState("chase");
    } else if (r.state === "cross") {
      const c = r.crossing;
      const t = clamp(1 - (r.until - r.clock) / 0.7, 0, 1);
      r.depth = c.fromDepth + (planes[c.to].scale - c.fromDepth) * t;
      r.y = c.fromY + (planes[c.to].y(r.x) - c.fromY) * t - Math.sin(Math.PI * t) * 30 * r.depth;
      r.scale = RANCHER.scale * r.depth;
      if (r.clock >= r.until) {
        r.plane = c.to;
        r.depth = planes[c.to].scale;
        rancherState(c.next);
      }
    } else if (r.state === "tired") {
      if (r.clock >= r.until) r.plane === 0 ? rancherState("back") : cross(0, "back");
    } else if (r.state === "back") {
      // Trudge to the foot of the path, then up it and in.
      r.dir = r.reach > r.x ? 1 : -1;
      r.el.dataset.dir = r.dir > 0 ? "right" : "left";
      r.x += r.dir * RANCHER.speed * 0.45 * (r.hurry ?? 1) * r.depth * dt;
      r.y = planes[0].y(r.x);
      if ((r.reach - r.x) * r.dir <= 0) {
        r.el.dataset.dir = r.door.x > r.reach ? "right" : "left";
        rancherState("home", 2.4);
      }
    } else if (r.state === "home") {
      onPath(clamp((r.until - r.clock) / 2.4, 0, 1));
      if (r.clock >= r.until) {
        r.el.remove();
        rancher = null;
        comeBack();
        return;
      }
    }
    // He comes out of the barn's door, so in front of the barn; after that he
    // is on a field like the rest. With his horn he stays in front of it.
    const z = r.state === "cross" ? TOP : told() || ["out", "back", "stroll", "toot", "read", "wait", "knock", "crackers", "lead", "hail", "offer", "watch", "clap", "salute", "ready", "fiddle", "bow", "dive", "sprawl", "handful", "gulp", "bolt", "tiptoe", "shh", "bunny", "marks", "flag", "duck", "snapped", "caught", "led", "shoo", "honour", "haul", "lay", "mow", "proud", "yell", "show", "light", "puzzled", "aghast", "declaim", "captain", "scan", "point"].includes(r.state) ? zOf(r.plane) + 1 : zOf(r.plane);
    if (r.z !== z) r.el.style.zIndex = r.z = z;
    r.el.style.setProperty("--scale", r.scale.toFixed(3));
    r.el.style.transform = `translate(${r.x - (RANCHER.w * r.scale) / 2}px, ${r.y - RANCHER.h * r.scale}px)`;
  }

  // A little after he is gone, the animals creep back in from where they left.
  function comeBack() {
    let wait = 2200;
    for (const f of fled.splice(0)) {
      returns.push(
        setTimeout(() => {
          if (!running) return;
          const a = spawn(f.kind, { skin: f.skin, grown: f.grown, plane: f.plane, x: f.side < 0 ? -W / 2 : innerWidth + W / 2, onGround: true });
          face(a, -f.side);
          const reach = rand(70, Math.min(280, innerWidth * 0.3)); // how far in it dares to come
          a.creepTo = f.side < 0 ? reach : innerWidth - reach;
          setState(a, "creep", rand(0.9, 1.8));
        }, wait)
      );
      wait += rand(500, 1300);
    }
  }

  function tick(now) {
    if (!running) return;
    const dt = Math.min(0.05, (now - last) / 1000);
    last = now;
    frame++;
    const list = perches();
    for (const a of [...animals]) {
      a.stay ??= rand(45, 110);
      if (a.grown < 1 && !still) a.grown = Math.min(1, a.grown + ((1 - YOUNG) * dt) / GROW_SECONDS);
      // Smaller the further off it is; full size up on the page's boxes and in your hand.
      const depth = a.perch || a.aloft || a.state === "held" ? near : a.state === "roll" && a.rolled ? a.rolled : planes[a.plane].scale;
      a.depth += (depth - a.depth) * Math.min(1, dt * 7);
      const scale = a.species.scale * a.grown * a.depth;
      if (Math.abs(scale - a.scale) > 0.002) {
        a.scale = scale;
        a.el.style.setProperty("--scale", scale.toFixed(3));
      }
      // Nearer ones in front. At work, in front of what stands there, unless it
      // hides behind that; and so it stays afterwards, for as long as it is on
      // that hill: it doesn't jump behind the barn with something still to say.
      const off = a.perch || a.aloft || a.state === "held";
      if (off || a.state === "cower") a.fore = null;
      else if (a.job) a.fore = a.plane;
      const z = off ? TOP : zOf(a.plane) + (a.fore === a.plane ? a.job?.z ?? 1 : 0);
      if (a.z !== z) a.el.style.zIndex = a.z = z;
      if (!still) step(a, dt, list);
      else if (!a.perch) a.y = gy(a);
      place(a);
      if (!animals.includes(a)) continue; // it ran off
      if (a.state === "watch" && gathering) {
        a.el.style.setProperty("--px", gathering.up ? "0.7px" : "1px"); // at the spot, which it faces
        a.el.style.setProperty("--py", gathering.up ? "-1.1px" : "0.5px");
      } else if (a.state === "hush" || a.state === "pay" || (a.state === "look" && a.regards > a.clock)) {
        a.el.style.setProperty("--px", "1px"); // up at the flag
        a.el.style.setProperty("--py", "-0.9px");
      } else if (a.state === "stare") {
        a.el.style.setProperty("--px", "1.1px"); // at the rancher
        a.el.style.setProperty("--py", "0px");
      } else if (a.state === "look" && a.skyward > a.clock) {
        a.el.style.setProperty("--px", "0px");
        a.el.style.setProperty("--py", "-1.2px");
      } else if (a.state === "look" && a.eyeing > a.clock) {
        a.el.style.setProperty("--px", "1.1px"); // at what it saw
        a.el.style.setProperty("--py", "0.2px");
      } else if (a.state === "look" || a.state === "held") {
        // Eyes follow the pointer.
        const dx = pointer.x - a.x;
        const dy = pointer.y - (a.y - 34 * a.scale);
        const d = Math.hypot(dx, dy) || 1;
        a.el.style.setProperty("--px", ((dx / d) * 1.1 * a.dir).toFixed(2) + "px");
        a.el.style.setProperty("--py", ((dy / d) * 1.1).toFixed(2) + "px");
      } else if (frame % 30 === 0) {
        a.el.style.removeProperty("--px");
        a.el.style.removeProperty("--py");
      }
    }
    if (rancher) stepRancher(dt);
    if (gathering?.dancing) {
      // Every so many steps they all turn at once.
      const turned = Math.floor((now - gathering.dancing) / TURN_MS);
      if (turned > gathering.turned) {
        gathering.turned = turned;
        for (const a of animals) if (a.state === "dance") face(a, turned % 2 ? -1 : 1);
      }
    }
    if (lucky === "morning" && frame % 6 === 0) pinches();
    if (love && !still) {
      if (frame % 4 === 0) meetings();
      if (frame % 300 === 0) matchmake();
    }
    requestAnimationFrame(tick);
  }

  const onMove = (e) => (pointer = { x: e.clientX, y: e.clientY });
  addEventListener("pointermove", onMove, { passive: true });

  // One of each to start with, as far as the count goes, then at random.
  const order = [...SPECIES_NAMES].sort(() => Math.random() - 0.5);
  const coming = []; // those still to drop in
  for (let i = 0; i < count; i++) {
    const kind = order[i % order.length];
    if (still) spawn(kind, { x: ((i + 0.5) / count) * innerWidth, onGround: true, plane: FRONT - (i % planes.length) });
    else {
      coming.push(kind);
      setTimeout(() => {
        coming.splice(coming.indexOf(kind), 1);
        if (running) spawn(kind, { y: -70 });
      }, 250 + i * rand(450, 1100));
    }
  }
  requestAnimationFrame((t) => {
    last = t;
    tick(t);
  });

  return {
    animals,
    fled,
    breed,
    chase,
    celebrate,
    lead,
    court,
    bring,
    leave: (a) => animals.includes(a) && remove(a), // off the farm
    attend,
    knock,
    proclaim,
    gather,
    react,
    disperse,
    get gathering() {
      return gathering;
    },
    startle,
    lookUp,
    admire,
    applaud,
    // The kind of every animal on the farm, and of those about to drop in.
    kinds: () => [...animals.map((a) => a.kind), ...coming],
    setLove,
    setLucky,
    get odd() {
      return odd;
    },
    lineUp,
    fiddle,
    jig,
    goForGold,
    cheer,
    baffle,
    attendTo,
    startPortrait,
    snap,
    freeze,
    takeIn,
    setQuiet,
    setHush,
    fetch,
    regard,
    flagDuty,
    haul,
    dismiss,
    setDads,
    employ,
    pose,
    release,
    setCharacter,
    steer,
    put,
    face,
    act,
    say,
    queueUp,
    feast,
    mow,
    yell,
    startShow,
    showman,
    showOver,
    declare,
    adjourn,
    startSail,
    captain,
    captainAt,
    captainOver,
    send,
    sendTo,
    sendIn,
    tell,
    rancherSay,
    rancherState,
    startLine,
    startRace,
    roll,
    glance,
    setFools,
    turnTables,
    lift,
    drop,
    get mob() {
      return mob;
    },
    heart,
    get rancher() {
      return rancher;
    },
    stop() {
      running = false;
      gathering = mob = null;
      returns.forEach(clearTimeout);
      rancher?.el.remove();
      rancher = null;
      removeEventListener("pointermove", onMove);
      for (const a of animals) a.el.remove();
      animals.length = 0;
    },
  };
}
