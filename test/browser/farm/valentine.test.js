import assert from "node:assert/strict";
import { dblclickBarn, EXTENSION_ID, until } from "../browser.js";
import { farmTest } from "./farm.js";

farmTest("Valentine's Day: bows and hearts, animals that meet nuzzle, sweethearts walk together, two ducks, and the scarecrow's flower", async ({ b, errors }) => {
  const page = await b.context.newPage();
  page.on("pageerror", (e) => errors.push(e.message));
  const go = async (when, on = page) => {
    await on.goto(`chrome-extension://${EXTENSION_ID}/ui/newtab.html?at=${when}&tz=America/New_York`);
    await until(async () => on.evaluate(() => globalThis.farm && farm.animals.length >= 4 && farm.animals.every((a) => a.state !== "fall")), "the animals to land");
  };
  const looks = (on = page) =>
    on.evaluate(() => ({
      dressed: document.getElementById("animals").classList.contains("valentine-time"),
      barn: !!document.querySelector("#scene .valentine-decor"),
      ducks: !!document.querySelector("#scene .duck-pair"),
      rose: !!document.querySelector("#scene .scarecrow-rose"),
    }));
  // Two on the front field, the left one walking up to the other (or, sweethearts, going to find it).
  // try: which pair of them, as now and then two just pass each other.
  const meet = (sweet, attempt = 0) =>
    page.evaluate(([sweet, attempt]) => {
      const ground = farm.animals.filter((x) => x.grown >= 1 && x.state !== "held");
      const a = ground[attempt % ground.length];
      const b = ground[(attempt + 1 + Math.floor(attempt / ground.length)) % ground.length];
      for (const x of farm.animals) x.sweet = null;
      if (sweet) [a.sweet, b.sweet] = [b, a];
      const set = (x, at, dir, state, seconds) => {
        // Down on the front field, wherever it was.
        Object.assign(x, { plane: 2, x: at, dir, state, loveAt: 0, until: x.clock + seconds, perch: null, onGround: true, vx: 0, vy: 0 });
        x.el.dataset.dir = dir > 0 ? "right" : "left";
        x.el.dataset.state = state;
      };
      set(a, 300, 1, sweet ? "seek" : "walk", 14);
      set(b, sweet ? 760 : 420, -1, sweet ? "graze" : "walk", 20);
      return [a.id, b.id];
    }, [sweet, attempt]);
  const states = (ids) => page.evaluate((ids) => ids.map((id) => farm.animals.find((a) => a.id === id)?.state), ids);

  await go("2027-02-13T12:00");
  assert.deepEqual(await looks(), { dressed: false, barn: false, ducks: false, rose: false }, "not yet");

  await go("2027-02-14T10:30");
  assert.deepEqual(await looks(), { dressed: true, barn: true, ducks: true, rose: false }, "bows, hearts on the barn and a second duck");
  assert.equal(await page.evaluate(() => getComputedStyle(farm.animals[0].el.querySelector(".valentine")).display), "inline");
  assert.ok(!(await page.evaluate(() => !!document.querySelector("#scene .lunar-decor"))), "the 9th day of Lunar New Year leaves the barn to Valentine's Day");
  await until(async () => page.evaluate(() => farm.animals.filter((a) => a.sweet?.sweet === a).length >= 2), "sweethearts");

  // Two that meet nuzzle under a heart, then go on their way.
  let ids;
  for (let attempt = 0; ; attempt++) {
    ids = await meet(false, attempt);
    const met = await until(async () => (await states(ids)).every((s) => s === "nuzzle"), "a nuzzle", 4000).then(() => true, () => false);
    if (met) break;
    assert.ok(attempt < 7, "a nuzzle, of eight pairs that met");
  }
  await until(async () => page.evaluate(() => document.querySelectorAll(".love").length >= 1), "a heart", 5000);
  await until(async () => (await states(ids)).every((s) => s === "walk"), "on their way", 10_000);

  // A sweetheart goes looking for the other; they nuzzle, and walk off together.
  ids = await meet(true);
  await until(async () => (await states(ids)).every((s) => s === "nuzzle"), "sweethearts meeting", 20_000);
  await until(async () => page.evaluate(() => !!document.querySelector(".love.big")), "a big heart", 5000);
  await until(async () => (await states(ids)).every((s) => s === "pair"), "off together", 10_000);

  // At noon the rancher takes the scarecrow a flower, and it keeps it.
  await go("2027-02-14T11:59:50");
  await until(async () => page.evaluate(() => farm.rancher?.state === "offer"), "the rancher's valentine", 45_000);
  assert.deepEqual(await page.evaluate(() => [farm.rancher.bubble.textContent, farm.rancher.el.classList.contains("courting")]), ["be mine?", true]);
  await until(async () => page.evaluate(() => !!document.querySelector(".love.big")), "a heart over them", 5000);
  await until(async () => (await looks()).rose, "the scarecrow holding it", 10_000);

  // Double-click the barn: the flower, then after the animals.
  await go("2027-02-14T15:00");
  assert.ok((await looks()).rose, "still holding it in the afternoon");
  await dblclickBarn(page);
  await until(async () => page.evaluate(() => farm.rancher?.state === "offer"), "the flower", 45_000);
  await until(async () => page.evaluate(() => farm.rancher?.state === "chase"), "the chase after", 10_000);

  // With nothing moving: two pairs face to face under a still heart.
  const still = await b.context.newPage();
  still.on("pageerror", (e) => errors.push(e.message));
  await still.emulateMedia({ reducedMotion: "reduce" });
  await go("2027-02-14T20:30", still);
  await until(async () => still.evaluate(() => document.querySelectorAll(".love.held").length === 2 && farm.animals.filter((a) => a.state === "nuzzle").length === 4), "two pairs, still");
  await still.close();

  await go("2027-02-15T09:00");
  assert.deepEqual(await looks(), { dressed: false, barn: false, ducks: false, rose: false }, "all put away");
  assert.equal(await page.evaluate(() => farm.animals.filter((a) => a.sweet).length), 0, "no sweethearts");
  await page.close();
  assert.deepEqual(errors, []);
});
