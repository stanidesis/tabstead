import assert from "node:assert/strict";
import { dblclickBarn, EXTENSION_ID, until } from "../browser.js";
import { farmTest } from "./farm.js";

farmTest("April Fools' Day: moustaches and swapped voices, five things to put right, the rancher chased, and visitors on a string", async ({ b, errors }) => {
  const page = await b.context.newPage();
  page.on("pageerror", (e) => errors.push(e.message));
  const go = async (when, on = page, more = "") => {
    await on.goto(`chrome-extension://${EXTENSION_ID}/ui/newtab.html?at=${when}&tz=America/New_York${more}`);
    await until(async () => on.evaluate(() => globalThis.farm && farm.animals.length >= 4 && farm.animals.every((a) => a.state !== "fall")), "the animals to land");
  };
  const looks = (on = page) =>
    on.evaluate(() => {
      const seen = (el, what) => getComputedStyle(el.querySelector(what)).display === "inline";
      return { dressed: farm.animals.filter((a) => seen(a.el, ".fools")).length, woolly: farm.animals.filter((a) => seen(a.el, ".woolhat")).length, of: farm.animals.length };
    });
  const wrong = (on = page) => on.evaluate(() => [...document.querySelectorAll("#scene [data-wrong]")].map((el) => el.dataset.wrong).sort());
  // A click in the middle of one, as the page would get it.
  const putRight = (key, on = page) =>
    on.evaluate((key) => {
      const box = document.querySelector(`#scene [data-wrong="${key}"]`).getBoundingClientRect();
      document.getElementById("scene").dispatchEvent(new MouseEvent("click", { bubbles: true, clientX: box.x + box.width / 2, clientY: box.y + box.height / 2 }));
      return [...document.querySelectorAll(".put-right")].at(-1)?.textContent;
    }, key);

  await go("2027-03-31T12:00");
  await page.evaluate(() => localStorage.removeItem("tabstead.fools"));
  assert.equal((await looks()).dressed, 0, "not yet");
  assert.deepEqual(await wrong(), []);

  // In the cold the straw hat goes on instead of the woolly one.
  await go("2027-04-01T09:00", page, "&weather=0&temp=-5");
  const dressed = await looks();
  assert.deepEqual([dressed.dressed, dressed.woolly], [dressed.of, 0]);

  // The search box and the cards are not in on it.
  assert.equal(await page.evaluate(() => document.querySelectorAll("#bar [data-wrong], #grid [data-wrong], #weather [data-wrong]").length), 0);

  // Voices: everyone has somebody else's.
  const said = await page.evaluate(() => {
    const own = { sheep: "baa", cow: "moo", bull: "hmph", horse: "neigh", dog: "woof", pig: "oink", goat: "meh" };
    const heard = new Set();
    const watch = new MutationObserver((list) => { for (const m of list) { const el = m.target.closest?.(".animal"); if (el && Object.values(own).includes(m.target.textContent)) heard.add(`${el.classList[1]}:${m.target.textContent}`); } });
    watch.observe(document.getElementById("animals"), { subtree: true, childList: true });
    return new Promise((done) => {
      const poke = setInterval(() => { for (const a of farm.animals) if (["walk", "look", "graze", "nap"].includes(a.state)) a.until = a.clock; }, 60);
      const start = performance.now();
      const enough = setInterval(() => {
        if (performance.now() - start < (heard.size >= 2 ? 6000 : 25_000)) return;
        for (const timer of [poke, enough]) clearInterval(timer);
        watch.disconnect();
        done([...heard].map((x) => { const [kind, word] = x.split(":"); return own[kind] === word; }));
      }, 100);
    });
  });
  assert.ok(said.length >= 2, "some of them spoke");
  assert.ok(said.every((its) => !its), "none in its own voice");

  // Five things wrong. Put two right, and the next new tab carries on.
  await go("2027-04-01T10:00");
  await until(async () => (await wrong()).length === 5, "five things wrong");
  const five = await wrong();
  assert.equal(await putRight(five[0]), "1 of 5");
  assert.equal(await putRight(five[1]), "2 of 5");
  assert.deepEqual(await wrong(), five.slice(2));
  await go("2027-04-01T10:05");
  await until(async () => (await wrong()).join() === five.slice(2).join(), "the three that are left");
  await putRight(five[2]);
  await putRight(five[3]);
  assert.equal(await putRight(five[4]), "all five!");
  assert.deepEqual(await wrong(), []);
  await until(async () => page.evaluate(() => farm.animals.some((a) => a.bubble.textContent === "you got us!")), "them to own up", 5000);
  await go("2027-04-01T10:10");
  await until(async () => (await wrong()).length === 5, "a new round");

  // Double-click the barn: he comes out after them, and it goes the other way.
  await dblclickBarn(page);
  await until(async () => page.evaluate(() => farm.rancher?.state === "stroll" && farm.animals.filter((a) => a.state === "stare").length >= 3), "them all to look at him", 15_000);
  assert.equal(await page.evaluate(() => farm.animals.filter((a) => a.state === "flee").length), 0, "nobody runs");
  assert.ok(await page.evaluate(() => farm.animals.filter((a) => a.state === "stare" && Math.abs(farm.rancher.x - a.x) > 40).every((a) => a.dir === Math.sign(farm.rancher.x - a.x))), "facing him");
  await until(async () => page.evaluate(() => farm.rancher?.state === "gulp" && farm.rancher.bubble.textContent === "uh-oh"), "uh-oh", 15_000);
  const chase = await until(
    async () => page.evaluate(() => {
      const after = farm.animals.filter((a) => a.state === "charge");
      return farm.rancher?.state === "bolt" && after.length ? { way: farm.rancher.dir, behind: after.every((a) => (farm.rancher.x - a.x) * farm.rancher.dir > 0 && a.dir === farm.rancher.dir) } : null;
    }),
    "the charge", 10_000
  );
  assert.ok(chase.behind, "all of them behind him");
  await until(async () => page.evaluate(() => farm.rancher?.state === "hide" && !farm.mob), "him gone off the page", 15_000);
  assert.equal(await page.evaluate(() => farm.fled.length), 0, "and none of them");
  await until(async () => page.evaluate(() => farm.rancher?.state === "tiptoe" && farm.rancher.plane === 0), "him to tiptoe back", 12_000);
  await page.evaluate(() => { farm.rancher.stops = []; farm.rancher.x = farm.rancher.reach; });
  await until(async () => page.evaluate(() => farm.rancher === null), "him to be in again", 8000);

  // 4:01: the visitors. A cow goes up; then there he is on the roof.
  await go("2027-04-01T16:00:55");
  // All of them near: a cow from the far side of the page can be too late,
  // and then whoever is nearest goes up instead.
  await page.evaluate(() => {
    if (!farm.animals.some((a) => a.kind === "cow")) farm.bring("cow");
    farm.animals.forEach((a, i) => (a.x = 130 + i * 60));
  });
  const stage = () => page.evaluate(() => document.querySelector(".visitors")?.dataset.stage);
  await until(async () => (await stage()) === "lift", "the cow to go up", 45_000);
  const lifted = await page.evaluate(() => farm.animals.filter((a) => a.state === "lifted").map((a) => a.kind));
  assert.deepEqual(lifted, ["cow"]);
  assert.ok(await page.evaluate(() => farm.animals.filter((a) => a.state === "watch").length >= 2), "the rest watching");
  assert.equal(await page.evaluate(() => getComputedStyle(document.querySelector(".visitors")).pointerEvents), "none", "clicks go through it");
  const low = await page.evaluate(() => farm.animals.find((a) => a.state === "lifted").y);
  await dblclickBarn(page);
  assert.equal(await page.evaluate(() => farm.rancher), null, "there is only one of him");
  await until(async () => page.evaluate(() => document.querySelector(".on-roof .says")?.textContent === "april fools!"), "april fools!", 15_000);
  assert.ok((await page.evaluate(() => farm.animals.find((a) => a.state === "lifted")?.y)) < low - 20, "she went up");
  await until(async () => page.evaluate(() => !document.querySelector(".visitors, .visit-rod, .on-roof") && !farm.gathering && farm.animals.every((a) => a.state !== "lifted")), "it all to be put away", 15_000);

  // With nothing moving: the hats, and five things that can be put right.
  const still = await b.context.newPage();
  still.on("pageerror", (e) => errors.push(e.message));
  await still.emulateMedia({ reducedMotion: "reduce" });
  await go("2027-04-01T16:01:02", still);
  await until(async () => (await wrong(still)).length === 5, "five things wrong");
  const quiet = await looks(still);
  assert.equal(quiet.dressed, quiet.of);
  assert.equal(await putRight((await wrong(still))[0], still), "1 of 5");
  await still.waitForTimeout(1200);
  assert.equal(await still.evaluate(() => document.querySelector(".visitors")), null, "no visitors");
  await still.evaluate(() => localStorage.removeItem("tabstead.fools"));
  await still.close();
  await page.close();
  assert.deepEqual(errors, []);
});
