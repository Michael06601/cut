// Copies an APK without its signature and can add one stored asset. Usage: node pack.js in.apk out.apk [asset]
// Emulator libraries are left out unless KEEP_X86=1.
const fs = require('fs'), path = require('path');
const [, , src, dst, asset] = process.argv;
const T = Array.from({ length: 256 }, (_, n) => { for (let k = 0; k < 8; k++) n = n & 1 ? 0xedb88320 ^ (n >>> 1) : n >>> 1; return n >>> 0; });
const b = fs.readFileSync(src);
let e = b.length - 22; while (b.readUInt32LE(e) !== 0x06054b50) e--;
const total = b.readUInt16LE(e + 10); let p = b.readUInt32LE(e + 16);
const out = fs.openSync(dst, 'w'), dir = []; let at = 0;
const put = (x) => { fs.writeSync(out, x); at += x.length; };
for (let i = 0; i < total; i++) {
  const nl = b.readUInt16LE(p + 28), xl = b.readUInt16LE(p + 30), cl = b.readUInt16LE(p + 32), name = b.toString('utf8', p + 46, p + 46 + nl);
  // The virtual phone also claims to be arm64, so llama.rn looks for the arm name and then falls back to its slowest engine.
  const as = name === 'lib/x86_64/librnllama_jni_x86_64.so' ? Buffer.from('lib/x86_64/librnllama_jni_v8.so') : b.subarray(p + 46, p + 46 + nl);
  const size = b.readUInt32LE(p + 20), lo = b.readUInt32LE(p + 42), h = Buffer.concat([b.subarray(p, p + 46), as]);
  p += 46 + nl + xl + cl;
  if (/^META-INF\/(MANIFEST\.MF|.*\.(SF|RSA|DSA|EC))$/.test(name)) continue;
  if (!process.env.KEEP_X86 && name.startsWith('lib/x86_64/')) continue;
  const ds = lo + 30 + b.readUInt16LE(lo + 26) + b.readUInt16LE(lo + 28), lh = Buffer.concat([b.subarray(lo, lo + 30), as]);
  // Sizes go in the local header, so no data descriptor is needed. zipalign sets the padding again.
  h.copy(lh, 14, 16, 28); lh.writeUInt16LE(as.length, 26); h.writeUInt16LE(as.length, 28); lh.writeUInt16LE(lh.readUInt16LE(6) & ~8, 6); lh.writeUInt16LE(0, 28);
  h.writeUInt16LE(h.readUInt16LE(8) & ~8, 8); h.writeUInt16LE(0, 30); h.writeUInt16LE(0, 32); h.writeUInt32LE(at, 42);
  put(lh); put(b.subarray(ds, ds + size)); dir.push(h);
}
if (asset) {
  const size = fs.statSync(asset).size, name = Buffer.from('assets/' + path.basename(asset)), fd = fs.openSync(asset, 'r'), buf = Buffer.alloc(1 << 24), lo = at;
  const lh = Buffer.alloc(30); lh.writeUInt32LE(0x04034b50); lh.writeUInt16LE(10, 4); lh.writeUInt16LE(0x21, 12); lh.writeUInt32LE(size, 18); lh.writeUInt32LE(size, 22); lh.writeUInt16LE(name.length, 26);
  put(lh); put(name);
  let c = ~0, n; while ((n = fs.readSync(fd, buf, 0, buf.length)) > 0) { for (let i = 0; i < n; i++) c = T[(c ^ buf[i]) & 255] ^ (c >>> 8); put(buf.subarray(0, n)); }
  c = ~c >>> 0; const cb = Buffer.alloc(4); cb.writeUInt32LE(c); fs.writeSync(out, cb, 0, 4, lo + 14);
  const h = Buffer.alloc(46); h.writeUInt32LE(0x02014b50); h.writeUInt16LE(10, 4); h.writeUInt16LE(10, 6); h.writeUInt16LE(0x21, 14); h.writeUInt32LE(c, 16); h.writeUInt32LE(size, 20); h.writeUInt32LE(size, 24); h.writeUInt16LE(name.length, 28); h.writeUInt32LE(lo, 42);
  dir.push(Buffer.concat([h, name]));
}
const start = at; dir.forEach(put);
const end = Buffer.alloc(22); end.writeUInt32LE(0x06054b50); end.writeUInt16LE(dir.length, 8); end.writeUInt16LE(dir.length, 10); end.writeUInt32LE(at - start, 12); end.writeUInt32LE(start, 16);
put(end); fs.closeSync(out);
