// What the farm tests share: a new tab page on a given day, and ways to ask it
// what is going on.

import test from "node:test";
import assert from "node:assert/strict";
import { EXTENSION_ID, launch, startSite, until } from "../browser.js";

// One thing that happens on the farm, in a browser of its own, so that these can
// run side by side. The window has a workspace with two tabs, and there is a
// closed one, so there are cards; `page` is a new tab page as the browser opens it.
export function farmTest(name, fn) {
  test(name, async (t) => {
    const site = await startSite();
    const b = await launch();
    t.after(async () => {
      await b.close();
      site.stop();
    });
    const [win] = await b.windows();
    const errors = [];
    await b.openTab(win.id, site.page("a"));
    await b.openTab(win.id, site.page("b"));
    await until(async () => (await b.state(win.id)).unsavedTabs === 2, "tabs to open");
    await b.call("adoptWindow", { windowId: win.id, name: "One" });
    await b.call("createWorkspace", { name: "Two", open: false });
    const page = await b.context.newPage();
    page.on("pageerror", (e) => errors.push(e.message));
    await page.goto("chrome://newtab");
    await page.locator(".card").first().waitFor();
    await fn({ t, b, errors, page });
  });
}

// A new tab page on Memorial Day, and ways to ask it about the poppies and the flag.
export async function memorialPage(context, errors) {
  const page = await context.newPage();
  page.on("pageerror", (e) => errors.push(e.message));
  const go = async (when, on = page, settled = true) => {
    await on.goto(`chrome-extension://${EXTENSION_ID}/ui/newtab.html?at=${when}&tz=America/New_York`);
    if (settled) await until(async () => on.evaluate(() => globalThis.farm && farm.animals.length >= 4 && farm.animals.every((a) => a.state !== "fall")), "the animals to land");
  };
  const poppies = (on = page) => on.evaluate(() => [...document.querySelectorAll("#scene [data-poppy]")].map((el) => el.dataset.poppy));
  const kept = (on = page) => on.evaluate(() => JSON.parse(localStorage.getItem("tabstead.memorial")));
  const laid = (on = page) => on.evaluate(() => document.querySelectorAll("#scene .flagpole .laid > g").length);
  // How far up the pole the flag is, 0 … 1, by where it is drawn; null when it isn't out.
  const height = (on = page) =>
    on.evaluate(() => {
      const el = document.querySelector("#scene .staff-flag");
      return el && Number(((-new DOMMatrix(getComputedStyle(el).transform).f - 27) / 122).toFixed(2));
    });
  const click = (key, on = page) =>
    on.evaluate((key) => {
      const box = document.querySelector(`#scene [data-poppy="${key}"]`).getBoundingClientRect();
      document.getElementById("scene").dispatchEvent(new MouseEvent("click", { bubbles: true, clientX: box.x + box.width / 2, clientY: box.y + box.height * 0.3 }));
    }, key);
  const rancher = (what) => page.evaluate((what) => !!farm.rancher && (farm.rancher.state === what || farm.rancher.el.classList.contains(what)), what);
  // So many poppies laid already.
  const start = async (many) => {
    await go("2027-05-31T10:00", page, false);
    await page.evaluate((laid) => localStorage.setItem("tabstead.memorial", JSON.stringify({ year: 2027, picked: [], laid })), many);
  };
  const done = async () => {
    await page.evaluate(() => localStorage.removeItem("tabstead.memorial"));
    await page.close();
    assert.deepEqual(errors, []);
  };
  return { page, go, poppies, kept, laid, height, click, rancher, start, done };
}

// A new tab page on Father's Day, and ways to ask it about the bulls and what they fixed.
export async function fathersPage(context, errors) {
  const page = await context.newPage();
  page.on("pageerror", (e) => errors.push(e.message));
  const go = async (when, on = page, settled = true) => {
    await on.goto(`chrome-extension://${EXTENSION_ID}/ui/newtab.html?at=${when}&tz=America/New_York`);
    if (settled) await until(async () => on.evaluate(() => globalThis.farm && farm.animals.length >= 4 && farm.animals.every((a) => a.state !== "fall")), "the animals to land");
  };
  const kept = (on = page) => on.evaluate(() => JSON.parse(localStorage.getItem("tabstead.fathers")));
  const bulls = () => page.evaluate(() => farm.animals.filter((a) => a.kind === "bull").map((a) => a.state));
  // On one of the things they fix.
  const click = (key, on = page) =>
    on.evaluate((key) => {
      const box = document.querySelector(`#scene [data-fix="${key}"], .props [data-fix="${key}"]`).getBoundingClientRect();
      document.getElementById("scene").dispatchEvent(new MouseEvent("click", { bubbles: true, detail: 1, clientX: box.x + box.width / 2, clientY: box.y + box.height / 2 }));
    }, key);
  // On a bull with nothing to do.
  const tap = (on = page) =>
    on.evaluate(() => {
      const a = farm.animals.find((a) => a.kind === "bull" && !a.job && ["walk", "graze", "nap", "look", "stand"].includes(a.state));
      const box = a.el.getBoundingClientRect();
      const at = { bubbles: true, pointerId: 1, button: 0, clientX: box.x + box.width / 2, clientY: box.y + box.height / 2 };
      a.el.setPointerCapture = () => {}; // there is no such pointer
      a.el.dispatchEvent(new PointerEvent("pointerdown", at));
      a.el.dispatchEvent(new PointerEvent("pointerup", at));
    });
  await go("2027-06-10T13:00", page, false);
  await page.evaluate(() => localStorage.removeItem("tabstead.fathers"));
  const done = async () => {
    await page.evaluate(() => localStorage.removeItem("tabstead.fathers"));
    await page.close();
    assert.deepEqual(errors, []);
  };
  return { page, go, kept, bulls, click, tap, done };
}

// A new tab page on Independence Day, and ways to ask it about the show, the
// silo and the watermelon.
export async function julyPage(context, errors) {
  const page = await context.newPage();
  page.on("pageerror", (e) => errors.push(e.message));
  const go = async (when, on = page, settled = true) => {
    await on.goto(`chrome-extension://${EXTENSION_ID}/ui/newtab.html?at=${when}&tz=America/New_York`);
    if (settled) await until(async () => on.evaluate(() => globalThis.farm && farm.animals.length >= 4 && farm.animals.every((a) => a.state !== "fall")), "the animals to land");
  };
  const kept = (on = page) => on.evaluate(() => JSON.parse(localStorage.getItem("tabstead.july")));
  // On the middle of what a selector finds, or a point, as the page would get it.
  const click = (what, on = page) =>
    on.evaluate((what) => {
      const box = typeof what === "string" ? document.querySelector(what).getBoundingClientRect() : { x: what[0], y: what[1], width: 0, height: 0 };
      document.getElementById("scene").dispatchEvent(new MouseEvent("click", { bubbles: true, clientX: box.x + box.width / 2, clientY: box.y + box.height / 2 }));
    }, what);
  const rancher = () => page.evaluate(() => farm.rancher && { state: farm.rancher.state, says: farm.rancher.bubble.textContent });
  const into = () => page.evaluate(() => july.into);
  await go("2027-06-10T13:00", page, false);
  await page.evaluate(() => localStorage.removeItem("tabstead.july"));
  const done = async () => {
    await page.evaluate(() => localStorage.removeItem("tabstead.july"));
    await page.close();
    assert.deepEqual(errors, []);
  };
  return { page, go, kept, click, rancher, into, done };
}

export async function columbusPage(context, errors) {
  const { page, go, click, rancher, done } = await julyPage(context, errors);
  const forget = () => page.evaluate(() => localStorage.removeItem("tabstead.columbus"));
  await forget();
  // Everything said out at sea that can still be read.
  const said = () => page.evaluate(() => [...document.querySelectorAll(".calls .says")].map((el) => el.textContent));
  return { page, go, click, rancher, said, done: async () => (await forget(), done()) };
}

// Halloween; and all that is said that belongs to nobody's own bubble.
export async function halloweenPage(context, errors) {
  const { page, go, click, rancher, done } = await julyPage(context, errors);
  const forget = () => page.evaluate(() => localStorage.removeItem("tabstead.halloween"));
  await forget();
  const called = () => page.evaluate(() => [...document.querySelectorAll(".calls .says")].map((el) => el.textContent));
  const said = () => page.evaluate(() => farm.animals.map((a) => a.el.querySelector(".says").textContent));
  // { pumpkin: { face, lit } }
  const pumpkins = (on = page) => on.evaluate(() => Object.fromEntries([...document.querySelectorAll("#scene [data-pumpkin]")].map((el) => [el.dataset.pumpkin, { face: el.dataset.face, lit: el.dataset.lit === "true" }])));
  return { page, go, click, rancher, called, said, pumpkins, done: async () => (await forget(), done()) };
}

// Veterans Day.
export async function veteransPage(context, errors) {
  const { page, go, click, rancher, done } = await julyPage(context, errors);
  const forget = () => page.evaluate(() => localStorage.removeItem("tabstead.veterans"));
  await forget();
  const kept = (on = page) => on.evaluate(() => JSON.parse(localStorage.getItem("tabstead.veterans")));
  const called = () => page.evaluate(() => [...document.querySelectorAll(".calls .says")].map((el) => el.textContent));
  const said = () => page.evaluate(() => farm.animals.map((a) => a.el.querySelector(".says").textContent));
  return { page, go, click, rancher, kept, called, said, done: async () => (await forget(), done()) };
}

// Thanksgiving.
export async function thanksgivingPage(context, errors) {
  const { page, go, rancher, done } = await julyPage(context, errors);
  // As if he had already been after it so many times that year.
  const tried = (tries) => page.evaluate((tries) => localStorage.setItem("tabstead.thanksgiving", JSON.stringify({ year: 2027, tries })), tries);
  const forget = () => page.evaluate(() => localStorage.removeItem("tabstead.thanksgiving"));
  await forget();
  const turkey = (on = page) => on.evaluate(() => { const t = thanksgiving.turkey; return t && { pose: t.pose, x: t.x, y: t.y, says: t.el.querySelector(".says").textContent, wears: ["in-hay", "as-crow", "napkined", "in-hat"].filter((what) => t.el.classList.contains(what)) }; });
  const tap = (on = page) => on.evaluate(() => thanksgiving.turkey.el.dispatchEvent(new MouseEvent("click", { bubbles: true })));
  const duty = (on = page) => on.evaluate(() => thanksgiving.duty?.name ?? null);
  const said = () => page.evaluate(() => farm.animals.map((a) => a.el.querySelector(".says").textContent));
  const says = (words, seconds = 12) => until(async () => (await rancher())?.says === words, `"${words}"`, seconds * 1000);
  const over = () => until(async () => page.evaluate(() => !thanksgiving.duty && farm.animals.every((a) => !a.job) && !document.querySelector(".in-hay, .as-crow, .dropped-card, .balloon, .ropes")), "that done, and nothing left of it", 15_000);
  return { page, go, rancher, tried, turkey, tap, duty, said, says, over, done: async () => (await forget(), done()) };
}

// Hanukkah.
export async function hanukkahPage(context, errors) {
  const { page, go, rancher, done } = await julyPage(context, errors);
  const forget = () => page.evaluate(() => localStorage.removeItem("tabstead.hanukkah"));
  await forget();
  const state = () => page.evaluate(() => hanukkah.state);
  const duty = () => page.evaluate(() => hanukkah.duty?.name ?? null);
  const said = () => page.evaluate(() => farm.animals.map((a) => a.el.querySelector(".says").textContent));
  const says = (words, seconds = 12) => until(async () => (await rancher())?.says === words, `"${words}"`, seconds * 1000);
  // What is said when the old lantern is clicked.
  const ask = () => page.evaluate(() => (document.querySelector(".old-lantern svg").dispatchEvent(new MouseEvent("click", { bubbles: true })), [...document.querySelectorAll(".calls .says")].at(-1).textContent));
  const over = (seconds = 15) => until(async () => page.evaluate(() => !hanukkah.duty && farm.animals.every((a) => !a.job) && !document.querySelector(".ladder, .up-ladder, .dreidel.giant, .pile")), "that done, and nothing left of it", seconds * 1000);
  return { page, go, rancher, state, duty, said, says, ask, over, done: async () => (await forget(), done()) };
}

// Christmas, and December up to it.
export async function christmasPage(context, errors) {
  const { page, go, rancher, done } = await julyPage(context, errors);
  const forget = () => page.evaluate(() => ["tabstead.christmas", "tabstead.hanukkah"].forEach((key) => localStorage.removeItem(key)));
  await forget();
  // As if so much had been hung, and opened, already that year.
  const as = (more) => page.evaluate((more) => localStorage.setItem("tabstead.christmas", JSON.stringify({ year: 2026, hung: 0, star: false, opened: [], pig: null, ...more })), more);
  const kept = () => page.evaluate(() => JSON.parse(localStorage.getItem("tabstead.christmas")));
  const duty = () => page.evaluate(() => christmas.duty?.name ?? null);
  const tap = (what, on = page) => on.evaluate((what) => document.querySelector(what).dispatchEvent(new MouseEvent("click", { bubbles: true })), what);
  const card = (on = page) => on.evaluate(() => document.querySelector(".xm-says b")?.textContent ?? null);
  // Everything that is being said, by whomever.
  const said = () => page.evaluate(() => [...document.querySelectorAll("#animals .says.show")].map((el) => el.textContent));
  const hears = (words, seconds = 15) => until(async () => (await said()).includes(words), `"${words}"`, seconds * 1000);
  const says = (words, seconds = 15) => until(async () => (await rancher())?.says === words, `"${words}"`, seconds * 1000);
  const over = (seconds = 15) => until(async () => page.evaluate(() => !christmas.duty && farm.animals.every((a) => !a.job) && !document.querySelector(".xm-sleigh, .xm-wire, .xm-lyric, .xm-pop")), "that done, and nothing left of it", seconds * 1000);
  return { page, go, rancher, as, kept, duty, tap, card, said, hears, says, over, done: async () => (await forget(), done()) };
}
