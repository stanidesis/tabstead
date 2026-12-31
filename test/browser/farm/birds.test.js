import assert from "node:assert/strict";
import { beforeSunrise, EXTENSION_ID, until } from "../browser.js";
import { farmTest } from "./farm.js";

farmTest("birds land on the fence, the barn and the search box, are shy of the pointer and of typing, and sleep at night", async ({ b, errors }) => {
  const bird = await b.context.newPage();
  bird.on("pageerror", (e) => errors.push(e.message));
  const go = (time, more = "") => bird.goto(`chrome-extension://${EXTENSION_ID}/ui/newtab.html?at=2026-06-22T${time}&tz=America/New_York${more}`);
  const all = () => bird.evaluate(() => roost.all.filter((b) => b.kind !== "owl").map((b) => ({ kind: b.kind, place: b.place, state: b.state, pose: b.c.el.dataset.pose, x: b.x, y: b.y, z: Number(b.c.el.style.zIndex) })));
  // Others come of their own accord meanwhile: only those there now.
  const mark = () => bird.evaluate(() => { for (const b of roost.all) b.c.el.dataset.mine = "1"; });
  const marked = (state) => bird.evaluate((state) => roost.all.filter((b) => b.c.el.dataset.mine && b.place === "fence").every((b) => b.state === state), state);
  const none = async (what) => until(async () => bird.evaluate(() => !document.querySelector(".visitor[data-mine]")), what, 12_000);
  // Nobody else about, so that only what the test does scares them.
  const alone = () => bird.evaluate(() => farm.stop());

  await go("12:00");
  await until(async () => bird.evaluate(() => !!globalThis.farm && !!globalThis.roost), "the farm");
  await alone();
  for (const [place, z] of [["fence", 4], ["roof", 2], ["box", 8]]) {
    assert.ok((await bird.evaluate((place) => roost.arrive(2, place), place)) >= 1, place);
    await until(async () => (await all()).filter((b) => b.place === place && b.state === "sat").length >= 1, `one on the ${place}`, 9000);
    const got = (await all()).find((b) => b.place === place && b.state === "sat");
    assert.equal(got.z, z, "in front of what it sits on");
    assert.ok(["bluebird", "robin", "goldfinch"].includes(got.kind));
  }
  const top = await bird.evaluate(() => document.getElementById("bar").getBoundingClientRect().top);
  assert.ok((await all()).filter((b) => b.place === "box" && b.state === "sat").every((b) => b.y <= top + 1.5));
  assert.equal(await bird.evaluate(() => getComputedStyle(document.querySelector(".visitor")).pointerEvents), "none", "clicks go through them");
  // Typing clears the search box, and only that; none come back to it while
  // there is something in it. (Then the results push the cards over the fence.)
  const typed = await bird.evaluate(() => {
    const query = document.getElementById("query");
    query.value = "a";
    query.dispatchEvent(new Event("input", { bubbles: true }));
    const of = (place) => roost.all.filter((b) => b.place === place).map((b) => b.state);
    return { box: of("box"), fence: of("fence"), more: roost.arrive(1, "box") };
  });
  assert.ok(typed.box.length && typed.box.every((s) => s === "out"));
  assert.ok(typed.fence.some((s) => s !== "out"));
  assert.equal(typed.more, 0);
  await bird.fill("#query", "");
  await until(async () => bird.evaluate(() => document.getElementById("panel").hidden), "the results to close");
  // The pointer: "!" and off.
  await until(async () => bird.evaluate(() => roost.all.some((b) => b.place === "fence" && b.state !== "out") || roost.arrive(2, "fence") > 0), "some on the fence");
  await mark();
  await until(async () => marked("sat"), "them all on the fence", 6000);
  // It and the ones beside it; any further along the fence may stay.
  const near = await bird.evaluate(() => {
    const mine = roost.all.filter((b) => b.c.el.dataset.mine && b.place === "fence");
    for (const b of mine) if (Math.abs(b.x - mine[0].x) > 90) delete b.c.el.dataset.mine;
    return { x: mine[0].x, y: mine[0].y };
  });
  await bird.mouse.move(near.x - 8, near.y - 10);
  await until(async () => marked("out"), "them to be off", 3000);
  await mark();
  await bird.evaluate(() => roost.scare());
  await none("all of them gone");

  // Hiding the animals keeps the birds off too, and so does rain.
  await bird.evaluate(() => roost.arrive(1, "fence"));
  await bird.click("#toggle-animals");
  await until(async () => (await all()).length === 0, "none with the animals hidden", 12_000);
  await bird.click("#toggle-animals");
  await go("23:00", "&weather=65&temp=12");
  await bird.waitForTimeout(1500);
  assert.deepEqual(await all(), []);

  // Asleep when the page opens at night; the pointer gets one to open an eye.
  await go("23:00");
  await until(async () => { const b = await all(); return b.length >= 2 && b.length <= 4 && b.every((o) => o.state === "sat" && o.pose === "sleep" && o.place !== "box"); }, "two to four asleep");
  const one = (await all())[0];
  await bird.mouse.move(one.x - 5, one.y - 8);
  await until(async () => (await all())[0].pose === "peek", "an eye open", 2000);
  await until(async () => (await all())[0].pose === "sleep", "it to sleep on", 6000);
  assert.equal((await all())[0].state, "sat");

  // Sunrise wakes them.
  await go(await beforeSunrise(bird));
  await until(async () => { const b = await all(); return b.length >= 2 && b.every((o) => o.pose === "sleep"); }, "them asleep before sunrise", 3000);
  await alone();
  await bird.waitForTimeout(4000);
  await bird.evaluate(() => dispatchEvent(new Event("resize"))); // the sky is looked at anew
  await until(async () => (await all()).every((b) => b.pose !== "sleep"), "them all awake", 9000);

  // With nothing moving, two sit there.
  await bird.emulateMedia({ reducedMotion: "reduce" });
  await go("12:00");
  await until(async () => (await all()).length === 2, "two of them");
  const still = await all();
  await bird.waitForTimeout(1500);
  assert.deepEqual(await all(), still);
  await bird.close();
  assert.deepEqual(errors, []);
});

farmTest("a bird rides on an animal's back while it stands, walks and hops, until it runs", async ({ b, errors }) => {
  const bird = await b.context.newPage();
  bird.on("pageerror", (e) => errors.push(e.message));
  const go = async (time) => {
    await bird.goto(`chrome-extension://${EXTENSION_ID}/ui/newtab.html?at=2026-06-22T${time}&tz=America/New_York`);
    await until(async () => bird.evaluate(() => !!globalThis.farm && !!globalThis.roost), "the farm");
  };
  // One comes to whichever animal it likes, which then stays there grazing.
  const mount = () =>
    until(async () => bird.evaluate(() => {
      if (!roost.arrive(1, "back")) return false;
      globalThis.rider = roost.all.at(-1);
      globalThis.mount = rider.on;
      mount.stays = true;
      doing("graze");
      return true;
    }), "one on its way to an animal", 20_000);
  const helpers = () => bird.evaluate(() => {
    globalThis.doing = (state) => { mount.state = mount.el.dataset.state = state; mount.until = Infinity; };
  });
  const now = () => bird.evaluate(() => ({ state: rider.state, pose: rider.c.el.dataset.pose, dx: rider.x - mount.x, dy: mount.y - rider.y, z: Number(rider.c.el.style.zIndex), on: Number(mount.el.style.zIndex), x: mount.x, dir: mount.dir, scale: mount.scale, kind: mount.kind }));

  await go("12:00");
  await helpers();
  await mount();
  await until(async () => (await now()).state === "sat", "it to be on its back", 9000);
  const there = await now();
  assert.notEqual(there.kind, "dog");
  assert.equal(there.z, there.on, "in among the animals of that field");
  assert.ok(Math.abs(there.dx + 10 * there.dir * there.scale) < 3 && there.dy > 30 * there.scale && there.dy < 48 * there.scale, JSON.stringify(there));
  assert.equal(await bird.evaluate(() => roost.all.filter((b) => b.on === mount).length), 1);

  // Along with it, whichever way it goes.
  await bird.evaluate(() => { doing("walk"); mount.dir = mount.x < innerWidth / 2 ? 1 : -1; mount.el.dataset.dir = mount.dir > 0 ? "right" : "left"; });
  await bird.waitForTimeout(1800);
  const along = await now();
  assert.ok(Math.abs(along.x - there.x) > 8, "it has walked");
  assert.equal(along.state, "sat");
  assert.ok(Math.abs(along.dx + 10 * along.dir * along.scale) < 4, JSON.stringify(along));

  // Over it while it hops, and down again.
  await bird.evaluate(() => { mount.vy = -330; mount.vx = 0; mount.perch = null; mount.onGround = false; doing("fall"); });
  await until(async () => (await now()).pose === "fly", "it to flutter", 2000);
  await until(async () => bird.evaluate(() => mount.state !== "fall" && (doing("graze"), true)), "the animal to land", 4000);
  await until(async () => { const b = await now(); return b.state === "sat" && !["fly", "land"].includes(b.pose); }, "it to settle again", 4000);

  // The rancher: the animal runs, and it is off.
  await bird.evaluate(() => farm.chase(barnAt.door));
  await until(async () => (await now()).state === "out", "it to be off", 15_000);

  // The pointer; and nobody rides at night, or with no animals.
  await go("12:00");
  await helpers();
  await mount();
  await until(async () => (await now()).state === "sat", "another on an animal", 9000);
  const at = await bird.evaluate(() => ({ x: rider.x, y: rider.y }));
  await bird.mouse.move(at.x - 6, at.y - 10);
  await until(async () => (await now()).state === "out", "it to shy at the pointer", 3000);
  assert.equal(await bird.evaluate(() => { farm.stop(); return roost.arrive(1, "back"); }), 0);
  await go("23:00");
  await until(async () => bird.evaluate(() => farm.animals.some((a) => ["graze", "look", "nap"].includes(a.state))), "one standing about at night", 20_000);
  assert.equal(await bird.evaluate(() => roost.arrive(1, "back")), 0);
  await bird.close();
  assert.deepEqual(errors, []);
});

farmTest("the crow sits on the scarecrow's hat and minds nobody, until the rancher has shooed it twice; then it is back", async ({ b, errors }) => {
  const bird = await b.context.newPage();
  bird.on("pageerror", (e) => errors.push(e.message));
  const go = async (at) => {
    await bird.goto(`chrome-extension://${EXTENSION_ID}/ui/newtab.html?at=${at}&tz=America/New_York`);
    await until(async () => bird.evaluate(() => !!globalThis.farm && !!globalThis.roost), "the farm");
  };
  const crow = () => bird.evaluate(() => { const c = roost.all.find((b) => b.kind === "crow"); return c && { state: c.state, pose: c.c.el.dataset.pose, says: c.c.el.querySelector(".says").textContent, x: c.x, y: c.y, dir: c.dir, z: Number(c.c.el.style.zIndex), pest: !!roost.pest() }; });

  await go("2026-06-22T12:00");
  assert.equal(await bird.evaluate(() => roost.arrive(1, "hat")), 1);
  assert.equal(await bird.evaluate(() => roost.arrive(1, "hat")), 0, "there is only one");
  await until(async () => (await crow())?.state === "sat", "it on the hat", 9000);
  const there = await crow();
  assert.ok(Math.abs(there.x - (await bird.evaluate(() => innerWidth)) * 0.895) < 1);
  assert.equal(there.z, 6, "among what stands on the nearest field");
  // The pointer right beside it gets a look, and that is all.
  await bird.mouse.move(there.x - 20, there.y - 10);
  await until(async () => (await crow()).pose === "stare", "it to look", 2000);
  assert.equal((await crow()).dir, -1);
  await bird.waitForTimeout(1200);
  assert.equal((await crow()).state, "sat");

  // The field is cleared; then it is the crow's turn.
  await bird.evaluate(() => (roost.all.find((b) => b.kind === "crow").c.el.querySelector(".says").textContent = ""));
  await until(async () => bird.evaluate(() => { for (const a of farm.animals) a.el.remove(); farm.animals.length = 0; return farm.kinds().length === 0; }), "nobody left to drop in", 15_000);
  assert.equal(await bird.evaluate(() => farm.chase(barnAt.door)), true);
  const said = await bird.evaluate(() => new Promise((done, fail) => {
    const seen = [];
    const note = (who, what) => { const s = `${who}: ${what}`; if (what && !seen.includes(s)) seen.push(s); };
    const start = performance.now();
    const timer = setInterval(() => {
      const r = farm.rancher;
      const c = roost.all.find((b) => b.kind === "crow");
      if (r?.state === "shoo") note("he", r.bubble.textContent);
      if (r?.state === "shoo" && c) note("crow", `${c.c.el.querySelector(".says").textContent} ${c.state}`);
      if (r?.state === "tired") (clearInterval(timer), done(seen));
      if (performance.now() - start > 30_000) (clearInterval(timer), fail(new Error(`${r?.state} ${seen}`)));
    }, 20);
  }));
  const order = ["he: shoo!", "crow: caw? sat", "he: SHOO!", "crow: caw! out"].map((s) => said.indexOf(s));
  assert.ok(order.every((at, i) => at >= 0 && (!i || at > order[i - 1])), said.join(" / "));
  // Once he is back in the barn, so is the crow on the hat.
  await until(async () => bird.evaluate(() => farm.rancher === null), "him to go back in", 30_000);
  await until(async () => (await crow())?.state === "sat", "the crow to be back", 20_000);

  // Not at night.
  await go("2026-06-22T23:00");
  assert.equal(await bird.evaluate(() => roost.arrive(1, "hat")), 0);
  await bird.close();
  assert.deepEqual(errors, []);
});

farmTest("an owl is up on the barn at night, and birds go by the season", async ({ b, errors }) => {
  const bird = await b.context.newPage();
  bird.on("pageerror", (e) => errors.push(e.message));
  const go = async (at, more = "&tz=America/New_York") => {
    await bird.goto(`chrome-extension://${EXTENSION_ID}/ui/newtab.html?at=${at}${more}`);
    await until(async () => bird.evaluate(() => !!globalThis.farm && !!globalThis.roost), "the farm");
  };
  const owls = () => bird.evaluate(() => roost.all.filter((b) => b.kind === "owl").map((o) => ({ state: o.state, pose: o.c.el.dataset.pose, says: o.c.el.querySelector(".says").textContent, x: o.x, y: o.y, z: Number(o.c.el.style.zIndex), blinks: getComputedStyle(o.c.el.querySelector(".eye")).animationName })));
  // Where the barn's or the silo's top is as drawn.
  const top = (what) => bird.evaluate((what) => {
    const roof = [...document.querySelectorAll("#scene polygon")].find((p) => p.getAttribute("points") === "20,24 60,-2 100,24");
    const m = roof.getScreenCTM();
    const [x, y] = { barn: [60, -2], silo: [155, 12] }[what];
    return { x: m.a * x + m.e, y: m.d * y + m.f };
  }, what);
  const isOn = (o, at) => Math.abs(o.x - at.x) < 1 && Math.abs(o.y - at.y) < 1.5;

  // There when the page opens, awake, on the very top.
  await go("2026-06-22T23:00");
  await until(async () => (await owls()).length === 1, "the owl", 3000);
  const [there] = await owls();
  assert.ok(there.state === "sat" && there.z === 2 && there.blinks === "blink", JSON.stringify(there));
  assert.ok(isOn(there, await top("barn")), "on the ridge");
  assert.equal(await bird.evaluate(() => roost.arrive(1, "peak")), 0, "there is only one");
  // Its head follows the pointer; it stays when that is close.
  await bird.mouse.move(there.x + 160, there.y - 20);
  await until(async () => (await owls())[0].pose === "right", "it to look right", 2000);
  await bird.mouse.move(there.x + 5, there.y - 20);
  await until(async () => (await owls())[0].says === "hoo?", "a hoo?", 2000);
  await bird.mouse.move(there.x - 75, there.y - 30);
  await until(async () => (await owls())[0].pose === "left", "it to look left", 2000);
  assert.equal((await owls())[0].state, "sat");

  // Off at sunrise, and not there by day, nor in the rain.
  await go(`2026-06-22T${await beforeSunrise(bird)}`);
  await until(async () => (await owls()).length === 1, "the owl before sunrise", 3000);
  await bird.waitForTimeout(4000);
  await bird.evaluate(() => dispatchEvent(new Event("resize"))); // the sky is looked at anew
  await until(async () => (await owls()).every((o) => o.state === "out"), "it to be off", 5000);
  assert.equal(await bird.evaluate(() => roost.arrive(1, "peak")), 0);
  await go("2026-06-22T23:00", "&tz=America/New_York&weather=65&temp=12");
  await bird.waitForTimeout(1500);
  assert.deepEqual((await owls()).filter((o) => o.state !== "out"), []);
  // A flag is on the barn: it takes the silo. With nothing moving, it sits there.
  await bird.emulateMedia({ reducedMotion: "reduce" });
  await go("2027-02-15T23:00");
  await until(async () => (await owls()).length === 1, "the owl on Presidents' Day", 5000);
  const [silo] = await owls();
  assert.ok(isOn(silo, await top("silo")) && silo.pose === "sit" && silo.blinks === "none", JSON.stringify(silo));
  await bird.emulateMedia({ reducedMotion: "no-preference" });

  // Geese: one way in autumn, back in spring, the other way round down under.
  // Robins: more of them in spring.
  const season = () => bird.evaluate(() => {
    const send = (way) => { const el = flyBirds({ way }); el.remove(); return el; };
    const geese = new Set(Array.from({ length: 12 }, () => send("geese").classList.contains("leftward")));
    const robins = Array.from({ length: 300 }, () => send("songbirds").firstElementChild.classList.contains("robin")).filter(Boolean).length / 300;
    return { geese: [...geese], many: robins > 0.47 };
  });
  await go("2026-10-10T12:00");
  assert.deepEqual(await season(), { geese: [false], many: false });
  await go("2027-04-10T12:00");
  assert.deepEqual(await season(), { geese: [true], many: true });
  await go("2027-04-10T12:00", "&tz=Australia/Sydney");
  assert.deepEqual(await season(), { geese: [false], many: false });
  await bird.close();
  assert.deepEqual(errors, []);
});
