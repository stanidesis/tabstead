import assert from "node:assert/strict";
import { EXTENSION_ID } from "../browser.js";
import { farmTest } from "./farm.js";

farmTest("the sky follows the time of day", async ({ b, errors }) => {
  const sky = await b.context.newPage();
  sky.on("pageerror", (e) => errors.push(e.message));
  const at = async (when, tz) => {
    await sky.goto(`chrome-extension://${EXTENSION_ID}/ui/newtab.html?at=${when}&tz=${tz}`);
    await sky.locator("#scene path").first().waitFor();
    return sky.evaluate(() => ({
      name: document.documentElement.dataset.sky,
      stars: document.querySelectorAll("#stars circle").length,
      sun: document.querySelector("#sun") && { x: +document.querySelector("#sun").getAttribute("cx") / innerWidth, y: +document.querySelector("#sun").getAttribute("cy") / innerHeight },
      moon: !!document.querySelector("#moon"),
      background: document.body.style.background,
    }));
  };
  const noon = await at("2026-06-22T13:00", "America/New_York");
  assert.equal(noon.name, "day");
  assert.equal(noon.stars, 0);
  assert.ok(noon.sun.y < 0.25 && Math.abs(noon.sun.x - 0.5) < 0.08, "the midsummer noon sun is high in the middle");

  const morning = await at("2026-06-22T08:00", "America/New_York");
  const evening = await at("2026-06-22T18:30", "America/New_York");
  assert.ok(morning.sun.x < 0.35 && evening.sun.x > 0.65, "it rises on the left and sets on the right");
  assert.ok(morning.sun.y > noon.sun.y && evening.sun.y > noon.sun.y);
  const sydney = await at("2026-12-21T08:00", "Australia/Sydney");
  assert.ok(sydney.sun.x > 0.65, "south of the equator you look north, so the morning sun is on the right");

  const night = await at("2026-12-23T23:30", "Europe/Paris"); // a full moon
  assert.equal(night.name, "night");
  assert.ok(night.stars > 50 && night.sun === null && night.moon);
  assert.notEqual(night.background, noon.background);
  await sky.close();
  assert.deepEqual(errors, []);
});
