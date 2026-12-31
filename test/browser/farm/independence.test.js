import assert from "node:assert/strict";
import { dblclickBarn, until } from "../browser.js";
import { farmTest, julyPage } from "./farm.js";

farmTest("Independence Day: bunting and a firecracker from the 1st, hats and melon on the 4th, ear defenders after dark", async ({ b, errors }) => {
  const { page, go, click, done } = await julyPage(b.context, errors);
  const looks = (on = page) =>
    on.evaluate(() => {
      const seen = (what) => farm.animals.filter((a) => [...a.el.querySelectorAll(what)].some((el) => el.getBoundingClientRect().width > 0)).length;
      return {
        fans: !!document.querySelector("#scene .july-fans"), bunting: !!document.querySelector("#scene .bunting"), silo: !!document.querySelector("#scene .firecracker"),
        melons: document.querySelectorAll("#scene [data-slice]").length, rack: !!document.querySelector(".rack"),
        dressed: seen(".boater, .starry") === farm.animals.length, defenders: seen(".defenders"),
      };
    });
  const plain = { fans: false, bunting: false, silo: false, melons: 0, rack: false, dressed: false, defenders: 0 };
  await go("2027-06-30T12:00");
  assert.deepEqual(await looks(), plain, "not yet");
  await go("2027-07-01T12:00");
  assert.deepEqual(await looks(), { ...plain, fans: true, bunting: true, silo: true }, "the farm is ready early");
  const bursts = () => page.evaluate(() => fireworks.bursts);
  await click([250, 120]);
  await page.waitForTimeout(1500);
  assert.equal(await bursts(), 0, "only on the 4th");
  await go("2027-07-04T12:00");
  const day = { fans: true, bunting: true, silo: true, melons: 11, rack: true, dressed: true, defenders: 0 };
  assert.deepEqual(await looks(), day);

  // By day a click on the sky is a bang and a puff; the hills are not the sky.
  const farY = await page.evaluate(() => innerHeight * 0.9);
  await click([500, farY]);
  await click([250, 120]);
  await until(async () => (await bursts()) === 1, "a bang", 4000);
  assert.equal(await page.evaluate(() => farm.rancher), null);

  await go("2027-07-04T22:10");
  const night = await looks();
  assert.equal(night.defenders, await page.evaluate(() => farm.animals.length), "all of them");
  assert.ok(await page.evaluate(() => [...document.querySelectorAll(".animal .boater")].every((el) => !el.getBoundingClientRect().width)), "instead of the hats");
  const before = await bursts();
  await click([250, 120]);
  await until(async () => (await bursts()) > before, "one right there", 4000);

  // Midnight.
  await go("2027-07-04T23:59:55");
  await until(async () => JSON.stringify(await looks()) === JSON.stringify(plain), "all of it gone", 15_000);
  await done();
});

farmTest("Independence Day: they spit melon seeds, and a flag marks the record", async ({ b, errors }) => {
  const { page, go, click, kept, done } = await julyPage(b.context, errors);
  await go("2027-07-04T11:00");
  // A good one, then a poor one.
  await page.evaluate(() => { globalThis.random = Math.random; Math.random = () => 0.6; });
  await click('#scene [data-slice="h"]');
  await until(async () => page.evaluate(() => farm.animals.some((a) => a.state === "munch")), "one to eat it", 20_000);
  await until(async () => page.evaluate(() => !!document.querySelector('#scene [data-slice="h"].rind')), "a rind left", 8000);
  await until(async () => (await kept())?.record, "a record", 10_000);
  const first = await kept();
  assert.deepEqual([first.year, first.eaten, first.record.feet > 20, first.record.field], [2027, ["h"], true, 2]);
  assert.equal(await page.evaluate(() => document.querySelector("#scene .seed-record text").textContent), `${first.record.feet} ft`);
  await until(async () => page.evaluate(() => farm.animals.every((a) => !a.job)), "it to go about its business", 8000);
  await page.evaluate(() => (Math.random = () => 0.2));
  await click('#scene [data-slice="j"]');
  await until(async () => (await kept()).eaten.length === 2, "another eaten", 20_000);
  await until(async () => page.evaluate(() => farm.animals.every((a) => !a.job) && !document.querySelector(".seed")), "that seed to land", 12_000);
  assert.deepEqual((await kept()).record, first.record, "no record");
  await page.evaluate(() => (Math.random = globalThis.random));
  await go("2027-07-04T11:10");
  assert.deepEqual(await page.evaluate(() => [document.querySelectorAll("#scene .rind").length, !!document.querySelector("#scene .seed-record")]), [2, true], "in a new tab too");

  // The box of fireworks is not for now.
  await click(".rack rect");
  await until(async () => page.evaluate(() => farm.animals.some((a) => a.bubble.textContent === "not till it's dark.")), "to be told so", 4000);

  // The last one there is to see: they grow back.
  await page.evaluate(() => localStorage.setItem("tabstead.july", JSON.stringify({ year: 2027, eaten: ["a", "b", "c", "d", "e", "f", "g", "h", "i", "j"], record: null })));
  await go("2027-07-04T11:20");
  await click('#scene [data-slice="k"]');
  await until(async () => (await kept()).eaten.join() === "k", "more melon", 20_000);
  await go("2028-07-04T11:00");
  assert.equal(await page.evaluate(() => document.querySelectorAll("#scene .rind").length), 0, "a new year, a new melon");
  await done();
});

farmTest("Independence Day: the rancher reads out a declaration, and they all sign it", async ({ b, errors }) => {
  const { page, go, rancher, done } = await julyPage(b.context, errors);
  await go("2027-07-04T10:00");
  await dblclickBarn(page);
  await until(async () => (await rancher())?.state === "declaim", "him to begin", 12_000);
  assert.ok(await page.evaluate(() => farm.rancher.el.querySelector(".tricorn").getBoundingClientRect().width > 0));
  await until(async () => page.evaluate(() => farm.animals.filter((a) => a.state === "nap").length >= 2), "some to nod off", 30_000);
  await until(async () => (await rancher())?.says === "SIGN HERE!", "the end of it", 30_000);
  await until(async () => page.evaluate(() => !!document.querySelector(".declaration .big-print")), "the last signature", 60_000);
  assert.ok(await page.evaluate(() => document.querySelectorAll(".declaration .print").length >= 3), "after the others'");
  await until(async () => page.evaluate(() => !document.querySelector(".declaration") && !july.reading && farm.animals.every((a) => !a.job)), "it rolled up", 12_000);
  await until(async () => (await rancher()) === null, "him to go in", 15_000);
  assert.equal(await page.evaluate(() => farm.fled.length), 0, "nobody chased");

  // Not with the show about to begin; and hidden halfway, nothing is left of it.
  await go("2027-07-04T10:00");
  await dblclickBarn(page);
  await until(async () => page.evaluate(() => !!document.querySelector(".declaration > *")), "it unrolled", 15_000);
  await page.click("#toggle-animals");
  await until(async () => page.evaluate(() => !document.querySelector(".declaration") && !july.reading), "put away", 4000);
  await page.click("#toggle-animals");
  await go("2027-07-04T21:03:00");
  assert.equal(await page.evaluate(() => [july.call(), farm.rancher].join()), "false,");
  await done();
});

farmTest("Independence Day after dark: the first one is a dud, and the next ones aren't", async ({ b, errors }) => {
  const { page, go, rancher, into, done } = await julyPage(b.context, errors);
  await go("2027-07-04T21:03:30", page, false);
  const early = await into();
  assert.ok(early < -20 && early > -40, `the show is at 9:04 (${early})`);
  await until(async () => page.evaluate(() => !!document.querySelector(".rocket.spent")), "the first", 45_000);
  assert.equal(await page.evaluate(() => fireworks.bursts), 0, "it didn't go off");
  assert.ok(await page.evaluate(() => farm.rancher.el.classList.contains("showman") && farm.rancher.plane === 2), "he is out there by then");
  await until(async () => (await rancher())?.state === "puzzled", "him to wonder", 5000);
  await until(async () => page.evaluate(() => fireworks.bursts >= 1), "one that works", 12_000);
  await until(async () => page.evaluate(() => fireworks.bursts >= 3), "more", 25_000);
  assert.equal(await page.evaluate(() => !!document.querySelector("#scene .firecracker")), true, "the silo where it was");

  // With the animals hidden it goes on without him; with holidays off it doesn't.
  await page.click("#toggle-animals");
  const had = await page.evaluate(() => fireworks.bursts);
  await until(async () => page.evaluate((had) => fireworks.bursts > had, had), "another without him", 20_000);
  await page.click("#toggle-animals");
  await until(async () => (await rancher())?.state === "show", "him to come back out", 25_000);
  await b.call("setHolidaySettings", { patch: { on: false } });
  await until(async () => page.evaluate(() => farm.rancher === null && !document.querySelector(".rack, .cord, #scene .firecracker")), "all of it gone", 12_000);
  await b.call("setHolidaySettings", { patch: { on: true } });
  await done();
});

farmTest("Independence Day: the finale takes the silo with it, and it comes down crooked", async ({ b, errors }) => {
  const { page, go, rancher, done } = await julyPage(b.context, errors);
  const silo = () => page.evaluate(() => [july.state.silo, !!document.querySelector("#scene .firecracker"), !!document.querySelector("#scene .landed"), !!document.querySelector(".silo-flight")]);
  // The box stands clear of the cards, on a page opened in the middle of the show too.
  const rack = () => page.evaluate(() => document.querySelector(".rack")?.style.transform);
  await go("2027-07-04T12:00");
  const stands = await rack();
  await go("2027-07-04T21:08:00", page, false);
  await until(async () => (await rancher())?.state === "show", "him to come out", 15_000);
  assert.equal(await rack(), stands);
  assert.deepEqual(await silo(), ["up", true, false, false]);
  await until(async () => page.evaluate(() => !!document.querySelector(".cord.burning")), "the last fuse", 25_000);
  await until(async () => (await rancher())?.state === "aghast", "him to see where it goes", 10_000);
  await until(async () => (await silo())[0] === "away", "lift-off", 8000);
  assert.deepEqual(await silo(), ["away", false, false, true]);
  const before = await page.evaluate(() => fireworks.bursts);
  await until(async () => page.evaluate((n) => fireworks.bursts >= n + 10, before), "it to burst over the farm", 10_000);
  await until(async () => page.evaluate(() => !!document.querySelector(".silo-flight.hanging")), "the parachute", 5000);
  await until(async () => (await silo())[0] === "down", "it to come down", 15_000);
  assert.deepEqual(await silo(), ["down", false, true, false]);
  await until(async () => (await rancher())?.says === "…meant to do that.", "him to explain", 5000);
  await until(async () => (await rancher()) === null, "him to go in", 20_000);
  // Opened later that evening it is down already; the next day it is a silo again.
  await go("2027-07-04T22:00", page, false);
  await until(async () => (await silo())[0] === "down", "still down", 3000);
  assert.deepEqual(await page.evaluate(() => [farm.rancher, !!document.querySelector(".cord.burnt")]), [null, true]);
  await go("2027-07-05T09:00", page, false);
  assert.deepEqual(await page.evaluate(() => [july.state, !!document.querySelector("#scene .landed, #scene .firecracker")]), [null, false]);

  // For those who would rather nothing moved: a few drawn still, and the silo stays.
  const still = await b.context.newPage();
  still.on("pageerror", (e) => errors.push(e.message));
  await still.emulateMedia({ reducedMotion: "reduce" });
  await go("2027-07-04T21:30", still, false);
  await still.waitForTimeout(1500);
  assert.deepEqual(
    await still.evaluate(() => {
      const canvas = document.getElementById("fireworks");
      const drawn = canvas.getContext("2d").getImageData(0, 0, canvas.width, canvas.height).data.some((v) => v);
      return [drawn, fireworks.bursts, farm.rancher, july.state.silo, july.call()];
    }),
    [true, 0, null, "up", false]
  );
  await go("2027-07-04T11:00", still, false);
  await still.evaluate(() => {
    const box = document.querySelector('#scene [data-slice="h"]').getBoundingClientRect();
    document.getElementById("scene").dispatchEvent(new MouseEvent("click", { bubbles: true, clientX: box.x + box.width / 2, clientY: box.y + box.height / 2 }));
  });
  assert.deepEqual(await still.evaluate(() => [!!document.querySelector("#scene .rind"), !!document.querySelector("#scene .seed-record")]), [true, true], "eaten and measured at once");
  await still.close();
  await done();
});
