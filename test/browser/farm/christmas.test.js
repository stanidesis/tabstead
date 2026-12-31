import assert from "node:assert/strict";
import { until } from "../browser.js";
import { christmasPage, farmTest } from "./farm.js";

farmTest("Christmas: a tree from December 1st, an ornament a day, and lights once it is dark", async ({ b, errors }) => {
  const { page, go, as, kept, tap, card, done } = await christmasPage(b.context, errors);
  const looks = (on = page) => on.evaluate(() => ({
    on: !!document.querySelector(".xm-time"), hung: document.querySelectorAll(".xm-tree .xm-orn").length, star: !!document.querySelector(".xm-star"),
    lit: !!document.querySelector("#scene .xm-lights.on"), strung: document.querySelectorAll("#scene .xm-lights").length, gifts: document.querySelectorAll(".xm-gift").length,
    hats: farm.animals.filter((a) => [".santahat", ".xm-antlers", ".xm-goggles"].some((what) => { const el = a.el.querySelector(what); return el && getComputedStyle(el).display !== "none"; })).length,
    sheep: document.querySelectorAll(".xm-snowman .xm-stack").length, deer: !!document.querySelector(".xm-deer"), over: !!document.querySelector(".xm-over-barn"),
  }));
  const gone = { on: false, hung: 0, star: false, lit: false, strung: 0, gifts: 0, hats: 0, sheep: 0, deer: false, over: false };
  const advent = { ...gone, on: true, strung: 2, sheep: 2 };
  await go("2026-11-30T12:00");
  assert.deepEqual(await looks(), gone, "the day before");
  await go("2026-12-01T12:00");
  assert.deepEqual(await looks(), advent);
  await tap(".xm-tree");
  assert.equal(await card(), "a party hat");
  await tap(".xm-tree");
  assert.equal(await card(), "that's all for today", "one a day");
  assert.deepEqual([(await looks()).hung, (await kept()).hung], [1, 1]);

  // Four days later: the ones that were missed, and no more.
  await go("2026-12-05T12:00");
  assert.equal((await looks()).hung, 1, "kept");
  for (let i = 0; i < 6; i++) await tap(".xm-tree");
  assert.equal((await looks()).hung, 5);
  assert.equal(await card(), "that's all for today");
  await tap('.xm-tree [data-orn="1"]');
  assert.equal(await card(), "a party hat", "what is this one?");

  // Two sheep, until there is snow.
  await go("2026-12-05T12:00&weather=71");
  await until(async () => page.evaluate(() => !!document.querySelector(".xm-snowman > svg") && !document.querySelector(".xm-stack")), "a real one", 5000);
  assert.ok(await page.evaluate(() => /M/.test(document.querySelector(".xm-snowman").innerHTML)));

  await go("2026-12-05T19:00");
  assert.equal((await looks()).lit, true, "in the evening");
  await go("2026-12-05T06:00");
  assert.equal((await looks()).lit, true, "and before the sun is up");
  await go("2026-12-01T06:00");
  assert.equal((await looks()).lit, false, "but not before the first evening");

  // The 24th, before and after the sleigh; and the 25th.
  await as({ hung: 20 });
  await go("2026-12-24T12:00");
  const eve = await looks();
  assert.deepEqual([eve.hung, eve.gifts, eve.deer, eve.over], [20, 0, false, false]);
  assert.equal(eve.hats, await page.evaluate(() => farm.animals.length), "something on every head");
  await go("2026-12-24T20:00");
  const late = await looks();
  assert.deepEqual([late.gifts, late.deer, late.over, late.lit], [9, true, true, true]);
  assert.equal(await page.evaluate(() => farm.animals.some((a) => a.kind === "pig")), false, "the pig is up there");
  await tap(".xm-gift");
  assert.equal(await card(), "for the sheep");
  assert.match(await page.textContent(".xm-says"), /not till morning!/);
  await go("2026-12-25T12:00");
  const day = await looks();
  assert.deepEqual([day.hung, day.gifts, day.star, day.deer], [24, 9, false, false], "somebody has hung the rest");
  await tap(".xm-tree");
  assert.equal(await card(), "the star");
  assert.equal((await looks()).star, true);
  await go("2026-12-26T12:00");
  assert.deepEqual(await looks(), gone, "over");

  // Clear of the page's boxes at any size.
  const size = page.viewportSize();
  for (const [width, height] of [[1280, 800], [1000, 700], [1680, 950], [760, 640]]) {
    await page.setViewportSize({ width, height });
    await go("2026-12-20T12:00&weather=0");
    const hit = await page.evaluate(() => {
      document.getElementById("grid").style.minHeight = "";
      const boxes = [...document.querySelectorAll("#bar, #grid .card, #weather .board")].map((el) => el.getBoundingClientRect()).filter((b) => b.width);
      const tree = document.querySelector(".xm-tree").getBoundingClientRect();
      const top = { left: tree.x + tree.width * 0.4, right: tree.x + tree.width * 0.6 };
      return { over: boxes.some((b) => b.right > tree.left && b.left < tree.right && b.bottom > tree.top + 4 && b.top < tree.bottom && !(b.right < top.left || b.left > top.right)), on: tree.left > -8 && tree.right < innerWidth + 8 && tree.bottom <= innerHeight, tall: tree.height };
    });
    assert.deepEqual([hit.over, hit.on], [false, true], `${width}×${height}: ${JSON.stringify(hit)}`);
    assert.ok(hit.tall > 70, `${width}×${height}: ${hit.tall}`);
  }
  if (size) await page.setViewportSize(size);

  // Switched off, and on again.
  await go("2026-12-05T12:00");
  await b.call("setHolidaySettings", { patch: { on: false } });
  await until(async () => (await looks()).on === false, "it put away", 5000);
  assert.deepEqual(await looks(), gone);
  await b.call("setHolidaySettings", { patch: { on: true } });
  await until(async () => (await looks()).hung === 5, "it back", 5000);

  // With nothing to move: it is all there, and can be clicked, but nothing begins.
  const still = await b.context.newPage();
  still.on("pageerror", (e) => errors.push(e.message));
  await still.emulateMedia({ reducedMotion: "reduce" });
  await go("2026-12-25T10:00", still, false);
  await until(async () => (await looks(still)).gifts === 9, "the presents", 5000);
  assert.deepEqual(await still.evaluate(() => [christmas.call(), christmas.duty]), [false, null]);
  for (const [i, who] of [[0, "for the sheep"], [8, "for the rancher"], [4, "for you"]]) {
    await still.evaluate((i) => document.querySelectorAll(".xm-gift")[i].click(), i);
    await until(async () => (await card(still)) === who, who, 3000);
  }
  assert.equal(await still.evaluate(() => !!document.querySelector("#scene .xm-hung") && !!document.querySelector(".xm-globe") && document.querySelectorAll(".xm-gift.open").length), 2);
  await still.evaluate(() => document.querySelector(".xm-globe").click());
  await still.close();
  await done();
});

farmTest("Christmas: the lights won't come on, and it is the goat", async ({ b, errors }) => {
  const { page, go, duty, hears, says, over, done } = await christmasPage(b.context, errors);
  await go("2026-12-15T12:00", page, false);
  const start = await page.evaluate(() => -christmas.into("lights") + 12 * 3600 - 4); // four seconds before
  const clock = [start / 3600, (start / 60) % 60, start % 60].map((v) => String(Math.floor(v)).padStart(2, "0")).join(":");
  await go(`2026-12-15T${clock}`, page, false);
  await until(async () => (await duty()) === "lights", "it to begin", 25_000);
  const lit = () => page.evaluate(() => !!document.querySelector("#scene .xm-lights.on"));
  await says("ta-da!", 25);
  assert.equal(await lit(), false, "nothing");
  await hears("it's the goat.");
  await says("it's not ALWAYS the goat.");
  assert.ok(await page.evaluate(() => !!document.querySelector(".xm-wire path") && farm.animals.some((a) => a.kind === "goat" && a.state === "munch")), "it is, though");
  await says("give me that.");
  await until(lit, "the lights", 5000);
  await says("…every year.");
  await over();
  assert.equal(await lit(), true);
  await done();
});

farmTest("Christmas Eve: a wish list, and when pigs fly", async ({ b, errors }) => {
  const { page, go, duty, hears, says, over, done } = await christmasPage(b.context, errors);
  await go("2026-12-24T12:23:54", page, false);
  await until(async () => (await duty()) === "lists", "the letters", 15_000);
  await says("mail for Santa! last call!", 5);
  await says("…to fly.", 40);
  await hears("just the once.");
  await says("when pigs fly!");
  await hears("…so, soon?");
  await over(20);

  const start = await page.evaluate(() => { const p = christmas.now; return p.seconds - christmas.into("sleigh") - 5; });
  const clock = [start / 3600, (start / 60) % 60, start % 60].map((v) => String(Math.floor(v)).padStart(2, "0")).join(":");
  await go(`2026-12-24T${clock}`, page, false);
  await until(async () => (await duty()) === "sleigh", "the sleigh", 15_000);
  const lead = () => page.evaluate(() => { const el = document.querySelector(".xm-sleigh .lead"); return el && [el.classList.contains("pig"), getComputedStyle(el).opacity, !!el.querySelector(".xm-goggles")]; });
  assert.deepEqual([await lead(), await page.evaluate(() => document.querySelectorAll(".xm-gift, .xm-deer").length)], [[false, "1", false], 0], "a reindeer in front, and nothing left yet");
  await hears("so I'm one short. can anybody here fly?", 35);
  await hears("that's a PIG.");
  await hears("oink.", 25);
  assert.deepEqual(await lead(), [true, "1", true], "a pig, in goggles");
  assert.equal(await page.evaluate(() => !!document.querySelector(".xm-deer")), true, "and the one with the cold by the barn");
  await hears("aaaaAAAAAH!");
  const low = await page.evaluate(async () => { let low = 0; for (let i = 0; i < 40; i++) { low = Math.max(low, document.querySelector(".xm-sleigh")?.getBoundingClientRect().bottom ?? 0); await new Promise((r) => setTimeout(r, 40)); } return low / innerHeight; });
  assert.ok(low > 0.6, `down to the field first: ${low}`);
  await says("I was having my cocoa.", 30);
  await until(async () => page.evaluate(() => !!document.querySelector(".xm-item.falls") && !farm.rancher.el.classList.contains("with-cocoa")), "the mug to fall", 10_000);
  await until(async () => page.evaluate(() => document.querySelectorAll(".xm-gift").length === 9), "the presents", 8000);
  await says("…I did say.", 15);
  await over();
  assert.equal(await page.evaluate(() => farm.animals.some((a) => a.kind === "pig")), false);
  // They come over again.
  assert.ok(await page.evaluate(() => (christmas.pass(), !!document.querySelector(".xm-sleigh.far .lead.pig"))));
  await until(async () => page.evaluate(() => !document.querySelector(".xm-sleigh")), "it to pass", 12_000);

  // And bring it back, at ten to twelve.
  await go("2026-12-24T23:49:55", page, false);
  await until(async () => (await duty()) === "home", "them", 15_000);
  await hears("best. night. EVER.", 15);
  await over();
  assert.deepEqual(await page.evaluate(() => [farm.animals.filter((a) => a.kind === "pig").length, !!document.querySelector(".xm-deer")]), [1, false]);
  await done();
});

farmTest("Christmas Eve at midnight: for a minute they speak in sentences, until the door opens", async ({ b, errors }) => {
  const { page, go, duty, said, says, over, done } = await christmasPage(b.context, errors);
  await go("2026-12-24T23:59:31", page, false);
  await until(async () => (await duty()) === "midnight", "it to begin", 15_000);
  await until(async () => page.evaluate(() => christmas.now.part === "day" && farm.animals.filter((a) => a.state === "kneel").length >= 3 && !!document.querySelector(".xm-over-barn.bright")), "them to kneel, under the star", 40_000);
  const heard = new Set();
  await until(async () => {
    for (const words of await said()) if (/^[A-Z].{30,}\.$/.test(words)) heard.add(words);
    return heard.has("And he is good to us. We ought to tell him so more often.");
  }, "what they have to say", 60_000);
  assert.ok(heard.size >= 4, [...heard].join(" / "));
  assert.ok(await page.evaluate(() => farm.animals.every((a) => { const b = a.bubble.getBoundingClientRect(); return !a.bubble.classList.contains("show") || (b.left >= 0 && b.right <= innerWidth); })), "on the page");
  await says("who's out here?");
  await until(async () => (await said()).some((words) => /^…\w+\.$/.test(words)), "somebody to moo", 6000);
  await says("…thought I heard somebody.");
  await over();
  await done();
});

farmTest("Christmas morning: sweaters for all of them, a photograph for him, and a snow globe that shakes the farm", async ({ b, errors }) => {
  const { page, go, kept, duty, tap, card, hears, says, over, done } = await christmasPage(b.context, errors);
  await go("2026-12-25T05:30");
  await tap(".xm-gift");
  assert.match(await page.textContent(".xm-says"), /not till six/);
  await go("2026-12-25T09:00");
  const open = (who) => page.evaluate((who) => document.querySelectorAll(".xm-gift")[["sheep", "horse", "bull", "cow", "you", "dog", "goat", "pig", "rancher"].indexOf(who)].click(), who);
  const wears = (kind, what) => page.evaluate(([kind, what]) => farm.animals.some((a) => a.kind === kind && getComputedStyle(a.el.querySelector(what)).display !== "none"), [kind, what]);
  assert.equal(await wears("sheep", ".xm-sweater"), false);
  await open("sheep");
  await open("goat");
  await hears("…this is wool.", 40);
  await until(async () => (await kept()).opened.length === 2, "both of them", 30_000);
  assert.deepEqual(await page.evaluate(() => christmas.kept.opened.toSorted()), ["goat", "sheep"]);
  assert.equal(await wears("sheep", ".xm-sweater"), true);
  await hears("delicious. thank her for me.", 30);
  assert.equal(await wears("goat", ".xm-yarn"), true, "what is left of it");
  await over(20);

  await open("rancher");
  await until(async () => (await duty()) === "photo", "him");
  await says("…it's a good photograph.", 40);
  assert.ok(await page.evaluate(() => { const b = farm.rancher.bubble.getBoundingClientRect(); return b.left >= 0 && b.right <= innerWidth; }), "all of it on the page");
  await over(40);
  await until(async () => page.evaluate(() => !!document.querySelector("#scene .xm-hung")), "it on the barn", 5000);

  await open("you");
  await until(async () => page.evaluate(() => !!document.querySelector(".xm-globe")), "a snow globe", 5000);
  await until(async () => (await card()) === "for you", "its card", 5000);
  // As it starts and a quarter of the way through, whatever else the browser is busy with.
  const lurched = await page.evaluate(() => {
    document.querySelector(".xm-globe").click();
    const far = farm.animals.map(({ el }) => {
      const shake = el.getAnimations().find((a) => a.effect.composite === "add");
      if (!shake) return 0;
      const [from, to] = [0, 215].map((time) => ((shake.currentTime = time), el.getBoundingClientRect())).map((b) => [b.x + b.width / 2, b.y + b.height / 2]);
      return Math.hypot(to[0] - from[0], to[1] - from[1]);
    });
    return { least: Math.min(...far), most: Math.max(...far) };
  });
  assert.ok(lurched.least > 5 && lurched.most < 60, `every one of them, and not across the page: ${JSON.stringify(lurched)}`);

  // It is all still so on another page (one the sheep turns up on: not all of them do every time).
  for (let i = 0; i < 12; i++) {
    await go("2026-12-25T18:00");
    if (await page.evaluate(() => farm.animals.some((a) => a.kind === "sheep"))) break;
  }
  await until(async () => wears("sheep", ".xm-sweater"), "it still in its sweater", 5000);
  assert.deepEqual(await page.evaluate(() => [document.querySelectorAll(".xm-gift.open").length, document.querySelectorAll(".xm-gift").length, !!document.querySelector(".xm-globe")]), [3, 8, true]);
  await done();
});

farmTest("Christmas: double-click the barn for a carol, and the goat holds the last note", async ({ b, errors }) => {
  const { page, go, duty, hears, says, over, done } = await christmasPage(b.context, errors);
  const ask = () => page.evaluate(() => document.getElementById("scene").dispatchEvent(new MouseEvent("dblclick", { bubbles: true, clientX: (barnAt.left + barnAt.right) / 2, clientY: (barnAt.top + barnAt.bottom) / 2 })));
  await go("2026-12-15T19:00");
  await ask();
  assert.equal(await duty(), "carol");
  assert.equal(await page.evaluate(() => christmas.call()), false, "one at a time");
  await says("and a one, and a two…", 20);
  await until(async () => page.evaluate(() => /^deck the halls/.test(document.querySelector(".xm-lyric")?.textContent ?? "")), "the first line", 8000);
  await until(async () => page.evaluate(() => /^la{12,}$/.test(document.querySelector(".says.xm-held")?.textContent ?? "")), "a very long la", 40_000);
  await says("STOP.");
  await until(async () => page.evaluate(() => christmas.duty?.popped), "a bulb to go", 10_000);
  await until(async () => page.evaluate(() => !document.querySelector("#scene .xm-lights.on")), "the lights out", 3000);
  await hears("…la.");
  await hears("without the goat.");
  await over(20);
  assert.ok(await page.evaluate(() => !!document.querySelector("#scene .xm-lights.on")), "and on again");

  // At Hanukkah it is the dreidel's, but for the two days.
  await go("2026-12-08T11:00");
  await ask();
  assert.deepEqual(await page.evaluate(() => [hanukkah.duty?.name ?? null, christmas.duty]), ["giant", null]);
  await go("2027-12-25T11:00");
  await ask();
  assert.deepEqual(await page.evaluate(() => [hanukkah.duty, christmas.duty?.name ?? null]), [null, "carol"]);
  await done();
});
