import assert from "node:assert/strict";
import { dblclickBarn, EXTENSION_ID, until } from "../browser.js";
import { farmTest } from "./farm.js";

farmTest("Groundhog Day: they gather, the rancher knocks, it sees its shadow or not, and the sign says so", async ({ b, errors }) => {
  const page = await b.context.newPage();
  page.on("pageerror", (e) => errors.push(e.message));
  const go = async (when, extra = "") => {
    await page.goto(`chrome-extension://${EXTENSION_ID}/ui/newtab.html?at=${when}&tz=America/New_York${extra}`);
    await until(async () => page.evaluate(() => globalThis.farm && farm.animals.length >= 4 && farm.animals.every((a) => a.state !== "fall")), "the animals to land");
  };
  const sign = () => page.evaluate(() => document.querySelector("#scene .burrow")?.textContent.replace(/\s+/g, " ").trim() || null);
  const pose = () => page.evaluate(() => document.querySelector(".groundhog-pit .groundhog")?.dataset.pose);

  await go("2027-02-01T12:00");
  assert.equal(await sign(), null, "not the day before");

  // Before dawn it sleeps.
  await go("2027-02-02T05:00");
  assert.equal(await sign(), "GROUNDHOG DAY");
  assert.equal(await pose(), "asleep");
  assert.equal(await page.evaluate(() => document.querySelector(".groundhog-zzz").hidden), false);

  // The rancher can't say yet.
  let barn = await page.evaluate(() => barnAt);
  await dblclickBarn(page);
  await until(async () => page.evaluate(() => farm.rancher?.state === "read"), "him to read");
  assert.deepEqual(await page.evaluate(() => [farm.rancher.bubble.textContent, farm.rancher.el.classList.contains("dressed"), getComputedStyle(farm.rancher.el.querySelector(".scroll")).display]), ["not yet!", true, "inline"]);

  // With the weather off the sky is clear: a shadow, and six more weeks.
  await go("2027-02-02T07:24:25");
  await until(async () => page.evaluate(() => farm.animals.filter((a) => a.state === "watch").length >= 3), "them to gather round", 40_000);
  const round = await page.evaluate(() => farm.animals.filter((a) => a.state === "watch").map((a) => Math.abs(a.x - innerWidth * 0.6)));
  assert.ok(round.every((d) => d < 320), "round the burrow");
  await until(async () => page.evaluate(() => farm.rancher?.state === "wait"), "the rancher at the burrow", 30_000);
  assert.equal(await page.evaluate(() => farm.rancher.el.classList.contains("dressed")), true, "in his top hat");
  await until(async () => page.evaluate(() => farm.rancher?.state === "knock"), "a knock", 40_000);
  await until(async () => (await pose()) === "up", "it to come up", 10_000);
  assert.equal(await page.evaluate(() => document.querySelector(".groundhog-shadow").hidden), false, "its shadow");
  await until(async () => (await pose()) === "in", "it to dive back in", 10_000);
  await until(async () => page.evaluate(() => farm.rancher?.state === "read"), "the forecast", 10_000);
  assert.equal(await page.evaluate(() => farm.rancher.bubble.textContent), "six more weeks of winter!");
  assert.ok(await page.evaluate(() => farm.animals.some((a) => a.state === "droop")), "they droop");
  assert.equal(await sign(), "6 MORE WEEKS OF WINTER");
  await until(async () => page.evaluate(() => !farm.gathering && farm.animals.every((a) => a.state !== "watch")), "them to go about their day", 15_000);
  await until(async () => page.evaluate(() => farm.rancher === null), "him to go back in", 20_000);

  // Under cloud it climbs out, and it is an early spring.
  await go("2027-02-02T07:24:50", "&weather=3");
  await until(async () => (await pose()) === "climb", "it to climb out", 30_000);
  assert.equal(await page.evaluate(() => document.querySelector(".groundhog-shadow").hidden), true, "no shadow under cloud");
  await until(async () => page.evaluate(() => farm.animals.some((a) => a.says !== undefined || a.state === "fall")), "a cheer", 10_000);
  assert.equal(await sign(), "EARLY SPRING!");
  assert.equal(await page.evaluate(() => document.querySelector(".groundhog.walker").hidden), false, "out and about");
  barn = await page.evaluate(() => barnAt);
  await dblclickBarn(page);
  await until(async () => page.evaluate(() => farm.rancher?.state === "read"), "him to read it again", 20_000);
  assert.equal(await page.evaluate(() => farm.rancher.bubble.textContent), "an early spring!");
  await until(async () => page.evaluate(() => farm.rancher?.state === "chase"), "the chase after it", 10_000);
  await until(async () => page.evaluate(() => document.querySelector(".groundhog.walker").hidden), "it to hide from him", 10_000);

  await go("2027-02-03T08:00");
  assert.equal(await sign(), null, "all put away");
  assert.equal(await page.evaluate(() => document.querySelector(".groundhog-pit")), null);
  await page.close();
  assert.deepEqual(errors, []);
});
