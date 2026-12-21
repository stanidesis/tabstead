// Open/Find window: the finder in a small window of its own.

import { createFinder } from "./finder.js";
import { startParade } from "./parade.js";

const params = new URLSearchParams(location.search);
const stay = params.has("stay"); // keep open when it loses focus (for testing)
const tabsOnly = params.get("mode") === "tabs"; // the open tabs (⌘⇧A)
if (tabsOnly) document.title = "Open tabs · TabStead";
const input = document.getElementById("query");

const finder = createFinder({
  input,
  chip: document.getElementById("chip"),
  results: document.getElementById("results"),
  hints: document.getElementById("hints"),
  windowId: params.get("win") ? Number(params.get("win")) : null,
  tabsOnly,
  done: () => window.close(),
  cancel: () => window.close(),
});

// Escape closes the window when the box is empty; so does clicking elsewhere.
document.addEventListener("keydown", (e) => e.key === "Escape" && document.activeElement !== input && window.close());
document.addEventListener("click", () => input.focus());
if (!stay) window.addEventListener("blur", () => setTimeout(() => !document.hasFocus() && window.close(), 150));

finder.load().then(() => input.focus());
startParade();
