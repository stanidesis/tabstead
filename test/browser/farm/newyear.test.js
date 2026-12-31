import assert from "node:assert/strict";
import { dblclickBarn, EXTENSION_ID, until } from "../browser.js";
import { farmTest } from "./farm.js";

farmTest("New Year's Eve: party hats, the year on the barn, the countdown, fireworks and the rancher's horn", async ({ b, errors }) => {
  const page = await b.context.newPage();
  page.on("pageerror", (e) => errors.push(e.message));
  const go = async (when, extra = "") => {
    await page.goto(`chrome-extension://${EXTENSION_ID}/ui/newtab.html?at=${when}&tz=America/New_York${extra}`);
    await until(async () => page.evaluate(() => globalThis.farm && farm.animals.length >= 4 && farm.animals.every((a) => a.state !== "fall")), "the animals to land");
  };
  const looks = () =>
    page.evaluate(() => ({
      party: document.getElementById("animals").classList.contains("party-time"),
      hats: farm.animals.every((a) => getComputedStyle(a.el.querySelector(".party")).display !== "none"),
      woolly: farm.animals.some((a) => getComputedStyle(a.el.querySelector(".woolhat")).display !== "none"),
      pennants: document.querySelector("#scene .pennants")?.textContent.trim() || null,
      confetti: !!document.querySelector("#scene .aftermath"),
    }));

  await go("2026-12-30T21:00");
  assert.deepEqual(await looks(), { party: false, hats: false, woolly: false, pennants: null, confetti: false }, "not yet");

  // In the cold the party hat goes on instead of the woolly one; the scarf stays.
  await go("2026-12-31T13:00", "&weather=0&temp=-5");
  assert.deepEqual(await looks(), { party: true, hats: true, woolly: false, pennants: "2027", confetti: false });
  assert.ok(await page.evaluate(() => farm.animals.every((a) => getComputedStyle(a.el.querySelector(".winter:not(.woolhat)")).display !== "none")), "scarves on");

  // Double-click the barn: he blows the horn, then goes after them.
  await dblclickBarn(page);
  await until(async () => page.evaluate(() => farm.rancher?.state === "toot"), "the horn");
  assert.equal(await page.evaluate(() => farm.rancher.bubble.textContent), "happy 2027!");
  assert.ok(await page.evaluate(() => getComputedStyle(farm.rancher.el.querySelector(".horn")).display !== "none"));
  await until(async () => page.evaluate(() => farm.rancher?.state === "chase"), "the chase after it");

  // Midnight: they look up, a volley goes off, and he comes out to blow it.
  await go("2026-12-31T23:59:51");
  await until(async () => page.evaluate(() => farm.animals.filter((a) => a.state === "look" && a.skyward).length >= 3), "them to look up", 15_000);
  const before = await page.evaluate(() => fireworks.bursts);
  await until(async () => page.evaluate(() => farm.rancher?.state === "toot"), "the rancher at midnight", 25_000);
  assert.ok((await page.evaluate(() => fireworks.bursts)) - before >= 8, "the volley");
  assert.equal(await page.evaluate(() => farm.rancher.bubble.textContent), "happy 2027!");
  await until(async () => page.evaluate(() => farm.rancher === null), "him to go back in", 20_000);
  assert.deepEqual(await looks(), { party: true, hats: true, woolly: false, pennants: "2027", confetti: true }, "the morning after has begun");
  assert.ok(await page.evaluate(() => fireworks.flying > 0 || fireworks.bursts > 12), "the show goes on");

  await go("2027-01-02T09:00");
  assert.deepEqual(await looks(), { party: false, hats: false, woolly: false, pennants: null, confetti: false }, "all put away");
  await page.close();
  assert.deepEqual(errors, []);
});
