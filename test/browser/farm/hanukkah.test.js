import assert from "node:assert/strict";
import { dblclickBarn, until } from "../browser.js";
import { farmTest, hanukkahPage } from "./farm.js";

farmTest("Hanukkah: a menorah, scarves and coins, one more light every night, and the barn's old lantern", async ({ b, errors }) => {
  const { page, go, state, ask, done } = await hanukkahPage(b.context, errors);
  const looks = (on = page) => on.evaluate(() => ({ on: !!document.querySelector(".hanukkah-time"), lit: hanukkah.state?.lit.length ?? null, helper: hanukkah.state?.helper ?? null, oil: document.querySelector(".old-lantern")?.dataset.oil ?? null, drawn: document.querySelectorAll("#scene .menorah .flicker").length, pond: document.querySelectorAll("#scene .reflected path").length, coins: !!document.querySelector("#scene .gelt"), toy: !!document.querySelector(".dreidel.toy") }));
  const gone = { on: false, lit: null, helper: null, oil: null, drawn: 0, pond: 0, coins: false, toy: false };
  const dark = (oil) => ({ on: true, lit: 0, helper: "out", oil, drawn: 0, pond: 0, coins: true, toy: true });
  const burns = (many, oil = "lit") => ({ on: true, lit: many, helper: "lit", oil, drawn: many + 1, pond: many + 1, coins: true, toy: true });
  await go("2027-12-23T12:00");
  assert.deepEqual(await looks(), gone, "the day before");
  await go("2027-12-24T12:00");
  assert.deepEqual(await looks(), dark("low"));
  assert.equal(await ask(), "about one night's worth in there.");
  assert.ok(await page.evaluate(() => farm.animals.every((a) => getComputedStyle(a.el.querySelector(".knit")).display === "inline")), "a scarf each");
  await go("2027-12-24T20:00");
  assert.deepEqual(await looks(), burns(1));
  assert.equal(await ask(), "tonight's the last of it.");
  assert.deepEqual((await state()).lit, [1], "the first on the right");
  assert.ok(await page.evaluate(async () => { const { lampAt } = await import("./menorah.js"); return [1, 2, 3, 4, 5, 6, 7].every((i) => lampAt(i).x > lampAt(i + 1).x) && lampAt(0).y < lampAt(1).y; }), "from right to left, and the helper above them");
  await go("2027-12-25T12:00");
  assert.deepEqual(await looks(), dark("lit"));
  assert.equal(await ask(), "still going, the next morning.");
  await go("2027-12-25T16:50");
  assert.equal((await looks()).lit, 0, "not before it is dark on a Saturday");
  await go("2027-12-28T20:00");
  assert.deepEqual(await looks(), burns(5));
  assert.equal(await ask(), "5 nights on one night's oil.");
  // They burn on past midnight, not till morning.
  await go("2027-12-29T00:30");
  assert.equal((await looks()).lit, 5);
  await go("2027-12-29T01:30");
  assert.equal((await looks()).lit, 0);
  await go("2027-12-31T20:00");
  assert.deepEqual(await looks(), burns(8, "dry"));
  await go("2028-01-01T12:00");
  assert.deepEqual(await looks(), dark("dry"), "the last day");
  assert.equal(await ask(), "bone dry. it did its bit.");
  await go("2028-01-01T17:30");
  assert.deepEqual(await looks(), gone, "over at sunset");

  // Beside the workspace cards where they come down as far, not behind them.
  const size = page.viewportSize();
  await page.setViewportSize({ width: 1280, height: 800 });
  await go("2027-12-28T20:00");
  const beside = await page.evaluate(() => {
    const grid = document.getElementById("grid");
    grid.style.height = "430px"; // as with two rows of them
    return new Promise((done) => setTimeout(() => {
      const [cards, lamps] = [grid, document.querySelector("#scene .menorah")].map((el) => el.getBoundingClientRect());
      done({ reach: cards.bottom > lamps.top, clear: Math.round(cards.left - 6 - (hanukkah.state.x + 104 * hanukkah.state.k)), left: hanukkah.state.x - 104 * hanukkah.state.k });
    }, 700));
  });
  assert.ok(beside.reach && beside.clear >= 0 && beside.left >= 0, JSON.stringify(beside));
  if (size) await page.setViewportSize(size);

  // Switched off, and on again.
  await go("2027-12-28T20:00");
  await b.call("setHolidaySettings", { patch: { on: false } });
  await until(async () => (await looks()).on === false, "it put away", 5000);
  assert.deepEqual(await looks(), gone);
  await b.call("setHolidaySettings", { patch: { on: true } });
  await until(async () => (await looks()).lit === 5, "it back", 5000);

  // With nothing to move: as many are lit, nobody climbs, and a click is a turn.
  const still = await b.context.newPage();
  still.on("pageerror", (e) => errors.push(e.message));
  await still.emulateMedia({ reducedMotion: "reduce" });
  await go("2027-12-28T20:00", still, false);
  await until(async () => (await looks(still)).toy, "the dreidel", 5000);
  assert.deepEqual(await looks(still), burns(5));
  assert.deepEqual(await still.evaluate(() => [hanukkah.call(), hanukkah.duty]), [false, null]);
  await still.evaluate(() => document.querySelector(".dreidel.toy").click());
  assert.match(await still.textContent(".verdict"), /^. (nun|gimel|hei|shin): .+\. you have \d+\.$/);
  await still.close();
  await done();
});

farmTest("Hanukkah at sundown: up a ladder, the newest light first, and a look at the old lantern", async ({ b, errors }) => {
  const { page, go, rancher, state, duty, said, says, over, done } = await hanukkahPage(b.context, errors);
  await go("2027-12-28T16:35:50", page, false); // the sun sets at 16:36
  await until(async () => (await duty()) === "lighting", "it to begin", 25_000);
  assert.equal(await page.evaluate(() => hanukkah.call()), false, "he has something else to do");
  assert.deepEqual((await state()).lit, []);
  await until(async () => page.evaluate(() => !!document.querySelector(".ladder")), "the ladder", 25_000);
  await until(async () => (await state()).helper === null && page.evaluate(() => farm.rancher?.el.matches(".up-ladder.with-lantern")), "him on it, with the helper in his hand", 25_000);
  const order = [];
  let high = 0;
  await until(async () => {
    const now = await page.evaluate(() => ({ lit: hanukkah.state.lit, helper: hanukkah.state.helper, up: innerHeight - farm.rancher.y }));
    if (now.lit.length > order.length) order.push(...now.lit.slice(order.length));
    high = Math.max(high, now.up);
    return now.helper === "lit";
  }, "all of them", 30_000);
  assert.deepEqual(order, [5, 4, 3, 2, 1]);
  assert.ok(high > 150, `up the ladder: ${high}`);
  await says("five.", 8);
  await says("let's see how much is in there.", 12);
  await says("…it's empty.");
  await until(async () => (await said()).includes("check again."), "somebody to say so", 8000);
  await says("still empty.");
  await says("happy Hanukkah.");
  await over();
  assert.deepEqual([(await state()).lit, (await state()).helper], [[1, 2, 3, 4, 5], "lit"]);
  await until(async () => (await rancher()) === null, "him indoors", 25_000);

  // Called off halfway up.
  await page.goto(page.url());
  await until(async () => page.evaluate(() => farm.rancher?.el.matches(".up-ladder")), "him up it again", 60_000);
  await b.call("setHolidaySettings", { patch: { on: false } });
  await until(async () => page.evaluate(() => !hanukkah.duty && !document.querySelector(".ladder, .up-ladder, .old-lantern, .dreidel, .hanukkah-time, #scene .menorah") && farm.animals.every((a) => !a.job)), "an ordinary evening", 8000);
  await b.call("setHolidaySettings", { patch: { on: true } });
  await done();
});

farmTest("Hanukkah, the eighth night: all of them lit, round in a circle, and the lantern has been dry since the first", async ({ b, errors }) => {
  const { page, go, state, says, said, over, done } = await hanukkahPage(b.context, errors);
  await go("2027-12-31T16:20:40", page, false);
  await until(async () => (await state())?.lit.length === 8 && (await state()).helper === "lit", "all eight", 75_000);
  await says("all eight.", 8);
  await says("a one, a two…", 20);
  await until(async () => page.evaluate(() => hanukkah.duty.who.filter((a) => a.round?.near).length >= 4), "a ring of them", 12_000);
  const wide = await page.evaluate(async () => {
    const seen = new Set();
    for (let i = 0; i < 20; i++) {
      for (const a of hanukkah.duty.who) seen.add(a.x < hanukkah.state.x ? "left" : "right");
      await new Promise((r) => setTimeout(r, 100));
    }
    return { both: seen.size === 2, on: hanukkah.duty.who.every((a) => a.x > -20) };
  });
  assert.deepEqual(wide, { both: true, on: true });
  await says("other way!", 15);
  assert.equal(await page.evaluate(() => document.querySelector(".old-lantern").dataset.oil), "lit", "it waits until they are done");
  await says("…bone dry.", 30);
  assert.equal(await page.evaluate(() => document.querySelector(".old-lantern").dataset.oil), "dry");
  await until(async () => (await said()).includes("since when?"), "the question", 6000);
  await says("…since the first night.", 8);
  await says("happy Hanukkah, everybody.", 12);
  await over();

  // At midnight it is the New Year's, with the lamps still burning.
  await go("2027-12-31T23:59:50");
  await page.waitForTimeout(12_000);
  assert.deepEqual([(await state()).lit.length, await page.evaluate(() => hanukkah.duty), await page.evaluate(() => hanukkah.oil)], [8, null, "dry"]);
  await done();
});

farmTest("Hanukkah: dreidel for chocolate coins, by the rules, and what the goat does with its own", async ({ b, errors }) => {
  const { page, go, duty, over, done } = await hanukkahPage(b.context, errors);
  const purse = () => page.evaluate(() => structuredClone(hanukkah.purse));
  const spin = () => page.evaluate(() => document.querySelector(".dreidel.toy").click());
  const verdict = () => page.evaluate(() => { const el = document.querySelector(".verdict"); return el?.classList.contains("show") ? el.textContent.trim() : ""; });
  await go("2027-12-28T11:00");
  await page.waitForTimeout(2500);
  await spin();
  assert.equal(await duty(), "dreidel");
  await until(async () => (await purse()).pot >= 3, "everybody to put one in", 12_000);
  const begun = await purse();
  assert.equal(begun.you, 9);
  assert.equal(begun.seats.length, 3);
  assert.ok(begun.seats.some((s) => s.kind === "goat"), "the goat always plays");
  const first = await until(async () => /(nun|gimel|hei|shin):/.exec(await verdict())?.[1], "your turn", 8000);
  const won = { nun: 0, gimel: begun.pot, hei: Math.ceil(begun.pot / 2), shin: -1 }[first];
  await until(async () => (await purse()).you === 9 + won, `${first}: ${won}`, 3000);
  await spin(); // not yours
  await until(async () => (await verdict()) === "your go", "round to you", 40_000);
  assert.ok(await page.evaluate(() => document.querySelectorAll(".pile").length === 5 && document.querySelector(".verdict").classList.contains("beckons")));
  // Nothing is lost, but down the goat.
  const total = ({ you, pot, seats }) => you + pot + seats.reduce((sum, s) => sum + s.coins, 0);
  const after = await purse();
  assert.ok(total(after) <= 40 && total(after) >= 30, JSON.stringify(after));

  // The coins are there the next day, and not next year.
  await go("2027-12-29T11:00");
  await page.waitForTimeout(2000);
  assert.deepEqual(await purse(), after);
  // A goat that wins eats it.
  await page.evaluate(() => { const old = JSON.parse(localStorage.getItem("tabstead.hanukkah")); localStorage.setItem("tabstead.hanukkah", JSON.stringify({ ...old, you: 1, pot: 6, seats: [{ kind: "goat", coins: 5 }, ...old.seats.filter((s) => s.kind !== "goat")] })); });
  await go("2027-12-29T11:00");
  await page.waitForTimeout(2000);
  await spin();
  let ate = null;
  for (let i = 0; i < 6 && !ate; i++) {
    await until(async () => {
      const at = await page.evaluate(() => ({ crunch: farm.animals.some((a) => a.kind === "goat" && a.el.querySelector(".says").textContent === "*crunch*"), yours: !!document.querySelector(".verdict.beckons") }));
      if (at.crunch) ate = await purse();
      return at.crunch || at.yours;
    }, "the goat's turn, or yours", 45_000);
    if (!ate) await spin();
  }
  if (ate) assert.ok(ate.seats[0].coins <= 5, JSON.stringify(ate));
  // Left alone, they go back to the grass.
  await until(async () => page.evaluate(() => !!document.querySelector(".verdict.beckons")), "your go", 45_000);
  await over(60);
  assert.ok(await page.evaluate(() => !document.querySelector(".pile, .verdict, .tossed") && !!document.querySelector(".dreidel.toy")));
  await go("2028-12-13T11:00", page, false);
  await until(async () => (await purse())?.year === 2028, "a new year", 5000);
  assert.deepEqual(await purse(), { year: 2028, you: 10, pot: 0, seats: [] });
  await done();
});

farmTest("Hanukkah: double-click the barn for the dreidel he carved, and he can't get off it", async ({ b, errors }) => {
  const { page, go, rancher, duty, says, over, done } = await hanukkahPage(b.context, errors);
  await go("2027-12-23T14:00");
  await dblclickBarn(page);
  await page.waitForTimeout(600);
  assert.equal(await duty(), null, "not the day before");
  await go("2027-12-28T14:00");
  await dblclickBarn(page);
  await says("wait till you see THIS.", 5);
  assert.deepEqual([await duty(), await page.evaluate(() => hanukkah.call())], ["giant", false], "one at a time");
  await says("carved it myself.", 20);
  await says("whoa—", 10);
  const ride = await page.evaluate(async () => {
    const xs = [];
    let over = true;
    await new Promise((r) => setTimeout(r, 900));
    for (let i = 0; i < 40; i++) {
      const box = document.querySelector(".dreidel.giant").getBoundingClientRect();
      xs.push(farm.rancher.x);
      over &&= farm.rancher.x > box.left - 20 && farm.rancher.x < box.right + 20 && farm.rancher.y < box.bottom - box.height * 0.6;
      await new Promise((r) => setTimeout(r, 100));
    }
    return { over, far: Math.max(...xs) - Math.min(...xs), on: xs.every((x) => x > 0 && x < innerWidth) };
  });
  assert.ok(ride.over && ride.on && ride.far > 200, JSON.stringify(ride));
  await says("oof.", 12);
  await until(async () => page.evaluate(() => /(nun|gimel|hei|shin): /.test(document.querySelector(".verdict.big")?.textContent)), "how it fell", 5000);
  await says("next year, a smaller one.", 10);
  await until(async () => (await rancher()) === null, "him indoors with it", 40_000);
  await over();
  assert.equal(await page.evaluate(() => document.querySelectorAll(".dreidel.giant, .tossed").length), 0);
  // Not when the lamps are about to be lit; and New Year's Eve has its own.
  await go("2027-12-28T16:35:30", page, false);
  await until(async () => page.evaluate(() => !!globalThis.farm && !!hanukkah.now), "the page", 5000);
  assert.equal(await page.evaluate(() => hanukkah.call()), false);
  await go("2027-12-31T14:00");
  await dblclickBarn(page);
  await page.waitForTimeout(800);
  assert.equal(await duty(), null);
  await done();
});
