// Which browser tests a change calls for (test/browser/pick.js).

import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { ROOT } from "./helpers.js";
import { coreTests, farmTests, holidays, pick, SHARED } from "./browser/pick.js";

const ui = (f) => "extension/ui/" + f;

test("the search box, tabs and workspaces don't call for the farm", () => {
  for (const file of [ui("finder.js"), ui("palette.css"), ui("panel.js"), "extension/background.js", "extension/lib/workspaces.js", "extension/lib/search.js", "extension/lib/engines.js", "server/server.js", "test/browser/finder.test.js"])
    assert.deepEqual(pick([file]), { core: coreTests(), farm: [] }, file);
  assert.deepEqual(pick(["README.md", "docs/holidays.md", "scripts/screenshots.mjs"]), { core: [], farm: [] });
});

test("a holiday calls for its own tests, and for those that borrow from it", () => {
  assert.equal(holidays().length, 18);
  for (const name of holidays()) assert.ok(pick([ui(name + ".js")]).farm.includes(name), name);
  assert.deepEqual(pick([ui("sleigh.js")]).farm, ["christmas"]);
  assert.deepEqual(pick([ui("fireworks.js")]).farm, ["independence", "lunar", "newyear"]);
  assert.ok(pick([ui("rabbit.js")]).farm.includes("easter"));
  assert.ok(!pick([ui("rabbit.js")]).farm.includes("christmas"));
  assert.deepEqual(pick(["test/browser/farm/easter.test.js"]), { core: [], farm: ["easter"] });
});

test("what the whole farm is made of calls for all of it", () => {
  for (const file of SHARED) {
    assert.ok(fs.existsSync(path.join(ROOT, file)), file);
    assert.deepEqual(pick([file]).farm, farmTests(), file);
  }
  assert.deepEqual(pick([ui("options.html")]).farm, ["holidays", "weather"]);
});

test("everything drawn on the farm calls for something there", () => {
  const drawn = fs.readdirSync(path.join(ROOT, "extension/ui")).filter((f) => f.endsWith(".js"));
  const none = drawn.filter((f) => !pick([ui(f)]).farm.length);
  assert.deepEqual(none, ["emoji-names.js", "emoji.js", "finder.js", "palette.js", "panel.js", "zen.js"]);
});
