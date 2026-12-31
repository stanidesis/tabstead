import assert from "node:assert/strict";
import { dblclickBarn, EXTENSION_ID, until } from "../browser.js";
import { farmTest } from "./farm.js";

farmTest("Lunar New Year: lanterns and 福 on the barn, firecrackers at midnight, a parade, and sky lanterns on the 15th", async ({ b, errors }) => {
  const page = await b.context.newPage();
  page.on("pageerror", (e) => errors.push(e.message));
  const go = async (when, extra = "") => {
    await page.goto(`chrome-extension://${EXTENSION_ID}/ui/newtab.html?at=${when}&tz=America/New_York${extra}`);
    await until(async () => page.evaluate(() => globalThis.farm && farm.animals.length >= 4 && farm.animals.every((a) => a.state !== "fall")), "the animals to land");
  };
  const looks = () =>
    page.evaluate(() => ({
      decor: !!document.querySelector("#scene .lunar-decor"),
      fu: document.querySelector("#scene .lunar-decor text")?.textContent || null,
      lit: document.querySelectorAll("#scene .lunar-decor .lantern.lit").length,
      honour: document.getElementById("animals").dataset.honour,
      paper: !!document.querySelector("#scene .red-paper"),
      fence: document.querySelectorAll("#scene .lantern").length - document.querySelectorAll("#scene .lunar-decor .lantern").length,
    }));

  await go("2027-02-04T12:00");
  assert.deepEqual(await looks(), { decor: false, fu: null, lit: 0, honour: "", paper: false, fence: 0 }, "not yet");

  // The Eve: dressed by day; at midnight, firecrackers and fireworks.
  await go("2027-02-05T13:00");
  assert.deepEqual(await looks(), { decor: true, fu: "福", lit: 0, honour: "goat sheep", paper: false, fence: 0 });
  await go("2027-02-05T23:59:52");
  assert.equal((await looks()).lit, 4, "the lanterns lit at night");
  await until(async () => page.evaluate(() => farm.rancher?.state === "crackers"), "the firecrackers", 25_000);
  assert.equal(await page.evaluate(() => farm.rancher.bubble.textContent), "happy new year!");
  assert.equal(await page.evaluate(() => getComputedStyle(farm.rancher.el.querySelector(".crackers")).display), "inline");
  await until(async () => page.evaluate(() => fireworks.bursts >= 8), "red and gold fireworks", 10_000);
  await until(async () => (await looks()).paper, "red paper in the grass after", 25_000);

  // New Year's Day: the parade, with the year's animal in front.
  await go("2027-02-06T10:09:50");
  await until(async () => page.evaluate(() => farm.rancher?.state === "lead"), "the parade", 40_000);
  assert.deepEqual(await page.evaluate(() => [farm.rancher.el.classList.contains("carrying"), farm.rancher.el.querySelector(".pole .sign").textContent]), [true, "🐐"]);
  await until(async () => page.evaluate(() => farm.animals.filter((a) => a.slot && a.state === "hurry").length >= 3), "them to fall in", 15_000);
  await until(async () => page.evaluate(() => farm.animals.some((a) => ["goat", "sheep"].includes(a.kind) && a.slot && farm.gathering.slots[0].who === a)), "the year's animal in front", 15_000);
  await until(async () => page.evaluate(() => farm.rancher?.state === "hail"), "the end of the parade", 45_000);
  assert.equal(await page.evaluate(() => farm.rancher.bubble.textContent), "year of the goat!");
  await until(async () => page.evaluate(() => !farm.gathering), "them to go about their day", 10_000);

  // Any day of it, double-click the barn: firecrackers, then after them.
  await go("2027-02-09T15:00");
  await dblclickBarn(page);
  await until(async () => page.evaluate(() => farm.rancher?.state === "crackers"), "the firecrackers", 20_000);
  await until(async () => page.evaluate(() => farm.rancher?.state === "chase"), "the chase after", 10_000);

  // The Lantern Festival: lanterns on the fence, and at dusk sky lanterns.
  await go("2027-02-20T17:37:40");
  assert.ok((await looks()).fence >= 4, "lanterns on the fence");
  await until(async () => page.evaluate(() => document.querySelectorAll(".sky-lantern").length >= 2), "sky lanterns", 40_000);

  await go("2027-02-21T12:00");
  assert.deepEqual(await looks(), { decor: false, fu: null, lit: 0, honour: "", paper: false, fence: 0 }, "all put away");
  await page.close();
  assert.deepEqual(errors, []);
});
