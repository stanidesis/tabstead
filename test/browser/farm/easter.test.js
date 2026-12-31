import assert from "node:assert/strict";
import { dblclickBarn, EXTENSION_ID, until } from "../browser.js";
import { farmTest } from "./farm.js";

farmTest("Easter: the rabbit hides a dozen eggs, each hatches a chick, their mother fetches them, the rancher is a rabbit, and the eggs are rolled", async ({ t, b, errors }) => {
  const page = await b.context.newPage();
  page.on("pageerror", (e) => errors.push(e.message));
  const go = async (when, on = page, more = "", settled = true) => {
    await on.goto(`chrome-extension://${EXTENSION_ID}/ui/newtab.html?at=${when}&tz=America/New_York${more}`);
    if (settled) await until(async () => on.evaluate(() => globalThis.farm && farm.animals.length >= 4 && farm.animals.every((a) => a.state !== "fall")), "the animals to land");
  };
  const eggs = (on = page) => on.evaluate(() => [...document.querySelectorAll("#scene [data-egg]")].map((el) => el.dataset.egg).sort());
  const worn = (on = page) =>
    on.evaluate(() => {
      const seen = (el, what) => getComputedStyle(el.querySelector(what)).display === "inline";
      const count = (what) => farm.animals.filter((a) => seen(a.el, what)).length;
      return { spring: count(".easter"), woolly: count(".woolhat"), straw: count(".fools-hat"), of: farm.animals.length };
    });
  // A click in the middle of one, as the page would get it.
  const click = (key, on = page) =>
    on.evaluate((key) => {
      const box = document.querySelector(`#scene [data-egg="${key}"]`).getBoundingClientRect();
      document.getElementById("scene").dispatchEvent(new MouseEvent("click", { bubbles: true, clientX: box.x + box.width / 2, clientY: box.y + box.height / 2 }));
      return [...document.querySelectorAll(".put-right")].at(-1)?.textContent;
    }, key);
  const chicks = (on = page) => on.evaluate(() => document.querySelectorAll(".chick:not([hidden])").length);

  // Saturday evening: there are none, until it has been.
  await go("2027-03-27T12:00");
  await page.evaluate(() => localStorage.removeItem("tabstead.easter"));
  assert.deepEqual(await eggs(), []);
  assert.equal((await worn()).spring, 0, "not yet");
  const comes = await page.evaluate(async () => {
    const { rabbitComes, wallClock } = await import("../lib/holidays.js");
    const t = wallClock(new Date(rabbitComes(2027, "America/New_York") - 1500), "America/New_York");
    return [t.hour, t.minute, t.second].map((n) => String(n).padStart(2, "0")).join(":");
  });
  await go(`2027-03-27T${comes}`, page, "", false);
  await until(async () => page.evaluate(() => !!document.querySelector(".rabbit")), "the rabbit", 8000);
  await until(async () => page.evaluate(() => document.querySelector(".rabbit")?.dataset.pose === "freeze"), "it to be caught in the act", 25_000);
  assert.equal(await page.evaluate(() => getComputedStyle(document.querySelector(".rabbit .hidden-egg")).display), "inline", "an egg behind its back");
  assert.equal((await eggs()).length, 1, "the first is hidden");
  await until(async () => (await eggs()).length === 3 && (await page.evaluate(() => !document.querySelector(".rabbit, .tossed-egg"))), "three hidden, and it gone", 30_000);
  assert.equal(await click((await eggs())[0]), "not till tomorrow!");
  assert.equal((await eggs()).length, 3);
  await go("2027-03-27T23:00");
  await until(async () => (await eggs()).length === 12, "all twelve by night");

  // Sunday. In the cold the ears and bonnets go on instead of the woolly hats.
  await go("2027-03-28T09:00", page, "&weather=0&temp=-5");
  const dressed = await worn();
  assert.deepEqual([dressed.spring, dressed.woolly], [dressed.of, 0]);
  assert.equal(await page.evaluate(() => document.querySelectorAll("#bar [data-egg], #grid [data-egg], #weather [data-egg]").length), 0, "only on the farm");

  // Each hatches a chick; a new tab carries on.
  await go("2027-03-28T10:00");
  await until(async () => (await eggs()).length === 12, "a dozen eggs");
  const dozen = await eggs();
  assert.equal(await click(dozen[0]), "1 of 12");
  assert.equal(await click(dozen[1]), "2 of 12");
  await until(async () => (await chicks()) === 2 && (await eggs()).length === 10, "two chicks out", 4000);
  await until(async () => page.evaluate(() => [...document.querySelectorAll(".chick .says")].some((el) => el.textContent === "peep!")), "a peep", 4000);
  await go("2027-03-28T10:05");
  await until(async () => (await eggs()).join() === dozen.slice(2).join() && (await chicks()) === 2, "the ten that are left, and two chicks");
  for (const key of dozen.slice(2, 11)) await click(key);
  assert.equal(await click(dozen[11]), "all twelve!");
  await until(async () => (await chicks()) === 12, "all of them out", 5000);
  await until(async () => page.evaluate(() => document.querySelector(".hen .says")?.textContent === "cluck cluck!"), "their mother", 20_000);
  await until(async () => page.evaluate(() => document.querySelector(".hen .says")?.textContent === "all twelve!"), "her to have counted them", 30_000);
  await until(async () => page.evaluate(() => !document.querySelector(".hen, .chick")), "them all to be in the barn", 30_000);

  // Double-click the barn: a rabbit, he thinks. The real one has a look.
  await go("2027-03-28T10:10");
  await until(async () => (await eggs()).length === 12, "a new round");
  await dblclickBarn(page);
  await until(async () => page.evaluate(() => farm.rancher?.state === "bunny"), "the rancher as a rabbit", 10_000);
  assert.equal(await page.evaluate(() => getComputedStyle(farm.rancher.el.querySelector(".suit")).display), "inline");
  await until(async () => page.evaluate(() => document.querySelector(".rabbit.visiting .says")?.textContent === "…"), "the look it gives him", 6000);
  await until(async () => page.evaluate(() => !document.querySelector(".rabbit") && farm.rancher?.state === "chase"), "it to leave, and him to go after them", 10_000);

  // 3:28: the egg roll.
  await go("2027-03-28T15:27:32", page, "", false);
  await until(async () => page.evaluate(() => farm?.rancher?.state === "marks" && farm.animals.filter((a) => a.state === "watch" && a.plane === 0).length >= 3), "them on their marks", 40_000);
  await until(async () => page.evaluate(() => farm.animals.filter((a) => a.state === "roll").length >= 3), "the start", 30_000);
  assert.ok(await page.evaluate(() => farm.animals.filter((a) => a.state === "roll").every((a) => getComputedStyle(a.el.querySelector(".rolled-egg")).display === "inline")), "an egg each");
  assert.ok(await page.evaluate(() => farm.animals.filter((a) => a.state === "roll").every((a) => getComputedStyle(a.el).pointerEvents === "none")), "clicks go through them to the cards");
  await until(async () => page.evaluate(() => document.querySelectorAll(".animal.champ").length === 1), "a winner", 20_000);
  assert.ok(await page.evaluate(() => { const a = farm.animals.find((a) => a.el.classList.contains("champ")); return a.plane === 2 && getComputedStyle(a.el.querySelector(".rosette")).display === "inline"; }), "on the nearest field, with a rosette");
  await until(async () => page.evaluate(() => farm.rancher === null && !farm.gathering && farm.animals.every((a) => a.state !== "roll")), "it all to be over", 25_000);

  // April 1st, 2029: the hats are Easter's, the moustaches and the five things April's.
  await page.evaluate(() => { localStorage.removeItem("tabstead.easter"); localStorage.removeItem("tabstead.fools"); });
  await go("2029-04-01T10:00");
  await until(async () => (await eggs()).length === 12 && (await page.evaluate(() => document.querySelectorAll("#scene [data-wrong]").length)) === 5, "eggs, and five things wrong");
  const both = await worn();
  assert.deepEqual([both.spring, both.straw], [both.of, 0]);
  assert.equal(await page.evaluate(() => farm.animals.filter((a) => getComputedStyle(a.el.querySelector(".fools")).display === "inline").length), both.of, "moustaches too");
  assert.equal(await click((await eggs())[0]), "1 of 12");
  assert.equal(await page.evaluate(() => document.querySelectorAll("#scene [data-wrong]").length), 5, "one click finds one thing");

  // With nothing moving: eggs, and chicks that stand still.
  const still = await b.context.newPage();
  still.on("pageerror", (e) => errors.push(e.message));
  await still.emulateMedia({ reducedMotion: "reduce" });
  await go("2027-03-28T15:27:50", still);
  await still.evaluate(() => localStorage.removeItem("tabstead.easter"));
  await until(async () => (await eggs(still)).length === 12, "a dozen eggs");
  assert.equal(await click((await eggs(still))[0], still), "1 of 12");
  assert.deepEqual([await chicks(still), (await eggs(still)).length], [1, 11]);
  await still.waitForTimeout(1200);
  assert.equal(await still.evaluate(() => farm.rancher || farm.gathering || document.querySelector(".rabbit, .hen")), null, "no egg roll");
  await still.evaluate(() => localStorage.removeItem("tabstead.easter"));
  await still.close();
  await page.close();
  assert.deepEqual(errors, []);
});
