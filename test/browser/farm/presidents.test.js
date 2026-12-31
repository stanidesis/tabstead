import assert from "node:assert/strict";
import { dblclickBarn, EXTENSION_ID, until } from "../browser.js";
import { farmTest } from "./farm.js";

farmTest("Presidents' Day: hats and wigs, a sale at the barn, and at noon the cloth comes off the animals' mountain", async ({ b, errors }) => {
  const page = await b.context.newPage();
  page.on("pageerror", (e) => errors.push(e.message));
  const go = async (when, on = page) => {
    await on.goto(`chrome-extension://${EXTENSION_ID}/ui/newtab.html?at=${when}&tz=America/New_York`);
    await until(async () => on.evaluate(() => globalThis.farm && farm.animals.length >= 4 && farm.animals.every((a) => a.state !== "fall")), "the animals to land");
  };
  const looks = (on = page) =>
    on.evaluate(() => ({
      dressed: document.getElementById("animals").classList.contains("presidents-time"),
      barn: !!document.querySelector("#scene .presidents-decor"),
      bunting: !!document.querySelector("#scene .bunting"),
      sale: document.querySelectorAll("#scene .sale-sign, #scene .price-tag").length,
      mountain: !!document.querySelector("#scene .rushmore"),
      cloth: !!document.querySelector("#scene .unveil-cloth"),
      faces: [...document.querySelectorAll("#scene .stone-face")].map((f) => f.classList[1]),
    }));
  const none = { dressed: false, barn: false, bunting: false, sale: 0, mountain: false, cloth: false, faces: [] };

  await go("2027-02-14T12:00");
  assert.deepEqual(await looks(), none, "not yet");

  // The morning: hats on, a sale on, and the mountain under its cloth.
  await go("2027-02-15T10:30");
  assert.deepEqual(await looks(), { dressed: true, barn: true, bunting: true, sale: 3, mountain: true, cloth: true, faces: [] });
  assert.ok(!(await page.evaluate(() => !!document.querySelector("#scene .lunar-decor"))), "the 10th day of Lunar New Year leaves the barn to Presidents' Day");
  const hats = await page.evaluate(() => {
    farm.bring("goat");
    return farm.animals.map((a) => ({ kind: a.kind, hat: a.el.querySelector(".president").classList[1], shown: getComputedStyle(a.el.querySelector(".president")).display }));
  });
  assert.ok(hats.every((h) => ["stovepipe", "tricorn", "wig"].includes(h.hat) && h.shown === "inline"), "a hat or a wig on every one");
  assert.ok(hats.filter((h) => h.kind === "goat").every((h) => h.hat === "stovepipe"), "the goat in the stovepipe");

  // Noon: the rancher comes out to watch, the cloth drops, he claps and they look up.
  await go("2027-02-15T11:59:30");
  await until(async () => page.evaluate(() => farm.rancher?.state === "watch" && farm.rancher.el.classList.contains("dressed")), "the rancher watching, in his hat", 30_000);
  await until(async () => page.evaluate(() => !!document.querySelector("#scene .unveil-cloth.drop")), "the cloth falling", 15_000);
  const kinds = await page.evaluate(() => farm.kinds()); // who is carved is settled as it falls
  await until(async () => page.evaluate(() => farm.rancher?.state === "clap"), "him clapping", 5000);
  assert.equal(await page.evaluate(() => farm.rancher.bubble.textContent), "ta-da!");
  assert.ok(await page.evaluate(() => farm.animals.some((a) => a.state === "look")), "the animals looking up");
  await until(async () => !(await looks()).cloth, "the cloth gone", 5000);
  const { faces } = await looks();
  assert.equal(faces.length, 4);
  assert.ok(faces.filter((k) => kinds.includes(k)).length >= Math.min(4, new Set(kinds).size), `the farm's own on the mountain: ${faces} of ${kinds}`);
  await until(async () => page.evaluate(() => !farm.rancher), "him back in", 45_000);

  // Double-click the barn: he salutes the mountain, then after the animals.
  await go("2027-02-15T15:00");
  assert.equal((await looks()).faces.length, 4, "the faces there all afternoon");
  await dblclickBarn(page);
  await until(async () => page.evaluate(() => farm.rancher?.state === "salute"), "a salute", 15_000);
  assert.equal(await page.evaluate(() => farm.rancher.bubble.textContent), "magnificent!");
  await until(async () => page.evaluate(() => farm.rancher?.state === "chase"), "the chase after", 10_000);

  // With nothing moving: no cloth, no rancher, just the mountain and the hats.
  const still = await b.context.newPage();
  still.on("pageerror", (e) => errors.push(e.message));
  await still.emulateMedia({ reducedMotion: "reduce" });
  await go("2027-02-15T09:00", still);
  const quiet = await looks(still);
  assert.deepEqual([quiet.dressed, quiet.cloth, quiet.faces.length], [true, false, 4]);
  await still.close();

  await go("2027-02-16T09:00");
  assert.deepEqual(await looks(), none, "all put away");
  await page.close();
  assert.deepEqual(errors, []);
});
