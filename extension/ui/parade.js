// Animals strolling along the title bar of the Open/Find window, after its
// name. Only text: the title is written anew a few times a second.

const ANIMALS = ["🐮", "🐶", "🐷", "🐔", "🐴", "🐰", "🐱", "🐭", "🐹", "🦊", "🐻", "🐼", "🐨", "🐸", "🐵", "🐯", "🦁", "🐺", "🐥", "🦄"];
// Steps from one end to the other. The title bar gives a title about 400 points
// of the window's 760 and cuts the middle out of a longer one: after
// "TabStead", 51 steps fit and 53 don't (Brave on macOS).
const TRACK = 46;
const WIDE = 3; // steps an animal takes up
const MOST = 3; // at a time
const TICK_MS = 120;

const STEP = "\u2002"; // ordinary spaces in a title are run together; these aren't
const END = "\u2800"; // looks empty but isn't a space, so the end of the track isn't trimmed off

// `random`: like Math.random. tick() moves everything on and returns the track.
export function createParade(random = Math.random) {
  const between = (from, to) => from + Math.floor(random() * (to - from + 1));
  let bag = []; // everyone has a turn before anyone comes again
  let walking = []; // { animal, at, way: 1 | -1, pace, wait }
  let next = between(2, 6); // ticks until another may come

  const free = (at, but) => walking.every((w) => w === but || Math.abs(w.at - at) >= WIDE + 1);

  function enter() {
    const way = random() < 0.5 ? 1 : -1;
    const at = way === 1 ? 0 : TRACK - WIDE;
    if (!free(at)) return;
    if (!bag.length) bag = ANIMALS.filter((a) => walking.every((w) => w.animal !== a));
    const [animal] = bag.splice(between(0, bag.length - 1), 1);
    walking.push({ animal, at, way, pace: between(1, 4), wait: 1 });
  }

  function move(w) {
    if (--w.wait > 0) return;
    w.wait = w.pace;
    const whim = random();
    if (whim < 0.03) return void (w.wait = between(6, 22)); // stands about
    if (whim < 0.05) w.way = -w.way; // changes its mind
    else if (whim < 0.08) w.pace = between(1, 4);
    if (free(w.at + w.way, w)) w.at += w.way;
    else if (random() < 0.4) w.way = -w.way; // somebody is in the way
  }

  return {
    tick() {
      walking.forEach(move);
      walking = walking.filter((w) => w.at >= 0 && w.at <= TRACK - WIDE); // off either end
      if (--next <= 0) {
        if (walking.length < MOST) enter();
        next = between(8, 45);
      }
      let track = "";
      let at = 0;
      for (const w of [...walking].sort((a, b) => a.at - b.at)) {
        track += STEP.repeat(w.at - at) + w.animal;
        at = w.at + WIDE;
      }
      return track + STEP.repeat(TRACK - at) + END;
    },
  };
}

export function startParade() {
  if (matchMedia("(prefers-reduced-motion: reduce)").matches) return;
  const name = document.title;
  const parade = createParade();
  setInterval(() => (document.title = `${name} ${parade.tick()}`), TICK_MS);
}
