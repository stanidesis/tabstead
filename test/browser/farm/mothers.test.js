import assert from "node:assert/strict";
import { dblclickBarn, EXTENSION_ID, until } from "../browser.js";
import { farmTest } from "./farm.js";

farmTest("Mother's Day: little ones follow their mothers and fetch flowers for crowns, the rancher's mother takes him home, and the family portrait hangs on the barn", async ({ b, errors }) => {
  const page = await b.context.newPage();
  page.on("pageerror", (e) => errors.push(e.message));
  const go = async (when, on = page, more = "", settled = true) => {
    await on.goto(`chrome-extension://${EXTENSION_ID}/ui/newtab.html?at=${when}&tz=America/New_York${more}`);
    if (settled) await until(async () => on.evaluate(() => globalThis.farm && farm.animals.length >= 4 && farm.animals.every((a) => a.state !== "fall")), "the animals to land");
  };
  const young = (on = page) => on.evaluate(() => document.querySelectorAll(".animal.little").length);
  const kept = (on = page) => on.evaluate(() => JSON.parse(localStorage.getItem("tabstead.mothers")));
  const flowers = (on = page) => on.evaluate(() => [...document.querySelectorAll("#scene [data-flower]")].map((el) => el.dataset.flower));
  const click = (key, on = page) =>
    on.evaluate((key) => {
      const box = document.querySelector(`#scene [data-flower="${key}"]`).getBoundingClientRect();
      document.getElementById("scene").dispatchEvent(new MouseEvent("click", { bubbles: true, clientX: box.x + box.width / 2, clientY: box.y + box.height / 2 }));
    }, key);
  // Of the crowns on show: how many flowers in each, and whether a hat is on too.
  const worn = (on = page) =>
    on.evaluate(() => {
      const on = (el) => getComputedStyle(el).display === "inline";
      return farm.animals.filter((a) => on(a.el.querySelector(".crown"))).map((a) => ({ flowers: [...a.el.querySelectorAll(".crown .fl")].filter(on).length, hat: [...a.el.querySelectorAll(".woolhat, .on-head")].some(on) }));
    });

  // Not the day before.
  await go("2027-05-08T12:00");
  await page.evaluate(() => localStorage.removeItem("tabstead.mothers"));
  assert.deepEqual([await young(), (await flowers()).length, await page.evaluate(() => !!document.querySelector("#scene .mothers-decor"))], [0, 0, false]);

  // Families: never a bull's, no more animals for it, and clicks go through them.
  await go("2027-05-09T11:00", page, "&weather=0&temp=-5");
  await until(async () => (await young()) >= 5, "the little ones");
  assert.ok(await page.evaluate(() => {
    const little = [...document.querySelectorAll(".animal.little")];
    return little.every((el) => !el.classList.contains("bull") && getComputedStyle(el).pointerEvents === "none" && !farm.animals.some((a) => a.el === el) && farm.animals.some((a) => el.classList.contains(a.kind)));
  }), "each of a kind that is there");
  assert.equal(await page.evaluate(() => document.querySelectorAll("#scene .duck-family .paddle").length), 7, "the duck and six ducklings");

  // One flower is fetched; then enough for a crown, which replaces a woolly hat.
  const key = (await flowers())[0];
  await click(key);
  assert.ok(await page.evaluate((key) => !!document.querySelector(`#scene [data-flower="${key}"] .wanted`), key), "it wiggles");
  await until(async () => page.evaluate(() => [...document.querySelectorAll(".little.carrying")].some((el) => getComputedStyle(el.querySelector(".posy")).display === "inline")), "it to be picked", 20_000);
  assert.ok(!(await flowers()).includes(key), "gone from the field");
  await until(async () => (await worn()).some((w) => w.flowers === 1), "it to be in a crown", 25_000);
  for (const other of (await flowers()).slice(0, 17)) await click(other);
  await until(async () => (await kept()).crowns.some((c) => c.length >= 5), "a whole crown", 60_000);
  await until(async () => (await page.evaluate(() => document.querySelectorAll(".wanted, .carrying").length)) === 0, "all of them fetched", 60_000);
  assert.ok((await worn()).every((w) => !w.hat));
  // A new tab carries on.
  const before = await kept();
  assert.equal(before.picked.length, 18);
  await go("2027-05-09T11:05");
  await until(async () => (await worn()).length === before.crowns.filter((c) => c.length).length, "the crowns again", 20_000);
  assert.deepEqual((await worn()).map((w) => w.flowers).sort(), before.crowns.filter((c) => c.length).map((c) => c.length).sort());
  assert.ok(!(await flowers()).some((k) => before.picked.includes(k)));

  // Double-click the barn: his mother comes out after him.
  await dblclickBarn(page);
  await until(async () => page.evaluate(() => document.querySelector(".mama .says")?.textContent === "young man!"), "her", 20_000);
  await until(async () => page.evaluate(() => farm.rancher?.state === "caught"), "him to stop", 6000);
  await until(async () => page.evaluate(() => document.querySelector(".mama")?.dataset.pose === "wipe"), "her to wipe his face", 15_000);
  await until(async () => page.evaluate(() => farm.rancher?.state === "led" && document.querySelector(".mama")?.dataset.pose === "ear"), "her to take him by the ear", 8000);
  await until(async () => page.evaluate(() => farm.rancher === null && !document.querySelector(".mama")), "them to be in", 40_000);

  // 5:09: the family portrait.
  await go("2027-05-09T17:08:30", page, "", false);
  await until(async () => page.evaluate(() => globalThis.farm?.rancher?.state === "duck"), "him under the cloth", 60_000);
  assert.ok(await page.evaluate(() => getComputedStyle(farm.rancher.el.querySelector(".cloth")).display === "inline" && document.querySelectorAll(".animal.little").length > 0));
  assert.ok(await page.evaluate(() => farm.animals.filter((a) => a.state === "watch").every((a) => getComputedStyle(a.el).pointerEvents === "none") && getComputedStyle(farm.rancher.el).pointerEvents === "none"), "clicks go through them to the cards");
  await until(async () => page.evaluate(() => !!document.querySelector(".held-portrait")), "the photograph", 10_000);
  await until(async () => page.evaluate(() => !document.querySelector(".held-portrait") && !!document.querySelector("#scene .hung-portrait")), "it to hang on the barn", 12_000);
  const { shot } = await kept();
  assert.ok(shot.who.length >= 2);
  assert.equal(shot.who.flatMap((a) => a.young).filter((y) => y.blur).length, 1, "one wouldn't stand still");
  await until(async () => page.evaluate(() => farm.rancher === null && !farm.gathering && !document.querySelector(".sitting")), "it all to be over", 25_000);
  // There on a new tab, and to be looked at.
  await go("2027-05-09T19:00");
  const frame = await page.evaluate(() => { const r = document.querySelector("#scene .hung-portrait").getBoundingClientRect(); return [r.x + r.width / 2, r.y + r.height / 2]; });
  await page.mouse.click(...frame);
  await until(async () => page.evaluate(() => !!document.querySelector(".held-portrait")), "it held up again", 3000);

  // Midnight.
  await go("2027-05-09T23:59:50");
  await until(async () => (await young()) > 0, "the little ones");
  await until(async () => (await young()) === 0 && (await page.evaluate(() => !document.querySelector("#scene .mothers-decor, #scene .hung-portrait, .crowned"))), "all gone at midnight", 20_000);

  // With nothing moving: a clicked flower is in the crown at once.
  const still = await b.context.newPage();
  still.on("pageerror", (e) => errors.push(e.message));
  await still.emulateMedia({ reducedMotion: "reduce" });
  await still.goto(`chrome-extension://${EXTENSION_ID}/ui/newtab.html?at=2026-06-10T13:00`);
  await still.evaluate(() => localStorage.removeItem("tabstead.mothers"));
  await go("2027-05-09T17:08:50", still);
  await until(async () => (await young(still)) > 0, "the little ones");
  await click((await flowers(still))[0], still);
  assert.deepEqual((await worn(still)).map((w) => w.flowers), [1]);
  await still.waitForTimeout(1200);
  assert.equal(await still.evaluate(() => farm.rancher || farm.gathering || document.querySelector(".mama, .held-portrait")), null, "no portrait");
  await still.evaluate(() => localStorage.removeItem("tabstead.mothers"));
  await still.close();
  await page.close();
  assert.deepEqual(errors, []);
});
