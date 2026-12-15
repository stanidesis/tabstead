// Emoji offered as workspace icons. These are ordinary characters, drawn by
// the system's own emoji font. All others are found by name, or pasted.

import { asIcon } from "../lib/model.js";

const SETS = [
  ["Work", "💼📁📂🗂️📋📌📎✏️📝📊📈📉🗓️📅⏰📣💡🔍🔒🔑🧰🛠️⚙️🧪🔬🧮💻🖥️⌨️🖨️📱☎️✉️📧📦🏷️🧾💳💰💵🏦🏢🏭🎯🚀⚖️"],
  ["Home", "🏠🏡🏘️🛋️🛏️🚿🧹🧺🧼🪴🌱🔧🪛🧯🚗🚙🛻🚲🛒🧸👶🍼👨‍👩‍👧👪🐶🐱🐾🧑‍🍳🍳🍽️☕🍷🧁🎂🎁🕯️🗝️📮"],
  ["Learning", "📚📖📕📗📘📙📓📰🗞️🎓🏫✍️🧠💬🗣️🌍🌎🌏🗺️🧭🔭🧬⚗️📐📏🔢🔤🈴✡️✝️☪️🕉️☯️🕍⛪🕌"],
  ["Fun", "🎬🎥📺🎮🕹️🎲🧩♟️🎧🎵🎶🎸🎹🥁🎤🎨🖌️📷📸🎭🎪🎟️⚽🏀🏈⚾🎾🏐🏓⛳🏊🚴🏃🧘🏋️⛷️🏂🎣⛺🏕️🥾"],
  ["Travel", "✈️🛫🧳🗽🗼🏰🏝️🏖️⛰️🏔️🌋🏜️🌅🌄🌇🌉🚆🚄🚌🚕🚢⛵🚁🛸🏨🗿🎡🎢⛱️🧭"],
  ["Nature", "🌞🌙⭐🌟☁️🌧️⛈️❄️🔥💧🌊🌈🌸🌺🌻🌹🌷🌿🍀🍁🍂🌲🌳🌴🌵🍄🐑🐄🐂🐎🐖🐐🐓🦆🦉🦊🐻🐼🐨🦁🐯🐸🐢🐝🦋🐠🐬🐳"],
  ["Food", "🍎🍊🍋🍌🍉🍇🍓🫐🍑🥑🥕🌽🥦🧄🧅🍞🥐🧀🥚🥓🍔🍕🌭🌮🌯🍣🍜🍝🍲🥗🍿🍩🍪🍫🍦🍵🧃🍺🍸🥂"],
  ["Symbols", "❤️🧡💛💚💙💜🖤🤍🤎💔✨⚡💥💫🎉🎊✅❌❓❗⚠️🚫♻️🔔🔖🏁🚩🏳️‍🌈👀👋👍🙏💪🧑‍💻🤖👻💀👽🤡😀😎🤔😴🥳"],
];

const segmenter = new Intl.Segmenter(undefined, { granularity: "grapheme" });
export const EMOJI = SETS.map(([name, chars]) => ({ name, items: [...segmenter.segment(chars)].map((s) => s.segment) }));

// ---- finding one by name ---------------------------------------------------
// The names of all emoji are a big file that only matters once someone is
// choosing an icon, so it is read then. Until it is here nothing is found.

// Words people name workspaces with that Unicode doesn't list for any emoji.
const ALSO = {
  "🎨": "design,redesign,branding,brand,creative", "💻": "dev,development,engineering,programming,software", "🧑‍💻": "dev,developer,engineering,programming",
  "🧾": "tax,taxes,accounting,audit,expenses,invoice,invoices,billing", "💰": "finance,finances,budget,savings", "🗂️": "admin,organize,projects",
  "💼": "client,clients,career,consulting,business", "🤝": "client,clients,partners,sales,hiring", "📈": "marketing,growth,sales,investing,stocks,analytics", "📊": "analytics,metrics,dashboard,reporting",
  "🍳": "recipe,recipes,kitchen", "🧁": "baking,recipes", "🍞": "baking,recipes", "🔬": "research", "🔍": "audit,research,investigate", "🚀": "launch,startup,product,project",
  "🧰": "toolbox,utilities,projects", "🛠️": "projects,maintenance,infrastructure,repairs", "✈️": "trip,vacation,holiday", "🧳": "trip,vacation,holiday", "🏝️": "vacation,holiday",
  "🪴": "gardening", "🌱": "garden,gardening,growth", "🎓": "course,courses,studies,professional", "🧠": "ideas,learning,ai", "🤖": "ai,automation", "💡": "ideas,brainstorm,inspiration",
  "📥": "email,triage,todo", "✅": "todo,tasks,done", "🗓️": "planning,meetings,events", "🛒": "shopping,groceries", "🏋️": "fitness,health,workout", "🖥️": "homelab,server,servers", "📣": "marketing,campaign", "📚": "reading,courses,research", "🧸": "kids,parenting",
};

let names = []; // { emoji, name, words: of the name, tags }
let loading = null;
export function loadEmojiNames() {
  return (loading ||= import("./emoji-names.js").then((m) => {
    const offered = new Map(EMOJI.flatMap((set) => set.items.map((e) => [bare(e), e]))); // the same one, spelled the same
    const also = new Map(Object.entries(ALSO).map(([e, words]) => [bare(e), words]));
    names = m.default.split("\n").map((line) => {
      let [emoji, name, tags] = line.split("|");
      tags += "," + (also.get(bare(emoji)) || "");
      emoji = offered.get(bare(emoji)) || emoji;
      return { emoji, name, words: name.toLowerCase().split(/[^\p{L}\p{N}]+/u).filter(Boolean), tags: tags.toLowerCase().split(/[,\s]+/).filter(Boolean) };
    });
  }));
}

const bare = (emoji) => emoji.replace(/️/g, ""); // with or without "draw this as an emoji"
export const emojiName = (emoji) => names.find((e) => bare(e.emoji) === bare(emoji))?.name || "";

const OFFERED = new Set(EMOJI.flatMap((set) => set.items.map(bare)));

// Best first: every word typed has to start a word of the emoji's name or one
// of the other words for it. The name counts for more, and so do the emoji
// offered above, which were chosen for being good icons.
export function findEmoji(query, limit = 96) {
  const typed = query.trim().toLowerCase().split(/[^\p{L}\p{N}]+/u).filter(Boolean);
  if (!typed.length) return [];
  const found = [];
  for (const [i, e] of names.entries()) {
    let score = e.name.toLowerCase() === typed.join(" ") ? 4 : 0;
    for (const word of typed) {
      const s = e.words.includes(word) ? 6 : e.tags.includes(word) ? 4 : e.words.some((w) => w.startsWith(word)) ? 3 : e.tags.some((w) => w.startsWith(word)) ? 2 : 0;
      if (!s) {
        score = 0;
        break;
      }
      score += s / typed.length;
    }
    if (score) found.push({ emoji: e.emoji, i, score: score + (OFFERED.has(bare(e.emoji)) ? 1.5 : 0) });
  }
  return found.sort((a, b) => b.score - a.score || a.i - b.i).slice(0, limit).map((x) => x.emoji);
}

// A few that go with a workspace's name, going by its whole words.
const DULL = new Set("a an and at by for from in my new of old on or our the to up with work workspace tab tabs misc other stuff".split(" "));
export function suggestEmoji(title, limit = 8) {
  const out = [];
  const words = (title || "").toLowerCase().split(/[^\p{L}\p{N}]+/u).filter((w) => w.length > 2 && !DULL.has(w));
  const forms = words.map((w) => [w, w.replace(/s$/, ""), w.replace(/ing$/, ""), w.replace(/ing$/, "e")]);
  for (const form of forms) {
    const fits = names
      .map((e, i) => ({ emoji: e.emoji, i, score: (form.some((w) => e.words.includes(w)) ? 2 : form.some((w) => e.tags.includes(w)) ? 1 : 0) * (OFFERED.has(bare(e.emoji)) ? 2 : 1) }))
      .filter((x) => x.score)
      .sort((a, b) => b.score - a.score || a.i - b.i);
    out.push(...fits.slice(0, Math.max(3, Math.ceil(limit / words.length))).map((x) => x.emoji));
  }
  return [...new Set(out)].slice(0, limit);
}

// What a picker shows: [{ name, items }]. An emoji typed or pasted is itself
// the only choice; words search; with nothing typed there is a good selection.
export function emojiChoices(query, title) {
  const text = query.trim();
  const pasted = asIcon(text);
  if (pasted) return [{ name: "", items: [pasted] }];
  if (text) return [{ name: "", items: findEmoji(text) }];
  const fitting = suggestEmoji(title);
  return [...(fitting.length ? [{ name: `For “${title}”`, items: fitting }] : []), ...EMOJI];
}

// Which cell an arrow key leads to in a grid of cells, with headings anywhere
// in between: the next one along, or the nearest in the row above or below.
export function nextCell(cells, at, key) {
  if (key === "ArrowLeft") return Math.max(0, at - 1);
  if (key === "ArrowRight") return Math.min(cells.length - 1, at + 1);
  const down = key === "ArrowDown";
  const middle = (el) => el.offsetLeft + el.offsetWidth / 2;
  const from = cells[at];
  if (!from) return 0;
  let best = at;
  let row = null;
  for (let i = at; i >= 0 && i < cells.length; i += down ? 1 : -1) {
    const top = cells[i].offsetTop;
    if (top === from.offsetTop) continue;
    row ??= top;
    if (top !== row) break;
    if (best === at || Math.abs(middle(cells[i]) - middle(from)) < Math.abs(middle(cells[best]) - middle(from))) best = i;
  }
  return best;
}
