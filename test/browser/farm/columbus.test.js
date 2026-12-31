import assert from "node:assert/strict";
import { dblclickBarn, until } from "../browser.js";
import { columbusPage, farmTest } from "./farm.js";

farmTest("Columbus Day: sailors, three ships on the pond, and stars that join up", async ({ b, errors }) => {
  const { page, go, click, done } = await columbusPage(b.context, errors);
  const looks = (on = page) =>
    on.evaluate(() => {
      const shown = (sel) => [...document.querySelectorAll(sel)].some((el) => el.getBoundingClientRect().width > 0);
      return { sailors: farm.animals.length > 0 && farm.animals.every((a) => a.el.querySelector(".sailor .cap").getBoundingClientRect().width > 0), anySailor: shown(".animal .sailor"), ships: document.querySelectorAll("#props-mid .fleet .riding, #props-mid .fleet > g > g:not(.riding)").length, banner: shown("#scene .barn-flag"), planted: shown("#scene .planted"), map: shown(".sea-map"), telescope: shown(".telescope") };
    });
  const plain = { sailors: false, anySailor: false, ships: 0, banner: false, planted: false, map: false, telescope: false };
  await go("2027-10-10T13:00");
  assert.deepEqual(await looks(), plain, "the day before");
  await go("2027-10-11T09:00");
  assert.deepEqual(await looks(), { ...plain, sailors: true, anySailor: true, ships: 3, banner: true, map: true }, "in the morning");
  // By day the sky is only the sky.
  await click([240, 330]);
  assert.equal(await page.evaluate(() => document.querySelectorAll(".constellation").length), 0);

  // At night, with the banner he planted that morning.
  await go("2027-10-11T21:30");
  const night = await looks();
  assert.deepEqual([night.ships, night.planted], [3, true]);
  await click([240, 330]);
  await click([1100, 330]);
  const names = await page.evaluate(() => [...document.querySelectorAll(".constellation text")].map((el) => el.textContent));
  assert.equal(new Set(names).size, 2, `two different ones: ${names}`);
  assert.deepEqual(
    await page.evaluate(() => {
      const boxes = [...document.querySelectorAll(".sea-map, #logo, #bar, #grid .card")].map((el) => el.getBoundingClientRect()).filter((b) => b.width);
      return [...document.querySelectorAll(".constellation circle")].filter((el) => {
        const c = el.getBoundingClientRect();
        return boxes.some((b) => c.right > b.left && c.left < b.right && c.bottom > b.top && c.top < b.bottom);
      }).length;
    }),
    0,
    "none of their stars behind anything"
  );
  await go("2027-10-11T21:30&weather=65");
  await click([240, 330]);
  await until(async () => page.evaluate(() => farm.animals.some((a) => a.el.querySelector(".says").textContent === "too cloudy to steer by.")), "somebody to say so", 3000);
  assert.equal(await page.evaluate(() => document.querySelectorAll(".constellation").length), 0);

  // Midnight.
  await go("2027-10-11T23:59:55");
  await until(async () => JSON.stringify(await looks()) === JSON.stringify(plain), "all of it gone", 15_000);
  await done();
});

farmTest("Columbus Day: what they explore is drawn on the map", async ({ b, errors }) => {
  const { page, go, click, done } = await columbusPage(b.context, errors);
  const map = () => page.evaluate(() => [...document.querySelectorAll(".sea-map .place text")].map((el) => el.textContent));
  await go("2027-10-11T13:00");
  assert.deepEqual(await map(), []);
  assert.ok(await page.evaluate(() => !!document.querySelector(".sea-map .unknown")), "nothing known yet");
  await click('#scene [data-chart="barn"]');
  await until(async () => page.evaluate(() => farm.animals.some((a) => a.state === "spy" && a.el.querySelector(".telescope").getBoundingClientRect().width > 0)), "one to look at it", 20_000);
  await until(async () => (await map()).length === 1, "it drawn", 5000);
  assert.deepEqual(await map(), ["Barn Harbor"]);
  assert.ok(await page.evaluate(() => farm.animals.some((a) => a.el.querySelector(".says").textContent === "Barn Harbor!")), "and named");
  // Twice the same place is still one, and it is there on the next page.
  await click('#scene [data-chart="barn"]');
  await go("2027-10-11T13:30");
  assert.deepEqual(await map(), ["Barn Harbor"]);
  assert.equal(await page.evaluate(() => farm.animals.filter((a) => a.job).length), 0);

  // The last one finishes it.
  await page.evaluate(() => localStorage.setItem("tabstead.columbus", JSON.stringify({ year: 2027, charted: ["silo", "tree", "hay", "rock", "tulips", "fence", "pond", "scarecrow", "mushrooms"], done: false })));
  await go("2027-10-11T14:00");
  assert.equal((await map()).length, 9);
  await click('#scene [data-chart="barn"]');
  await until(async () => page.evaluate(() => columbus.charted.done), "the map finished", 20_000);
  assert.equal((await map()).length, 10);
  assert.equal(await page.evaluate(() => document.querySelectorAll(".sea-map .finished").length), 2, "a compass and a serpent");
  await until(async () => page.evaluate(() => farm.animals.some((a) => ["the map is finished!", "hooray!", "we did it!"].includes(a.el.querySelector(".says").textContent))), "a cheer", 5000);
  // Next year there is a new one.
  await go("2028-10-09T13:00");
  assert.deepEqual(await map(), []);
  await done();
});

farmTest("Columbus Day: the captain asks who sails with him, and talks one of them into it", async ({ b, errors }) => {
  const { page, go, rancher, done } = await columbusPage(b.context, errors);
  await go("2027-10-11T15:00");
  await dblclickBarn(page);
  await until(async () => (await rancher())?.state === "scan", "him to look out", 15_000);
  assert.deepEqual(
    await page.evaluate(() => [".captain", ".barrel", ".spyglass", ".strawhat"].map((sel) => farm.rancher.el.querySelector(sel).getBoundingClientRect().width > 0)),
    [true, true, true, false]
  );
  await until(async () => (await rancher())?.says === "who sails with me?", "the question", 6000);
  await until(async () => page.evaluate(() => farm.animals.filter((a) => a.state === "aye").length >= 2), "some to salute", 15_000);
  await until(async () => page.evaluate(() => columbus.muster?.shy?.state === "cower"), "one behind the hay", 10_000);
  await until(async () => (await rancher())?.says === "…and you, behind the hay?", "him to notice", 12_000);
  assert.equal(await page.evaluate(() => farm.rancher.el.dataset.dir), "left", "it is over there");
  await until(async () => page.evaluate(() => columbus.muster?.shy?.state === "aye"), "it to step up", 15_000);
  await until(async () => (await rancher())?.says === "westward!", "them to be off", 12_000);
  await until(async () => (await rancher()) === null, "him to go in", 20_000);
  assert.deepEqual(await page.evaluate(() => [columbus.muster, farm.fled.length, farm.animals.filter((a) => a.job).length]), [null, 0, 0], "nobody chased, and all free again");

  // Not with the voyage about to begin; and hidden halfway, nothing is left of it.
  await dblclickBarn(page);
  await until(async () => (await rancher())?.state === "scan", "him again", 15_000);
  await page.click("#toggle-animals");
  await until(async () => page.evaluate(() => columbus.muster === null), "it called off", 4000);
  await page.click("#toggle-animals");
  await go("2027-10-11T10:11:10");
  assert.equal(await page.evaluate(() => columbus.call()), false);
  await done();
});

farmTest("Columbus Day at 10:12: the farm turns into the ocean, and they sail into a storm", async ({ b, errors }) => {
  const { page, go, rancher, said, done } = await columbusPage(b.context, errors);
  await go("2027-10-11T10:11:34");
  await until(async () => (await rancher())?.says === "all hands on deck!", "the captain", 20_000);
  assert.equal(await page.evaluate(() => columbus.trip), null);
  await until(async () => page.evaluate(() => !!columbus.trip), "the sea", 20_000);
  await until(async () => page.evaluate(() => columbus.into > 4.5), "it to be all the way up", 10_000);
  const sea = await page.evaluate(() => {
    const top = document.querySelector("#scene .ashore").getBoundingClientRect().top;
    const at = (sel) => { const b = document.querySelector(sel).getBoundingClientRect(); return document.elementFromPoint(b.x + b.width / 2, b.y + b.height / 2)?.closest(sel) !== null; };
    return { waves: document.querySelectorAll(".voyage .wave").length, ships: document.querySelectorAll(".voyage .ship").length, moored: !!document.querySelector("#props-mid .fleet"), sunk: top > innerHeight * 0.7, ashore: farm.animals.filter((a) => !a.perch && a.state !== "fall" && a.el.getBoundingClientRect().top < innerHeight * 0.9).length, bar: at("#bar"), clip: getComputedStyle(document.querySelector(".voyage")).clipPath.startsWith("path(evenodd") };
  });
  assert.deepEqual(sea, { waves: 5, ships: 3, moored: false, sunk: true, ashore: 0, bar: true, clip: true });
  assert.ok(await page.evaluate(() => document.querySelectorAll(".voyage .hand:not(.rancher)").length >= 4 && !!document.querySelector(".voyage .hand.rancher .captain")), "crewed");
  const x = () => page.evaluate(() => document.querySelector(".voyage .hand.rancher").getBoundingClientRect().x);
  const from = await x();
  await until(async () => (await x()) > from + 200, "her to sail", 15_000);
  await until(async () => page.evaluate(() => columbus.squall && +document.querySelector(".squall").style.opacity > 0.9), "the storm", 15_000);
  await until(async () => (await said()).includes("three more days!"), "the captain to hold on", 20_000);
  assert.match(await page.evaluate(() => document.querySelector(".voyage .log").textContent), /^Day 3[23]/);

  // With holidays off, the farm is back at once.
  await b.call("setHolidaySettings", { patch: { on: false } });
  await until(async () => page.evaluate(() => !columbus.trip && !columbus.squall && !document.querySelector(".voyage, .squall, .calls, .sea-map, #scene .fleet") && !document.documentElement.classList.contains("at-sea")), "dry land", 5000);
  await b.call("setHolidaySettings", { patch: { on: true } });
  await done();
});

farmTest("Columbus Day: land, a banner on the shore, and home again", async ({ b, errors }) => {
  const { page, go, rancher, said, done } = await columbusPage(b.context, errors);
  await go("2027-10-11T10:12:41", page, false);
  await until(async () => (await said()).includes("TIERRA!"), "somebody to see it", 15_000);
  assert.ok(await page.evaluate(() => document.querySelectorAll(".voyage .hand:not(.rancher)").length >= 4), "crewed, on a page opened in the middle of it too");
  await until(async () => page.evaluate(() => !!document.querySelector(".voyage > .hand.ashore")), "him to jump", 20_000);
  await until(async () => page.evaluate(() => !!document.querySelector(".voyage.claimed")), "the banner", 5000);
  await until(async () => (await said()).includes("a new world!"), "him to say so", 4000);
  await until(async () => page.evaluate(() => !columbus.trip && !document.querySelector(".voyage, .calls")), "the sea to go", 20_000);
  assert.deepEqual(await page.evaluate(() => [columbus.state.fleet, !!document.querySelector("#props-mid .fleet"), !!document.querySelector("#scene .planted")]), [true, true, true]);
  assert.ok(await page.evaluate(() => !!farm.rancher && Math.abs(farm.rancher.x - columbus.state.landed) < 60), "he stands by the banner");
  await until(async () => (await rancher()) === null, "him to go in", 20_000);
  assert.ok(await page.evaluate(() => farm.animals.every((a) => !a.job)));

  // For those who would rather nothing moved: the ships and the map, and no voyage.
  const still = await b.context.newPage();
  still.on("pageerror", (e) => errors.push(e.message));
  await still.emulateMedia({ reducedMotion: "reduce" });
  await go("2027-10-11T10:12:20", still, false);
  await still.waitForTimeout(1500);
  assert.deepEqual(await still.evaluate(() => [columbus.trip, !!document.querySelector(".voyage"), !!document.querySelector("#props-mid .fleet"), !!document.querySelector("#scene .planted"), columbus.call()]), [null, false, true, false, false]);
  await still.evaluate(() => {
    const b = document.querySelector('#scene [data-chart="barn"]').getBoundingClientRect();
    document.getElementById("scene").dispatchEvent(new MouseEvent("click", { bubbles: true, clientX: b.x + b.width / 2, clientY: b.y + b.height / 2 }));
  });
  assert.deepEqual(await still.evaluate(() => columbus.charted.places), ["barn"], "drawn at once");
  await still.close();
  await done();
});
