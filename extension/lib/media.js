// What a tab is playing ("So What" by Miles Davis), and pausing or playing it
// from Open/Find. Sites that tell the system's media controls what plays
// (Media Session) give the song; any page with a <video> or <audio> can be
// paused and played. Next and previous can't be done: only the browser's own
// media controls can press a site's buttons for those.

// Tabs that made a sound lately: { [tabId]: { at, ours } }. A tab that is
// paused isn't audible any more, so this is how it is still found. `ours`:
// TabStead paused it, and it is kept until it plays again or is closed.
const KEY = "heard";
const LATELY = 30 * 60 * 1000;
const WAIT = 500; // ms a page gets to answer, so a stuck one can't hold the list up

let writes = Promise.resolve();
const update = (fn) =>
  (writes = writes
    .then(async () => {
      const heard = (await chrome.storage.session.get(KEY))[KEY] || {};
      fn(heard);
      for (const [id, h] of Object.entries(heard)) if (!h.ours && Date.now() - h.at > LATELY) delete heard[id];
      await chrome.storage.session.set({ [KEY]: heard });
    })
    .catch(console.error));

export function soundChanged(tabId, info) {
  if (!("audible" in info)) return;
  update((heard) => {
    heard[tabId] = { at: Date.now(), ours: info.audible ? false : !!heard[tabId]?.ours };
  });
}

export const tabGone = (tabId) => update((heard) => void delete heard[tabId]);

// Runs in each frame of the page.
function read() {
  const els = [...document.querySelectorAll("video, audio")];
  const meta = navigator.mediaSession?.metadata;
  return {
    title: meta?.title || "",
    artist: meta?.artist || "",
    session: navigator.mediaSession?.playbackState || "none",
    playing: els.some((e) => !e.paused && !e.ended),
    paused: els.some((e) => e.paused && !e.ended && (e.currentTime > 0 || e.dataset.tabsteadPaused)),
  };
}

function pause() {
  let n = 0;
  for (const e of document.querySelectorAll("video, audio")) {
    if (e.paused || e.ended) continue;
    e.pause();
    e.dataset.tabsteadPaused = "1";
    n++;
  }
  return n;
}

// What TabStead paused plays again; otherwise the one that played last.
async function play() {
  const els = [...document.querySelectorAll("video, audio")];
  let mine = els.filter((e) => e.dataset.tabsteadPaused && e.paused);
  if (!mine.length) mine = els.filter((e) => e.paused && !e.ended && e.currentTime > 0).sort((a, b) => b.currentTime - a.currentTime).slice(0, 1);
  let n = 0;
  for (const e of mine) {
    delete e.dataset.tabsteadPaused;
    try {
      await e.play();
      n++;
    } catch {}
  }
  return n;
}

const inTab = (tabId, func) =>
  Promise.race([
    chrome.scripting.executeScript({ target: { tabId, allFrames: true }, func }).then((frames) => frames.map((f) => f.result).filter(Boolean)),
    new Promise((resolve) => setTimeout(() => resolve([]), WAIT)),
  ]).catch(() => []);

// The frames of one tab as one answer, or null if nothing in it plays or waits.
export function combine(frames) {
  const song = frames.find((f) => f.title) || {};
  const state = frames.some((f) => f.playing || f.session === "playing")
    ? "playing"
    : frames.some((f) => f.paused || f.session === "paused")
    ? "paused"
    : "";
  if (!state) return null;
  return { title: song.title || "", artist: song.artist || "", state };
}

// { [tabId]: { title, artist, state: "playing" | "paused" } } for tabs that
// play now or did lately.
export async function nowPlaying() {
  const heard = (await chrome.storage.session.get(KEY))[KEY] || {};
  const loud = await chrome.tabs.query({ audible: true }).catch(() => []);
  const ids = new Set([...loud.map((t) => t.id), ...Object.entries(heard).filter(([, h]) => h.ours || Date.now() - h.at <= LATELY).map(([id]) => Number(id))]);
  const out = {};
  await Promise.all(
    [...ids].map(async (tabId) => {
      const found = combine(await inTab(tabId, read));
      if (found) out[tabId] = found;
    })
  );
  return out;
}

// Pause (or, with `play`, start again) what plays in a tab.
export async function setPlaying(tabId, on) {
  const n = (await inTab(tabId, on ? play : pause)).reduce((a, b) => a + b, 0);
  if (!n) throw new Error(on ? "Couldn't start it again from here. Try the tab itself." : "Couldn't pause this page from here. Try the tab itself.");
  if (!on) update((heard) => void (heard[tabId] = { at: Date.now(), ours: true }));
  return n;
}
