// The rancher's mother (docs/holidays.md). On Mother's Day, when he has been
// after the animals for a few seconds, she comes out of the barn behind him:
// "young man!" He stops where he is. She trots over, wipes his face, puts his
// hat straight and takes him home by the ear.

import { part } from "./animals.js";
import { critter } from "./chicks.js";
import { LINE, shaded } from "./shade.js";

const INK = "#1c0e24";
const SIZE = 64;
const SKIN = "#f2c79b";
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));

// Facing right, feet on y = 64: his cheeks, his brows and, if you look, a
// little of his moustache.
function drawMama() {
  const shoe = (x, cls) => `<g class="leg ${cls}"><rect x="${x}" y="50" width="4.6" height="11" rx="2.2" ${part("#c9a184", 0.6)}/><path d="M${x - 0.6} 59.4 h5 q4 0.6 4 3 q0 1.4 -1.4 1.4 h-7.6 z" ${part("#5b3216", 0.6)}/></g>`;
  return shaded(`<svg viewBox="0 0 64 64" aria-hidden="true"><g class="whole">
      ${shoe(25, "l2")}${shoe(33, "l1")}
      <g class="bag"><path d="M17 39 q4 -9 8 0" fill="none" stroke="#4a2238" stroke-width="1.6"/><path d="M13.6 39 h14.4 l1.6 11 q-8.8 2 -17.6 0 z" ${part("#8a2f55")}/><circle cx="20.8" cy="40.4" r="1.5" fill="#ffd35a"/></g>
      <path d="M24 30 q8 -4 16 0 q3 12 5.4 23 q-13 4.6 -26.8 0 q2.4 -12 5.4 -23 z" ${part("#6f8fc4")}/>
      <path d="M27.4 32 h9.6 q2 10 3.6 19.6 q-8 2.4 -16.6 0 q1.8 -10 3.4 -19.6 z" ${part("#fffaf0", 0.6)}/>
      ${[[29.4, 38], [35, 42], [28.4, 47], [36.6, 48.4]].map(([x, y]) => `<circle cx="${x}" cy="${y}" r="1.2" fill="#ff8fb8"/>`).join("")}
      <path d="M22.6 31 q9.4 -6 18.8 0 q-1 5 -9.4 6 q-8.4 -1 -9.4 -6 z" ${part("#b99cf0")}/>
      <g class="paw"><path d="M38 33 q6 2 9 -2" fill="none" stroke="#5674a8" stroke-width="5.6" stroke-linecap="round"/><circle cx="47.6" cy="30.4" r="2.7" ${part(SKIN, 0.6)}/>
        <path class="finger" d="M48 29 l1.6 -5" stroke="${SKIN}" stroke-width="2" stroke-linecap="round"/><path class="hanky" d="M46 29 l8 -5 l3 5 l-2.4 4.6 l-5 -0.6 z" ${part("#ffffff", 0.6)}/></g>
      <g class="head">
        <circle cx="25" cy="8" r="5.4" ${part("#dcd6e4")}/>
        <circle cx="32" cy="17" r="10" ${part("#dcd6e4")}/><circle cx="33.4" cy="19" r="8.6" ${part(SKIN)}/>
        <path d="M23.6 17 q1 -8.6 10 -8.4 q7.6 0.4 8.4 7 q-6 -4.6 -10.4 -3.4 q-4 3.4 -8 4.8 z" ${part("#e9e4ef", 0.6)}/>
        <circle cx="28.6" cy="22.4" r="1.8" fill="#ff8fa3" opacity="0.6"/><circle cx="39.6" cy="22.4" r="1.8" fill="#ff8fa3" opacity="0.6"/>
        <g class="eye"><circle cx="31.6" cy="18.8" r="1.3" fill="${INK}"/><circle cx="37.8" cy="18.8" r="1.3" fill="${INK}"/></g>
        <g fill="#fff" fill-opacity="0.25" stroke="#8a2f55" stroke-width="1"><circle cx="31.4" cy="18.9" r="3.1"/><circle cx="38" cy="18.9" r="3.1"/><path d="M34.5 18.6 h0.5" fill="none"/></g>
        <path class="brow" d="M29 14.8 l3.6 1.4 M40.4 14.8 l-3.6 1.4" fill="none" stroke="${LINE}" stroke-width="1.1" stroke-linecap="round"/>
        <path d="M31 23.2 q2 -1 3.7 0 q1.9 -1 3.8 0" fill="none" stroke="#b9a8b0" stroke-width="0.8" stroke-linecap="round"/><path d="M32.6 25 q2.2 1.4 4.4 0" fill="none" stroke="${LINE}" stroke-width="1" stroke-linecap="round"/>
      </g>
    </g></svg>`);
}

// layer: the animals'. farm(): the animals. barn(): { door }. grounds: the
// fields, furthest first, { y(x), scale }.
export function createMama({ layer, farm, barn, grounds }) {
  let out = null; // while they are about: { end() }

  // The rancher comes out after the animals, and she after him.
  function call() {
    const f = farm();
    const door = barn()?.door;
    if (out || !f || !door || !f.chase(door)) return false;
    const him = f.rancher;
    const reach = clamp(door.x + 70, 40, innerWidth - 40);
    const small = 0.86; // next to a field's own size
    let el = null;
    let state = "wait";
    let clock = 0;
    let since = 0; // how long he has been after them
    let [x, y, scale, plane, dir] = [door.x, door.y, door.scale, 0, 1];
    let hop = null;
    let owAt = 0;
    let last = performance.now();
    const to = (next) => ((state = next), (clock = 0));
    const end = () => {
      if (!out) return;
      out = null;
      el?.el.remove();
    };
    out = { end, get state() { return state; } };

    // Between the door (0) and the field (1).
    const path = (t) => {
      const e = t * t * (3 - 2 * t);
      return [door.x + (reach - door.x) * e, door.y + (grounds[0].y(reach) - door.y) * e, door.scale * small + (grounds[0].scale * small - door.scale * small) * e];
    };
    const over = (next, dt) => {
      hop ||= { t: 0, from: plane, to: next };
      hop.t = Math.min(1, hop.t + dt / 0.5);
      const [a, b] = [grounds[hop.from], grounds[hop.to]];
      scale = (a.scale + (b.scale - a.scale) * hop.t) * small;
      y = a.y(x) + (b.y(x) - a.y(x)) * hop.t - Math.sin(Math.PI * hop.t) * 24 * scale;
      if (hop.t < 1) return;
      plane = hop.to;
      hop = null;
    };
    // He goes where she does, bent over, a little behind.
    const drag = () => {
      him.plane = plane;
      him.scale = (scale / small) * 1.12;
      him.depth = scale / small;
      him.x = x - dir * 35 * him.scale;
      him.y = y + 1;
      him.dir = dir;
      him.el.dataset.dir = dir > 0 ? "right" : "left";
    };

    function frame(now) {
      if (!out) return;
      const f = farm();
      if (!f || f.rancher !== him) return end(); // he went in, or the animals were sent away
      const dt = Math.min(0.05, (now - last) / 1000);
      last = now;
      clock += dt;
      if (state === "wait") {
        if (["chase", "tired"].includes(him.state)) since += dt;
        if (since > 3.4 && him.x > 60 && him.x < innerWidth - 60) {
          el = critter(layer, "mama", drawMama(), SIZE);
          to("out");
        }
        return requestAnimationFrame(frame);
      }
      if (state === "out") {
        [x, y, scale] = path(clamp(clock / 1.1, 0, 1));
        el.pose("walk");
        if (clock > 0.35 && !el.called) {
          el.called = true;
          el.say("young man!");
        }
        if (clock > 0.7 && !el.stopped && f.freeze()) {
          el.stopped = true;
          him.dir = Math.sign(x - him.x) || 1;
          him.el.dataset.dir = him.dir > 0 ? "right" : "left";
          setTimeout(() => f.rancher === him && f.rancherSay("ma?!"), 500);
        }
        if (clock >= 1.1 && el.stopped) to("go");
      } else if (state === "go") {
        // To his side, whichever is nearer.
        const goal = him.x + (Math.sign(x - him.x) || 1) * 29 * him.scale;
        dir = Math.sign(him.x - x) || 1;
        const off = goal - x;
        if (hop || plane !== him.plane) over(hop?.to ?? plane + Math.sign(him.plane - plane), dt);
        else y = grounds[plane].y(x) + 1;
        x += Math.sign(off) * Math.min(Math.abs(off), Math.max(190, Math.abs(off) * 0.8) * dt);
        el.pose("walk");
        if (Math.abs(off) < 2 && !hop && plane === him.plane) {
          to("wipe");
          el.say("look at your face!");
          setTimeout(() => out && f.rancher === him && f.rancherSay("aw, ma…"), 1500);
        }
      } else if (state === "wipe") {
        el.pose("wipe");
        if (clock > 2.6) {
          to("hat");
          el.say("that's better.");
        }
      } else if (state === "hat") {
        el.pose("hat");
        him.el.classList.toggle("fussed", clock < 1.1);
        if (clock > 1.7) {
          to("home");
          f.rancherState("led", 60);
          el.say("home!");
          owAt = 1.8;
        }
      } else if (state === "home") {
        el.pose("ear");
        if (hop || plane > 0) over(hop?.to ?? plane - 1, dt);
        else y = grounds[0].y(x) + 1;
        if (Math.abs(reach - x) > 2) dir = Math.sign(reach - x);
        x += Math.sign(reach - x) * Math.min(Math.abs(reach - x), 92 * (scale / small) * dt);
        drag();
        if (Math.abs(reach - x) < 2 && !hop && plane === 0) to("in");
      } else if (state === "in") {
        const t = clamp(1 - clock / 2, 0, 1);
        const was = x;
        [x, y, scale] = path(t);
        if (Math.abs(x - was) > 0.02) dir = Math.sign(x - was);
        drag();
        // Through the door after her, not beside it.
        him.x = door.x + (him.x - door.x) * t;
        if (clock >= 2) {
          f.takeIn();
          return end();
        }
      }
      if (["home", "in"].includes(state) && (owAt -= dt) < 0) {
        owAt = 2.4;
        f.rancherSay("ow ow ow!");
      }
      el.show({ x, y, scale, dir, z: hop ? 8 : 2 * plane + 2 });
      requestAnimationFrame(frame);
    }
    requestAnimationFrame(frame);
    return true;
  }
  return {
    call,
    get out() {
      return out;
    },
  };
}
