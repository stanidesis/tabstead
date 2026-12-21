// Ranking for the Open/Find window. Pure, so it runs under node for tests.

function tokenScore(token, text) {
  const i = text.indexOf(token);
  if (i === 0) return 100;
  if (i > 0) return /[\s\-_/.:([]/.test(text[i - 1]) ? 80 : 60;
  // A word has to appear whole. Letters merely in order ("save" in
  // "profeSsionAl deVElopment") are not a match: that only confuses.
  return 0;
}

// 0 = no match. Every word of the query has to match somewhere.
export function score(query, text) {
  const q = query.trim().toLowerCase();
  const t = (text || "").toLowerCase();
  if (!q || !t) return 0;
  let total = 0;
  const tokens = q.split(/\s+/);
  for (const token of tokens) {
    const s = tokenScore(token, t);
    if (!s) return 0;
    total += s;
  }
  let result = total / tokens.length;
  if (t.startsWith(q)) result += 20;
  return result - Math.min(t.length, 80) * 0.05; // prefer shorter texts on ties
}

// An address as you would type it: no scheme, no "www.".
export const bareUrl = (url) => (url || "").replace(/^[a-z][a-z0-9+.-]*:\/\//i, "").replace(/^www\./i, "");

const fieldsOf = (item) => [
  [item.title, 1],
  ...(item.also || []).map((name) => [name, 1]), // other names it goes by
  // What a command says about itself names your tab or workspace: typing that
  // name is not asking for the command.
  [item.kind === "task" ? "" : item.subtitle, 0.55],
  [bareUrl(item.url), 0.6],
  // "playing" finds what makes a sound (a tab, or a workspace one of whose tabs does).
  [item.playing ? (item.muted ? "playing muted" : "playing") : item.paused ? "paused" : "", 0.5],
  // The song a tab plays, and who by (its workspace shows it, but the tab is what you're after).
  [item.song && !item.archived && item.kind !== "workspace" ? [item.song.title, item.song.artist].filter(Boolean).join(" · ") : "", 0.6],
];

// Matches on the title, on where the item lives, or on its address. The words
// of a query may be spread over them ("acme pulls": one in the address, one
// in the title), which counts for a little less than all in one place.
export function scoreItem(query, item) {
  const fields = fieldsOf(item);
  let s = Math.max(...fields.map(([text, weight]) => score(query, text) * weight));
  if (!s) {
    const tokens = query.trim().toLowerCase().split(/\s+/).filter(Boolean);
    if (tokens.length < 2) return 0;
    let total = 0;
    for (const token of tokens) {
      const best = Math.max(...fields.map(([text, weight]) => tokenScore(token, (text || "").toLowerCase()) * weight));
      if (!best) return 0;
      total += best;
    }
    s = (total / tokens.length) * 0.85;
  }
  return s + (item.boost || 0);
}

// What is said about a page (`item.about`) is longer and looser than a name.
// So all the words have to be in there, each at the start of a word, and it
// counts only for what isn't found any other way, below everything that is.
const startsIn = (token, text) => {
  for (let i = text.indexOf(token); i >= 0; i = text.indexOf(token, i + 1)) {
    if (i === 0 || !/[\p{L}\p{N}]/u.test(text[i - 1])) return i;
  }
  return -1;
};
const words = (query) => query.trim().toLowerCase().split(/\s+/).filter(Boolean);

export function inAbout(query, about) {
  const text = (about || "").toLowerCase();
  const tokens = words(query);
  return !!text && tokens.length > 0 && tokens.every((token) => startsIn(token, text) >= 0);
}

function aboutScore(query, item) {
  if (!inAbout(query, item.about)) return 0;
  const together = startsIn(query.trim().toLowerCase().replace(/\s+/g, " "), item.about.toLowerCase()) >= 0;
  return (together ? 14 : 8) + (item.boost || 0) / 5;
}

// True when only what is said about it matches.
export const onlyByAbout = (query, item) => !scoreItem(query, item) && inAbout(query, item.about);

// The part of a description to show: from its start, or if the words you
// typed come late in it, from a little before the first of them.
export function snippet(query, about) {
  const text = about || "";
  const at = words(query).map((token) => startsIn(token, text.toLowerCase())).filter((i) => i >= 0);
  const first = at.length ? Math.min(...at) : 0;
  if (first < 50) return text;
  const from = text.indexOf(" ", first - 25) + 1;
  return "…" + text.slice(from > 0 && from <= first ? from : first);
}

// True when what was typed is the item's whole name (or one of its other
// names). Such an item goes above everything else, whatever its kind.
export function isExact(query, item) {
  const q = query.trim().toLowerCase();
  return !!q && [item.title, ...(item.also || [])].some((name) => (name || "").trim().toLowerCase() === q);
}

// True when an item was found by its address and its title doesn't show why.
export function foundByUrl(query, item) {
  if (!item.url) return false;
  const tokens = query.trim().toLowerCase().split(/\s+/).filter(Boolean);
  const title = (item.title || "").toLowerCase();
  const url = bareUrl(item.url).toLowerCase();
  return tokens.some((token) => !tokenScore(token, title) && tokenScore(token, url) > 0);
}

export function rank(query, items, limit = 40) {
  return items
    .map((item, i) => ({ item, s: scoreItem(query, item) || aboutScore(query, item), i }))
    .filter((x) => x.s > 0)
    .sort((a, b) => b.s - a.s || a.i - b.i)
    .slice(0, limit)
    .map((x) => x.item);
}

// Engines whose name or keyword starts with what was typed ("eBa" → eBay).
export function matchEngines(query, engines) {
  const q = query.trim().toLowerCase();
  if (!q || /\s/.test(q)) return [];
  return engines
    .map((engine) => {
      const name = engine.name.toLowerCase();
      const keyword = (engine.keyword || "").toLowerCase();
      let s = 0;
      if (keyword && keyword === q) s = 3;
      else if (q.length >= 2 && name.startsWith(q)) s = 2;
      else if (q.length >= 2 && name.split(/\s+/).some((w) => w.startsWith(q))) s = 1;
      return { engine, s };
    })
    .filter((x) => x.s > 0)
    .sort((a, b) => b.s - a.s || a.engine.name.length - b.engine.name.length)
    .map((x) => x.engine);
}

// "eb vintage lamp" → { engine: eBay, query: "vintage lamp" }
export function keywordQuery(query, engines) {
  const m = query.match(/^(\S+)\s+(.+)$/);
  if (!m) return null;
  const engine = engines.find((e) => e.keyword && e.keyword.toLowerCase() === m[1].toLowerCase());
  return engine ? { engine, query: m[2] } : null;
}

export function engineUrl(engine, query) {
  return engine.url.replace("%s", encodeURIComponent(query.trim()));
}

// If the text is something you'd type in an address bar, return the URL.
export function asUrl(text) {
  const t = text.trim();
  if (!t || /\s/.test(t)) return null;
  if (/^(https?|file):\/\/\S+$/i.test(t)) return t;
  if (/^localhost(:\d+)?(\/.*)?$/i.test(t)) return "http://" + t;
  if (/^(\d{1,3}\.){3}\d{1,3}(:\d+)?(\/.*)?$/.test(t)) return "http://" + t;
  if (/^[a-z0-9-]+(\.[a-z0-9-]+)*\.[a-z]{2,}(:\d+)?([/?#].*)?$/i.test(t)) return "https://" + t;
  return null;
}
