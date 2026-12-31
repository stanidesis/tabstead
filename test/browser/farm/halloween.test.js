import assert from "node:assert/strict";
import { dblclickBarn, until } from "../browser.js";
import { farmTest, halloweenPage } from "./farm.js";

farmTest("Halloween: pumpkins to carve from the 24th, and the ones you leave the animals do", async ({ b, errors }) => {
  const { page, go, click, called, pumpkins, done } = await halloweenPage(b.context, errors);
  const OWN = ["cyclops", "sideways", "frown", "hoof", "many"]; // the animals' work
  await go("2027-10-23T13:00");
  assert.deepEqual(await pumpkins(), {}, "too early");
  await go("2027-10-24T13:00");
  const whole = await pumpkins();
  assert.ok(Object.keys(whole).length >= 6 && "big" in whole && "barn" in whole);
  assert.ok(Object.values(whole).every((p) => p.face === "" && !p.lit), "all whole");
  assert.equal(await page.evaluate(() => [...document.querySelectorAll(".costume, #scene .swan, #scene .bare-post")].filter((el) => el.getBoundingClientRect().width).length), 0, "nobody in costume yet");
  await click('#scene [data-pumpkin="big"]');
  await click('#scene [data-pumpkin="small"]');
  const cut = await pumpkins();
  assert.ok(cut.big.face && cut.small.face && cut.big.face !== cut.small.face, "two different faces");
  assert.equal(Object.values(cut).filter((p) => p.face).length, 2);
  // One with a face keeps it, and answers back.
  await click('#scene [data-pumpkin="big"]');
  assert.equal((await called()).length, 1);
  // It is drawn in two layers, and wobbles in both, or the one behind shows.
  const wobble = await page.evaluate(() => {
    const both = [...document.querySelectorAll('[data-pumpkin="big"] .squish')];
    const moves = both.map((el) => el.getAnimations().find((a) => a.animationName === "wobble"));
    return { layers: both.length, moving: moves.filter(Boolean).length, together: new Set(moves.map((a) => a?.startTime)).size === 1 };
  });
  assert.deepEqual(wobble, { layers: 2, moving: 2, together: true });

  // They glow after dark; the whole ones don't.
  await go("2027-10-25T20:00");
  const night = await pumpkins();
  assert.deepEqual([night.big, night.small], [{ face: cut.big.face, lit: true }, { face: cut.small.face, lit: true }]);
  assert.ok(Object.entries(night).every(([key, p]) => p.lit === ["big", "small"].includes(key)));

  await go("2027-10-31T13:00");
  const day = await pumpkins();
  assert.deepEqual([day.big.face, day.small.face], [cut.big.face, cut.small.face], "yours are still yours");
  assert.ok(Object.entries(day).every(([key, p]) => ["big", "small"].includes(key) || OWN.includes(p.face)), JSON.stringify(day));
  // Not too late to do one properly.
  await click('#scene [data-pumpkin="barn"]');
  assert.ok(!OWN.includes((await pumpkins()).barn.face));
  await go("2028-10-24T13:00");
  assert.ok(Object.values(await pumpkins()).every((p) => !p.face), "new ones next year");
  await done();
});

farmTest("Halloween: everyone in costume, and a scarecrow that has moved", async ({ b, errors }) => {
  const { page, go, done } = await halloweenPage(b.context, errors);
  const looks = () =>
    page.evaluate(() => {
      const seen = (el) => !!el && el.getBoundingClientRect().width > 0;
      return { costumes: farm.animals.length > 0 && farm.animals.every((a) => seen(a.el.querySelector(".costume"))), any: [...document.querySelectorAll(".costume, .pail, .bedsheet")].some(seen), swan: !!document.querySelector("#scene .swan"), pumpkins: !!document.querySelector("#scene .pumpkin"), paper: !!document.querySelector("#scene .papered"), scarecrows: document.querySelectorAll("#scene .roaming").length };
    });
  const plain = { costumes: false, any: false, swan: false, pumpkins: false, paper: false, scarecrows: 0 };
  const spots = [];
  for (const time of ["09:00", "11:00", "13:00", "15:00"]) {
    await go(`2027-10-31T${time}`);
    assert.deepEqual(await looks(), { ...plain, costumes: true, any: true, swan: true, pumpkins: true, scarecrows: 1 }, time);
    const at = await page.evaluate(() => {
      const { x, y, k, pose, onPost } = halloween.state.crow;
      const box = document.querySelector("#scene .roaming").getBoundingClientRect();
      return { spot: `${Math.round(x)} ${pose}`, onPost: !!onPost, bare: !!document.querySelector("#scene .bare-post"), over: document.elementsFromPoint(box.x + box.width / 2, y - 70 * k).some((el) => el.closest("#bar, .card, #panel, #weather")) };
    });
    assert.equal(at.bare, !at.onPost, "a post with nobody on it, when he isn't");
    assert.ok(at.onPost || !at.over, "never where you can't see him");
    spots.push(at.spot);
  }
  assert.equal(new Set(spots).size, 4, `somewhere else each time: ${spots}`);
  // He never moves while you look.
  const still = await page.evaluate(() => JSON.stringify(halloween.state.crow));
  await page.waitForTimeout(2000);
  assert.equal(await page.evaluate(() => JSON.stringify(halloween.state.crow)), still);
  // They speak in character.
  const words = await page.evaluate(async () => (await import("./costumes.js")).IN_CHARACTER);
  await until(async () => page.evaluate((words) => farm.animals.some((a) => words[a.kind].includes(a.el.querySelector(".says").textContent)), words), "somebody to say something", 40_000);

  await go("2027-10-31T23:00");
  assert.equal((await looks()).paper, true, "the barn, that evening");
  await go("2027-10-31T23:59:55");
  await until(async () => JSON.stringify(await looks()) === JSON.stringify(plain), "all of it gone", 15_000);
  await done();
});

farmTest("Halloween: double-clicking the barn is meant to be frightening", async ({ b, errors }) => {
  const { page, go, rancher, said, done } = await halloweenPage(b.context, errors);
  await go("2027-10-31T15:00");
  await dblclickBarn(page);
  await until(async () => (await rancher())?.says === "BOO!", "a ghost", 15_000);
  assert.deepEqual(
    await page.evaluate(() => [".bedsheet", ".bedsheet .wings", ".head"].map((sel) => farm.rancher.el.querySelector(sel).getBoundingClientRect().width > 0)),
    [true, true, false]
  );
  await until(async () => (await said()).includes("hi, boss."), "somebody to know him", 6000);
  await until(async () => (await rancher())?.says === "…how did you know?", "him to wonder", 8000);
  await until(async () => (await said()).includes("the hat."), "the answer", 6000);
  await until(async () => (await rancher()) === null, "him to go in", 25_000);
  await until(async () => page.evaluate(() => halloween.ghost === null), "that to be the end of it", 4000);
  assert.equal(await page.evaluate(() => farm.fled.length), 0, "nobody ran");

  // Hidden halfway, nothing is left of it; and not when there is something else on.
  await dblclickBarn(page);
  await until(async () => page.evaluate(() => !!halloween.ghost), "him again");
  await page.click("#toggle-animals");
  await until(async () => page.evaluate(() => halloween.ghost === null), "it called off", 4000);
  await page.click("#toggle-animals");
  await go("2027-10-31T22:30:30");
  assert.equal(await page.evaluate(() => halloween.call()), false);
  await done();
});

farmTest("Halloween at dusk: from door to door with their pails, turnips at the last one, and paper on the barn", async ({ b, errors }) => {
  const { page, go, rancher, said, called, done } = await halloweenPage(b.context, errors);
  await go("2027-10-31T18:11:44");
  await until(async () => page.evaluate(() => halloween.bats > 8), "bats", 15_000);
  await until(async () => page.evaluate(() => halloween.out?.who.length >= 3), "them to get their pails", 15_000);
  assert.ok(await page.evaluate(() => halloween.out.who.every((a) => a.el.querySelector(".pail").getBoundingClientRect().width > 0)));
  const doors = await page.evaluate(() => halloween.out.houses.length);
  assert.equal(doors, await page.evaluate(() => [...document.querySelectorAll("#grid .card")].filter((el) => el.getBoundingClientRect().top > 40).length + 1), "every workspace, and the search box");
  await until(async () => page.evaluate(() => !!document.querySelector(".porch")), "a light to go on", 20_000);
  await until(async () => page.evaluate(() => halloween.out.who.some((a) => a.el.classList.contains("treated"))), "something in a pail", 8000);
  await until(async () => (await rancher())?.says === "trick-or-treaters!", "the last house", 15_000 + doors * 2000);
  assert.ok(await page.evaluate(() => farm.rancher.el.querySelector(".crate").getBoundingClientRect().width > 0));
  await until(async () => (await said()).includes("it's a turnip."), "disappointment", 30_000);
  assert.equal(await page.evaluate(() => document.querySelectorAll("#scene .papered").length), 0);
  await until(async () => page.evaluate(() => halloween.state.paper === 5), "the barn done", 30_000);
  assert.equal(await page.evaluate(() => document.querySelectorAll("#scene .papered > g").length), 5);
  await until(async () => (await called()).includes("not the barn!"), "him to notice", 8000);
  await until(async () => page.evaluate(() => !halloween.out), "it over", 12_000);
  assert.deepEqual(await page.evaluate(() => [farm.animals.filter((a) => a.job).length, document.querySelectorAll(".with-pail, .tossed").length]), [0, 0]);
  // It stays like that.
  await go("2027-10-31T21:00");
  assert.equal(await page.evaluate(() => document.querySelectorAll("#scene .papered > g").length), 5);

  // Called off in the middle, they come down from wherever they are.
  await go("2027-10-31T18:11:52");
  await until(async () => page.evaluate(() => halloween.out?.who.some((a) => a.aloft)), "one up there", 25_000);
  await b.call("setHolidaySettings", { patch: { on: false } });
  await until(async () => page.evaluate(() => !halloween.out && !document.querySelector(".with-pail, .halloween-time, #scene .pumpkin") && farm.animals.every((a) => !a.job && !a.aloft && a.state !== "fall")), "an ordinary evening", 8000);
  await b.call("setHolidaySettings", { patch: { on: true } });
  await done();
});

farmTest("Halloween at dusk: every workspace gets a visit, though things change in them meanwhile", async ({ b, errors }) => {
  const { page, go, done } = await halloweenPage(b.context, errors);
  const made = [];
  for (const name of ["Barn", "Coop", "Dairy", "Mill"]) made.push(await b.call("createWorkspace", { name }));
  await go("2027-10-31T18:11:44");
  await until(async () => page.evaluate(() => document.querySelectorAll("#grid .card").length >= 4), "the cards");
  // Where a light goes on: the workspace whose card is there, or the search box.
  await page.evaluate(() => {
    globalThis.visited = new Set();
    new MutationObserver((all) => {
      for (const el of all.flatMap((m) => [...m.addedNodes]).filter((el) => el.className === "porch")) {
        const at = el.getBoundingClientRect();
        const near = (el) => Math.hypot(el.getBoundingClientRect().x - at.x, el.getBoundingClientRect().y - at.y) < 3;
        visited.add([...document.querySelectorAll("#grid .cell")].find((cell) => near(cell.querySelector(".card")))?.dataset.ws ?? (near(document.getElementById("bar")) ? "bar" : "?"));
      }
    }).observe(document.getElementById("animals"), { childList: true });
    globalThis.firstCard = document.querySelector("#grid .card");
  });
  await until(async () => page.evaluate(() => halloween.out?.who.length >= 3), "them to get their pails", 15_000);
  let n = 0;
  await until(async () => {
    await b.call("renameWorkspace", { wsId: made[n++ % made.length], name: `Barn ${n}` });
    await page.waitForTimeout(500);
    return page.evaluate(() => visited.has("bar"));
  }, "the last house but one", 45_000);
  assert.ok(n > 5 && (await page.evaluate(() => /Barn \d/.test(document.getElementById("grid").textContent))), "the cards show the new names");
  assert.equal(await page.evaluate(() => firstCard.isConnected), true, "a workspace keeps its card");
  assert.deepEqual(await page.evaluate(() => [...visited].sort()), await page.evaluate(() => ["bar", ...[...document.querySelectorAll("#grid .cell")].map((el) => el.dataset.ws)].sort()));
  for (const wsId of made) await b.call("deleteWorkspace", { wsId });
  await done();
});

farmTest("Halloween at 10:31: the lights go out, and somebody taps the rancher on the shoulder", async ({ b, errors }) => {
  const { page, go, rancher, called, pumpkins, done } = await halloweenPage(b.context, errors);
  await go("2027-10-31T22:30:52");
  assert.ok(Object.values(await pumpkins()).every((p) => p.lit));
  // How many are lit, each time that changes.
  await page.evaluate(() => {
    globalThis.lights = [];
    setInterval(() => {
      const many = document.querySelectorAll('#scene [data-lit="true"]').length;
      if (lights.at(-1) !== many) lights.push(many);
    }, 50);
  });
  await until(async () => page.evaluate(() => !!document.querySelector(".eyes.open")), "eyes", 10_000);
  assert.deepEqual(await page.evaluate(() => [halloween.state.crow, !!document.querySelector("#scene .bare-post"), document.querySelectorAll("#scene .roaming").length]), [null, true, 0], "the post is empty");
  assert.ok(Object.values(await pumpkins()).every((p) => !p.lit));
  const lights = await page.evaluate(() => globalThis.lights);
  assert.ok(lights.length > 4 && lights.at(-1) === 0 && lights.every((n, i) => !i || n < lights[i - 1]), `one by one: ${lights}`);
  assert.ok(await page.evaluate(() => { const b = document.querySelector("#bar").getBoundingClientRect(); return !!document.elementFromPoint(b.x + b.width / 2, b.y + b.height / 2)?.closest("#bar"); }), "you can still search");
  await until(async () => (await rancher())?.says === "who's there?", "him", 8000);
  assert.ok(await page.evaluate(() => farm.rancher.el.querySelector(".held-lantern").getBoundingClientRect().width > 0));
  await until(async () => (await rancher())?.says === "where's my scarecrow?", "him at the post", 25_000);
  const near = () =>
    page.evaluate(() => {
      const box = document.querySelector(".strawman").getBoundingClientRect();
      return Math.abs(box.x + box.width / 2 - farm.rancher.x) < 90 && farm.rancher.state === "peer";
    });
  await until(near, "somebody right behind him", 10_000);
  await until(async () => (await called()).includes("boo."), "boo", 10_000);
  await until(async () => (await rancher())?.says === "AAAAAAH!", "him to jump", 4000);
  await until(async () => Object.values(await pumpkins()).every((p) => p.lit), "the lights", 6000);
  await until(async () => page.evaluate(() => !!document.querySelector(".strawman.bowing")), "a bow", 8000);
  await until(async () => page.evaluate(() => !halloween.scare && !document.querySelector(".strawman, .lights-out, .eyes")), "it over", 15_000);
  assert.deepEqual(await page.evaluate(() => [halloween.state.crow.onPost, halloween.state.crow.hat, farm.animals.filter((a) => a.job).length]), [true, "rancher's", 0], "back on his post, with a new hat");
  await until(async () => (await rancher()) === null, "him indoors", 15_000);

  // For those who would rather nothing moved: costumes and pumpkins, and nobody jumps out.
  const still = await b.context.newPage();
  still.on("pageerror", (e) => errors.push(e.message));
  await still.emulateMedia({ reducedMotion: "reduce" });
  await go("2027-10-31T22:30:58", still, false);
  await still.waitForTimeout(4000);
  assert.deepEqual(
    await still.evaluate(() => [halloween.scare, halloween.bats, !!document.querySelector(".lights-out"), farm.animals.every((a) => a.el.querySelector(".costume").getBoundingClientRect().width > 0), document.querySelectorAll('#scene [data-lit="true"]').length > 5, halloween.call()]),
    [null, 0, false, true, true, false]
  );
  await still.close();
  await done();
});
