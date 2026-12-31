import assert from "node:assert/strict";
import { dblclickBarn, until } from "../browser.js";
import { farmTest, veteransPage } from "./farm.js";

farmTest("Veterans Day: caps and a uniform, a flag, and thank-you letters to post and to read", async ({ b, errors }) => {
  const { page, go, click, kept, done } = await veteransPage(b.context, errors);
  await go("2027-11-10T13:00");
  assert.equal(await page.evaluate(() => !!document.querySelector('#scene [data-mail], #scene .flagpole, .veterans-time')), false, "not yet");
  await go("2027-11-11T13:00");
  const seen = await page.evaluate(() => ({
    caps: farm.animals.every((a) => a.el.querySelector(".side-cap").getBoundingClientRect().width > 0),
    flag: veterans.state.flag.height,
    letters: veterans.state.letters,
    pile: !!document.querySelector('#scene [data-mail="pile"]'),
  }));
  assert.deepEqual(seen, { caps: true, flag: 1, letters: 6, pile: true });
  await click('#scene [data-mail="box"]');
  await until(async () => page.evaluate(() => farm.animals.some((a) => a.el.classList.contains("with-letter") && a.el.querySelector(".envelope").getBoundingClientRect().width > 0)), "somebody with a letter", 3000);
  await until(async () => page.evaluate(() => veterans.state.letters === 7), "it posted", 25_000);
  assert.equal((await kept()).posted, 1);
  // What it has to say can be read: it doesn't drop back behind the barn.
  const talker = () => page.evaluate(() => {
    const a = farm.animals.find((a) => !a.job && ["posted!", "don't tell him.", "first class!", "he'll love it."].includes(a.el.querySelector(".says").textContent));
    return a && { z: Number(a.el.style.zIndex), barn: Number(getComputedStyle(document.getElementById(["props-far", "props-mid", "props-front"][a.plane])).zIndex), first: !!(a.el.compareDocumentPosition(document.getElementById("props-far")) & Node.DOCUMENT_POSITION_PRECEDING) };
  });
  const spoke = await until(talker, "it to say so", 4000);
  assert.ok(spoke.z > spoke.barn || (spoke.z === spoke.barn && spoke.first), JSON.stringify(spoke));
  await until(async () => page.evaluate(() => farm.animals.every((a) => !a.job && !a.el.classList.contains("with-letter"))), "back to grazing", 4000);

  // The pile: another each time, then round again; anywhere else puts it down.
  const read = [];
  for (let i = 0; i < 8; i++) {
    await click('#scene [data-mail="pile"]');
    read.push(await page.evaluate(() => veterans.reading));
    await page.evaluate(() => document.dispatchEvent(new KeyboardEvent("keydown", { key: "Escape" })));
  }
  assert.equal(new Set(read.slice(0, 7)).size, 7, `${read}`);
  assert.equal(read[7], read[0]);
  await click('#scene [data-mail="pile"]');
  await page.click(".letter");
  assert.notEqual(await page.evaluate(() => veterans.reading), read[1], "clicking one turns to the next");
  assert.ok(await page.evaluate(() => { const box = document.querySelector(".letter").getBoundingClientRect(); return box.x >= 0 && box.y >= 0 && box.right <= innerWidth && box.bottom <= innerHeight; }));
  await click([5, 5]);
  assert.equal(await page.evaluate(() => veterans.reading), null);

  // What was posted is still there in another tab that day, and not the next year.
  await go("2027-11-11T13:05");
  assert.equal(await page.evaluate(() => veterans.state.letters), 7);
  await go("2028-11-11T13:05");
  assert.equal(await page.evaluate(() => veterans.state.letters), 6);

  // With nothing to move: him by the flag, and a letter goes straight in.
  const still = await b.context.newPage();
  still.on("pageerror", (e) => errors.push(e.message));
  await still.emulateMedia({ reducedMotion: "reduce" });
  await go("2028-11-11T10:59:50", still, false);
  await until(async () => still.evaluate(() => !!document.querySelector(".rancher.posed")), "him saluting", 5000);
  await click('#scene [data-mail="box"]', still);
  assert.deepEqual(await kept(still), { year: 2028, posted: 1, read: 0 }, "the first one that year");
  await still.waitForTimeout(3000);
  assert.deepEqual(await still.evaluate(() => [veterans.duty, veterans.call()]), [null, false]);
  await still.close();
  await done();
});

farmTest("Veterans Day at eleven: an inspection, a medal and a flyover", async ({ b, errors }) => {
  const { page, go, rancher, said, done } = await veteransPage(b.context, errors);
  await go("2027-11-11T10:59:38");
  await until(async () => (await rancher())?.says === "morning, every—", "him, with a bucket", 30_000);
  assert.equal(await page.evaluate(() => document.getElementById("animals").classList.contains("decorated")), false);
  await until(async () => (await said()).includes("ten-HUT!"), "attention", 6000);
  await until(async () => page.evaluate(() => farm.animals.length >= 4 && farm.animals.every((a) => a.state === "salute")), "everyone to salute", 4000);
  assert.equal(await page.evaluate(() => veterans.skyTaken), true);
  await until(async () => (await said()).includes("for you."), "a present", 25_000);
  await until(async () => (await rancher())?.says === "thank you.", "him to find the words", 18_000);
  assert.equal(await page.evaluate(() => document.getElementById("animals").classList.contains("decorated")), true);
  await until(async () => page.evaluate(() => document.querySelectorAll(".tossed").length >= 4), "caps in the air", 8000);
  await until(async () => page.evaluate(() => document.querySelectorAll(".straggler").length === 1), "nine geese, and one more", 15_000);
  await until(async () => page.evaluate(() => !veterans.duty && !farm.rancher && farm.animals.every((a) => !a.job) && !document.querySelector(".capless, .tossed, .squared, .with-lid")), "back to work", 30_000);
  // He wears it all day.
  await go("2027-11-11T15:00");
  assert.equal(await page.evaluate(() => document.getElementById("animals").classList.contains("decorated")), true);
  await done();
});

farmTest("Veterans Day: double-click the barn and he marches them across the hill", async ({ b, errors }) => {
  const { page, go, rancher, said, done } = await veteransPage(b.context, errors);
  await go("2027-11-11T14:00");
  await dblclickBarn(page);
  await until(async () => (await rancher())?.says === "fall in!", "him", 5000);
  assert.equal(await page.evaluate(() => veterans.call()), false, "one at a time");
  await until(async () => (await rancher())?.says === "I don't know but I've been told…", "the call", 20_000);
  await until(async () => (await said()).includes("this here grass is mighty old!"), "the response", 6000);
  const order = await page.evaluate(() => veterans.duty.who.map((a) => Math.round(farm.rancher.x - a.x)));
  assert.ok(order.length >= 3 && order.every((dx, i) => dx > (i ? order[i - 1] : 0) + 40), `one behind another: ${order}`);
  await until(async () => (await rancher())?.says === "…other way, private.", "one going the wrong way", 30_000);
  await until(async () => (await said()).includes("…oh."), "it to notice", 5000);
  await until(async () => (await rancher())?.says === "dismissed!", "the end", 20_000);
  await until(async () => page.evaluate(() => !veterans.duty && farm.animals.every((a) => !a.job) && farm.fled.length === 0), "them to graze", 8000);
  await until(async () => (await rancher()) === null, "him indoors", 25_000);

  // Hidden halfway, nothing is left of it; and not when something else is about to begin.
  await dblclickBarn(page);
  await until(async () => page.evaluate(() => veterans.duty?.name === "march"), "again");
  await page.click("#toggle-animals");
  await until(async () => page.evaluate(() => veterans.duty === null), "it called off", 4000);
  await page.click("#toggle-animals");
  await go("2027-11-11T10:59:20");
  assert.equal(await page.evaluate(() => veterans.call()), false);
  await done();
});

farmTest("Veterans Day at sunset: the flag comes down, and two of them help him fold it", async ({ b, errors }) => {
  const { page, go, rancher, said, done } = await veteransPage(b.context, errors);
  await go("2027-11-11T16:41:36");
  await until(async () => page.evaluate(() => veterans.duty?.name === "retreat" && farm.rancher?.state === "haul"), "him at the pole", 40_000);
  await until(async () => (await rancher())?.says === "easy, now. corner to corner.", "it down", 30_000);
  assert.equal(await page.evaluate(() => veterans.state.flag), null);
  assert.equal(await page.evaluate(() => document.querySelector(".folding").dataset.shape), "flag");
  // Never on the ground.
  assert.ok(await page.evaluate(() => document.querySelector(".folding .spread").getBoundingClientRect().bottom < Math.min(...veterans.duty.who.map((a) => a.y)) - 2));
  for (const [shape, words] of [["laundry", "that's laundry."], ["boat", "that's a boat."], ["folded", "now THAT'S a flag."]]) {
    await until(async () => page.evaluate(([shape, words]) => farm.rancher?.bubble.textContent === words && document.querySelector(".folding").dataset.shape === shape, [shape, words]), words, 9000);
  }
  assert.ok((await said()).includes("it's a GOOD boat."));
  await until(async () => (await rancher())?.says === "thank you both.", "thanks", 9000);
  await until(async () => page.evaluate(() => !veterans.duty && !document.querySelector(".folding") && farm.animals.every((a) => !a.job)), "that done", 8000);
  await done();
});

farmTest("Veterans Day after dark: a fire, an old friend in a pickup, stories, and everyone asleep", async ({ b, errors }) => {
  const { page, go, rancher, said, called, done } = await veteransPage(b.context, errors);
  const fire = () => page.evaluate(() => document.querySelector(".camp")?.dataset.fire ?? null);
  const friend = () => page.evaluate(() => { const el = document.querySelector(".rancher.buddy"); return el && !el.hidden ? el.querySelector(".says").textContent : null; });
  await go("2027-11-11T16:59:44");
  assert.equal(await fire(), "set");
  await until(async () => (await rancher())?.says === "there we go.", "him with a match", 45_000);
  await until(async () => (await fire()) === "lit", "it to catch", 2000);
  await until(async () => (await called()).includes("honk honk!"), "a horn", 6000);
  await until(async () => (await friend()) === "you got old.", "a friend", 15_000);
  await until(async () => (await rancher())?.says === "you got here first.", "an answer", 5000);
  await until(async () => page.evaluate(() => farm.rancher?.state === "sit" && document.querySelector(".buddy").dataset.state === "sit" && veterans.duty.who.filter((a) => a.state === "posted").length >= 3), "everybody round the fire", 25_000);
  // Hiding him doesn't take the colour out of everybody else.
  assert.equal(await page.evaluate(() => { const el = document.querySelector(".rancher.buddy"); el.hidden = true; const { display, visibility } = getComputedStyle(el); el.hidden = false; return `${display} ${visibility}`; }), "block hidden");
  assert.deepEqual(await page.evaluate(() => [veterans.call(), farm.rancher.bubble.textContent]), [true, "barn's fine. sit down."], "he stays where he is");

  // Opened just after, there is a story at once: nobody is asleep yet, they are on their way over.
  await go("2027-11-11T17:01:30");
  await until(async () => (await rancher())?.state === "sit" && ((await rancher()).says || (await friend())), "somebody to begin", 15_000);
  const first = [(await rancher()).says, await friend()].join(" ");
  assert.ok(!/psst|good bunch|thanks for driving|jar lid/.test(first), first);

  // Later on they have been there a while, and have been listening to it.
  await go("2027-11-11T20:30");
  await until(async () => page.evaluate(() => farm.animals.length >= 4 && farm.animals.every((a) => a.state === "nap" && a.job)), "every last one asleep", 25_000);
  // At ten he goes home.
  await go("2027-11-11T21:59:36");
  await until(async () => (await friend()) === "same time next year?", "goodnight", 40_000);
  assert.equal(await fire(), "embers");
  await until(async () => (await rancher())?.says === "wouldn't miss it.", "him to say yes", 6000);
  await until(async () => page.evaluate(() => !veterans.duty && !document.querySelector(".pickup, .buddy") && farm.animals.every((a) => !a.job)), "him gone", 25_000);

  // Called off in the middle.
  await go("2027-11-11T19:00");
  await until(async () => (await friend()) !== null, "him again", 15_000);
  await b.call("setHolidaySettings", { patch: { on: false } });
  await until(async () => page.evaluate(() => !veterans.duty && !document.querySelector(".pickup, .buddy, .camp, .veterans-time, #scene [data-mail], #scene .flagpole") && farm.animals.every((a) => !a.job)), "an ordinary evening", 8000);
  await b.call("setHolidaySettings", { patch: { on: true } });
  await done();
});
