// Leitura e gravação de PNG só com o Node (8 bits por canal). Usado por make_biomes.js.
const zlib = require('zlib'), fs = require('fs');
const CRC = new Int32Array(256).map((_, n) => { for (let k = 0; k < 8; k++) n = n & 1 ? (n >>> 1) ^ 0xedb88320 : n >>> 1; return n; });
const crc = (b) => { let c = -1; for (const v of b) c = CRC[(c ^ v) & 255] ^ (c >>> 8); return (c ^ -1) >>> 0; };

class Img {
  constructor(w, h, data) {
    this.w = w;
    this.h = h;
    this.d = data || new Uint8Array(w * h * 4);
  }
  /** Cor [r, g, b, a] em (x, y); transparente fora da imagem. */
  get(x, y) {
    if (x < 0 || y < 0 || x >= this.w || y >= this.h) return [0, 0, 0, 0];
    const i = (y * this.w + x) * 4;
    return [this.d[i], this.d[i + 1], this.d[i + 2], this.d[i + 3]];
  }
  /** c: '#rrggbb', [r, g, b, a] ou null (apaga). */
  set(x, y, c) {
    if (x < 0 || y < 0 || x >= this.w || y >= this.h) return;
    if (typeof c === 'string') c = hex(c);
    this.d.set(c ? [c[0], c[1], c[2], c[3] ?? 255] : [0, 0, 0, 0], (y * this.w + x) * 4);
  }
  rect(x, y, w, h, c) {
    for (let b = y; b < y + h; b++) for (let a = x; a < x + w; a++) this.set(a, b, c);
  }
  /** Copia o retângulo de outra imagem (o transparente não apaga). */
  draw(src, sx, sy, w, h, dx, dy, flip = false) {
    for (let b = 0; b < h; b++) for (let a = 0; a < w; a++) { const c = src.get(sx + a, sy + b); if (c[3]) this.set(dx + (flip ? w - 1 - a : a), dy + b, c); }
  }
  /** Nova imagem com fn([r, g, b, a], x, y) em cada pixel visível. */
  map(fn) {
    const out = new Img(this.w, this.h);
    for (let y = 0; y < this.h; y++) for (let x = 0; x < this.w; x++) { const c = this.get(x, y); if (c[3]) out.set(x, y, fn(c, x, y)); }
    return out;
  }
  scaled(k) {
    const out = new Img(this.w * k, this.h * k);
    for (let y = 0; y < out.h; y++) for (let x = 0; x < out.w; x++) out.set(x, y, this.get((x / k) | 0, (y / k) | 0));
    return out;
  }
  save(file) {
    const raw = Buffer.alloc((this.w * 4 + 1) * this.h);
    for (let y = 0; y < this.h; y++) Buffer.from(this.d.buffer, this.d.byteOffset + y * this.w * 4, this.w * 4).copy(raw, y * (this.w * 4 + 1) + 1);
    const chunk = (t, b) => { const o = Buffer.alloc(12 + b.length); o.writeUInt32BE(b.length, 0); o.write(t, 4, 'latin1'); b.copy(o, 8); o.writeUInt32BE(crc(o.subarray(4, 8 + b.length)), 8 + b.length); return o; };
    const h = Buffer.alloc(13);
    h.writeUInt32BE(this.w, 0); h.writeUInt32BE(this.h, 4); h[8] = 8; h[9] = 6;
    fs.writeFileSync(file, Buffer.concat([Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]), chunk('IHDR', h), chunk('IDAT', zlib.deflateSync(raw, { level: 9 })), chunk('IEND', Buffer.alloc(0))]));
  }
}
const hex = (s) => [1, 3, 5].map((i) => parseInt(s.slice(i, i + 2), 16)).concat(255);

function load(file) {
  const b = fs.readFileSync(file), idat = [];
  let w, h, bits, type, plte, trns;
  for (let p = 8; p < b.length;) {
    const n = b.readUInt32BE(p), t = b.toString('latin1', p + 4, p + 8), c = b.subarray(p + 8, p + 8 + n);
    if (t === 'IHDR') { w = c.readUInt32BE(0); h = c.readUInt32BE(4); bits = c[8]; type = c[9]; if (c[12]) throw new Error('PNG entrelaçado: ' + file); }
    else if (t === 'PLTE') plte = c; else if (t === 'tRNS') trns = c; else if (t === 'IDAT') idat.push(c);
    p += 12 + n;
  }
  const ch = { 0: 1, 2: 3, 3: 1, 4: 2, 6: 4 }[type], bpp = Math.max(1, (ch * bits) >> 3), row = Math.ceil((w * ch * bits) / 8);
  const raw = zlib.inflateSync(Buffer.concat(idat)), cur = new Uint8Array(row * h), out = new Img(w, h);
  for (let y = 0; y < h; y++) {
    const f = raw[y * (row + 1)];
    for (let x = 0; x < row; x++) {
      const A = x >= bpp ? cur[y * row + x - bpp] : 0, B = y ? cur[(y - 1) * row + x] : 0, C = x >= bpp && y ? cur[(y - 1) * row + x - bpp] : 0;
      const pa = Math.abs(B - C), pb = Math.abs(A - C), pc = Math.abs(A + B - 2 * C);
      cur[y * row + x] = raw[y * (row + 1) + 1 + x] + [0, A, B, (A + B) >> 1, pa <= pb && pa <= pc ? A : pb <= pc ? B : C][f];
    }
    for (let x = 0; x < w; x++) {
      const v = (k) => (bits === 8 ? cur[y * row + x * ch + k] : (cur[y * row + ((x * bits) >> 3)] >> (8 - bits - ((x * bits) & 7))) & ((1 << bits) - 1));
      const g = (k) => (bits < 8 ? (v(k) * 255) / ((1 << bits) - 1) : v(k));
      out.d.set(type === 3 ? [plte[v(0) * 3], plte[v(0) * 3 + 1], plte[v(0) * 3 + 2], trns && v(0) < trns.length ? trns[v(0)] : 255]
        : type === 6 ? [v(0), v(1), v(2), v(3)] : type === 2 ? [v(0), v(1), v(2), 255] : type === 4 ? [v(0), v(0), v(0), v(1)] : [g(0), g(0), g(0), 255], (y * w + x) * 4);
    }
  }
  return out;
}
module.exports = { Img, load, hex };
