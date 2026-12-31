import assert from "node:assert/strict";
import { dblclickBarn, EXTENSION_ID, until } from "../browser.js";
import { farmTest, memorialPage } from "./farm.js";

farmTest("Memorial Day: poppies, the flag at half-staff, a quiet farm, and poppies laid at the flagpole", async ({ b, errors }) => {
  const { page, go, poppies, kept, laid, height, click, rancher, done } = await memorialPage(b.context, errors);

  // Not the day before.
  await go("2027-05-30T12:00");
  await page.evaluate(() => localStorage.removeItem("tabstead.memorial"));
  assert.deepEqual([(await poppies()).length, await page.evaluate(() => !!document.querySelector("#scene .flagpole"))], [0, false]);

  // The morning: poppies on every field, most on the furthest, the flag at half-staff, and a quiet farm.
  await go("2027-05-31T10:00");
  const all = await poppies();
  const on = (field) => all.filter((k) => k.startsWith(`${field}-`));
  assert.ok(on(1).length > 15 && on(2).length > 15 && on(0).length > on(1).length + on(2).length, `${on(0).length} ${on(1).length} ${on(2).length}`);
  assert.equal(await height(), 0.5);
  const noises = await page.evaluate(
    () =>
      new Promise((done) => {
        let words = 0;
        const watch = new MutationObserver((list) => (words += list.filter((m) => m.target.closest?.(".animal:not(.rancher) .says") && m.target.textContent).length));
        watch.observe(document.getElementById("animals"), { subtree: true, childList: true });
        const poke = setInterval(() => { for (const a of farm.animals) if (["walk", "look", "graze", "nap"].includes(a.state)) a.until = a.clock; }, 60);
        setTimeout(() => (clearInterval(poke), watch.disconnect(), done(words)), 4000);
      })
  );
  assert.equal(noises, 0, "nobody says a word");

  // Click two: animals pick them, carry them over and lay them down.
  for (const key of [on(0)[40], on(2)[5]]) await click(key);
  await until(async () => page.evaluate(() => { const a = farm.animals.find((a) => a.el.classList.contains("with-poppy")); return !!a && getComputedStyle(a.el.querySelector(".mouthful")).display === "inline"; }), "one to carry a poppy", 45_000);
  await until(async () => (await laid()) === 2, "both at the foot of the flagpole", 60_000);
  assert.deepEqual([(await kept()).picked.sort(), (await kept()).laid], [[on(0)[40], on(2)[5]].sort(), 2]);
  assert.equal((await poppies()).length, all.length - 2);

  // Double-click the barn: he lays one too, and runs after nobody.
  const herd = await page.evaluate(() => farm.animals.length);
  await dblclickBarn(page);
  await until(async () => rancher("with-poppy"), "the rancher with a poppy", 5000);
  await until(async () => (await laid()) === 3, "his with the others", 15_000);
  await until(async () => rancher("bareheaded"), "his hat to come off", 5000);
  await until(async () => page.evaluate(() => farm.rancher === null), "him to go in", 25_000);
  assert.equal(await page.evaluate(() => farm.fled.length), 0);
  assert.ok((await page.evaluate(() => farm.animals.length)) >= herd - 1, "nobody ran off");

  // A new tab has them as well.
  await go("2027-05-31T10:05");
  await until(async () => (await laid()) === 3, "the poppies from before");
  await page.evaluate(() => localStorage.removeItem("tabstead.memorial"));

  // With nothing moving: the flag where it should be, and a clicked poppy is laid at once.
  const still = await b.context.newPage();
  still.on("pageerror", (e) => errors.push(e.message));
  await still.emulateMedia({ reducedMotion: "reduce" });
  await still.goto(`chrome-extension://${EXTENSION_ID}/ui/newtab.html?at=2026-06-10T13:00`);
  await still.evaluate(() => localStorage.removeItem("tabstead.memorial"));
  await go("2027-05-31T15:00:10", still);
  assert.equal(await height(still), 1);
  await click((await poppies(still))[30], still);
  assert.equal(await laid(still), 1);
  await still.waitForTimeout(1200);
  assert.ok(await still.evaluate(() => farm.rancher === null && farm.animals.every((a) => a.state !== "hush") && !document.querySelector("#scene .flagpole animate")));
  await still.evaluate(() => localStorage.removeItem("tabstead.memorial"));
  await still.close();
  await done();
});

farmTest("Memorial Day at noon: the rancher raises the flag to the top", async ({ b, errors }) => {
  const { page, go, laid, height, rancher, start, done } = await memorialPage(b.context, errors);
  await start(3);
  await go("2027-05-31T11:59:46", page, false);
  await until(async () => (await laid()) === 3, "the poppies from before");
  assert.equal(await height(), 0.5);
  await until(async () => rancher("bareheaded"), "the rancher at the pole, his hat off", 14_000);
  await until(async () => rancher("haul"), "his hands on the rope", 16_000);
  await until(async () => (await height()) > 0.55 && (await height()) < 0.95, "the flag on its way", 16_000);
  await until(async () => (await height()) === 1, "it at the top", 25_000);
  await until(async () => page.evaluate(() => farm.rancher === null), "him to go in", 25_000);
  await done();
});

farmTest("Memorial Day at three: a minute's silence", async ({ b, errors }) => {
  const { page, go, poppies, kept, laid, click, rancher, start, done } = await memorialPage(b.context, errors);
  await start(3);
  // Everyone stops where they are and faces the flag.
  await go("2027-05-31T14:59:47", page, false);
  await until(async () => page.evaluate(() => farm.animals.length >= 4 && farm.animals.every((a) => a.state === "hush")), "silence", 30_000);
  assert.ok(await rancher("bareheaded"), "he is there, his hat over his heart");
  const spots = () => page.evaluate(() => farm.animals.map((a) => Math.round(a.x)));
  const birds = () => page.evaluate(() => roost.all.filter((b) => b.state === "in").length);
  const before = await spots();
  assert.ok(await page.evaluate(() => {
    const pole = document.querySelector("#scene .flagpole path").getBoundingClientRect().x;
    return farm.animals.every((a) => Math.abs(a.x - pole) < 12 || Math.sign(pole - a.x) === a.dir);
  }), "facing the flag");
  await until(async () => (await birds()) === 0, "birds on their way to have landed", 8000);
  await click((await poppies())[30]);
  await page.waitForTimeout(3000);
  assert.deepEqual([await spots(), await birds(), (await kept()).laid], [before, 0, 3], "nobody moved");
  await page.fill("#query", "a");
  await until(async () => page.evaluate(() => !document.getElementById("panel").hidden), "the search box works as ever");
  // The end of it. The clicked poppy is fetched after that.
  await go("2027-05-31T15:00:50", page, false);
  await until(async () => page.evaluate(() => farm.animals.some((a) => a.state === "hush")), "the last of it", 8000);
  await until(async () => page.evaluate(() => farm.animals.length >= 4 && farm.animals.every((a) => a.state !== "hush")), "life to go on", 25_000);
  await click((await poppies())[30]);
  await until(async () => (await laid()) === 4, "one more", 60_000);
  // If the holidays are turned off meanwhile the rancher doesn't stay
  // standing there, nor if he was still on his way.
  for (const [what, when] of [["at the pole", (r) => r?.state === "honour"], ["on his way", (r) => ["out", "stroll"].includes(r?.state)]]) {
    await go("2027-05-31T14:59:35", page, false);
    await until(async () => page.evaluate(`globalThis.farm && (${when})(farm.rancher)`), `him ${what}`, 30_000);
    await b.call("setHolidaySettings", { patch: { on: false } });
    await until(async () => page.evaluate(() => farm.rancher === null && farm.animals.every((a) => a.state !== "hush")), `him to go in, ${what}`, 25_000);
    await b.call("setHolidaySettings", { patch: { on: true } });
  }
  await done();
});

farmTest("Memorial Day at sunset: the flag is taken in, and at midnight it is all gone", async ({ b, errors }) => {
  const { page, go, poppies, height, rancher, start, done } = await memorialPage(b.context, errors);
  await start(3);
  // At sunset he takes the flag in.
  await go("2027-05-31T20:19:45", page, false);
  await until(async () => rancher("haul"), "him at the rope", 25_000);
  await until(async () => (await height()) === null && (await rancher("folded")), "the flag down and folded", 35_000);

  // The day after there is nothing of it.
  await go("2027-05-31T23:59:52");
  await until(async () => (await poppies()).length === 0 && page.evaluate(() => !document.querySelector("#scene .flagpole, .memorial-time")), "midnight", 20_000);
  await done();
});
