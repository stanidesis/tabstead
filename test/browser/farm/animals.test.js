import assert from "node:assert/strict";
import { dblclickBarn, EXTENSION_ID, until } from "../browser.js";
import { farmTest } from "./farm.js";

farmTest("animals drop in, land and move about", async ({ page }) => {
  // A fresh lot: by now those first there have wandered off, and who came instead is down to chance.
  await page.reload();
  await page.locator(".card").first().waitFor();
  // Looked at in the same moment: one may hop to another field in the next.
  const spots = await until(
    async () => page.evaluate(() => farm.animals.length >= 4 && farm.animals.every((a) => a.state !== "fall") && farm.animals.map((a) => ({ kind: a.kind, x: a.x, y: a.y, perched: !!a.perch, ground: a.onGround }))),
    "the animals to land"
  );
  assert.ok(spots.every((a) => a.perched || a.ground), "every animal stands on something");
  assert.ok(new Set(spots.map((a) => a.kind)).size >= 4, "a mix of species");
  await until(
    async () => {
      const now = await page.evaluate(() => farm.animals.map((a) => a.x));
      return now.some((x, i) => Math.abs(x - spots[i]?.x) > 8);
    },
    "an animal to walk"
  );

  // One standing on the search box is carried along and dropped when the box goes away.
  await page.evaluate(() => {
    const box = document.getElementById("bar").getBoundingClientRect();
    const a = farm.animals[0];
    Object.assign(a, { x: box.left + box.width / 2, y: box.top - 40, vx: 0, vy: 0, perch: null, onGround: false, state: "fall" });
  });
  await until(async () => page.evaluate(() => farm.animals[0].perch?.id === "bar"), "it to land on the search box");
  await page.evaluate(() => (document.getElementById("bar").style.display = "none"));
  await until(async () => page.evaluate(() => farm.animals[0].perch?.id !== "bar" && (farm.animals[0].onGround || !!farm.animals[0].perch)), "it to fall onto something below");
  await page.evaluate(() => (document.getElementById("bar").style.display = ""));

  // Double-clicking an animal makes a young one of its kind, which grows up.
  await until(async () => page.evaluate(() => farm.animals.every((a) => a.onGround || !!a.perch)), "the animals to settle");
  // One that stands clear of the others, so the clicks land on it.
  const parent = await until(
    () =>
      page.evaluate(() => {
        const a = farm.animals.find((x) => (x.onGround || x.perch) && farm.animals.every((y) => y === x || Math.hypot(y.x - x.x, y.y - x.y) > 110));
        if (!a) return null;
        a.el.id = "parent";
        // Nobody walks in front of it meanwhile.
        for (const y of farm.animals) Object.assign(y, { state: "graze", until: y.clock + 6 });
        return { kind: a.kind, skin: a.skin };
      }),
    "an animal standing on its own"
  );
  assert.match(parent.skin, /^[0-4]-(plain|socks|patch|saddle)-(nothing|bell|bow|flower|bandana|tag)$/);
  assert.equal(await page.locator("#parent").getAttribute("data-skin"), parent.skin);
  const youngOnes = () => page.evaluate(() => farm.animals.filter((a) => a.grown < 1).map((a) => ({ kind: a.kind, grown: a.grown, scale: a.scale, full: a.species.scale })));
  await page.locator("#parent").click({ force: true });
  await page.waitForTimeout(700);
  assert.equal((await youngOnes()).length, 0, "one click makes nothing");
  await page.locator("#parent").dblclick({ force: true });
  const [young] = await until(async () => {
    const list = await youngOnes();
    return list.length === 1 && list;
  }, "a young one to appear");
  assert.equal(young.kind, parent.kind);
  assert.ok(young.grown < 1 && young.scale < young.full, "it starts small");
  const later = await until(async () => {
    const [now] = await youngOnes();
    return now && now.grown > young.grown && now.grown;
  }, "it to grow");
  assert.ok(later <= 1);
  assert.equal(
    await page.evaluate(() => {
      while (farm.animals.length < 40) farm.breed(farm.animals[0]);
      return farm.breed(farm.animals[0]);
    }),
    null,
    "the herd stops at forty"
  );

  await page.locator("#toggle-animals").click();
  assert.equal(await page.locator(".animal").count(), 0);
  await page.locator("#toggle-animals").click();
  await page.locator(".animal").first().waitFor();
});

farmTest("animals stand on all three hills, smaller the further away", async ({ page }) => {
  await until(async () => page.evaluate(() => farm.animals.length >= 3), "three animals to be about", 30_000);
  // Put one on each, by letting go of it just above that hill's line.
  const got = await page.evaluate(async () => {
    const wait = (ms) => new Promise((r) => setTimeout(r, ms));
    const lines = [0.66 - 0.05 * Math.sin(0.5 * Math.PI * 1.35 + 0.35), 0.785 - 0.03 * Math.sin(0.5 * Math.PI * 1.7 + 2.1)].map((f) => f * innerHeight);
    const out = [];
    for (const [i, plane] of [0, 1, 2].entries()) {
      const a = farm.animals[i];
      a.perch = null;
      a.onGround = false;
      a.plane = plane;
      a.x = innerWidth / 2 + (i - 1) * 90;
      a.y = (plane === 0 ? lines[0] : plane === 1 ? lines[1] : innerHeight - 100) - 40;
      a.vx = 0;
      a.vy = 0;
      a.state = a.el.dataset.state = "fall";
    }
    await wait(900);
    for (const a of farm.animals.slice(0, 3)) out.push({ plane: a.plane, ground: a.onGround, y: a.y, ratio: a.scale / (a.species.scale * a.grown), z: Number(a.el.style.zIndex) });
    return { out, lines };
  });
  assert.ok(got.out.every((a) => a.ground), "each landed on a hill");
  assert.ok(Math.abs(got.out[0].y - got.lines[0]) < 12 && Math.abs(got.out[1].y - got.lines[1]) < 12, "on the far and middle hills' lines");
  assert.ok(got.out[0].y < got.out[1].y && got.out[1].y < got.out[2].y);
  assert.ok(got.out[0].ratio < got.out[1].ratio && got.out[1].ratio < got.out[2].ratio, "further is smaller");
  assert.ok(Math.abs(got.out[2].ratio - 1.15) < 0.03);
  assert.deepEqual(got.out.map((a) => a.z), [1, 3, 5], "nearer ones are drawn in front");
});

farmTest("what stands on a hill is in front of that hill's animals; birds fly by", async ({ b, page }) => {
  const layers = await page.evaluate(() =>
    ["props-far", "props-mid", "props-front"].map((id) => {
      const el = document.getElementById(id);
      return { z: Number(getComputedStyle(el).zIndex), drawn: el.childElementCount > 0, inLayer: el.parentElement.id === "animals", cut: el.style.clipPath.includes("evenodd") };
    })
  );
  // Animals are at 1, 3 and 5: each hill's things are one above its animals.
  assert.deepEqual(layers.map((l) => l.z), [2, 4, 6]);
  assert.ok(layers.every((l) => l.drawn && l.inLayer && l.cut), "drawn among the animals, and cut away over the cards");
  // The fence is drawn again there, so the rushes in the pond, nearer than it, are too.
  assert.ok(await page.evaluate(() => {
    const [there, again] = ["#scene .rushes", "#props-mid .rushes"].map((sel) => document.querySelector(sel).getBoundingClientRect());
    return again.width > 0 && Math.abs(there.x - again.x) < 1 && Math.abs(there.y - again.y) < 1;
  }), "and the rushes in front of the fence");
  const flock = await page.evaluate(() => {
    const el = flyBirds({ count: 3, seconds: 0.4 });
    el.dataset.test = "1"; // the page sends flocks of its own, which take longer
    return { birds: el.querySelectorAll(".bird").length, inSky: el.parentElement.id === "birds" };
  });
  assert.deepEqual(flock, { birds: 3, inSky: true });
  // Each lot its own way: songbirds, geese in a V behind the first, a crow alone.
  const lots = await page.evaluate(() =>
    ["songbirds", "geese", "crow"].map((way) => {
      const el = flyBirds({ way, fromLeft: way !== "geese", seconds: 0.5 });
      el.dataset.test = "1";
      const birds = [...el.children];
      const spots = birds.map((b) => ({ x: parseFloat(b.style.left), y: parseFloat(b.style.top) }));
      return {
        way,
        kinds: [...new Set(birds.map((b) => b.classList[1]))],
        many: birds.length,
        behind: spots.slice(1).every((p) => (way === "geese" ? p.x > spots[0].x : p.x < spots[0].x)),
        sides: [1, -1].every((s) => spots.some((p) => Math.sign(p.y - spots[0].y) === s)),
        turned: getComputedStyle(birds[0].firstElementChild).transform.startsWith("matrix(-1"),
        faces: birds.every((b) => b.querySelector(".head") && b.querySelectorAll(".wing").length === 2),
        beating: birds.every((b) => b.getAnimations({ subtree: true }).length === 3 && b.getAnimations({ subtree: true }).every((a) => a.effect.getKeyframes().length > 2)),
      };
    })
  );
  const [songbirds, geese, crow] = lots;
  assert.ok(lots.every((l) => l.faces && l.beating && l.behind), JSON.stringify(lots));
  assert.ok(songbirds.many >= 2 && songbirds.many <= 5 && songbirds.kinds.every((k) => ["bluebird", "robin", "goldfinch"].includes(k)) && !songbirds.turned);
  assert.ok(geese.many >= 5 && geese.many <= 9 && geese.kinds.join() === "goose" && geese.sides && geese.turned, "a V, facing the way it goes");
  assert.deepEqual([crow.many, crow.kinds], [1, ["crow"]]);
  await until(async () => page.evaluate(() => document.querySelectorAll("#birds .flock[data-test]").length === 0), "the birds to fly off");
  // Up with the sun, and asleep once it is down.
  const other = await b.context.newPage();
  const awake = [];
  for (const time of ["03:00", "12:00", "22:30"]) {
    await other.goto(`chrome-extension://${EXTENSION_ID}/ui/newtab.html?at=2026-06-22T${time}&tz=America/New_York`);
    awake.push(await other.evaluate(() => birdsAwake()));
  }
  await other.close();
  assert.deepEqual(awake, [false, true, false]);
});

farmTest("double-clicking the barn brings out the rancher, who clears the field; then the animals come back", async ({ page }) => {
  await until(
    async () => page.evaluate(() => farm.animals.length === Math.max(4, Math.min(8, Math.round(innerWidth / 240))) && farm.animals.every((a) => a.onGround || !!a.perch)),
    "all the animals to have dropped in",
    30_000
  );
  // None of them is to wander off meanwhile: another would come in its place.
  const herd = await page.evaluate(() => {
    for (const a of farm.animals) {
      a.stays = true;
      if (a.state === "leave") Object.assign(a, { state: "walk", until: a.clock + 5 });
    }
    return farm.animals.map((a) => `${a.kind} ${a.skin}`).sort();
  });
  // Anywhere else does nothing.
  await page.mouse.dblclick(5, 5);
  assert.equal(await page.evaluate(() => farm.rancher), null);
  await dblclickBarn(page);
  await page.locator(".rancher").waitFor();
  const start = await page.evaluate(() => ({ state: farm.rancher.state, scale: farm.rancher.scale, x: farm.rancher.x, door: barnAt.door }));
  assert.equal(start.state, "out");
  assert.ok(Math.abs(start.x - start.door.x) < 40, "he starts at the barn door");
  assert.equal(await page.evaluate(() => farm.chase(barnAt.door)), false, "there is only one of him");

  // An animal he is close to runs faster than one he is far from.
  const paces = await until(async () => {
    const list = await page.evaluate(() => farm.animals.filter((a) => a.state === "flee").map((a) => ({ near: Math.abs(a.x - farm.rancher?.x), pace: a.pace, extra: a.pace - Math.max(a.species.speed * 2.2, 70) })));
    return list.length && list;
  }, "an animal to bolt");
  for (const a of paces) assert.ok(Math.abs(a.extra - 300 * Math.max(0, 1 - a.near / 460)) < 60, "panic grows as he nears");

  await until(async () => page.evaluate(() => farm.animals.length === 0 && farm.rancher?.state !== "chase"), "the field to empty and the rancher to stop", 60_000);
  assert.equal(await page.evaluate(() => farm.fled.length), herd.length);
  await until(async () => page.evaluate(() => farm.rancher === null), "the rancher to go back in", 30_000);
  assert.equal(await page.locator(".rancher").count(), 0);
  await until(async () => page.evaluate(() => farm.animals.some((a) => a.state === "creep" || a.creepTo != null)), "an animal to creep back", 15_000);
  await until(async () => page.evaluate((n) => farm.animals.length === n && farm.animals.every((a) => a.creepTo == null), herd.length), "all of them to be back", 60_000);
  assert.deepEqual(await page.evaluate(() => farm.animals.map((a) => `${a.kind} ${a.skin}`).sort()), herd, "the same animals as before");
  assert.ok(await page.evaluate(() => farm.animals.every((a) => a.x > 0 && a.x < innerWidth)));
});
