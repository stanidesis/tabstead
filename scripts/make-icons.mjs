// Draws the extension icons (a rounded square with three "tab" bars). Run: node scripts/make-icons.mjs
import zlib from "node:zlib";
import fs from "node:fs";

const crcTable = Array.from({ length: 256 }, (_, n) => {
  let c = n;
  for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
  return c >>> 0;
});
const crc = (buf) => {
  let c = 0xffffffff;
  for (const b of buf) c = crcTable[(c ^ b) & 0xff] ^ (c >>> 8);
  return (c ^ 0xffffffff) >>> 0;
};
const chunk = (type, data) => {
  const len = Buffer.alloc(4);
  len.writeUInt32BE(data.length);
  const body = Buffer.concat([Buffer.from(type), data]);
  const sum = Buffer.alloc(4);
  sum.writeUInt32BE(crc(body));
  return Buffer.concat([len, body, sum]);
};

function inRounded(x, y, x0, y0, x1, y1, r) {
  if (x < x0 || x > x1 || y < y0 || y > y1) return false;
  const cx = Math.min(Math.max(x, x0 + r), x1 - r);
  const cy = Math.min(Math.max(y, y0 + r), y1 - r);
  return (x - cx) ** 2 + (y - cy) ** 2 <= r * r;
}

function draw(size) {
  const ss = 4; // supersampling
  const raw = Buffer.alloc(size * (size * 4 + 1));
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      let bg = 0;
      let fg = 0;
      for (let sy = 0; sy < ss; sy++) {
        for (let sx = 0; sx < ss; sx++) {
          const u = (x + (sx + 0.5) / ss) / size;
          const v = (y + (sy + 0.5) / ss) / size;
          if (inRounded(u, v, 0.04, 0.04, 0.96, 0.96, 0.22)) bg++;
          if (
            inRounded(u, v, 0.22, 0.24, 0.78, 0.36, 0.05) ||
            inRounded(u, v, 0.22, 0.44, 0.78, 0.56, 0.05) ||
            inRounded(u, v, 0.22, 0.64, 0.56, 0.76, 0.05)
          )
            fg++;
        }
      }
      const a = bg / (ss * ss);
      const f = fg / (ss * ss);
      const mix = (base, top) => Math.round(base * (1 - f) + top * f);
      const o = y * (size * 4 + 1) + 1 + x * 4;
      raw[o] = mix(0x1f, 0xff);
      raw[o + 1] = mix(0x7a, 0xff);
      raw[o + 2] = mix(0x5a, 0xff);
      raw[o + 3] = Math.round(a * 255);
    }
  }
  const head = Buffer.alloc(13);
  head.writeUInt32BE(size, 0);
  head.writeUInt32BE(size, 4);
  head.set([8, 6, 0, 0, 0], 8);
  return Buffer.concat([
    Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]),
    chunk("IHDR", head),
    chunk("IDAT", zlib.deflateSync(raw)),
    chunk("IEND", Buffer.alloc(0)),
  ]);
}

for (const size of [16, 32, 48, 128]) fs.writeFileSync(new URL(`../extension/icons/${size}.png`, import.meta.url), draw(size));
