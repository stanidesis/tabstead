// Lunar New Year on the farm (docs/holidays.md), from New Year's Eve (day 0)
// to the Lantern Festival (day 15).
//
// All sixteen days red lanterns hang from the barn's eaves, lit after dark,
// with red strips either side of its door and 福 on it, upside down ("good
// fortune has arrived"). The year's animals wear a red collar with a coin. At
// midnight on the Eve the rancher sets off a string of firecrackers by the
// barn, which makes the animals jump (noise and red scare off Nian, the beast
// of the old story), and red and gold fireworks go up. On New Year's Day the
// red paper from them lies in the grass until noon, and every ten minutes
// while it is light the rancher leads a parade across the front field with a
// lantern on a pole, the year's animal painted on it: the farm's own animal
// of the year just ahead of him, the rest behind. On the Lantern Festival, the
// night of the full moon, lanterns hang along the fence and from dusk sky
// lanterns rise from the fields, weather allowing.

import { dusk, lunarNewYear, PARADE_MINUTES } from "../lib/holidays.js";

const RED = "#c8102e";
const GOLD = "#ffd35a";

// The same scatter every time for a given year.
function seeded(seed) {
  return () => ((seed = (seed * 1664525 + 1013904223) >>> 0) / 4294967296);
}

// A paper lantern hanging from (x, y) on a string `drop` long: r across.
// lit: glowing, after dark. c: a colour in the light of the sky.
export function lantern(x, y, r, { c, lit, drop = 4 }) {
  const n = (v) => v.toFixed(1);
  const cy = y + drop + r;
  const body = lit ? "#ff5a3a" : c(RED, 0.25);
  return `<g class="lantern${lit ? " lit" : ""}">
    ${lit ? `<circle cx="${n(x)}" cy="${n(cy)}" r="${n(r * 1.7)}" fill="#ff9a4a" opacity="0.2"/>` : ""}
    <path d="M${n(x)} ${n(y)} v${n(drop)}" stroke="${c("#5b3216")}" stroke-width="${n(r * 0.12)}"/>
    <ellipse cx="${n(x)}" cy="${n(cy)}" rx="${n(r)}" ry="${n(r * 0.92)}" fill="${lit ? body : `shade(${body})`}"/>
    ${lit ? `<ellipse cx="${n(x)}" cy="${n(cy + r * 0.1)}" rx="${n(r * 0.45)}" ry="${n(r * 0.55)}" fill="#ffe08a" opacity="0.75"/>` : ""}
    <path d="M${n(x - r * 0.5)} ${n(cy - r * 0.8)} q${n(-r * 0.4)} ${n(r * 0.8)} 0 ${n(r * 1.6)} M${n(x + r * 0.5)} ${n(cy - r * 0.8)} q${n(r * 0.4)} ${n(r * 0.8)} 0 ${n(r * 1.6)}" fill="none" stroke="${c("#8e0c1c", 0.2)}" stroke-width="${n(r * 0.09)}" opacity="0.6"/>
    <rect x="${n(x - r * 0.45)}" y="${n(cy - r * 1.05)}" width="${n(r * 0.9)}" height="${n(r * 0.28)}" rx="${n(r * 0.08)}" fill="${c(GOLD, 0.3)}"/>
    <rect x="${n(x - r * 0.45)}" y="${n(cy + r * 0.78)}" width="${n(r * 0.9)}" height="${n(r * 0.28)}" rx="${n(r * 0.08)}" fill="${c(GOLD, 0.3)}"/>
    <path d="M${n(x)} ${n(cy + r * 1.06)} v${n(r * 0.75)}" stroke="${c(GOLD, 0.3)}" stroke-width="${n(r * 0.22)}" stroke-linecap="round"/>
  </g>`;
}

// On the barn, in its own units (182 wide, eaves at y = 64, door 38–82 ×
// 84–148): lanterns along the eaves, red strips either side of the door and
// over it, and 福 upside down on the door.
export function barnDecor({ c, lit }) {
  const flecks = (x, y, w, h) =>
    Array.from({ length: Math.floor(h / 7) }, (_, i) => `<path d="M${x + w / 2 - 1.6} ${y + 5 + i * 7} h3.2" stroke="${c(GOLD, 0.3)}" stroke-width="1.1" stroke-linecap="round" opacity="0.85"/>`).join("");
  const strip = (x, y, w, h) => `<rect x="${x}" y="${y}" width="${w}" height="${h}" fill="shade(${c("#b3121d", 0.2)})" stroke="${c(GOLD, 0.3)}" stroke-width="0.8"/>${flecks(x, y, w, h)}`;
  const across = `<rect x="42" y="73" width="36" height="8" fill="shade(${c("#b3121d", 0.2)})" stroke="${c(GOLD, 0.3)}" stroke-width="0.8"/>${[48, 54, 60, 66, 72].map((x) => `<circle cx="${x}" cy="77" r="0.9" fill="${c(GOLD, 0.3)}"/>`).join("")}`;
  const fu = `<g transform="translate(60 116)"><rect x="-10" y="-10" width="20" height="20" transform="rotate(45)" fill="shade(${c(RED, 0.2)})" stroke="${c(GOLD, 0.3)}" stroke-width="1"/>
    <text x="0" y="0" transform="rotate(180)" text-anchor="middle" dominant-baseline="central" font-size="14" font-weight="700" fill="${c(GOLD, 0.35)}">福</text></g>`;
  const hung = [2, 28, 92, 118].map((x) => lantern(x, 63, 6.5, { c, lit, drop: 3 })).join("");
  return `<g class="lunar-decor">${strip(27, 86, 8, 56)}${strip(85, 86, 8, 56)}${across}${fu}${hung}</g>`;
}

// The red paper from the firecrackers, around where they went off, on the
// far field. y(x): its ground line.
export function redPaper(year, x, y, u) {
  const next = seeded(year * 4099);
  let out = "";
  for (let i = 0; i < 46; i++) {
    const px = x + (next() - 0.5) * 150 * u;
    const py = y(px) + (2 + next() * 12) * u;
    out += `<rect x="${(px - 1.8 * u).toFixed(1)}" y="${(py - 1 * u).toFixed(1)}" width="${(3.6 * u).toFixed(1)}" height="${(2 * u).toFixed(1)}" fill="${next() < 0.8 ? RED : GOLD}" transform="rotate(${Math.floor(next() * 180)} ${px.toFixed(1)} ${py.toFixed(1)})"/>`;
  }
  return `<g class="red-paper">${out}</g>`;
}

// now(), timeZone: the clock the holidays go by (null when off). layer: the
// animals' layer. sky: where sky lanterns go. fireworks: see fireworks.js.
// farm(), barn(): the animals, and the barn's door and where by it he stands.
// place(): where the sky is. sunUp(): the sun's altitude. fields: [y(x)]
// where sky lanterns are let go from. weather(): the forecast, or null.
// wind(): -1 … 1 across the page. redraw(): draw the scene again.
export function startLunar({ now, timeZone, layer, sky, fireworks, farm, barn, place, sunUp, fields, weather, wind, redraw, still }) {
  let was = lunarNewYear(now(), timeZone);
  let marched = ""; // the last parade's start, so it goes once
  let showUntil = 0; // fireworks after midnight
  let lanterns = [];

  function midnight(year) {
    if (document.hidden || still) return;
    const colours = [RED, GOLD, "#ff7a3a", "#fff4c2"];
    for (let i = 0; i < 10; i++) setTimeout(() => fireworks.launch({ colour: colours[i % colours.length], big: i % 4 === 0, height: 0.1 + Math.random() * 0.24 }), 400 + i * 260 + Math.random() * 200);
    const b = barn();
    if (b) farm()?.celebrate(b.door, { act: "crackers", words: "happy new year!", at: b.spot });
    showUntil = Date.now() + 4 * 60_000;
  }

  // Let go of a sky lantern from somewhere on the fields.
  function release() {
    const field = fields[Math.floor(Math.random() * fields.length)];
    const x0 = 40 + Math.random() * (innerWidth - 80);
    const y0 = field(x0) - 10;
    const drift = wind() * innerWidth * 0.35 + (Math.random() - 0.5) * 160;
    const el = document.createElement("div");
    el.className = "sky-lantern";
    el.innerHTML = "<i></i>";
    const rise = 34 + Math.random() * 18;
    el.style.cssText = `--x0:${x0}px;--y0:${y0}px;--x1:${x0 + drift}px;--y1:${-innerHeight * 0.05}px;--rise:${rise}s;transform:translate(${x0}px,${y0}px)`;
    sky.append(el);
    lanterns.push(el);
    setTimeout(() => {
      el.remove();
      lanterns = lanterns.filter((l) => l !== el);
    }, rise * 1000 + 200);
  }

  // With nothing to move: a few up in the sky, held still.
  function stillLanterns(show) {
    const placed = sky.querySelectorAll(".sky-lantern.held");
    if (!show) return placed.forEach((el) => el.remove());
    if (placed.length) return;
    [[0.22, 0.3], [0.35, 0.18], [0.71, 0.26], [0.83, 0.14]].forEach(([fx, fy]) => {
      const el = document.createElement("div");
      el.className = "sky-lantern held";
      el.innerHTML = "<i></i>";
      el.style.transform = `translate(${fx * innerWidth}px, ${fy * innerHeight}px) scale(${(0.7 + fy).toFixed(2)})`;
      sky.append(el);
    });
  }

  function tick() {
    const date = now();
    const lny = lunarNewYear(date, timeZone);
    layer.dataset.honour = lny ? lny.animal.kinds.join(" ") : "";
    if (lny?.day !== was?.day || lny?.year !== was?.year) {
      if (was?.day === 0 && lny?.day === 1 && lny.seconds < 5) midnight(lny.year);
      redraw();
    }
    was = lny;
    // The red paper is down once the firecrackers are done.
    if (lny?.day === 1 && lny.seconds >= 21 && lny.seconds < 22.5) redraw();
    const live = !still && !document.hidden;

    // Fireworks for a while after midnight.
    if (live && Date.now() < showUntil && Math.random() < 1 / 18) fireworks.launch({ colour: Math.random() < 0.6 ? RED : GOLD });

    // The parade, every ten minutes while it is light.
    if (lny?.day === 1 && live && sunUp() > 4) {
      const minute = Math.floor(lny.seconds / 60);
      const at = `${lny.year}-${minute}`;
      if (minute % PARADE_MINUTES === 0 && lny.seconds % 60 < 3 && marched !== at && barn() && farm() && !farm().rancher) {
        marched = at;
        const f = farm();
        const { kinds, emoji, name } = lny.animal;
        if (kinds.length && !f.animals.some((a) => kinds.includes(a.kind))) f.bring(kinds[0]); // the year's animal comes for it
        // Across to short of the scarecrow.
        f.lead(barn().door, { at: innerWidth * 0.8, words: `year of the ${name.toLowerCase()}!`, lantern: emoji, honour: kinds });
      }
    }

    // The Lantern Festival, from dusk until late.
    const evening = lny?.day === 15 && sunUp() < -1 && lny.hour >= 12 && lny.hour < 23;
    const air = weather();
    const flying = evening && !(air && (air.fall > 0.1 || air.kind === "fog" || air.wind > 40));
    if (still) stillLanterns(flying);
    else if (flying && live && lanterns.length < 9 && Math.random() < 1 / 6) release();
  }

  tick();
  setInterval(tick, 1000);
  addEventListener("resize", () => still && (stillLanterns(false), tick()));
  return {
    get now() {
      return lunarNewYear(now(), timeZone);
    },
    // When dusk is on a day, for the page to light the fence's lanterns.
    dusk: (y, m, d) => dusk(y, m, d, timeZone, place()),
  };
}
