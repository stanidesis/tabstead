import assert from "node:assert/strict";
import { dblclickBarn, until } from "../browser.js";
import { farmTest, thanksgivingPage } from "./farm.js";

farmTest("Thanksgiving: the harvest all week, and on the day a turkey, paper feathers and a net", async ({ b, errors }) => {
  const { page, go, rancher, tried, turkey, tap, duty, says, over, done } = await thanksgivingPage(b.context, errors);
  const farmyard = () => page.evaluate(() => ({
    harvest: document.querySelectorAll("#scene .harvest").length === 3,
    leaves: document.querySelectorAll(".drifting i").length > 5,
    turkey: !!thanksgiving.turkey,
    feathers: farm.animals.filter((a) => a.el.querySelector(".paper-tail").getBoundingClientRect().width > 0).length === farm.animals.length,
    table: !!document.querySelector(".feast"),
  }));
  await go("2027-11-21T13:00");
  assert.deepEqual(await farmyard(), { harvest: false, leaves: false, turkey: false, feathers: false, table: false }, "not yet");
  await go("2027-11-23T13:00");
  assert.deepEqual(await farmyard(), { harvest: true, leaves: true, turkey: false, feathers: false, table: false }, "that week");
  await go("2027-11-25T13:00");
  assert.deepEqual(await farmyard(), { harvest: true, leaves: true, turkey: true, feathers: true, table: false }, "the day");

  // It only gets out of the way at the last moment, and he catches himself.
  await tried(1);
  await go("2027-11-25T13:05");
  await tap();
  assert.equal(await page.evaluate(() => thanksgiving.duty.scheme), "net");
  assert.equal(await page.evaluate(() => thanksgiving.chase()), false, "one at a time");
  await tap();
  assert.equal((await turkey()).says, "gobble!");
  await until(async () => page.evaluate(() => farm.rancher?.el.classList.contains("with-net") && farm.rancher.el.querySelector(".net").getBoundingClientRect().width > 0), "him, with a net", 4000);
  await says("got it! …it's dark.", 25);
  assert.ok(await page.evaluate(() => !!document.querySelector(".dropped-card") && farm.rancher.el.classList.contains("netted")), "what he dropped");
  await says("not till four o'clock!");
  await over();
  assert.equal(await page.evaluate(() => thanksgiving.tries), 2);
  assert.deepEqual((await turkey()).wears, []);
  await until(async () => (await rancher()) === null, "him indoors", 25_000);

  // Hidden halfway, nothing is left of it.
  await tap();
  await until(async () => (await duty()) === "chase", "again", 2000);
  await page.click("#toggle-animals");
  await until(async () => page.evaluate(() => !thanksgiving.duty && !document.querySelector(".turkey")), "it called off", 4000);
  await page.click("#toggle-animals");
  await until(async () => (await turkey())?.wears.length === 0, "it back", 4000);

  // By himself at half past; and not at night.
  await go("2027-11-25T10:29:54");
  await until(async () => (await duty()) === "chase", "him after it by himself", 10_000);
  await go("2027-11-25T05:30");
  await until(async () => (await turkey()).pose === "sleep", "it asleep", 3000);
  await tap();
  assert.deepEqual([await duty(), (await turkey()).says], [null, "zzz…"]);
  await done();
});

farmTest("Thanksgiving: a haystack with feet, somebody's back, and two scarecrows", async ({ t, b, errors }) => {
  const { page, go, tried, turkey, tap, said, says, over, done } = await thanksgivingPage(b.context, errors);
  const scheme = () => page.evaluate(() => thanksgiving.duty?.scheme);
  await tried(2);
  await go("2027-11-25T13:05");
  await tap();
  assert.equal(await scheme(), "hay");
  await says("…was that always there?", 30);
  assert.deepEqual((await turkey()).wears, ["in-hay"]);
  await says("oof.");
  await says("I've been had by a haystack.");
  await over();

  await go("2027-11-25T13:05");
  await tap();
  assert.equal(await scheme(), "ride");
  await until(async () => (await said()).includes("behind you!"), "a warning", 30_000);
  const on = await page.evaluate(() => { const t = thanksgiving.turkey, a = thanksgiving.duty.mount; return { dx: Math.abs(t.x - a.x), up: a.y - t.y, z: t.z > Number(a.el.style.zIndex) }; });
  assert.ok(on.dx < 20 && on.up > 20 && on.z, JSON.stringify(on));
  await until(async () => (await turkey()).pose === "flat", "it to lie low", 4000);
  await says("HEY!", 14);
  await says("you were in on it!");
  await over();

  await go("2027-11-25T13:05");
  await tap();
  assert.equal(await scheme(), "crow");
  await says("…were there always two of you?", 25);
  assert.deepEqual((await turkey()).wears, ["as-crow"]);
  await says("much obliged.");
  await says("it had a MOUSTACHE and everything!", 14);
  await over();
  // And then from the beginning.
  await go("2027-11-25T13:05");
  await tap();
  assert.equal(await scheme(), "net");
  await done();
});

farmTest("Thanksgiving: double-click the barn for a parade, and the balloon gets away", async ({ b, errors }) => {
  const { page, go, rancher, duty, said, says, over, done } = await thanksgivingPage(b.context, errors);
  await go("2027-11-24T14:00");
  await dblclickBarn(page);
  await page.waitForTimeout(800);
  assert.equal(await duty(), null, "not the day before");
  await go("2027-11-25T14:00");
  await dblclickBarn(page);
  await says("it's parade time!", 5);
  assert.equal(await page.evaluate(() => thanksgiving.call()), false, "one at a time");
  await until(async () => (await said()).includes("that's ME!"), "one to see itself", 25_000);
  await says("and… march!");
  const float = await page.evaluate(() => {
    const box = document.querySelector(".balloon").getBoundingClientRect();
    return { wide: box.width, over: box.bottom < Math.min(...thanksgiving.duty.who.map((a) => a.y - 30)), ropes: document.querySelectorAll(".ropes path").length === thanksgiving.duty.who.length, feathers: !!document.querySelector(".balloon .paper-tail") };
  });
  assert.ok(float.wide > 140 && float.over && float.ropes, JSON.stringify(float));
  await says("hold on tight!", 20);
  await until(async () => page.evaluate(() => farm.animals.some((a) => a.state === "dangle")), "one off its feet", 5000);
  await says("LET GO!", 5);
  await until(async () => page.evaluate(() => !farm.animals.some((a) => a.state === "dangle")), "it to", 5000);
  await says("there it goes. same as last year.", 6);
  await until(async () => page.evaluate(() => document.querySelector(".balloon").getBoundingClientRect().bottom < 0), "it gone", 6000);
  await over();
  await until(async () => page.evaluate(() => farm.fled.length === 0 && farm.animals.length >= 4), "nobody lost", 2000);
  await until(async () => (await rancher()) === null, "him indoors", 25_000);

  // Not when he is about to run after the turkey.
  await go("2027-11-25T14:29:20");
  assert.equal(await page.evaluate(() => thanksgiving.call()), false);
  await done();
});

farmTest("Thanksgiving at four: a table, an invitation, a seat for the turkey, and what they are thankful for", async ({ b, errors }) => {
  const { page, go, turkey, duty, said, says, done } = await thanksgivingPage(b.context, errors);
  await go("2027-11-25T15:59:28");
  assert.equal(await page.evaluate(() => thanksgiving.table), null);
  await until(async () => (await duty()) === "dinner", "dinner", 12_000);
  assert.ok(await page.evaluate(() => !!document.querySelector(".feast.laying")));
  await says("turkey! hold on!", 25);
  // Everyone at a place of their own, and one place left.
  const seats = await page.evaluate(() => thanksgiving.duty.who.map((a) => a.job.seat));
  assert.ok(seats.length >= 4 && new Set(seats).size === seats.length, `${seats}`);
  assert.equal((await turkey()).wears.length, 0);
  await until(async () => page.evaluate(() => !!document.querySelector(".invitation")), "the invitation", 15_000);
  assert.match(await page.textContent(".invitation"), /you're invited/);
  assert.ok(await page.evaluate(() => { const box = document.querySelector(".invitation").getBoundingClientRect(); return box.x >= 0 && box.y >= 0 && box.right <= innerWidth && box.bottom <= innerHeight; }));
  await until(async () => (await turkey()).says === "…oh.", "it to understand", 10_000);
  await until(async () => (await turkey()).pose === "dine", "it to sit down", 5000);
  assert.deepEqual((await turkey()).wears, ["napkined"]);
  assert.equal(await page.evaluate(() => !!document.querySelector(".invitation")), false);
  await says("what's everybody thankful for?");
  assert.deepEqual(await page.evaluate(() => [thanksgiving.call(), farm.rancher.bubble.textContent]), [true, "barn's fine. pass the corn."], "he stays where he is");

  // Each has something to say; and one of them is thankful for your tabs.
  await go("2027-11-25T16:20");
  await says("what's everybody thankful for?", 25);
  const many = await page.evaluate(() => [...document.querySelectorAll(".card")].reduce((sum, el) => sum + Number(/(\d+) tabs?/.exec(el.textContent)?.[1] ?? 0), 0));
  const yours = many === 0 ? "no tabs open. so tidy." : many === 1 ? "your one tab." : many === 2 ? "both of your tabs." : `all ${many} of your tabs.`;
  const heard = new Set();
  await until(async () => ((await said()).forEach((words) => heard.add(words)), heard.has(yours)), `"${yours}"`, 40_000);
  assert.ok(["grass.", "also grass.", "nobody wearing red.", "long legs, short winters.", "YOU! and YOU! and YOU!", "seconds.", "the tablecloth. delicious."].filter((words) => heard.has(words)).length >= 2, [...heard].join(" | "));
  await until(async () => page.evaluate(() => [...document.querySelectorAll(".calls .says")].some((el) => el.textContent === "quack. (nobody asked about the pie.)")), "the duck", 15_000);

  // Smaller, they move up.
  const before = page.viewportSize();
  await page.setViewportSize({ width: 860, height: 700 });
  await until(async () => page.evaluate(() => { const box = document.querySelector(".feast svg").getBoundingClientRect(); return box.x >= 0 && box.right <= innerWidth && thanksgiving.turkey.x < innerWidth - 20 && thanksgiving.duty.who.every((a) => a.x > 0 && a.x < innerWidth); }), "everyone on the page", 8000);
  if (before) await page.setViewportSize(before);

  // Called off in the middle.
  await b.call("setHolidaySettings", { patch: { on: false } });
  await until(async () => page.evaluate(() => !thanksgiving.duty && !document.querySelector(".feast, .turkey, .drifting, .thanks-time, .dining, .invitation, #scene .harvest") && farm.animals.every((a) => !a.job)), "an ordinary afternoon", 8000);
  await b.call("setHolidaySettings", { patch: { on: true } });
  await done();
});

farmTest("Thanksgiving after dark: everyone full and asleep, and on Friday the turkey has his hat", async ({ t, b, errors }) => {
  const { page, go, rancher, turkey, tap, duty, says, over, done } = await thanksgivingPage(b.context, errors);
  await go("2027-11-25T20:00");
  await until(async () => page.evaluate(() => thanksgiving.duty?.name === "dinner" && farm.animals.every((a) => a.state === "nap" && a.job)), "every last one asleep", 25_000);
  await until(async () => (await rancher())?.state === "nap" && (await turkey()).wears.includes("in-hat"), "him too, and his hat gone", 15_000);
  assert.ok(await page.evaluate(() => farm.rancher.el.classList.contains("hatless")));
  // At nine he goes to bed.
  await go("2027-11-25T20:59:30");
  await says("…did I come out with a hat?", 45);
  await over();
  const nest = { pose: "sleep", wears: ["in-hat"] };
  const abed = async () => { const { pose, wears } = await turkey(); return { pose, wears }; };
  assert.deepEqual(await abed(), nest);

  await go("2027-11-26T10:00");
  assert.deepEqual(await abed(), nest);
  const on = await page.evaluate(() => { const box = document.querySelector(".feast svg").getBoundingClientRect(); const t = thanksgiving.turkey; return { across: t.x > box.x && t.x < box.right, table: t.y > box.y && t.y < box.bottom, level: document.querySelector(".feast").dataset.level }; });
  assert.deepEqual(on, { across: true, table: true, level: "2" });
  await tap();
  assert.ok(["five more minutes.", "zzz… pie…", "zzz… gobble…"].includes((await turkey()).says));
  await dblclickBarn(page);
  await says("…it looks better on you.", 25);
  assert.ok(await page.evaluate(() => farm.rancher.el.classList.contains("hatless")));
  await over();
  assert.deepEqual(await abed(), nest);
  await go("2027-11-27T10:00");
  assert.deepEqual([await turkey(), await page.evaluate(() => !!document.querySelector(".feast"))], [null, false]);

  // With nothing to move they are all at the table, and nobody runs anywhere.
  const still = await b.context.newPage();
  still.on("pageerror", (e) => errors.push(e.message));
  await still.emulateMedia({ reducedMotion: "reduce" });
  await go("2027-11-25T13:00", still, false);
  await until(async () => (await turkey(still))?.pose === "stand", "it", 5000);
  await tap(still);
  assert.deepEqual([await duty(still), await still.evaluate(() => thanksgiving.call())], [null, false]);
  await go("2027-11-25T16:20", still, false);
  await until(async () => still.evaluate(() => !!document.querySelector(".feast") && document.querySelector(".rancher.posed")?.dataset.state === "told" && thanksgiving.turkey.pose === "dine"), "them at the table", 5000);
  assert.ok(await still.evaluate(() => { const box = document.querySelector(".feast").querySelector("svg").getBoundingClientRect(); return farm.animals.slice(0, thanksgiving.table.many).every((a) => a.x > box.x - 40 && a.x < box.right); }));
  await go("2027-11-25T19:00", still, false);
  await until(async () => still.evaluate(() => farm.animals.slice(0, thanksgiving.table.many).every((a) => a.state === "nap")), "them asleep", 5000);
  await still.close();
  await done();
});
