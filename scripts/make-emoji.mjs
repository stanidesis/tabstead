// Writes extension/ui/emoji-names.js: what each emoji is called, for searching
// icons. Run: node scripts/make-emoji.mjs   (downloads emojibase-data, MIT)
import fs from "node:fs";
import path from "node:path";

const VERSION = "16.0.3";
const NEWEST = 15.1; // emoji newer than this are missing from many systems' fonts
const list = await (await fetch(`https://cdn.jsdelivr.net/npm/emojibase-data@${VERSION}/en/data.json`)).json();
const lines = list
  .filter((e) => e.group !== undefined && e.group !== 2 && e.version <= NEWEST) // 2: skin tones and hair on their own
  .sort((a, b) => a.order - b.order)
  .map((e) => [e.emoji, e.label, (e.tags || []).filter((t) => t !== e.label).join(",")].join("|"));
const text = `// Made by scripts/make-emoji.mjs; don't edit. One emoji a line: emoji|name|other words for it.
// From emojibase-data ${VERSION}, (c) 2017-2019 Miles Johnson, MIT licence, which builds on
// Unicode CLDR, (c) Unicode, Inc., Unicode licence.
export default ${"`"}${lines.join("\n")}${"`"};
`;
fs.writeFileSync(path.resolve(import.meta.dirname, "../extension/ui/emoji-names.js"), text);
console.log(`${lines.length} emoji, ${Math.round(Buffer.byteLength(text) / 1024)} kB`);
