import assert from "node:assert/strict";
import { dblclickBarn, EXTENSION_ID, until } from "../browser.js";
import { farmTest } from "./farm.js";

farmTest("St. Patrick's Day: green on all but one, who is pinched for it until noon, gold nobody gets, a four-leaf clover, and a dance", async ({ b, errors }) => {
  const page = await b.context.newPage();
  page.on("pageerror", (e) => errors.push(e.message));
  const go = async (when, on = page, more = "") => {
    await on.goto(`chrome-extension://${EXTENSION_ID}/ui/newtab.html?at=${when}&tz=America/New_York${more}`);
    await until(async () => on.evaluate(() => globalThis.farm && farm.animals.length >= 4 && farm.animals.every((a) => a.state !== "fall")), "the animals to land");
  };
  const looks = (on = page) =>
    on.evaluate(() => {
      const seen = (el, what) => getComputedStyle(el.querySelector(what)).display === "inline";
      return {
        dressed: document.getElementById("animals").classList.contains("lucky-time"),
        pots: document.querySelectorAll("#scene .gold-pot").length,
        rainbows: document.querySelectorAll("#scene .rainbow").length,
        clover: document.querySelectorAll("#scene .clover").length,
        fourLeaf: document.querySelectorAll("#scene .four-leaf").length,
        inGreen: farm.animals.filter((a) => seen(a.el, ".lucky")).length,
        huge: farm.animals.filter((a) => seen(a.el, ".hugehat")).length,
        of: farm.animals.length,
      };
    });
  const click = (x, y) => page.evaluate(([x, y]) => void document.getElementById("scene").dispatchEvent(new MouseEvent("click", { bubbles: true, clientX: x, clientY: y })), [x, y]);
  const potX = () => page.evaluate(() => { const b = document.querySelector("#scene .gold-pot.coming")?.getBoundingClientRect(); return b ? [b.x + b.width / 2, b.y + b.height / 2] : null; });

  await go("2027-03-16T12:00");
  const before = await looks();
  assert.deepEqual({ ...before, of: 0 }, { dressed: false, pots: 0, rainbows: 0, clover: 0, fourLeaf: 0, inGreen: 0, huge: 0, of: 0 }, "not yet");

  // The morning: everyone in green but one.
  await go("2027-03-17T11:59:15");
  await until(async () => (await looks()).pots === 1, "the pot of gold", 20_000);
  const morning = await looks();
  assert.deepEqual([morning.dressed, morning.rainbows, morning.clover, morning.fourLeaf, morning.huge], [true, 1, 3, 1, 0]);
  assert.equal(morning.inGreen, morning.of - 1, "one has forgotten");

  // Another walks up to it, and pinches it.
  await page.evaluate(() => {
    const other = farm.animals.find((a) => a !== farm.odd);
    for (const [a, x] of [[farm.odd, 640], [other, 585]]) {
      Object.assign(a, { plane: 2, x, perch: null, onGround: true, vx: 0, vy: 0, dir: 1, until: a.clock + 15, soreUntil: 0, pinchedAt: -1e9, state: "walk" });
      a.el.dataset.state = "walk";
    }
  });
  await until(async () => page.evaluate(() => farm.animals.some((a) => a.state === "pinch" && a.bubble.textContent === "pinch!")), "a pinch", 5000);
  await until(async () => page.evaluate(() => farm.odd.bubble.textContent === "ow!"), "an ow", 5000);

  // Nobody gets the gold: a click on it and it is off, to turn up somewhere else.
  const spot = await until(potX, "a pot to click", 25_000);
  const under = ([x, y]) => page.evaluate(([x, y]) => [...document.querySelectorAll(".card")].some((el) => { const c = el.getBoundingClientRect(); return x > c.left && x < c.right && y > c.top && y < c.bottom; }), [x, y]);
  assert.ok(!(await under(spot)), "not behind a workspace card");
  await click(...spot);
  await until(async () => (await looks()).pots === 0, "the pot gone", 5000);
  assert.equal((await looks()).rainbows, 0, "and its rainbow with it");
  const other = await until(potX, "it to come back", 25_000);
  assert.ok(Math.abs(other[0] - spot[0]) > 20, "somewhere else");

  // Noon: the one who forgot turns up in the biggest hat of all.
  await until(async () => (await looks()).huge === 1, "the big hat", 60_000);
  const noon = await looks();
  assert.equal(noon.inGreen, noon.of - 1, "worn instead of the rest");
  assert.ok(await page.evaluate(() => ["ta-da!", ""].includes(farm.odd.bubble.textContent) || farm.odd.state !== "fall"));

  // The four-leaf clover.
  const leaf = await page.evaluate(() => { const m = document.querySelector("#scene .four-leaf").getCTM(); return [m.e, m.f]; });
  await click(...leaf);
  assert.ok(await page.evaluate(() => !!document.querySelector("#scene .four-leaf.found")), "found");
  await until(async () => page.evaluate(() => farm.animals.some((a) => a.bubble.textContent === "lucky!")), "them to cheer", 5000);

  // 3:17: they line up, the rancher plays, they dance and bow.
  await go("2027-03-17T15:16:42");
  await until(async () => page.evaluate(() => farm.rancher?.state === "fiddle" && farm.animals.filter((a) => a.state === "dance").length >= 3), "the dance", 45_000);
  const steps = await page.evaluate(() => {
    const a = farm.animals.find((x) => x.state === "dance");
    const moves = (what) => getComputedStyle(a.el.querySelector(what)).animationName;
    const row = farm.animals.filter((x) => x.state === "dance");
    return { legs: [moves(".l1"), moves(".l2")], body: moves(".whole"), dirs: new Set(row.map((x) => x.dir)).size, field: new Set(row.map((x) => x.plane)).size };
  });
  assert.deepEqual(steps, { legs: ["jig-tap", "jig-kick"], body: "none", dirs: 1, field: 1 }, "hooves going, bodies still, all in a row and facing the same way");
  await until(async () => page.evaluate(() => !!document.querySelector("#animals .note")), "notes from the fiddle", 5000);
  await page.evaluate(() => (farm.rancher.until = farm.rancher.clock + 0.5)); // the end of the tune
  await until(async () => page.evaluate(() => farm.rancher?.state === "bow" && farm.animals.some((a) => a.state === "bow")), "a bow", 5000);
  await until(async () => page.evaluate(() => !farm.gathering && farm.animals.every((a) => a.state !== "dance")), "them to go about their day", 10_000);

  // Double-click the barn: he goes for the gold and gets a handful of clover.
  await go("2027-03-17T16:30");
  await dblclickBarn(page);
  await until(async () => page.evaluate(() => farm.rancher?.state === "dive"), "him to dive for it", 20_000);
  await until(async () => page.evaluate(() => farm.rancher?.state === "handful"), "him to get up", 8000);
  assert.deepEqual(await page.evaluate(() => [farm.rancher.bubble.textContent, getComputedStyle(farm.rancher.el.querySelector(".handful")).display, document.querySelectorAll("#scene .gold-pot").length]), ["every time…", "inline", 0]);
  await until(async () => page.evaluate(() => farm.rancher?.state === "chase"), "the chase after", 8000);

  // Real rain makes it a double rainbow; at night there is only the pot.
  await go("2027-03-17T13:00", page, "&weather=63&temp=9");
  const bands = () => page.evaluate(() => document.querySelectorAll("#scene .rainbow path").length);
  await until(async () => (await bands()) === 12, "a double rainbow", 20_000);
  await go("2027-03-17T22:00");
  await until(async () => (await looks()).pots === 1, "the pot after dark", 20_000);
  assert.equal((await looks()).rainbows, 0, "no rainbow at night");

  // With nothing moving: everyone in green, the pot staying put.
  const still = await b.context.newPage();
  still.on("pageerror", (e) => errors.push(e.message));
  await still.emulateMedia({ reducedMotion: "reduce" });
  await go("2027-03-17T10:00", still);
  await until(async () => (await looks(still)).pots === 1, "the pot", 5000);
  const quiet = await looks(still);
  assert.deepEqual([quiet.rainbows, quiet.huge, quiet.inGreen], [1, 1, quiet.of - 1]);
  assert.equal(await still.evaluate(() => getComputedStyle(document.querySelector("#scene .rainbow")).animationName), "none");
  await still.close();
  await page.close();
  assert.deepEqual(errors, []);
});
