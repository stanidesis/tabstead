import { ago, debounce, h, send } from "./dom.js";
import { holidayChoices } from "../lib/holidays.js";

const $ = (id) => document.getElementById(id);
let state = null;
let engines = [];
let defaultEngine = "";

const saveSettings = debounce((patch) => send("saveSettings", { patch }), 400);

// ---- sync ------------------------------------------------------------------

function renderSync() {
  const { sync, devices } = state;
  const box = $("sync");
  const message = h("span", { class: "muted" });

  if (sync.signedIn) {
    const others = devices.map((d) => `${d.name} (${ago(d.lastSeen)})`).join(", ");
    box.replaceChildren(
      h("p", {}, "Signed in to ", h("code", {}, sync.serverUrl), " as ", h("b", {}, sync.username), "."),
      h(
        "label",
        { class: "field" },
        "This browser's name",
        h("input", { type: "text", value: sync.deviceName, onchange: (e) => send("setDeviceName", { deviceName: e.target.value }) })
      ),
      h("p", { class: sync.lastError ? "error" : "muted" }, sync.lastError ? `Sync problem: ${sync.lastError}` : `Last synced ${ago(sync.lastSyncAt)}.`),
      others ? h("p", { class: "muted" }, "Other browsers: " + others) : null,
      h(
        "div",
        { class: "row" },
        h(
          "button",
          {
            class: "btn",
            onclick: async () => {
              message.textContent = "Syncing…";
              const error = await send("syncNow").catch((e) => e.message);
              message.textContent = error || "Done.";
              load();
            },
          },
          "Sync now"
        ),
        h("button", { class: "btn", onclick: () => send("logout").then(load) }, "Sign out"),
        message
      )
    );
    return;
  }

  const url = h("input", { type: "url", placeholder: "https://tabs.example.com", value: sync.serverUrl });
  const user = h("input", { type: "text", value: sync.username, autocomplete: "username" });
  const pass = h("input", { type: "password", autocomplete: "current-password" });
  const device = h("input", { type: "text", value: sync.deviceName, placeholder: "e.g. Work laptop" });
  const submit = async (e) => {
    e.preventDefault();
    message.className = "muted";
    message.textContent = "Signing in…";
    try {
      const error = await send("login", { serverUrl: url.value, username: user.value.trim(), password: pass.value, deviceName: device.value });
      if (error) throw new Error(error);
      load();
    } catch (err) {
      message.className = "error";
      message.textContent = err.message;
    }
  };
  box.replaceChildren(
    h(
      "form",
      { onsubmit: submit },
      h("label", { class: "field" }, "Server address", url),
      h("label", { class: "field" }, "Username", user),
      h("label", { class: "field" }, "Password", pass),
      h("label", { class: "field" }, "This browser's name", device),
      h("div", { class: "row" }, h("button", { class: "btn primary", type: "submit" }, "Sign in"), message)
    )
  );
}

// ---- engines ---------------------------------------------------------------

function pushEngines() {
  const clean = engines.filter((e) => e.name.trim() && e.url.includes("%s"));
  saveSettings({ engines: clean, defaultEngine });
}

function renderEngines() {
  const rows = engines.map((engine, i) => {
    const field = (name, placeholder) =>
      h("input", {
        type: "text",
        value: engine[name] || "",
        placeholder,
        spellcheck: false,
        oninput: (e) => {
          engine[name] = e.target.value;
          pushEngines();
        },
      });
    return h(
      "div",
      { class: "engine" },
      h("input", {
        type: "radio",
        name: "default-engine",
        title: "Use as fallback",
        checked: engine.id === defaultEngine,
        onchange: () => {
          defaultEngine = engine.id;
          pushEngines();
        },
      }),
      field("name", "Name"),
      field("keyword", "Keyword"),
      field("url", "https://example.com/search?q=%s"),
      h(
        "button",
        {
          class: "icon-btn",
          title: "Remove",
          onclick: () => {
            engines.splice(i, 1);
            pushEngines();
            renderEngines();
          },
        },
        "×"
      )
    );
  });
  $("engines").replaceChildren(
    h("div", { class: "engine head" }, h("span"), h("span", {}, "Name"), h("span", {}, "Keyword"), h("span", {}, "Address"), h("span")),
    ...rows
  );
}

// ---- everything else -------------------------------------------------------

function renderNamer() {
  const el = $("namer");
  if (state.namerError === "helper-missing") {
    el.replaceChildren(
      "Window names: the helper isn't installed, so windows aren't named after their workspace. Run ",
      h("code", {}, "sh install.sh"),
      " in the TabStead folder, then ",
      h("a", { href: "#", onclick: (e) => (e.preventDefault(), send("checkNamer").then(load)) }, "check again"),
      "."
    );
  } else if (state.namerError) {
    el.replaceChildren(h("span", { class: "error" }, "Window names: " + state.namerError));
  } else {
    el.replaceChildren(h("span", { class: "muted" }, "Windows are named after their workspace (macOS)."));
  }
}

async function load() {
  state = await send("state", {});
  const s = state.settings;
  engines = structuredClone(s.engines || []);
  defaultEngine = s.defaultEngine;
  $("suspend-minutes").value = s.suspendMinutes;
  $("suspend-pinned").checked = !!s.suspendPinned;
  $("keep-alive").checked = !!s.keepAlive;
  $("never-suspend").value = (s.neverSuspend || []).join(", ");
  renderSync();
  renderEngines();
  renderNamer();
  const commands = await chrome.commands.getAll();
  const palette = commands.find((c) => c.name === "open-palette");
  $("shortcut-current").textContent = palette?.shortcut ? `Open/Find is ${palette.shortcut}` : "Open/Find has no shortcut yet";
}

$("suspend-minutes").addEventListener("input", (e) => saveSettings({ suspendMinutes: Math.max(0, Number(e.target.value) || 0) }));
$("suspend-pinned").addEventListener("change", (e) => saveSettings({ suspendPinned: e.target.checked }));
$("keep-alive").addEventListener("change", (e) => saveSettings({ keepAlive: e.target.checked }));
$("never-suspend").addEventListener("input", (e) =>
  saveSettings({
    neverSuspend: e.target.value
      .split(/[\s,]+/)
      .map((x) => x.trim().toLowerCase().replace(/^https?:\/\//, "").replace(/\/.*$/, ""))
      .filter(Boolean),
  })
);
$("suspend-now").addEventListener("click", async () => {
  const count = await send("suspendOthers");
  $("suspend-result").textContent = `Suspended ${count} tab${count === 1 ? "" : "s"}.`;
});
$("add-engine").addEventListener("click", () => {
  engines.push({ id: "e_" + Math.random().toString(36).slice(2, 10), name: "", keyword: "", url: "" });
  renderEngines();
});
$("shortcuts").addEventListener("click", () => chrome.tabs.create({ url: "chrome://extensions/shortcuts" }));
$("export").addEventListener("click", async () => {
  const data = await send("exportData");
  const link = h("a", { href: URL.createObjectURL(new Blob([JSON.stringify(data, null, 2)], { type: "application/json" })), download: `tabstead-${data.exportedAt.slice(0, 10)}.json` });
  link.click();
});

const plural = (n, word) => `${n} ${word}${n === 1 ? "" : "s"}`;
// Sleeping icons are set inside the page, which needs access to sites. The
// browser can withhold it ("on click" under the extension's site access).
const ALL_SITES = { origins: ["<all_urls>"] };
async function checkSiteAccess() {
  $("site-access").hidden = await chrome.permissions.contains(ALL_SITES);
}
$("site-access-allow").addEventListener("click", async () => {
  await chrome.permissions.request(ALL_SITES).catch(() => false);
  checkSiteAccess();
});
checkSiteAccess();

// ---- weather ---------------------------------------------------------------

const cityName = (p) => [p.name, p.region, p.country].filter((x, i, all) => x && all.indexOf(x) === i).join(", ");

async function renderWeather() {
  const { on, place, units } = await send("weatherSettings");
  $("weather-on").checked = on;
  $("weather-options").hidden = !on;
  $("weather-units").value = units;
  $("weather-result").className = "muted";
  $("weather-result").textContent = place ? `Showing the weather in ${cityName(place)}.` : "Choose your city to see its weather.";
}
$("weather-on").addEventListener("change", async (e) => {
  await send("setWeatherSettings", { patch: { on: e.target.checked } });
  await renderWeather();
  if (e.target.checked) $("weather-city").focus();
});
$("weather-units").addEventListener("change", (e) => send("setWeatherSettings", { patch: { units: e.target.value } }));
$("weather-form").addEventListener("submit", async (e) => {
  e.preventDefault();
  const result = $("weather-result");
  const name = $("weather-city").value.trim();
  if (!name) return;
  $("weather-found").replaceChildren();
  result.className = "muted";
  result.textContent = "Looking…";
  try {
    const found = await send("findCity", { name });
    result.textContent = found.length ? "Which one?" : `No city called “${name}” was found.`;
    $("weather-found").replaceChildren(
      ...found.map(({ units, ...place }) =>
        h(
          "button",
          {
            class: "btn",
            type: "button",
            onclick: async () => {
              await send("setWeatherSettings", { patch: { place, units } });
              $("weather-found").replaceChildren();
              $("weather-city").value = "";
              renderWeather();
            },
          },
          cityName(place)
        )
      )
    );
  } catch (err) {
    result.className = "error";
    result.textContent = err.message;
  }
});
renderWeather();

// ---- holidays --------------------------------------------------------------

// "" is by the calendar; the rest show one holiday (or a moment of one)
// whatever the date, until put back.
const HOLIDAY_SHOWS = [{ value: "", name: "Whatever today is", about: "" }, ...holidayChoices()];
$("holiday-show").replaceChildren(...HOLIDAY_SHOWS.map((c) => h("option", { value: c.value }, c.name)));

async function renderHolidays() {
  const { on, show } = await send("holidaySettings");
  $("holidays-on").checked = on;
  $("holiday-options").hidden = !on;
  const shown = HOLIDAY_SHOWS.find((c) => c.value === (show || "")) || HOLIDAY_SHOWS[0];
  $("holiday-show").value = shown.value;
  $("holiday-about").textContent = shown.about;
  $("holiday-about").hidden = !shown.about;
  $("holiday-note").textContent = !show
    ? "Each holiday shows on its own day."
    : show.includes("@")
      ? "Every new tab page jumps to that moment, sky and all, until you choose “Whatever today is”. Open ones change straight away."
      : "New tab pages show this instead of today, at the time it is now, until you choose “Whatever today is”. Open ones change straight away.";
}
async function showHoliday(value) {
  await send("setHolidaySettings", { patch: { show: value || null } });
  renderHolidays();
}
$("holidays-on").addEventListener("change", async (e) => {
  await send("setHolidaySettings", { patch: { on: e.target.checked } });
  renderHolidays();
});
$("holiday-show").addEventListener("change", (e) => showHoliday(e.target.value));
// ‹ and › go round all of them, "Whatever today is" included.
const stepHoliday = (by) => {
  const at = HOLIDAY_SHOWS.findIndex((c) => c.value === $("holiday-show").value);
  showHoliday(HOLIDAY_SHOWS[(at + by + HOLIDAY_SHOWS.length) % HOLIDAY_SHOWS.length].value);
};
$("holiday-back").addEventListener("click", () => stepHoliday(-1));
$("holiday-next").addEventListener("click", () => stepHoliday(1));
renderHolidays();

$("sleep-log").addEventListener("click", async () => {
  const log = await send("sleepLog");
  const { version } = chrome.runtime.getManifest();
  const access = await chrome.permissions.contains(ALL_SITES);
  const lines = log.map((x) => `${x.at.slice(11, 23)}  ${String(x.ms).padStart(5)} ms  ${x.path.padEnd(30)}  ${x.outcome}  (${x.host})`);
  const text = [`TabStead ${version}, site access ${access ? "allowed" : "NOT allowed"}, ${log.length} entries`, ...lines].join("\n");
  await navigator.clipboard.writeText(text);
  $("sleep-log-result").textContent = `Copied ${log.length} entries.`;
});

$("name-icons").addEventListener("click", async () => {
  const out = $("name-icons-result");
  try {
    const n = await send("nameIcons");
    out.textContent = n ? `Converted ${plural(n, "workspace")}.` : "Nothing to convert: no workspace without an icon has a name starting with an emoji.";
  } catch (err) {
    out.textContent = err.message;
  }
});

$("import-workona").addEventListener("click", () => $("import-file").click());
$("import-file").addEventListener("change", async (e) => {
  const [file] = e.target.files;
  e.target.value = "";
  if (!file) return;
  const out = $("import-result");
  out.textContent = "Importing…";
  try {
    const r = await send("importWorkona", { text: await file.text() });
    const added = r.workspaces + r.archived;
    out.textContent = added
      ? `Added ${plural(r.workspaces, "workspace")} and ${r.archived} archived, with ${plural(r.tabs, "tab")} and ${plural(r.links, "saved link")}.` +
        (r.skipped ? ` Skipped ${r.skipped} that already exist.` : "")
      : `Nothing to add: all ${plural(r.skipped, "workspace")} in the file already exist.`;
  } catch (err) {
    out.textContent = err.message;
  }
});

load();
