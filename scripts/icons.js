// Draws the app icons: three bars that get shorter, each ending in a slanted cut. Run: node scripts/icons.js
const zlib = require('zlib'), fs = require('fs');
const crc = (b) => { let c = ~0; for (const x of b) { c ^= x; for (let k = 0; k < 8; k++) c = (c >>> 1) ^ (0xedb88320 & -(c & 1)); } return ~c >>> 0; };
const chunk = (t, d) => { const b = Buffer.concat([Buffer.from(t), d]), o = Buffer.alloc(d.length + 12); o.writeUInt32BE(d.length); b.copy(o, 4); o.writeUInt32BE(crc(b), d.length + 8); return o; };
function draw(file, scale, cols, bg) {
  const n = 1024, S = 4, raw = Buffer.alloc((n * 4 + 1) * n), w = n * scale, x0 = (n - w) / 2, h = w * 0.19, gap = w * 0.11, y0 = (n - (3 * h + 2 * gap)) / 2, sl = h * 0.55;
  const hit = (x, y) => { for (let i = 0; i < 3; i++) { const t = y0 + i * (h + gap); if (y >= t && y < t + h) return x >= x0 && x < x0 + w * [1, 0.74, 0.48][i] - (sl * (y - t)) / h ? i : -1; } return -1; };
  for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) {
    let r = 0, g = 0, b = 0, a = 0;
    for (let s = 0; s < S * S; s++) { const i = hit(x + ((s % S) + 0.5) / S, y + (Math.floor(s / S) + 0.5) / S), c = i >= 0 ? cols[i] : bg; if (c) { r += c[0]; g += c[1]; b += c[2]; a++; } }
    const o = y * (n * 4 + 1) + 1 + x * 4;
    if (a) { raw[o] = r / a; raw[o + 1] = g / a; raw[o + 2] = b / a; raw[o + 3] = (a / (S * S)) * 255; }
  }
  const ih = Buffer.alloc(13); ih.writeUInt32BE(n); ih.writeUInt32BE(n, 4); ih[8] = 8; ih[9] = 6;
  fs.writeFileSync(file, Buffer.concat([Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]), chunk('IHDR', ih), chunk('IDAT', zlib.deflateSync(raw)), chunk('IEND', Buffer.alloc(0))]));
}
const C = [[255, 176, 46], [255, 122, 92], [248, 241, 231]], W = [[255, 255, 255], [255, 255, 255], [255, 255, 255]];
draw('assets/icon.png', 0.56, C, [21, 18, 15]); draw('assets/icon-front.png', 0.4, C); draw('assets/icon-mono.png', 0.4, W);
