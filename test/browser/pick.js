// Which browser tests a change can affect, so that the holidays, which take a
// long while, are only tested when something they are made of has changed.
//
// The tests in test/browser are for workspaces, Open / Find, tabs and the new
// tab page as such: they always run. Those in test/browser/farm are for the
// farm: one file per holiday, named after the module that runs it
// (extension/ui/easter.js: farm/easter.test.js), and a few for the farm itself.

import fs from "node:fs";
import path from "node:path";
import { ROOT } from "../helpers.js";

const UI = "extension/ui/";
const LIB = "extension/lib/";

// What every day on the farm is made of: these affect all of it.
export const SHARED = [
  ...["newtab.js", "newtab.css", "newtab.html", "animals.js", "birds.js", "shade.js", "weather.js", "dom.js"].map((f) => UI + f),
  ...["sky.js", "holidays.js", "weather.js"].map((f) => LIB + f),
  "test/browser/browser.js",
  "test/browser/farm/farm.js",
];

// What imports don't tell: the page hands its fireworks to the holidays, and the
// settings and the title bars have a part in them.
const ALSO = { [UI + "fireworks.js"]: ["newyear", "lunar"], [UI + "options.js"]: ["holidays", "weather"], [UI + "options.html"]: ["holidays", "weather"], [UI + "parade.js"]: ["holidays"] };

export const coreTests = () => list("test/browser");
export const farmTests = () => list("test/browser/farm");
const list = (dir) =>
  fs
    .readdirSync(path.join(ROOT, dir))
    .filter((f) => f.endsWith(".test.js"))
    .map((f) => f.replace(".test.js", ""))
    .sort();
export const holidays = () => farmTests().filter((name) => fs.existsSync(path.join(ROOT, UI, name + ".js")) && !SHARED.includes(UI + name + ".js"));

// A module and all it imports, but not through the shared ones.
function madeOf(file, seen = new Set()) {
  if (seen.has(file) || !fs.existsSync(path.join(ROOT, file))) return seen;
  seen.add(file);
  const text = fs.readFileSync(path.join(ROOT, file), "utf8");
  for (const [, to] of text.matchAll(/^(?:import|export)\b[^;]*?from "(\.[^"]+)"/gm)) {
    const next = path.posix.join(path.posix.dirname(file), to);
    if (!SHARED.includes(next)) madeOf(next, seen);
  }
  return seen;
}

// `changed`: paths from the root of the repository. Returns the names of the
// test files to run: { core, farm }.
export function pick(changed) {
  const farm = new Set();
  let core = false;
  const everything = farmTests();
  const parts = Object.fromEntries(holidays().map((name) => [name, madeOf(UI + name + ".js")]));
  // The new tab page's own modules, without those of its search box.
  const box = madeOf(UI + "finder.js");
  const page = new Set([...madeOf(UI + "newtab.js"), ...madeOf(UI + "animals.js")].filter((f) => !box.has(f)));
  for (const file of changed) {
    const test = file.match(/^test\/browser\/farm\/(.+)\.test\.js$/)?.[1];
    if (test) {
      if (everything.includes(test)) farm.add(test); // else it is gone
      continue;
    }
    if (/^(extension|server|test|native-host)\/|^package(-lock)?\.json$/.test(file)) core = true;
    if (SHARED.includes(file)) for (const name of everything) farm.add(name);
    for (const name of ALSO[file] || []) farm.add(name);
    const users = Object.keys(parts).filter((name) => parts[name].has(file));
    if (users.length) for (const name of users) farm.add(name);
    // Drawn on the page, but by no holiday in particular.
    else if (page.has(file)) for (const name of everything) farm.add(name);
  }
  return { core: core ? coreTests() : [], farm: [...farm].sort() };
}
