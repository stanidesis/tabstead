import assert from "node:assert/strict";
import { EXTENSION_ID, until } from "../browser.js";
import { farmTest } from "./farm.js";

farmTest("Settings turns the holidays off, or shows one whatever the date, and ‹ › go round them", async ({ b, errors }) => {
  const options = await b.context.newPage();
  const farmPage = await b.context.newPage();
  options.on("pageerror", (e) => errors.push(e.message));
  farmPage.on("pageerror", (e) => errors.push(e.message));
  await options.goto(`chrome-extension://${EXTENSION_ID}/ui/options.html`);
  const looks = () =>
    farmPage.evaluate(() => ({
      party: document.getElementById("animals").classList.contains("party-time"),
      pennants: document.querySelector("#scene .pennants")?.textContent.trim() || null,
      confetti: !!document.querySelector("#scene .aftermath"),
    }));
  const becomes = (want, what) => until(async () => JSON.stringify(await looks()) === JSON.stringify(want), what);
  const shown = () => options.evaluate(() => document.getElementById("holiday-show").value);

  assert.equal(await options.isChecked("#holidays-on"), true, "on unless turned off");
  assert.equal(await shown(), "", "by the calendar");
  const about = () => options.evaluate(() => { const el = document.getElementById("holiday-about"); return el.hidden ? "" : el.textContent; });
  assert.equal(await about(), "", "nothing to describe by the calendar");

  await farmPage.goto(`chrome-extension://${EXTENSION_ID}/ui/newtab.html?at=2026-12-31T13:00&tz=America/New_York`);
  await becomes({ party: true, pennants: "2027", confetti: false }, "New Year's Eve by the calendar");
  await options.uncheck("#holidays-on");
  await becomes({ party: false, pennants: null, confetti: false }, "the holidays off, on a page already open");
  assert.ok(await options.isHidden("#holiday-show"));
  await options.check("#holidays-on");
  await becomes({ party: true, pennants: "2027", confetti: false }, "back on");

  // In June: › goes through each one, then back to today.
  await farmPage.goto(`chrome-extension://${EXTENSION_ID}/ui/newtab.html?at=2026-06-10T13:00&tz=America/New_York`);
  await becomes({ party: false, pennants: null, confetti: false }, "nothing in June");
  await options.click("#holiday-next");
  await until(async () => (await shown()) === "new-years-eve", "the eve chosen");
  await becomes({ party: true, pennants: "2027", confetti: false }, "the eve in June");
  assert.equal(await farmPage.evaluate(() => document.documentElement.dataset.sky), "day", "the eve at the time it is");
  await options.click("#holiday-next");
  await until(async () => (await shown()) === "new-years-eve@23:59:45", "the countdown chosen");
  await until(async () => (await farmPage.evaluate(() => document.documentElement.dataset.sky)) === "night", "the page to jump to midnight");
  await options.click("#holiday-next");
  await until(async () => (await shown()) === "new-years-day", "the day chosen");
  await becomes({ party: true, pennants: "2027", confetti: true }, "the morning after, in June");
  await options.click("#holiday-next");
  await until(async () => (await shown()) === "groundhog-day", "Groundhog Day chosen");
  await until(async () => (await about()).startsWith("A burrow on the front field."), "what to expect, under the choice");
  await becomes({ party: false, pennants: null, confetti: false }, "no party on Groundhog Day");
  await until(async () => (await farmPage.evaluate(() => document.querySelector("#scene .burrow")?.textContent.replace(/\s+/g, " ").trim())) === "6 MORE WEEKS OF WINTER", "its forecast, out since the morning");
  await options.click("#holiday-next");
  await until(async () => (await shown()) === "groundhog-day@forecast", "the forecast chosen");
  await until(async () => (await farmPage.evaluate(() => document.querySelector("#scene .burrow")?.textContent.replace(/\s+/g, " ").trim())) === "GROUNDHOG DAY", "the morning, before it comes out");
  await options.click("#holiday-next");
  await until(async () => (await shown()) === "valentines-day", "Valentine's Day chosen");
  await until(async () => farmPage.evaluate(() => !!document.querySelector("#scene .valentine-decor")), "hearts on the barn");
  await options.click("#holiday-next");
  await until(async () => (await shown()) === "valentines-day@noon", "the rancher's valentine chosen");
  await options.click("#holiday-next");
  await until(async () => (await shown()) === "presidents-day", "Presidents' Day chosen");
  await until(async () => farmPage.evaluate(() => !!document.querySelector("#scene .presidents-decor") && document.querySelectorAll("#scene .stone-face").length === 4), "a sale on at the barn, and the faces on the mountain");
  await options.click("#holiday-next");
  await until(async () => (await shown()) === "presidents-day@noon", "the unveiling chosen");
  for (const next of ["lunar-new-years-eve", "lunar-new-years-eve@midnight", "lunar-new-year", "lunar-new-year@parade", "lantern-festival", "lantern-festival@dusk"]) {
    await options.click("#holiday-next");
    await until(async () => (await shown()) === next, next);
  }
  await until(async () => farmPage.evaluate(() => !!document.querySelector("#scene .lunar-decor")), "the barn dressed for it");
  await options.click("#holiday-next");
  await until(async () => (await shown()) === "st-patricks-day", "St. Patrick's Day chosen");
  await until(async () => farmPage.evaluate(() => !!document.querySelector("#scene .gold-pot") && !!document.querySelector("#scene .four-leaf") && !document.querySelector("#scene .lunar-decor")), "a pot of gold, and clover in the grass");
  await options.click("#holiday-next");
  await until(async () => (await shown()) === "st-patricks-day@dance", "the dance chosen");
  await options.click("#holiday-next");
  await until(async () => (await shown()) === "april-fools-day", "April Fools' Day chosen");
  await until(async () => farmPage.evaluate(() => document.querySelectorAll("#scene [data-wrong]").length === 5 && !document.querySelector("#scene .clover")), "five things wrong on the farm");
  await options.click("#holiday-next");
  await until(async () => (await shown()) === "april-fools-day@visitors", "the visitors chosen");
  await options.click("#holiday-next");
  await until(async () => (await shown()) === "easter", "Easter chosen");
  await until(async () => farmPage.evaluate(() => document.querySelectorAll("#scene [data-egg]").length === 12 && !!document.querySelector("#scene .daffodils") && !document.querySelector("#scene [data-wrong]")), "a dozen eggs, and daffodils");
  await options.click("#holiday-next");
  await until(async () => (await shown()) === "easter@rabbit", "the rabbit chosen");
  await options.click("#holiday-next");
  await until(async () => (await shown()) === "easter@roll", "the egg roll chosen");
  await options.click("#holiday-next");
  await until(async () => (await shown()) === "mothers-day", "Mother's Day chosen");
  await until(async () => farmPage.evaluate(() => !!document.querySelector("#scene .mothers-decor") && document.querySelectorAll("#scene .duck-family .paddle").length === 7 && !document.querySelector("#scene [data-egg], #scene .daffodils")), "a banner, and ducklings");
  await options.click("#holiday-next");
  await until(async () => (await shown()) === "mothers-day@portrait", "the portrait chosen");
  await options.click("#holiday-next");
  await until(async () => (await shown()) === "memorial-day", "Memorial Day chosen");
  await until(async () => farmPage.evaluate(() => document.querySelectorAll("#scene [data-poppy]").length > 60 && !!document.querySelector("#scene .flagpole") && !document.querySelector("#scene .mothers-decor, #scene [data-flower], .animal.little")), "poppies, and a flagpole");
  await options.click("#holiday-next");
  await until(async () => (await shown()) === "memorial-day@noon", "the flag at noon chosen");
  await options.click("#holiday-next");
  await until(async () => (await shown()) === "memorial-day@remembrance", "the minute at three chosen");
  await options.click("#holiday-next");
  await until(async () => (await shown()) === "fathers-day", "Father's Day chosen");
  await until(async () => farmPage.evaluate(() => !!document.querySelector(".grill") && document.querySelectorAll("#scene [data-fix], .props [data-fix]").length > 6 && !document.querySelector("#scene .poppies, #scene .flagpole")), "a grill, and things to fix");
  await options.click("#holiday-next");
  await until(async () => (await shown()) === "fathers-day@cookout", "the cookout chosen");
  await options.click("#holiday-next");
  await until(async () => (await shown()) === "independence-day", "Independence Day chosen");
  await until(async () => farmPage.evaluate(() => !!document.querySelector("#scene .firecracker") && document.querySelectorAll("#scene [data-slice]").length === 11 && !document.querySelector(".grill, #scene [data-fix]")), "a firecracker, and melon");
  await options.click("#holiday-next");
  await until(async () => (await shown()) === "independence-day@fireworks", "the fireworks chosen");
  await until(async () => farmPage.evaluate(() => july.into > -31 && july.into < 0 && july.muffs), "half a minute before them");
  await options.click("#holiday-next");
  await until(async () => (await shown()) === "independence-day@finale", "the finale chosen");
  await until(async () => farmPage.evaluate(() => july.into >= 240 && july.into < 252), "just before it");
  await options.click("#holiday-next");
  await until(async () => (await shown()) === "columbus-day", "Columbus Day chosen");
  await until(async () => farmPage.evaluate(() => !!document.querySelector("#props-mid .fleet") && !!document.querySelector(".sea-map") && !document.querySelector("#scene .firecracker, #scene [data-slice]")), "three ships, and a map");
  await options.click("#holiday-next");
  await until(async () => (await shown()) === "columbus-day@voyage", "the voyage chosen");
  await until(async () => farmPage.evaluate(() => columbus.into > -26 && columbus.into < 0), "just before it");
  await options.click("#holiday-next");
  await until(async () => (await shown()) === "halloween", "Halloween chosen");
  await until(async () => farmPage.evaluate(() => document.querySelectorAll('#scene [data-pumpkin]:not([data-face=""])').length > 3 && !!document.querySelector("#scene .swan") && !document.querySelector(".fleet, .sea-map")), "pumpkins, and a swan of sorts");
  await options.click("#holiday-next");
  await until(async () => (await shown()) === "halloween@treats", "dusk chosen");
  await until(async () => farmPage.evaluate(() => halloween.into.treats > -15 && halloween.into.treats < -3), "just before it");
  await options.click("#holiday-next");
  await until(async () => (await shown()) === "halloween@scare", "10:31 chosen");
  await until(async () => farmPage.evaluate(() => halloween.into.scare > -11 && halloween.into.scare < 0), "just before that");
  await options.click("#holiday-next");
  await until(async () => (await shown()) === "veterans-day", "Veterans Day chosen");
  await until(async () => farmPage.evaluate(() => !!document.querySelector("#scene .flagpole") && !!document.querySelector('#scene [data-mail="box"]') && !!document.querySelector(".veterans-time") && !document.querySelector("#scene .pumpkin")), "a flag, a mailbox and caps");
  await options.click("#holiday-next");
  await until(async () => (await shown()) === "veterans-day@eleven", "eleven chosen");
  await until(async () => farmPage.evaluate(() => veterans.into.eleven > -23 && veterans.into.eleven < -8), "just before it");
  await options.click("#holiday-next");
  await until(async () => (await shown()) === "veterans-day@campfire", "the campfire chosen");
  await until(async () => farmPage.evaluate(() => veterans.into.fire > -15 && veterans.into.fire < 0), "just before that");
  await options.click("#holiday-next");
  await until(async () => (await shown()) === "thanksgiving", "Thanksgiving chosen");
  await until(async () => farmPage.evaluate(() => !!document.querySelector("#scene .harvest") && !!thanksgiving.turkey && !thanksgiving.table && !document.querySelector(".veterans-time, .camp, #scene [data-mail]")), "the harvest, and a turkey");
  await options.click("#holiday-next");
  await until(async () => (await shown()) === "thanksgiving@chase", "the chase chosen");
  await until(async () => farmPage.evaluate(() => thanksgiving.duty?.name === "chase"), "him after the turkey", 14_000);
  await options.click("#holiday-next");
  await until(async () => (await shown()) === "thanksgiving@dinner", "dinner chosen");
  await until(async () => farmPage.evaluate(() => thanksgiving.duty?.name === "dinner" && !thanksgiving.duty.seated), "the table being laid", 12_000);
  await options.click("#holiday-next");
  await until(async () => (await shown()) === "thanksgiving@leftovers", "Friday chosen");
  await until(async () => farmPage.evaluate(() => !thanksgiving.duty && thanksgiving.turkey?.pose === "sleep" && !!thanksgiving.table), "it asleep on the table");
  await options.click("#holiday-next");
  await until(async () => (await shown()) === "hanukkah", "Hanukkah chosen");
  await until(async () => farmPage.evaluate(() => !!document.querySelector("#scene .menorah") && !!document.querySelector(".hanukkah-time .dreidel.toy") && !document.querySelector(".thanks-time, .feast, .turkey")), "a menorah, and a dreidel");
  for (const [night, many] of [["first", 0], ["fifth", 4], ["eighth", 7]]) {
    await options.click("#holiday-next");
    await until(async () => (await shown()) === `hanukkah@${night}`, `the ${night} night chosen`);
    await until(async () => farmPage.evaluate((many) => hanukkah.now?.day === many && hanukkah.into > -9 && hanukkah.into < 4, many), "just before the lamps are lit", 6000);
  }
  await options.click("#holiday-next");
  await until(async () => (await shown()) === "christmas-tree", "the tree chosen");
  await until(async () => farmPage.evaluate(() => christmas.now?.day === 12 && document.querySelectorAll(".xm-tree .xm-orn").length === 8 && !!document.querySelector("#scene .xm-lights") && !!document.querySelector(".xm-snowman")), "a tree with a few left to hang");
  for (const [moment, name] of [["christmas-tree@lights", "lights"], ["christmas-eve", null], ["christmas-eve@lists", "lists"], ["christmas-eve@sleigh", "sleigh"], ["christmas-eve@midnight", "midnight"], ["christmas-day", null], ["christmas-day@presents", null]]) {
    await options.click("#holiday-next");
    await until(async () => (await shown()) === moment, `${moment} chosen`);
    if (name) await until(async () => farmPage.evaluate((name) => christmas.into(name) > -30 && christmas.into(name) < 4, name), "just before it", 6000);
    else await until(async () => farmPage.evaluate((day) => christmas.now?.day === day && document.querySelectorAll(".xm-tree .xm-orn").length === 24, moment.startsWith("christmas-day") ? 25 : 24), "the tree full");
  }
  await until(async () => farmPage.evaluate(() => document.querySelectorAll(".xm-gift:not(.open)").length === 9), "nine presents");
  assert.equal(await farmPage.evaluate(() => localStorage.getItem("tabstead.christmas")), null, "nothing kept of it");
  await options.click("#holiday-next");
  await until(async () => (await shown()) === "", "round to today");
  assert.equal(await about(), "", "and nothing to describe");
  await becomes({ party: false, pennants: null, confetti: false }, "June again");
  await until(async () => farmPage.evaluate(() => !document.querySelector(".xm-time, .xm-hats, .xm-day, .xm-tree, .xm-gift, .xm-globe, .xm-snowman, .xm-deer, .xm-sleigh, .xm-over-barn, #scene .xm-lights, #scene .xm-wreath, .hanukkah-time, .old-lantern, .dreidel, .ladder, #scene .menorah, #scene .gelt, .thanks-time, .feast, .turkey, .drifting, .invitation, #scene .harvest, .veterans-time, .camp, .pickup, .buddy, #scene [data-mail], .halloween-time, .strawman, .lights-out, .eyes, #scene .pumpkin, #scene .papered, #scene .swan, #scene .bare-post, .fleet, .sea-map, .voyage, .planted, #scene .burrow, #scene .lunar-decor, #scene .valentine-decor, #scene .presidents-decor, #scene .rushmore, #scene .gold-pot, #scene .clover, #scene [data-wrong], #scene [data-egg], #scene .daffodils, #scene .mothers-decor, #scene .duck-family, #scene [data-flower], .animal.little, #scene .poppies, #scene .flagpole, .grill, #scene [data-fix], #scene .firecracker, #scene .landed, #scene [data-slice], .rack, .cord")), "all put away");
  await options.click("#holiday-back");
  await until(async () => (await shown()) === "christmas-day@presents", "‹ goes round the other way");
  await options.selectOption("#holiday-show", "new-years-day");

  // A page opened now shows it too; then it is put back as it was.
  await farmPage.goto(`chrome-extension://${EXTENSION_ID}/ui/newtab.html?at=2026-06-10T13:00&tz=America/New_York`);
  await becomes({ party: true, pennants: "2027", confetti: true }, "a new page shows the chosen one");
  await options.selectOption("#holiday-show", "");
  await becomes({ party: false, pennants: null, confetti: false }, "put back");
  await farmPage.close();
  await options.close();
  assert.deepEqual(errors, []);
});
