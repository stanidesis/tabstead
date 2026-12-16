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
