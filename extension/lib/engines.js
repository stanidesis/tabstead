// Search engines offered in the Open/Find window. `%s` is replaced by the query.
// Editable (and synced) from the options page.
export const DEFAULT_ENGINES = [
  { id: "google", name: "Google", keyword: "g", url: "https://www.google.com/search?q=%s" },
  { id: "duckduckgo", name: "DuckDuckGo", keyword: "ddg", url: "https://duckduckgo.com/?q=%s" },
  { id: "brave", name: "Brave Search", keyword: "br", url: "https://search.brave.com/search?q=%s" },
  { id: "ebay", name: "eBay", keyword: "eb", url: "https://www.ebay.com/sch/i.html?_nkw=%s" },
  { id: "amazon", name: "Amazon", keyword: "az", url: "https://www.amazon.com/s?k=%s" },
  { id: "youtube", name: "YouTube", keyword: "yt", url: "https://www.youtube.com/results?search_query=%s" },
  { id: "wikipedia", name: "Wikipedia", keyword: "w", url: "https://en.wikipedia.org/w/index.php?search=%s" },
  { id: "github", name: "GitHub", keyword: "gh", url: "https://github.com/search?q=%s" },
  { id: "maps", name: "Google Maps", keyword: "maps", url: "https://www.google.com/maps/search/%s" },
  { id: "reddit", name: "Reddit", keyword: "r", url: "https://www.reddit.com/search/?q=%s" },
  { id: "npm", name: "npm", keyword: "npm", url: "https://www.npmjs.com/search?q=%s" },
  { id: "mdn", name: "MDN", keyword: "mdn", url: "https://developer.mozilla.org/en-US/search?q=%s" },
];

export const DEFAULT_SETTINGS = {
  engines: DEFAULT_ENGINES,
  defaultEngine: "google",
  suspendMinutes: 30, // 0 = never suspend automatically
  suspendPinned: false,
  neverSuspend: [], // hostnames
  keepAlive: true, // keep tabs of closed workspaces running in a minimized window (parking.js)
};

// ---- a new engine from the address of a search ----------------------------
//
// Paste the address of a search you did ("…/sch/i.html?_nkw=vintage+lamp&_sacat=0")
// and the query's place in it becomes %s, the rest dropped. engineChoices
// lists the places it may be, likeliest first; readPage and readOpenSearch
// find the site's name in its page; suggestKeyword offers a shortcut.

const QUERY_NAMES = new Set(["q", "query", "search", "search_query", "searchterm", "search_term", "searchtext", "k", "p", "_nkw", "term", "terms", "keyword", "keywords", "kw", "text", "s", "wd", "qt", "find", "st", "ss", "sq", "qs", "w", "words", "field-keywords", "string"]);
const SEARCHY = /^(search|s|q|query|find|results|lookup|tag|tags|k)$/i;

// How much a value looks like something typed into a search box.
function wordy(value) {
  if (!value) return -9;
  if (/^\d+$/.test(value) || /^(true|false|on|off|yes|no|null)$/i.test(value) || /^[0-9a-f-]{16,}$/i.test(value)) return -4;
  return (/\p{L}/u.test(value) ? 1 : 0) + (/\s/.test(value) ? 3 : 0);
}

const decode = (text) => {
  try {
    return decodeURIComponent(text.replace(/\+/g, " "));
  } catch {
    return text;
  }
};

// [{ url, query, kept, sure }]: `url` with %s, `query` what was searched for,
// `kept` whether the other parameters stay, `sure` if it plainly is a search
// (a parameter called q, words with spaces). [] if it isn't an address.
export function engineChoices(text) {
  let raw = (text || "").trim().replace(/\{searchTerms\}/g, "%s");
  if (!raw || /\s/.test(raw)) return [];
  if (!/^[a-z][a-z0-9+.-]*:/i.test(raw)) raw = "https://" + raw;
  let url;
  try {
    url = new URL(raw);
  } catch {
    return [];
  }
  if (!/^https?:$/.test(url.protocol) || !(url.hostname.includes(".") || url.hostname === "localhost")) return [];
  if (raw.includes("%s")) return [{ url: raw, query: "", kept: true, sure: true }];

  const found = [];
  const params = [...url.searchParams];
  const pair = (k, v) => `${encodeURIComponent(k)}=${v}`;
  params.forEach(([key, value], i) => {
    const named = QUERY_NAMES.has(key.toLowerCase()) ? 4 : /search|query|keyword|term/i.test(key) ? 3 : 0;
    if (wordy(value) < 0 || (!named && wordy(value) < 1)) return;
    const keep = params.map(([k, v], j) => pair(k, j === i ? "%s" : encodeURIComponent(v))).join("&");
    found.push({ score: wordy(value) + named, url: `${url.origin}${url.pathname}?${pair(key, "%s")}`, query: value, kept: false, keep: params.length > 1 ? `${url.origin}${url.pathname}?${keep}` : "" });
  });
  const segs = url.pathname.split("/");
  segs.forEach((seg, i) => {
    const value = decode(seg);
    if (!seg || SEARCHY.test(seg) || /\.\w{2,5}$/.test(seg) || wordy(value) < 1) return;
    const after = segs.slice(0, i).some((s) => SEARCHY.test(s)) ? 2 : 0;
    found.push({ score: wordy(value) + after + (i === segs.length - 1 ? 1 : 0) - 1, url: url.origin + segs.slice(0, i).join("/") + "/%s", query: value, kept: false });
  });
  found.sort((a, b) => b.score - a.score);
  const seen = new Set();
  // Only the ones that could well be it, beside the likeliest.
  const out = found.filter((c) => c.score >= found[0].score - 3 && !seen.has(c.url) && seen.add(c.url)).slice(0, 4);
  // The likeliest place again, with the rest of the address as it was: for
  // a search that needs them (pictures only, a department of a shop).
  if (out[0]?.keep) out.push({ ...out[0], url: out[0].keep, kept: true });
  return out.map(({ url, query, kept, score }) => ({ url, query, kept, sure: score >= 4 }));
}

const ENTITIES = { amp: "&", lt: "<", gt: ">", quot: '"', apos: "'", nbsp: " " };
const unescape = (text) =>
  text.replace(/&(#x[0-9a-f]+|#\d+|\w+);/gi, (m, e) => (e[0] === "#" ? String.fromCodePoint(e[1].toLowerCase() === "x" ? parseInt(e.slice(2), 16) : Number(e.slice(1))) : ENTITIES[e.toLowerCase()] ?? m));

function attrs(tag) {
  const out = {};
  for (const m of tag.matchAll(/([\w:-]+)\s*=\s*(?:"([^"]*)"|'([^']*)'|([^\s>]+))/g)) out[m[1].toLowerCase()] = unescape(m[2] ?? m[3] ?? m[4]);
  return out;
}

// "www.ebay.co.uk" → "ebay"
export function siteLabel(host) {
  const labels = host.replace(/^www\d?\./, "").split(".");
  if (labels.length < 2) return labels[0];
  const i = labels.length >= 3 && labels.at(-1).length === 2 && labels.at(-2).length <= 3 ? labels.length - 3 : labels.length - 2;
  return labels[i];
}
export const hostName = (host) => {
  const label = siteLabel(host);
  return label.charAt(0).toUpperCase() + label.slice(1);
};

// The site's name, from a page of it, and where its OpenSearch description is.
// `query`: what the page is a search for, which some pages put where their
// name would be.
export function readPage(html, pageUrl, query = "") {
  const host = new URL(pageUrl).hostname;
  const metas = [...html.matchAll(/<meta\b[^>]*>/gi)].map((m) => attrs(m[0]));
  const meta = (key) => metas.find((m) => (m.property || m.name || "").toLowerCase() === key)?.content?.trim();
  const link = [...html.matchAll(/<link\b[^>]*>/gi)].map((m) => attrs(m[0])).find((l) => /opensearchdescription/i.test(l.type || "") && l.href);
  let openSearch = null;
  try {
    if (link) openSearch = new URL(link.href, pageUrl).href;
  } catch {}
  const notQuery = (n) => n && n.toLowerCase() !== query.trim().toLowerCase();
  let name = [meta("og:site_name"), meta("application-name"), meta("apple-mobile-web-app-title"), link?.title?.trim()].find(notQuery);
  let title = unescape(html.match(/<title[^>]*>([\s\S]*?)<\/title>/i)?.[1] || "").replace(/\s+/g, " ").trim();
  // What a site shows a robot instead of itself says nothing about it.
  if (/just a moment|attention required|access denied|forbidden|captcha|are you a (robot|human)|verify you are|security check|^\d{3}\b/i.test(title)) title = "";
  if (!name && title) {
    const flat = (s) => s.toLowerCase().replace(/[^\p{L}\p{N}]/gu, "");
    const label = flat(siteLabel(host));
    const like = (p) => flat(p) && (flat(p).includes(label) || label.includes(flat(p)));
    const parts = title.split(/\s+[|\-–—·•:]\s+|:\s+|\s+(?:at|on)\s+/).map((p) => p.trim()).filter(Boolean);
    // The part that is the site's own name, or the word ("lamp at DuckDuckGo").
    name = parts.find(like) || (parts.length > 1 ? parts.filter(notQuery).at(-1) : title);
  }
  // A bare address, or a whole sentence, is no name.
  if (!name || name.length > 40 || /^[\w-]+(\.[\w-]+)+$/.test(name)) name = "";
  return { name: name || hostName(host), openSearch };
}

// From an OpenSearch description: { name, url } (url with %s), either may be "".
export function readOpenSearch(xml) {
  const name = unescape(xml.match(/<ShortName[^>]*>([\s\S]*?)<\/ShortName>/i)?.[1] || "").trim();
  const tag = [...xml.matchAll(/<Url\b[^>]*>/gi)].map((m) => attrs(m[0])).find((u) => /text\/html/i.test(u.type || "") && u.template?.includes("{searchTerms}"));
  // Optional parts ({lang?}) go; one it can't do without makes it unusable.
  const template = (tag?.template || "").replace(/[?&][\w-]+=\{[\w:]+\?\}/g, "");
  if (!template || /\{(?!searchTerms\})[^}]*\}/.test(template)) return { name, url: "" };
  // Only the query, as for an address pasted.
  try {
    const url = new URL(template.replace("{searchTerms}", "%s"));
    const key = [...url.searchParams].find(([, v]) => v === "%s")?.[0];
    return { name, url: key ? `${url.origin}${url.pathname}?${encodeURIComponent(key)}=%s` : url.href.replace(/%25s/g, "%s") };
  } catch {
    return { name, url: "" };
  }
}

// A short keyword nobody uses yet: "YouTube" → "yt", "Brave Search" → "bs".
export function suggestKeyword(name, taken = []) {
  const words = name
    .replace(/(\p{Ll})(\p{Lu})/gu, "$1 $2")
    .normalize("NFKD")
    .toLowerCase()
    .replace(/[^a-z0-9\s]/g, "")
    .split(/\s+/)
    .filter(Boolean);
  const flat = words.join("") || "se";
  const used = new Set(taken.filter(Boolean).map((k) => k.toLowerCase()));
  const tries = [words.length > 1 ? words.map((w) => w[0]).join("") : "", flat.slice(0, 2), flat.slice(0, 3), flat.slice(0, 4), flat];
  const free = tries.find((t) => t.length >= 2 && !used.has(t));
  if (free) return free;
  for (let n = 2; ; n++) if (!used.has(flat.slice(0, 2) + n)) return flat.slice(0, 2) + n;
}
