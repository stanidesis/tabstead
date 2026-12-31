import test from "node:test";
import assert from "node:assert/strict";
import { EXTENSION_ID, launch, until } from "../browser.js";

test("weather on the new tab page", async (t) => {
  const b = await launch();
  t.after(() => b.close());
  const errors = [];
  const open = async (path) => {
    const page = await b.context.newPage();
    page.on("pageerror", (e) => errors.push(e.message));
    await page.goto(`chrome-extension://${EXTENSION_ID}/ui/${path}`);
    return page;
  };
  // The service, made up, so the tests stay off the internet.
  await b.evaluate(() => {
    self.asked = [];
    self.fetch = async (url) => {
      self.asked.push(String(url));
      const body = String(url).includes("geocoding")
        ? { results: [{ name: "Springfield", admin1: "Illinois", country: "United States", country_code: "US", latitude: 39.80172, longitude: -89.64371 }, { name: "Springfield", admin1: "Missouri", country: "United States", country_code: "US", latitude: 37.21533, longitude: -93.29824 }] }
        : {
            current: { temperature_2m: -3, weather_code: 73, cloud_cover: 100, wind_speed_10m: 30, wind_direction_10m: 270, snow_depth: 0.1 },
            daily: { time: ["2026-12-15", "2026-12-16", "2026-12-17", "2026-12-18"], weather_code: [73, 3, 61, 0], temperature_2m_max: [0, 2, 5, 6], temperature_2m_min: [-8, -4, 0, 1] },
          };
      return new Response(JSON.stringify(body));
    };
  });
  const asked = () => b.evaluate(() => self.asked);
  let tab;

  await t.test("off by default: no sign, and nobody is asked", async () => {
    tab = await open("newtab.html");
    await tab.locator("#scene path").first().waitFor();
    await tab.waitForTimeout(500);
    assert.equal(await tab.locator("#weather").isVisible(), false);
    assert.equal(await tab.locator("#fall > *").count(), 0);
    assert.equal(await tab.locator(".cloud").count(), 5);
    assert.deepEqual(await asked(), []);
  });

  await t.test("turning it on and choosing a city brings the weather to pages already open", async () => {
    const options = await open("options.html");
    assert.equal(await options.locator("#weather-options").isVisible(), false);
    await options.locator("#weather-on").check();
    await options.locator("#weather-city").fill("Springfield");
    assert.deepEqual(await asked(), [], "not before you look for a city");
    await options.locator("#weather-city").press("Enter");
    await options.locator("#weather-found button", { hasText: "Illinois" }).click();
    await options.locator("#weather-result", { hasText: "Showing the weather in Springfield, Illinois, United States." }).waitFor();
    assert.equal(await options.locator("#weather-units").inputValue(), "f", "as they count there");

    await tab.locator("#weather .board").waitFor();
    assert.equal(await tab.locator("#weather .temp").innerText(), "27°");
    assert.equal(await tab.locator("#weather .what").innerText(), "Snow");
    assert.match(await tab.locator("#weather .place").innerText(), /Springfield/);
    assert.equal(await tab.locator("#weather .day").count(), 3);
    assert.equal(await tab.locator("#weather .credit").getAttribute("href"), "https://open-meteo.com/");
    assert.ok((await tab.locator("#fall .sheet.snow").count()) >= 2, "it snows");
    assert.ok((await tab.locator(".cloud").count()) > 10, "the sky is covered");
    assert.deepEqual(await tab.evaluate(() => sky.place), { lat: 39.8, lon: -89.6 }, "the sky is that city's, its place rounded");
    const urls = await asked();
    assert.ok(urls.at(-1).includes("latitude=39.8&longitude=-89.6&"), "no closer than about 10 km");

    await options.locator("#weather-units").selectOption("c");
    await until(async () => (await tab.locator("#weather .temp").innerText()) === "-3°", "the sign to change units");
    const again = await open("newtab.html");
    await again.locator("#weather .board").waitFor();
    assert.equal((await asked()).length, urls.length, "the same forecast serves every page for a while");
    await again.close();

    await options.locator("#weather-on").uncheck();
    await tab.locator("#weather .board").waitFor({ state: "detached" });
    assert.equal(await tab.locator("#fall > *").count(), 0, "turned off, it is all gone");
    assert.equal(await tab.locator(".cloud").count(), 5);
    assert.equal(await b.evaluate(() => chrome.storage.local.get("weather").then((x) => x.weather)), undefined);
    await options.close();
  });

  await t.test("the animals dress for it and feel it", async () => {
    // Have them all think again until every one of `states` was seen.
    const see = async (query, states) => {
      const page = await open(`newtab.html?at=2026-01-20T12:00&${query}`); // no holiday, with hats of its own
      await until(async () => page.evaluate(() => farm.animals.length >= 4 && farm.animals.some((a) => a.state !== "fall")), "animals to land");
      const seen = new Set();
      const weathered = ["shiver", "shake", "swelter"];
      await until(
        async () => {
          (await page.evaluate(() => {
            const now = farm.animals.map((a) => a.state);
            for (const a of farm.animals) if (["walk", "look", "graze", "nap"].includes(a.state)) a.until = 0;
            return now;
          })).forEach((s) => weathered.includes(s) && seen.add(s));
          return states.every((s) => seen.has(s)) && (states.length || seen.size === 0);
        },
        `the animals to ${states.join(" and ")}`,
        40_000
      );
      assert.deepEqual([...seen].sort(), [...states].sort(), query);
      const dressed = await page.evaluate(() => farm.animals.every((a) => [...a.el.querySelectorAll(".winter")].length === 2 && [...a.el.querySelectorAll(".winter")].every((el) => getComputedStyle(el).display !== "none")));
      return { page, dressed };
    };
    const snow = await see("weather=73", ["shiver", "shake"]);
    assert.equal(snow.dressed, true, "hats and scarves in the snow");
    await snow.page.close();
    const frost = await see("weather=0&temp=-5", ["shiver"]);
    assert.equal(frost.dressed, true, "and in hard frost under a clear sky");
    await frost.page.close();
    const hot = await see("weather=0&temp=34", ["swelter"]);
    assert.equal(hot.dressed, false);
    await hot.page.close();
    const storm = await see("weather=95", ["shake"]);
    assert.equal(storm.dressed, false);
    await until(async () => storm.page.evaluate(() => farm.animals.filter((a) => a.state !== "fall").length >= 4), "them to stand");
    assert.ok(await storm.page.evaluate(() => {
      const calm = farm.animals.filter((a) => a.state !== "fall");
      for (let i = 0; i < 6; i++) farm.startle();
      return calm.some((a) => a.state === "fall" && a.vy < 0);
    }), "thunder makes them jump");
    await storm.page.close();
  });

  await t.test("a service that can't be reached leaves the page as it was", async () => {
    await b.evaluate(async () => {
      self.fetch = async () => {
        throw new TypeError("offline");
      };
      await self.tabstead.dispatch({ type: "setWeatherSettings", patch: { on: true, place: { name: "Elsewhere", lat: 1, lon: 2 } } });
    });
    const page = await open("newtab.html");
    await page.locator("#scene path").first().waitFor();
    await page.waitForTimeout(500);
    assert.equal(await page.locator("#weather").isVisible(), false);
    assert.equal(await page.locator(".cloud").count(), 5);
    assert.deepEqual(errors, []);
  });
});
