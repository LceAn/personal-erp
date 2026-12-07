// 零依赖生成 PWA PNG 图标：主色圆角背景 + 点阵 "P" 字标。
// 运行：node scripts/generate-icons.mjs
import { deflateSync } from "node:zlib";
import { writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const WEB_ROOT = join(dirname(fileURLToPath(import.meta.url)), "..", "Web");

const CRC_TABLE = Array.from({ length: 256 }, (_, n) => {
  let c = n;
  for (let k = 0; k < 8; k += 1) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
  return c >>> 0;
});

function crc32(buffer) {
  let crc = 0xffffffff;
  for (const byte of buffer) crc = CRC_TABLE[(crc ^ byte) & 0xff] ^ (crc >>> 8);
  return (crc ^ 0xffffffff) >>> 0;
}

function chunk(type, data) {
  const length = Buffer.alloc(4);
  length.writeUInt32BE(data.length);
  const body = Buffer.concat([Buffer.from(type, "ascii"), data]);
  const crc = Buffer.alloc(4);
  crc.writeUInt32BE(crc32(body));
  return Buffer.concat([length, body, crc]);
}

// 5x7 点阵 "P"
const GLYPH_P = ["11110", "10001", "10001", "11110", "10000", "10000", "10000"];

function renderIcon(size) {
  const radius = size * 0.22;
  const scale = Math.floor(size * 0.52 / 7);
  const glyphW = 5 * scale;
  const glyphH = 7 * scale;
  const originX = Math.floor((size - glyphW) / 2);
  const originY = Math.floor((size - glyphH) / 2);
  const rows = [];
  for (let y = 0; y < size; y += 1) {
    const row = Buffer.alloc(1 + size * 4);
    for (let x = 0; x < size; x += 1) {
      const dx = Math.min(x, size - 1 - x);
      const dy = Math.min(y, size - 1 - y);
      const insideCorner = dx >= radius || dy >= radius || dx * dx + dy * dy <= radius * radius;
      let r = 0, g = 0, b = 0, a = 0;
      if (insideCorner) {
        const inGlyph = x >= originX && x < originX + glyphW && y >= originY && y < originY + glyphH
          && GLYPH_P[Math.floor((y - originY) / scale)][Math.floor((x - originX) / scale)] === "1";
        if (inGlyph) { r = 255; g = 255; b = 255; }
        else { r = 0x28; g = 0x69; b = 0xe6; }
        a = 255;
      }
      const offset = 1 + x * 4;
      row[offset] = r; row[offset + 1] = g; row[offset + 2] = b; row[offset + 3] = a;
    }
    rows.push(row);
  }
  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(size, 0);
  ihdr.writeUInt32BE(size, 4);
  ihdr[8] = 8; ihdr[9] = 6; // 8-bit RGBA
  return Buffer.concat([
    Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]),
    chunk("IHDR", ihdr),
    chunk("IDAT", deflateSync(Buffer.concat(rows), { level: 9 })),
    chunk("IEND", Buffer.alloc(0)),
  ]);
}

for (const size of [192, 512]) {
  const target = join(WEB_ROOT, `icon-${size}.png`);
  writeFileSync(target, renderIcon(size));
  console.log(`written ${target}`);
}
