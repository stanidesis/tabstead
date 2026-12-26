// The Easter rabbit (docs/holidays.md). On the Saturday evening it hops in
// with its basket and tosses three eggs into their hiding places; when an
// animal looks round it stands stock still with an egg behind its back until
// that is over. On the Sunday it turns up once more, when the rancher comes
// out dressed as one: it looks at him for a while, and leaves.

import { part } from "./animals.js";
import { critter } from "./chicks.js";
import { shaded } from "./shade.js";

const INK = "#1c0e24";
const SIZE = 58;
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));

// Facing right, feet on y = 58.
function drawRabbit() {
  const fur = "#b9a08c";
  const pale = "#f6ece2";
  const small = (x, y, colour) => `<ellipse cx="${x}" cy="${y}" rx="3" ry="3.8" ${part(colour, 0.4)}/>`;
  return shaded(`<svg viewBox="0 0 58 58" aria-hidden="true"><g class="whole">
      <circle cx="13" cy="46" r="5" ${part("#fffaf4")}/>
      <g class="hidden-egg"><ellipse cx="9.4" cy="37" rx="4.6" ry="5.8" ${part("#ff9ec4", 0.6)}/><path d="M5.2 36 l2.1 2 l2.1 -2 l2.1 2 l2.1 -2" fill="none" stroke="#fffaf0" stroke-width="1.3"/></g>
      <path d="M17 41 q1 -13 10 -13 q10 0 11 13 q1 14 -10 14 q-12 0 -11 -14 z" ${part(fur)}/>
      <ellipse cx="30.4" cy="43" rx="5.6" ry="9" fill="${pale}"/>
      <path class="foot" d="M17 55.6 q-1 -8 7 -8 q8 0 7 7 h4 q3.4 0.4 2.6 3.4 h-18 q-2.4 0 -2.6 -2.4 z" ${part(fur)}/>
      <g class="head">
        <g class="ear back"><path d="M25 14 q-9 -9 -6 -16 q4 -3 7.6 3 q2.4 6 2 12 z" ${part("#a38a76")}/></g>
        <g class="ear front"><path d="M29 13 q-4 -12 0.6 -18.4 q4.4 -2 6 4.4 q0.8 7 -1.6 14 z" ${part(fur)}/><path d="M30.6 10 q-2 -8 0.8 -12.4 q2 0 2.4 3.8 q0.2 5 -1.2 8.6 z" fill="#ffb3c8"/></g>
        <circle cx="31" cy="21" r="10" ${part(fur)}/>
        <ellipse cx="36.6" cy="24.4" rx="5" ry="4" fill="${pale}"/><circle cx="27" cy="25" r="2" fill="#ff9db4" opacity="0.5"/>
        <path d="M39.4 21.4 h3 l-1.5 1.9 z" fill="#ff8fa8"/><path d="M40.8 23.4 q-1.4 2 -3.4 1.2" fill="none" stroke="${INK}" stroke-width="0.9" stroke-linecap="round"/>
        <g class="eye"><circle cx="34" cy="18.6" r="2.5" fill="#fff"/><circle cx="34.7" cy="18.7" r="1.7" fill="${INK}"/><circle cx="35.2" cy="18.1" r="0.5" fill="#fff"/></g>
        <path d="M42 24 l6 -1 M42 25.4 l5.6 1" stroke="${INK}" stroke-width="0.5" opacity="0.5"/>
      </g>
      <g class="basket"><path d="M33 41 q8 -13 16 0" fill="none" stroke="#a86a34" stroke-width="1.8"/>${small(37, 39.4, "#7cc4f0")}${small(41.4, 38.4, "#ffd95e")}${small(45.4, 39.4, "#ff9ec4")}
        <path d="M31.6 40.6 h18.8 l-2.4 9.4 q-7 2 -14 0 z" ${part("#d99a4e")}/><path d="M32.6 44 h16.8 M33.4 47.2 h15.2 M37 41 l1 9.6 M41 41 v10 M45 41 l-1 9.6" stroke="#a86a34" stroke-width="0.8"/></g>
      <g class="paw"><path d="M26 34 q7 1 12 6" fill="none" stroke="${"#8a7362"}" stroke-width="6" stroke-linecap="round"/><path d="M26 34 q7 1 12 6" fill="none" stroke="${fur}" stroke-width="4.6" stroke-linecap="round"/></g>
    </g></svg>`);
}

// layer: the animals'. farm(): the animals. grounds: the fields, furthest
// first, { y(x), scale }.
export function createRabbit({ layer, farm, grounds }) {
  let out = null; // while it is about: { end() }
  const zOf = (plane) => 2 * plane + 1;

  function loop(step) {
    let last = performance.now();
    const frame = (now) => {
      if (!out) return;
      const dt = Math.min(0.05, (now - last) / 1000);
      last = now;
      if (step(dt) !== false) requestAnimationFrame(frame);
    };
    requestAnimationFrame(frame);
  }

  // eggs: those to hide, { key, x, y, field, size, svg }. hid(key): one is in
  // its place. done(): it has gone, or was called off.
  function visit(eggs, { hid, done }) {
    if (out || !eggs.length) return false;
    const r = critter(layer, "rabbit", drawRabbit(), SIZE);
    const row = [...eggs].sort((a, b) => a.x - b.x);
    const fromLeft = row.reduce((sum, e) => sum + e.x, 0) / row.length < innerWidth / 2;
    if (!fromLeft) row.reverse();
    const plane = (e) => Math.min(e.field, grounds.length - 1);
    let dir = fromLeft ? 1 : -1;
    let at = plane(row[0]);
    let x = fromLeft ? -40 : innerWidth + 40;
    let y = 0;
    let scale = grounds[at].scale;
    let i = 0;
    let state = "go";
    let clock = 0;
    let hops = 0;
    let cross = null;
    let flying = null;
    const pace = clamp(innerWidth / 7.5, 130, 260);
    const to = (next) => ((state = next), (clock = 0));

    function throwIt(e) {
      const el = document.createElement("div");
      el.className = "tossed-egg";
      el.innerHTML = e.svg;
      layer.append(el);
      flying = { e, el, t: 0, x: x + dir * 12 * scale, y: y - 30 * scale };
    }
    function fly(dt) {
      const f = flying;
      f.t = Math.min(1, f.t + dt / 0.6);
      const px = f.x + (f.e.x - f.x) * f.t;
      const py = f.y + (f.e.y - f.y) * f.t - Math.sin(Math.PI * f.t) * (34 + Math.abs(f.e.y - f.y) * 0.2) * scale;
      f.el.style.transform = `translate(${px.toFixed(1)}px, ${py.toFixed(1)}px) rotate(${(f.t * 360 * dir).toFixed(0)}deg)`;
      if (f.t < 1) return;
      f.el.remove();
      flying = null;
      hid(f.e.key);
    }
    function end() {
      if (!out) return;
      out = null;
      // What it had still to hide is hidden.
      if (flying) flying.el.remove();
      for (const e of eggs) hid(e.key);
      r.el.remove();
      done?.();
    }
    out = { end, get state() { return state; } };

    loop((dt) => {
      clock += dt;
      if (flying) fly(dt);
      const e = row[i];
      if (state === "go" || state === "leave") {
        // Beside the next one; or off the page, whichever side is nearer.
        const goal = state === "leave" ? (x < innerWidth / 2 ? -50 : innerWidth + 50) : clamp(e.x - dir * 34 * scale, 22, innerWidth - 22);
        const off = goal - x;
        if (Math.abs(off) > 3) dir = Math.sign(off);
        hops += dt * 2.5;
        const up = Math.abs(Math.sin(Math.PI * hops));
        const step = pace * (0.45 + 0.85 * up) * dt;
        x += Math.sign(off) * Math.min(step, Math.abs(off));
        if (state === "go" && plane(e) !== at && !cross && Math.abs(off) < innerWidth * 0.3) cross = { t: 0, from: at, to: plane(e) };
        if (cross) {
          cross.t = Math.min(1, cross.t + dt / 0.55);
          scale = grounds[cross.from].scale + (grounds[cross.to].scale - grounds[cross.from].scale) * cross.t;
          y = grounds[cross.from].y(x) + (grounds[cross.to].y(x) - grounds[cross.from].y(x)) * cross.t - Math.sin(Math.PI * cross.t) * 30 * scale;
          if (cross.t === 1) (at = cross.to), (cross = null);
        } else y = grounds[at].y(x) + 3 * scale - up * 13 * scale;
        r.pose(up > 0.35 ? "hop" : "crouch");
        if (state === "leave" && Math.abs(off) < 4) return end(), false;
        if (state === "go" && Math.abs(off) < 3 && !cross && plane(e) === at) {
          dir = Math.sign(e.x - x) || dir;
          to(i === 1 && row.length > 1 ? "caught" : "ready");
          if (state === "caught") farm()?.glance(x, 2.7);
        }
      } else {
        y = grounds[at].y(x) + 3 * scale;
        if (state === "caught") {
          r.pose("freeze");
          if (clock > 1.2 && !r.hummed) (r.hummed = true), r.say("♪");
          if (clock > 3.1) to("ready");
        } else if (state === "ready") {
          r.pose("ready");
          if (clock > 0.3) {
            throwIt(e);
            to("toss");
          }
        } else if (state === "toss") {
          r.pose("toss");
          if (clock > 0.7) {
            i++;
            to(i < row.length ? "go" : "leave");
          }
        }
      }
      r.show({ x, y, scale, dir, z: cross ? 8 : zOf(at) });
    });
    return true;
  }

  // It comes up over the far hill at x, looks at the one at `him`, and goes
  // again.
  function stare(x, him) {
    if (out) return false;
    const r = critter(layer, "rabbit visiting", drawRabbit(), SIZE);
    const scale = grounds[0].scale;
    const dir = Math.sign(him - x) || -1;
    let clock = 0;
    let said = false;
    const end = () => ((out = null), r.el.remove());
    out = { end, state: "stare" };
    loop((dt) => {
      clock += dt;
      const up = clock < 0.35 ? clock / 0.35 : clock < 3.7 ? 1 : 1 - (clock - 3.7) / 0.3;
      if (clock > 4) return end(), false;
      const under = (1 - up) * SIZE * scale * 1.15;
      r.pose("stare");
      if (clock > 1.5 && !said) (said = true), r.say("…");
      r.show({ x, y: grounds[0].y(x) + 2 + under, scale, dir: clock > 3.3 ? -dir : dir, z: 2 });
      r.el.style.clipPath = `inset(-60px -60px ${(under - 4).toFixed(1)}px -60px)`; // behind the hill
    });
    return true;
  }

  return {
    visit,
    stare,
    get out() {
      return out;
    },
  };
}
