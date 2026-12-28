// Fireworks, drawn on a canvas that sits behind the farm's drawing: they go up
// from behind the far hills, and clouds pass in front of them.
//
// After dark they glow and leave streaks. By day they are smaller, harder
// colours, and leave puffs of smoke that the wind carries off. Under rain,
// snow or thick cloud all you see is the cloud lighting up in their colour.

const COLOURS = ["#e2522f", "#ffd35a", "#2f7fb8", "#4f9a3d", "#c86bd0", "#fff4e2", "#ffb7d0", "#3a9c96"];
const GOLD = "#ffd35a";
const GRAVITY = 160; // px/s², before scaling

// Some burst into a picture: lines in a square from -1 to 1, each a colour and
// how many sparks are along it. The middle is where it goes off.
const ring = (x, y, rx, ry) => `M${x - rx} ${y} a${rx} ${ry} 0 1 0 ${rx * 2} 0 a${rx} ${ry} 0 1 0 ${-rx * 2} 0`;
const both = (d, colour, n) => [{ d, colour, n }, { d, colour, n, mirror: true }];
const dot = (x, y, colour) => both(`M${x} ${y} h0.01`, colour, 1);
const FLEECE = Array.from({ length: 10 }, (_, i) => [Math.cos((i / 9) * 2 * Math.PI) * 0.72, Math.sin((i / 9) * 2 * Math.PI) * 0.72 - 0.05])
  .map(([x, y], i) => `${i ? "A0.29 0.29 0 0 1 " : "M"}${x.toFixed(3)} ${y.toFixed(3)}`)
  .join(" ");
const STAR = Array.from({ length: 10 }, (_, i) => [Math.sin((i / 5) * Math.PI) * (i % 2 ? 0.38 : 0.95), -Math.cos((i / 5) * Math.PI) * (i % 2 ? 0.38 : 0.95)]).map(([x, y], i) => `${i ? "L" : "M"}${x.toFixed(3)} ${y.toFixed(3)}`).join(" ");
export const PICTURES = {
  cow: [
    { d: "M-0.34 0.26 Q-0.5 -0.1 -0.36 -0.48 Q0 -0.68 0.36 -0.48 Q0.5 -0.1 0.34 0.26", colour: "#fff4e2", n: 26 },
    { d: ring(0, 0.48, 0.48, 0.27), colour: "#ff9fc0", n: 26 },
    ...both("M-0.46 -0.36 L-0.92 -0.46 L-0.5 -0.1", "#fff4e2", 9),
    ...both("M-0.24 -0.62 Q-0.56 -0.66 -0.46 -1", GOLD, 7),
    ...dot(-0.18, -0.16, "#8fd0ff"),
    ...dot(-0.17, 0.48, "#ff6f91"),
  ],
  pig: [
    { d: ring(0, 0.02, 0.76, 0.74), colour: "#ff9fc0", n: 42 },
    ...both("M-0.66 -0.4 L-0.74 -0.98 L-0.24 -0.74", "#ff7faa", 9),
    { d: ring(0, 0.22, 0.32, 0.22), colour: "#ff5f8f", n: 20 },
    ...dot(-0.12, 0.22, "#ff5f8f"),
    ...dot(-0.32, -0.2, "#fff4e2"),
  ],
  sheep: [
    { d: FLEECE, colour: "#fff4e2", n: 56 },
    { d: ring(0, 0.14, 0.32, 0.4), colour: "#8f9bff", n: 26 },
    ...both("M-0.32 -0.02 L-0.6 0.1 L-0.33 0.18", "#8f9bff", 6),
    ...dot(-0.13, 0.04, GOLD),
  ],
  corn: [
    { d: ring(0, -0.2, 0.34, 0.78), colour: GOLD, n: 34 },
    { d: "M0 -0.86 V0.4", colour: "#ffb23e", n: 9 },
    ...both("M-0.17 -0.72 V0.3", "#ffb23e", 7),
    ...both("M-0.04 0.96 Q-0.86 0.74 -0.7 -0.22 Q-0.4 0.1 -0.3 0.5", "#5fd05a", 18),
  ],
  star: [
    { d: `${STAR} Z`, colour: "#fff4e2", n: 50 },
    { d: ring(0, 0, 0.2, 0.2), colour: "#ff4a4a", n: 12 },
    { d: ring(0, 0, 1.12, 1.12), colour: "#4f8fff", n: 26 },
  ],
};
// Where its sparks end up: [{ x, y, colour }].
const plotted = new Map();
function plot(name) {
  if (!plotted.has(name)) {
    const line = document.createElementNS("http://www.w3.org/2000/svg", "path");
    plotted.set(
      name,
      PICTURES[name].flatMap(({ d, colour, n, mirror }) => {
        line.setAttribute("d", d);
        const long = line.getTotalLength();
        return Array.from({ length: n }, (_, i) => {
          const at = line.getPointAtLength((long * (i + 0.5)) / n);
          return { x: mirror ? -at.x : at.x, y: at.y, colour };
        });
      })
    );
  }
  return plotted.get(name);
}

const rand = (a, b) => a + Math.random() * (b - a);
const pick = (list) => list[Math.floor(Math.random() * list.length)];

// canvas: covers the page, behind the drawing.
// horizon(x): where a shell comes up from (hidden behind a hill there).
// dark(): whether it is night enough for them to glow.
// muffled(): 0 … 1, how much rain, snow or cloud is in the way.
// wind(): -1 … 1, across the page.
// onBurst({ x, y, colour, size }): a shell has gone off.
export function createFireworks({ canvas, horizon, dark = () => true, muffled = () => 0, wind = () => 0, onBurst = () => {} }) {
  const ctx = canvas.getContext("2d");
  let shells = []; // on the way up
  let sparks = [];
  let smoke = [];
  let glows = []; // what you see of one through the cloud
  let running = false;
  let last = 0;
  let bursts = 0;

  const unit = () => Math.max(0.7, Math.min(1.35, innerHeight / 800));

  function fit() {
    const ratio = devicePixelRatio || 1;
    const w = Math.round(innerWidth * ratio);
    const h = Math.round(innerHeight * ratio);
    if (canvas.width !== w || canvas.height !== h) {
      canvas.width = w;
      canvas.height = h;
    }
    ctx.setTransform(ratio, 0, 0, ratio, 0, 0);
  }

  // One shell, from x (0 … 1 across the page) up to a height (0 … 1 of the
  // page from the top), bursting in a shape. All optional.
  // One of PICTURES, or "bang": just a bang. quick: it doesn't take its time,
  // and goes straight up.
  function launch({ x = rand(0.06, 0.94), height = rand(0.1, 0.36), shape, colour, big = Math.random() < 0.25, quick = false } = {}) {
    const px = x * innerWidth;
    const from = horizon(px) + 12;
    const to = height * innerHeight;
    const g = GRAVITY * unit() * (quick ? 5 : 1);
    // Fast enough to get there and slow to nothing at the top.
    const vy = -Math.sqrt(2 * g * Math.max(40, from - to));
    shells.push({ x: px, y: from, vx: quick ? 0 : rand(-14, 14), vy, g, shape: shape || pick(["peony", "peony", "willow", "ring", "crackle"]), colour: colour || pick(COLOURS), big });
    start();
  }

  // One goes off at a point on the page.
  function burstAt({ x, y, shape = "peony", colour = pick(COLOURS), big = false }) {
    burst({ x, y, shape, colour, big });
    start();
  }

  function burst(s) {
    bursts++;
    const u = unit() * (s.big ? 1.45 : 1);
    const day = !dark();
    const size = (day ? 105 : 150) * u; // about how far its sparks fly
    const second = Math.random() < 0.4 ? pick(COLOURS) : s.colour;
    onBurst({ x: s.x, y: s.y, colour: s.shape === "willow" ? GOLD : s.colour, size });
    if (muffled() > 0.6) {
      glows.push({ x: s.x, y: s.y, colour: s.shape === "willow" ? GOLD : s.colour, r: size * 1.6, age: 0, life: 0.9 });
      return;
    }
    // A spark slowed by `drag` goes about speed / drag before it stops.
    const add = (angle, speed, extra) =>
      sparks.push({ x: s.x, y: s.y, vx: Math.cos(angle) * speed, vy: Math.sin(angle) * speed, age: 0, life: rand(1.3, 2), drag: 1.6, colour: s.colour, size: (day ? 2.6 : 2.4) * unit(), ...extra });
    if (!day) glows.push({ x: s.x, y: s.y, colour: "#fffbe8", r: size * 0.3, age: 0, life: 0.25, flash: true }); // the flash as it goes
    if (PICTURES[s.shape]) {
      // Each spark goes where it belongs and hangs there a while.
      const far = size * 0.92;
      for (const at of plot(s.shape)) {
        const [dx, dy] = [at.x * far, at.y * far];
        add(Math.atan2(dy, dx), Math.hypot(dx, dy) * 3.6, { colour: at.colour, drag: 3.6, fall: 0.09, life: rand(2.7, 3.4), size: (day ? 3 : 3.6) * unit(), steady: true });
      }
    } else if (s.shape === "bang") {
      for (let i = 0; i < 16; i++) add(rand(0, Math.PI * 2), size * rand(1.2, 2.4), { colour: "#fffbe8", life: rand(0.15, 0.4), drag: 4 });
    } else if (s.shape === "ring") {
      const tilt = rand(0.45, 1);
      const spin = rand(0, Math.PI);
      for (let i = 0; i < 40; i++) {
        const a = (i / 40) * Math.PI * 2;
        const ex = Math.cos(a);
        const ey = Math.sin(a) * tilt;
        const angle = Math.atan2(ex * Math.sin(spin) + ey * Math.cos(spin), ex * Math.cos(spin) - ey * Math.sin(spin));
        add(angle, size * 1.6 * Math.hypot(ex, ey), { colour: i % 2 ? second : s.colour });
      }
    } else if (s.shape === "willow") {
      for (let i = 0; i < 80; i++) add(rand(0, Math.PI * 2), size * 2.6 * Math.sqrt(rand(0.2, 1)), { colour: GOLD, life: rand(2.4, 3.4), drag: 2.6, fall: 0.5 });
    } else {
      const crackle = s.shape === "crackle";
      for (let i = 0; i < 90; i++) add(rand(0, Math.PI * 2), size * 1.6 * Math.sqrt(rand(0.1, 1)), { colour: i % 3 ? s.colour : second, crackle: crackle && Math.random() < 0.6 });
    }
    // By day it leaves a cloud of smoke where the sparks went.
    if (day)
      for (let i = 0; i < 10; i++) {
        const a = rand(0, Math.PI * 2);
        const d = size * Math.sqrt(Math.random()) * 0.55;
        smoke.push({ x: s.x + Math.cos(a) * d, y: s.y + Math.sin(a) * d, r: size * rand(0.22, 0.36), age: -rand(0.1, 0.6), life: rand(5, 9) });
      }
  }

  function step(dt) {
    const blow = wind() * 30 * unit();
    for (const s of shells) {
      s.vy += s.g * dt;
      s.x += s.vx * dt;
      s.y += s.vy * dt;
      if (!dark() || Math.random() < 0.7) sparks.push({ x: s.x, y: s.y, vx: rand(-8, 8), vy: rand(10, 30), age: 0, life: rand(0.3, 0.6), drag: 2, colour: GOLD, size: 1.2 * unit(), trail: true });
    }
    for (const s of shells.filter((s) => s.vy >= -12)) burst(s);
    shells = shells.filter((s) => s.vy < -12);
    const keep = dark() ? 7 : 4; // where a spark has been, for its streak
    for (const p of sparks) {
      p.age += dt;
      (p.path ||= []).push(p.x, p.y);
      if (p.path.length > keep * 2) p.path.splice(0, p.path.length - keep * 2);
      const slow = Math.exp(-p.drag * dt);
      p.vx = p.vx * slow + blow * dt;
      p.vy = p.vy * slow + GRAVITY * unit() * (p.fall ?? 0.28) * dt;
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      if (p.crackle && !p.popped && p.age > p.life * 0.7) {
        p.popped = true;
        p.colour = "#fffbe8";
        p.size *= 1.8;
        p.life = p.age + 0.12;
      }
    }
    sparks = sparks.filter((p) => p.age < p.life);
    for (const m of smoke) {
      m.age += dt;
      m.x += blow * 0.8 * dt;
      m.y -= 4 * dt;
      m.r += 3 * unit() * dt;
    }
    smoke = smoke.filter((m) => m.age < m.life);
    for (const g of glows) g.age += dt;
    glows = glows.filter((g) => g.age < g.life);
  }

  function paint() {
    ctx.clearRect(0, 0, innerWidth, innerHeight);
    const night = dark();
    const veil = 1 - 0.45 * Math.min(1, muffled() / 0.6); // thin cloud dims them
    for (const m of smoke) {
      if (m.age < 0) continue;
      const puff = ctx.createRadialGradient(m.x, m.y, 0, m.x, m.y, m.r);
      puff.addColorStop(0, "rgba(246, 243, 250, 0.32)");
      puff.addColorStop(0.55, "rgba(236, 232, 242, 0.18)");
      puff.addColorStop(1, "rgba(236, 232, 242, 0)");
      ctx.globalAlpha = Math.min(1, m.age * 3) * (1 - m.age / m.life) * veil;
      ctx.fillStyle = puff;
      ctx.fillRect(m.x - m.r, m.y - m.r, m.r * 2, m.r * 2);
    }
    ctx.globalCompositeOperation = night ? "lighter" : "source-over";
    ctx.lineCap = "round";
    for (const p of sparks) {
      const left = 1 - p.age / p.life;
      ctx.globalAlpha = (p.trail ? 0.5 : 1) * (p.steady ? Math.min(1, left * 2.4) : left * left) * veil;
      ctx.strokeStyle = p.colour;
      ctx.lineWidth = p.size;
      // After dark a spark leaves a streak behind it.
      ctx.beginPath();
      const path = p.path || [];
      ctx.moveTo(path[0] ?? p.x, path[1] ?? p.y);
      for (let i = 2; i < path.length; i += 2) ctx.lineTo(path[i], path[i + 1]);
      ctx.lineTo(p.x, p.y);
      ctx.stroke();
      if (night && !p.trail) {
        // A halo round each one.
        ctx.globalAlpha *= 0.22;
        ctx.fillStyle = p.colour;
        ctx.beginPath();
        ctx.arc(p.x, p.y, p.size * 2.4, 0, Math.PI * 2);
        ctx.fill();
      }
    }
    for (const g of glows) {
      const t = g.age / g.life;
      const glow = ctx.createRadialGradient(g.x, g.y, 0, g.x, g.y, g.r * (0.6 + t * 0.6));
      glow.addColorStop(0, g.colour);
      glow.addColorStop(1, "transparent");
      ctx.globalAlpha = (g.flash ? 0.3 : 0.55) * (1 - t) * (night ? 1 : 0.5);
      ctx.fillStyle = glow;
      ctx.fillRect(g.x - g.r * 1.3, g.y - g.r * 1.3, g.r * 2.6, g.r * 2.6);
    }
    ctx.globalCompositeOperation = "source-over";
    ctx.globalAlpha = 1;
  }

  function frame(now) {
    const dt = Math.min(0.05, (now - last) / 1000);
    last = now;
    step(dt);
    paint();
    if (shells.length || sparks.length || smoke.length || glows.length) requestAnimationFrame(frame);
    else running = false;
  }

  function start() {
    if (running) return;
    running = true;
    fit();
    last = performance.now();
    requestAnimationFrame(frame);
  }

  // For those who would rather nothing moved: a few bursts, drawn still.
  // pictures: of these.
  function stillLife(count = 3, pictures = null) {
    fit();
    ctx.clearRect(0, 0, innerWidth, innerHeight);
    if (!dark()) return;
    for (let i = 0; i < count; i++) {
      const r = 70 * unit() * rand(0.8, 1.2);
      // A picture where you can see all of it: beside what is on the page.
      const x = innerWidth * (pictures ? 0.14 + (0.72 * i) / Math.max(1, count - 1) : 0.12 + (0.76 * (i + 0.5)) / count) + (pictures ? 0 : rand(-30, 30));
      const y = pictures ? r * 1.4 + innerHeight * rand(0.04, 0.12) : innerHeight * rand(0.12, 0.3);
      const colour = COLOURS[i % COLOURS.length];
      ctx.globalCompositeOperation = "lighter";
      ctx.strokeStyle = colour;
      ctx.lineWidth = 2 * unit();
      ctx.lineCap = "round";
      ctx.globalAlpha = muffled() > 0.6 ? 0.25 : 0.85;
      if (pictures) {
        for (const at of plot(pictures[i % pictures.length])) {
          ctx.fillStyle = at.colour;
          ctx.beginPath();
          ctx.arc(x + at.x * r * 1.25, y + at.y * r * 1.25, 2 * unit(), 0, Math.PI * 2);
          ctx.fill();
        }
        continue;
      }
      for (let k = 0; k < 28; k++) {
        const a = (k / 28) * Math.PI * 2;
        ctx.beginPath();
        ctx.moveTo(x + Math.cos(a) * r * 0.35, y + Math.sin(a) * r * 0.35);
        ctx.lineTo(x + Math.cos(a) * r, y + Math.sin(a) * r + r * 0.12);
        ctx.stroke();
      }
    }
    ctx.globalCompositeOperation = "source-over";
    ctx.globalAlpha = 1;
  }

  function clear() {
    shells = [];
    sparks = [];
    smoke = [];
    glows = [];
    fit();
    ctx.clearRect(0, 0, innerWidth, innerHeight);
  }

  addEventListener("resize", () => {
    if (!running) return;
    fit();
  });

  return {
    launch,
    burstAt,
    stillLife,
    clear,
    get flying() {
      return shells.length + sparks.length;
    },
    get bursts() {
      return bursts;
    },
  };
}
