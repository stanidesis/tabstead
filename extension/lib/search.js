// Ranking for the Open/Find window. Pure, so it runs under node for tests.

function tokenScore(token, text) {
  const i = text.indexOf(token);
  if (i === 0) return 100;
  if (i > 0) return /[\s\-_/.:([]/.test(text[i - 1]) ? 80 : 60;
  if (token.length < 3) return 0;
  // Loose match: the letters appear in order ("gdoc" ~ "google docs").
  let from = 0;
  let last = -1;
  let first = -1;
  let gaps = 0;
  for (const ch of token) {
    const j = text.indexOf(ch, from);
    if (j < 0) return 0;
    if (last >= 0) gaps += j - last - 1;
    else first = j;
    last = j;
    from = j + 1;
  }
  if (gaps > token.length * 2) return 0;
  return Math.max(1, 40 - gaps * 2 - first);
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
  [item.subtitle, 0.55],
  [bareUrl(item.url), 0.6],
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
    .map((item, i) => ({ item, s: scoreItem(query, item), i }))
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
