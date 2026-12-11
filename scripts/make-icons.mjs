// Renders scripts/icon.svg into the extension's PNG icons. Run: node scripts/make-icons.mjs
import fs from "node:fs";
import { chromium } from "playwright";

const svg = fs.readFileSync(new URL("./icon.svg", import.meta.url), "utf8");
const browser = await chromium.launch();
const page = await browser.newPage({ deviceScaleFactor: 1 });
for (const size of [16, 32, 48, 128]) {
  await page.setViewportSize({ width: size, height: size });
  await page.setContent(
    `<body style="margin:0">${svg.replace("<svg", `<svg width="${size}" height="${size}" style="display:block"`)}</body>`
  );
  await page.screenshot({
    path: new URL(`../extension/icons/${size}.png`, import.meta.url).pathname,
    omitBackground: true,
  });
}
await browser.close();
