// Runs the browser tests, a few at a time, each in a browser of its own.
//
//   npm run test:browser                     what your changes can affect (see pick.js)
//   npm run test:browser -- easter finder    these files
//   npm run test:browser -- --core           all but the farm
//   npm run test:browser -- --all            everything; takes about 20 minutes
//   npm run test:browser -- --since v0.2.0   what has changed since then
//
// Your changes are what isn't pushed yet, committed or not. JOBS=2 runs fewer
// at a time: much of the farm goes by the clock and fails on a computer that is
// too busy, so whatever fails is run once more, by itself.

import { execFileSync, spawn } from "node:child_process";
import fs from "node:fs";
import path from "node:path";
import { ROOT } from "../helpers.js";
import { coreTests, farmTests, pick } from "./pick.js";

const JOBS = Number(process.env.JOBS) || 4;
const LIMIT = 15 * 60_000;

const args = process.argv.slice(2);
const option = (name) => {
  const at = args.indexOf(name);
  return at < 0 ? null : args.splice(at, 2)[1] || "";
};
const flag = (name) => args.includes(name) && !!args.splice(args.indexOf(name), 1);
const git = (...a) => execFileSync("git", a, { cwd: ROOT, encoding: "utf8", stdio: ["ignore", "pipe", "ignore"] }).trim();

function changes(since) {
  let base = since;
  for (const ref of since ? [] : ["@{upstream}", "origin/main"]) {
    try {
      base ||= git("merge-base", "HEAD", ref);
    } catch {
      // no such branch: try the next
    }
  }
  const lines = (text) => text.split("\n").filter(Boolean);
  return [...new Set([...lines(git("diff", "--name-only", "--no-renames", base || "HEAD")), ...lines(git("ls-files", "--others", "--exclude-standard"))])];
}

function choose() {
  const since = option("--since");
  if (flag("--all")) return { core: coreTests(), farm: farmTests() };
  if (flag("--core")) return { core: coreTests(), farm: [] };
  if (args.length) {
    const unknown = args.filter((a) => !coreTests().includes(a) && !farmTests().includes(a));
    if (unknown.length) {
      console.error(`No such tests: ${unknown.join(", ")}\nThere are: ${[...coreTests(), ...farmTests()].join(", ")}`);
      process.exit(2);
    }
    return { core: coreTests().filter((n) => args.includes(n)), farm: farmTests().filter((n) => args.includes(n)) };
  }
  const changed = changes(since);
  console.log(changed.length ? `Changed: ${changed.join(", ")}` : "Nothing has changed that isn't pushed. Name some tests, or use --core, --all or --since.");
  return pick(changed);
}

// Every test of a file is run on its own.
function testsOf(file) {
  const text = fs.readFileSync(path.join(ROOT, file), "utf8");
  return [...text.matchAll(/^(?:test|farmTest)\(("(?:[^"\\]|\\.)*")/gm)].map(([, name]) => ({ file, name: JSON.parse(name) }));
}

function run({ file, name }) {
  return new Promise((resolve) => {
    const started = Date.now();
    const pattern = "^" + name.replace(/[.*+?^${}()|[\]\\/]/g, "\\$&");
    const child = spawn(process.execPath, ["--test", "--test-reporter=spec", `--test-name-pattern=${pattern}`, file], { cwd: ROOT, stdio: ["ignore", "pipe", "pipe"], detached: true });
    let out = "";
    for (const stream of [child.stdout, child.stderr]) stream.on("data", (d) => (out += d));
    running.add(child);
    const timer = setTimeout(() => ((out += "\nStopped: it took too long.\n"), stop(child)), LIMIT);
    child.on("close", (code) => {
      clearTimeout(timer);
      running.delete(child);
      const passed = Number(out.match(/^ℹ pass (\d+)/m)?.[1] || 0);
      resolve({ ok: code === 0 && passed > 0, out, seconds: Math.round((Date.now() - started) / 1000) });
    });
  });
}

// With the browsers it started.
const running = new Set();
function stop(child) {
  try {
    process.kill(-child.pid, "SIGKILL");
  } catch {
    // it has just ended
  }
}
for (const signal of ["SIGINT", "SIGTERM"])
  process.on(signal, () => {
    for (const child of running) stop(child);
    process.exit(130);
  });

const { core, farm } = choose();
const files = [...core.map((n) => `test/browser/${n}.test.js`), ...farm.map((n) => `test/browser/farm/${n}.test.js`)];
const tests = files.flatMap(testsOf);
if (!tests.length) {
  console.log("No browser tests to run.");
  process.exit(0);
}
const skipped = farmTests().filter((n) => !farm.includes(n));
console.log(`Running ${tests.length} tests: ${[...core, ...farm].join(", ")}`);
if (skipped.length) console.log(`Not affected, so left out: ${skipped.join(", ")}`);

const failed = [];
const queue = [...tests];
const say = (mark, test, r, more = "") => console.log(`${mark} ${path.basename(test.file, ".test.js")}: ${test.name} (${r.seconds} s)${more}`);
await Promise.all(
  Array.from({ length: JOBS }, async () => {
    for (let test; (test = queue.shift()); ) {
      const r = await run(test);
      say(r.ok ? "✔" : "✖", test, r);
      if (!r.ok) failed.push({ test, first: r.out });
    }
  })
);

const report = (out) => (out.split("✖ failing tests:")[1] || out).trim().split("\n").slice(0, 40).join("\n");
const broken = [];
if (failed.length) console.log(`\nOnce more, one at a time: ${failed.length}`);
for (const { test, first } of failed) {
  const r = await run(test);
  if (r.ok) say("✔", test, r, ` — failed the first time:\n${report(first).split("\n").slice(0, 20).join("\n")}`);
  else broken.push(test), say("✖", test, r, `\n${report(r.out)}`);
}
console.log(`\n${tests.length - broken.length} of ${tests.length} passed${failed.length > broken.length ? `, ${failed.length - broken.length} of them the second time` : ""}.`);
process.exit(broken.length ? 1 : 0);
