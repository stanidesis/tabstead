import assert from "node:assert/strict";
import { dblclickBarn, until } from "../browser.js";
import { farmTest, fathersPage } from "./farm.js";

farmTest("Father's Day: neckties, socks and sandals, always two bulls, and dad jokes", async ({ b, errors }) => {
  const { page, go, click, tap, kept, done } = await fathersPage(b.context, errors);
  const looks = (on = page) =>
    on.evaluate(() => {
      const seen = (el, what) => { const it = el.querySelector(what); return !!it && getComputedStyle(it).display !== "none"; };
      const bulls = farm.animals.filter((a) => a.kind === "bull");
      return { bulls: bulls.length, dads: bulls.filter((a) => seen(a.el, ".dads")).length, ties: farm.animals.filter((a) => seen(a.el, ".dads.tie")).length, others: farm.animals.length - bulls.length };
    });
  // Not the day before.
  await go("2027-06-19T12:00");
  let seen = await looks();
  assert.deepEqual([seen.dads, seen.ties, await page.evaluate(() => !!document.querySelector(".grill, #scene [data-fix]"))], [0, 0, false]);

  await go("2027-06-20T10:00");
  await until(async () => (await looks()).bulls >= 2, "two bulls", 10_000);
  seen = await looks();
  assert.deepEqual([seen.dads, seen.ties], [seen.bulls, seen.others], "each dressed for it");
  assert.ok(await page.evaluate(() => document.querySelector(".grill").dataset.stage === "covered"));
  // The grill isn't in front of a card: it moves along, or stays away until the cookout.
  const inTheWay = () =>
    page.evaluate(() => {
      const box = document.querySelector(".grill .cover").getBoundingClientRect();
      return box.width > 0 && [...document.querySelectorAll(".card")].some((el) => { const c = el.getBoundingClientRect(); return c.right > box.left && c.left < box.right && c.bottom > box.top && c.top < box.bottom; });
    });
  const shape = page.viewportSize();
  for (const [width, height] of [[1280, 800], [1280, 560], [900, 620], [shape.width, shape.height]]) {
    await page.setViewportSize({ width, height });
    await page.waitForTimeout(600);
    assert.equal(await inTheWay(), false, `${width} × ${height}`);
  }

  // Click one: the question, too long a wait, then the answer, and nobody else laughs.
  await tap();
  await until(async () => page.evaluate(() => /[?…]$/.test(document.querySelector(".joke:not(.punch)")?.textContent || "")), "the question", 8000);
  const setup = await page.textContent(".joke");
  await until(async () => page.evaluate(() => !!document.querySelector(".joke.punch")), "the answer", 9000);
  assert.notEqual(await page.textContent(".joke"), setup);
  await until(async () => page.evaluate(() => farm.animals.some((a) => a.state === "chuckle")), "him to laugh", 5000);
  await until(async () => page.evaluate(() => !document.querySelector(".joke")), "the end of it", 8000);
  assert.equal((await kept()).told.length, 1);

  // With nothing moving: the outfits and the jokes, and what is clicked is fixed at once.
  const still = await b.context.newPage();
  still.on("pageerror", (e) => errors.push(e.message));
  await still.emulateMedia({ reducedMotion: "reduce" });
  await go("2027-06-20T18:19:50", still);
  await until(async () => (await looks(still)).dads >= 2, "two bulls standing there", 10_000);
  await click("scarecrow", still);
  assert.equal((await kept(still)).fixed.scarecrow, true);
  await tap(still);
  await until(async () => still.evaluate(() => !!document.querySelector(".joke.punch")), "a joke", 12_000);
  assert.deepEqual(await still.evaluate(() => [document.querySelector(".grill").dataset.stage, farm.animals.every((a) => !a.job), fathers.call(), farm.rancher]), ["covered", true, false, null], "no cookout, no mowing");
  await still.close();

  // All gone at midnight.
  await go("2027-06-20T23:59:53");
  await until(async () => page.evaluate(() => !document.querySelector(".grill, .fathers-time, #scene [data-fix], #scene .mown")), "midnight", 20_000);
  seen = await looks();
  assert.deepEqual([seen.dads, seen.ties], [0, 0]);
  await done();
});

farmTest("Father's Day: whatever you click gets fixed, worse, and stays that way", async ({ b, errors }) => {
  const { page, go, click, kept, bulls, done } = await fathersPage(b.context, errors);
  await go("2027-06-20T10:00");
  await until(async () => (await bulls()).length >= 2, "two bulls", 10_000);
  const drawn = (key) => page.evaluate((key) => document.querySelector(`#scene [data-fix="${key}"], .props [data-fix="${key}"]`).innerHTML.length, key);
  const [crow, silo] = [await drawn("scarecrow"), await drawn("silo")];
  // Two things at once; there are two of them.
  await click("scarecrow");
  await click("silo");
  await until(async () => page.evaluate(() => farm.animals.some((a) => a.kind === "bull" && a.el.classList.contains("with-toolbox"))), "one with a toolbox", 10_000);
  await until(async () => (await bulls()).includes("hammer"), "hammering", 30_000);
  await until(async () => (await bulls()).includes("slap"), "a slap", 15_000);
  await until(async () => { const f = (await kept()).fixed; return f.scarecrow && f.silo; }, "both done", 40_000);
  assert.ok((await drawn("scarecrow")) > crow + 300 && (await drawn("silo")) > silo + 300, "planks and tape");
  await until(async () => page.evaluate(() => farm.animals.every((a) => !a.job && !a.el.classList.contains("with-toolbox"))), "them to go about their day", 15_000);

  // One that is picked up on the way isn't let off: it is done all the same.
  await click("bale");
  await until(async () => page.evaluate(() => farm.animals.some((a) => a.state === "trudge")), "one on his way", 10_000);
  await page.evaluate(() => {
    const a = farm.animals.find((a) => a.state === "trudge");
    const box = a.el.getBoundingClientRect();
    const at = { bubbles: true, pointerId: 1, button: 0, clientX: box.x + box.width / 2, clientY: box.y + box.height / 2 };
    a.el.setPointerCapture = () => {};
    a.el.dispatchEvent(new PointerEvent("pointerdown", at));
    a.el.dispatchEvent(new PointerEvent("pointermove", { ...at, clientY: at.clientY - 80 }));
    a.el.dispatchEvent(new PointerEvent("pointerup", { ...at, clientY: at.clientY - 80 }));
  });
  assert.ok(await page.evaluate(() => farm.animals.some((a) => a.kind === "bull" && a.state === "fall")), "let go of in the air");
  await until(async () => (await kept()).fixed.bale, "the bale done", 60_000);

  // A new tab has it all, and has nothing more to do about them.
  await go("2027-06-20T10:10");
  await until(async () => (await drawn("scarecrow")) > crow + 300, "as it was left");
  await click("scarecrow");
  await page.waitForTimeout(1200);
  assert.ok(await page.evaluate(() => farm.animals.every((a) => !a.el.classList.contains("with-toolbox"))));
  // But not the year after.
  await go("2028-06-18T10:00");
  assert.deepEqual(await page.evaluate(() => fathers.state.fixed), {});
  await done();
});

farmTest("Father's Day: the rancher mows the lawn, and one of them walks on it", async ({ b, errors }) => {
  const { page, go, kept, done } = await fathersPage(b.context, errors);
  await go("2027-06-20T10:00");
  const herd = await page.evaluate(() => farm.animals.length);
  await dblclickBarn(page);
  await until(async () => page.evaluate(() => farm.rancher?.state === "mow"), "him to begin", 15_000);
  await until(async () => page.evaluate(() => document.querySelectorAll("#scene .mown > path").length === 2), "two rows", 25_000);
  await until(async () => (await kept())?.rows === 4, "all four", 25_000);
  await until(async () => page.evaluate(() => farm.rancher?.state === "yell"), "one to walk on it", 25_000);
  await until(async () => (await kept()).prints, "hoofprints", 20_000);
  await until(async () => page.evaluate(() => farm.rancher === null && !document.querySelector(".mowing-now") && farm.animals.every((a) => !a.job)), "him to go in", 25_000);
  assert.deepEqual([(await kept()).fixed, await page.evaluate(() => farm.fled.length)], [{}, 0], "nobody chased, and the door left as it was");
  assert.ok((await page.evaluate(() => farm.animals.length)) >= herd - 1);
  await go("2027-06-20T10:10");
  assert.deepEqual(await page.evaluate(() => [document.querySelectorAll("#scene .mown > path").length, !!document.querySelector("#scene .hoofprints")]), [4, true], "in a new tab too");
  await done();
});

farmTest("Father's Day at 6:20 pm: the cookout, a flare-up, and corn for everyone", async ({ b, errors }) => {
  const { page, go, bulls, done } = await fathersPage(b.context, errors);
  const stage = () => page.evaluate(() => document.querySelector(".grill")?.dataset.stage);
  const chef = (what) => page.evaluate((what) => farm.animals.some((a) => a.el.classList.contains("chef") && (a.state === what || a.el.classList.contains(what))), what);
  await go("2027-06-20T18:19:30", page, false);
  await until(async () => (await stage()) === "lit", "the grill lit", 30_000);
  await until(async () => chef("tongs"), "one with the tongs", 5000);
  await until(async () => (await bulls()).filter((s) => s === "nodding").length >= 2, "the others round it", 20_000);
  await until(async () => (await stage()) === "flare", "it to flare up", 30_000);
  assert.equal(await chef("browless"), false);
  await until(async () => (await stage()) === "smoke" && chef("browless"), "his eyebrows gone", 8000);
  await until(async () => page.evaluate(() => farm.animals.some((a) => a.kind !== "bull" && a.state === "feast")), "corn for the others", 40_000);
  await until(async () => (await stage()) === "after", "the end of it", 50_000);
  await until(async () => page.evaluate(() => farm.gathering === null && farm.animals.every((a) => !a.job && !a.el.classList.contains("chef"))), "everyone to go", 10_000);
  assert.equal(await chef("browless"), false);

  // Sent away in the middle of it, or the holidays turned off: nobody is left standing there.
  for (const [what, stop, back] of [
    ["animals hidden", () => page.click("#toggle-animals"), () => page.click("#toggle-animals")],
    ["holidays off", () => b.call("setHolidaySettings", { patch: { on: false } }), () => b.call("setHolidaySettings", { patch: { on: true } })],
  ]) {
    await go("2027-06-20T18:19:30", page, false);
    await until(async () => (await stage()) === "lit", `the grill lit, ${what}`, 30_000);
    await stop();
    await until(async () => page.evaluate(() => !document.querySelector(".grill") && !fathers.cooking && (!globalThis.farm || farm.animals.every((a) => !a.job))), what, 10_000);
    await back();
  }
  await done();
});
