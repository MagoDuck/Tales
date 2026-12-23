// Gera a arte do deserto e da neve em game/assets/biomas/ e game/assets/chars/: node game/tools/make_biomes.js
// Os cenários são as folhas da ilha, da fortaleza e dos interiores com a paleta trocada cor a cor; os objetos novos
// (extras.png) e parte dos monstros são desenhados aqui mesmo.
const fs = require('fs'), path = require('path'), { Img, load, hex } = require('./png.js');
const A = path.join(__dirname, '..', 'assets') + '/';
const key = (c) => '#' + [0, 1, 2].map((i) => c[i].toString(16).padStart(2, '0')).join('');
/** Troca as cores de um retângulo (ou da imagem toda) conforme o dicionário { de: para }. */
const swap = (im, dict, x = 0, y = 0, w = im.w, h = im.h) => {
  for (let b = y; b < y + h; b++) for (let a = x; a < x + w; a++) { const c = im.get(a, b), to = c[3] && dict[key(c)]; if (to) im.set(a, b, to); }
  return im;
};
const INK = '#050403';

// ------------------------------------------------------------------ cenários
const STONE = {
  desert: { '#f1f2ff': '#fff0c4', '#c5c7dd': '#f6d596', '#9a97b9': '#dda665', '#696682': '#b0743f', '#464762': '#7c4b2b', '#282c3c': '#4f2e1e' },
  snow: { '#f1f2ff': '#ffffff', '#c5c7dd': '#f7fbff', '#9a97b9': '#cfe2f4', '#696682': '#7fa3cf', '#464762': '#4d6fa3', '#282c3c': '#2b3f6b' },
};
const BROWN = { '#c68556': '#f0bd78', '#8c5b3e': '#d08d4e', '#4f342f': '#a3633a', '#452a1b': '#7f4a2c', '#2d1b1e': '#5b3222' };
const SAND = {
  desert: { '#fcf7be': '#f3d592', '#f6d896': '#e3b266', '#c68556': '#c98f4e' },
  snow: { '#fcf7be': '#dce8f6', '#f6d896': '#bcd1ea', '#c68556': '#9fbad9', '#42bfe8': '#4a8fcb', '#73efe8': '#c4ecfa', '#2789cd': '#35689f' },
};
const GRASS = {
  desert: { '#adb834': '#e6bd74', '#d5dc1d': '#f8dfa2', '#7f8e44': '#d3a45c', '#586335': '#c08f4c', '#333c24': '#a87540', '#050403': '#a87540' },
  snow: { '#adb834': '#e2edf9', '#d5dc1d': '#f6fbff', '#7f8e44': '#dbe8f5', '#586335': '#bcd0e8', '#333c24': '#94afd2', '#050403': '#94afd2' },
};
const LEAF = {
  desert: { '#d5dc1d': '#e2c766', '#adb834': '#b8973f', '#7f8e44': '#957a36', '#586335': '#7a602d', '#333c24': '#4e3a20' },
  snow: { '#d5dc1d': '#ffffff', '#adb834': '#dbe9f7', '#7f8e44': '#9dbdd6', '#586335': '#4c7a74', '#333c24': '#28484c' },
};
const IN = {
  desert: { '#c0cbdc': '#ecca8c', '#8b9bb4': '#c79558', '#5a6988': '#946038', '#3a4466': '#643f29', '#262b44': '#40281c', '#181425': '#22140f' },
  snow: { '#c0cbdc': '#e2f0fb', '#8b9bb4': '#a3c4e4', '#5a6988': '#6a90bf', '#3a4466': '#41608f', '#262b44': '#293f67', '#181425': '#141d35' },
};
fs.mkdirSync(A + 'biomas', { recursive: true });
for (const b of ['desert', 'snow']) {
  const isle = load(A + 'ilha/Tileset/Tiled.png'), fort = load(A + 'fortaleza/Tileset/Tiled_Map.png'), ins = load(A + 'ecos/2 Dungeon Tileset/1 Tiles/Tileset.png');
  for (const r of [[272, 16, 144, 352], [16, 208, 144, 112], [352, 384, 32, 32], [400, 384, 16, 16]]) swap(isle, SAND[b], ...r);
  if (b === 'snow') swap(isle, SAND.snow, 176, 16, 64, 400);
  for (const r of [[176, 16, 64, 270], [80, 48, 80, 29], [432, 16, 64, 176]]) swap(isle, STONE[b], ...r);
  if (b === 'desert') swap(isle, BROWN, 512, 16, 64, 160);
  for (const r of [[176, 432, 64, 64], [96, 464, 80, 32]]) swap(isle, GRASS[b], ...r);
  swap(isle, LEAF[b], 241, 368, 240, 128);
  for (const r of [[16, 32, 64, 112], [96, 16, 64, 144], [16, 160, 64, 90], [96, 176, 114, 80], [208, 18, 64, 27]]) swap(fort, STONE[b], ...r);
  swap(fort, LEAF[b], 160, 48, 128, 48);
  if (b === 'snow') swap(fort, { '#c68556': '#b3c8e3', '#8c5b3e': '#9cb6d7', '#673931': '#88a3ca' }, 239, 191, 33, 32);
  isle.save(`${A}biomas/${b}_ilha.png`);
  fort.save(`${A}biomas/${b}_fortaleza.png`);
  swap(ins, IN[b]).save(`${A}biomas/${b}_interior.png`);
}

// ------------------------------------------------------------------ desenho de formas: preenche, sombreia e contorna
/** has(x, y): faz parte da forma? tones: [luz, meio, sombra]; cada linha clareia à esquerda e escurece à direita. */
const solid = (im, x0, y0, w, h, has, tones, ink = INK) => {
  const cells = [];
  for (let y = 0; y < h; y++) {
    let run = null;
    for (let x = 0; x <= w; x++) {
      const on = x < w && has(x, y);
      if (on && !run) run = { a: x, y };
      if (!on && run) { run.b = x - 1; cells.push(run); run = null; }
    }
  }
  for (const r of cells) for (let x = r.a; x <= r.b; x++) {
    const n = r.b - r.a + 1, k = (x - r.a + 0.5) / n, low = !has(x, r.y + 1) || !has(x, r.y + 2);
    im.set(x0 + x, y0 + r.y, k < 0.32 && !low ? tones[0] : k > 0.72 || (low && k > 0.3) ? tones[2] : tones[1]);
  }
  if (ink) for (const r of cells) for (let x = r.a; x <= r.b; x++) for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) if (!has(x + dx, r.y + dy)) im.set(x0 + x + dx, y0 + r.y + dy, ink);
};
const inCaps = (x, y, x1, y1, x2, y2, r) => {
  const dx = x2 - x1, dy = y2 - y1, t = Math.max(0, Math.min(1, ((x - x1) * dx + (y - y1) * dy) / (dx * dx + dy * dy || 1)));
  return Math.hypot(x - x1 - dx * t, y - y1 - dy * t) <= r;
};
const inEll = (x, y, cx, cy, rx, ry) => ((x - cx) / rx) ** 2 + ((y - cy) / ry) ** 2 <= 1;
/** Desenho em texto: cada letra é uma cor de pal. */
const ascii = (im, x, y, rows, pal) => rows.forEach((r, j) => [...r].forEach((ch, i) => { if (pal[ch]) im.set(x + i, y + j, pal[ch]); }));

// ------------------------------------------------------------------ objetos novos: [x, y, largura, altura] em DG.SPR
const ex = new Img(320, 160), SPR = {};
let ox = 1, oy = 1, rowH = 0;
const slot = (name, w, h, fn) => {
  if (ox + w + 2 > ex.w) { ox = 1; oy += rowH + 2; rowH = 0; }
  const t = new Img(w, h);
  fn(t);
  ex.draw(t, 0, 0, w, h, ox, oy);
  SPR[name] = [ox, oy, w, h];
  ox += w + 2;
  rowH = Math.max(rowH, h);
};
const CACT = ['#a3cf52', '#5f9e3f', '#2f6b3a'];
const cactus = (caps, spines) => (t) => {
  solid(t, 0, 0, t.w, t.h, (x, y) => x > 0 && y > 0 && x < t.w - 1 && y < t.h - 1 && caps.some((c) => inCaps(x, y, ...c)), CACT);
  for (const [x, y] of spines) t.set(x, y, '#f4f0c0');
};
slot('cactusL', 24, 36, cactus([[12, 5, 12, 34, 3.6], [4, 13, 4, 19, 2.2], [4, 20, 12, 21, 2.2], [20, 9, 20, 15, 2.2], [20, 16, 12, 17, 2.2]], [[10, 9], [13, 14], [11, 20], [13, 26], [10, 30], [4, 14], [20, 11]]));
slot('cactusM', 18, 25, cactus([[9, 5, 9, 23, 3.1], [3, 10, 3, 13, 1.7], [3, 14, 9, 15, 1.7]], [[8, 8], [10, 13], [8, 18], [3, 11]]));
slot('cactusS', 15, 13, (t) => {
  solid(t, 0, 0, 15, 13, (x, y) => inEll(x, y, 7, 7, 5.6, 5), CACT);
  for (const [x, y] of [[5, 5], [8, 4], [6, 8], [9, 7], [11, 9], [4, 9]]) t.set(x, y, '#f4f0c0');
  ascii(t, 6, 0, ['.r.', 'rRr'], { r: '#e86a73', R: '#f5a097' });
});
const palm = (h, lean, flip) => (t) => {
  const base = (t.w >> 1) - (flip ? -lean : lean) * 0.5, top = 13, cx = (y) => base + (flip ? -1 : 1) * lean * ((h - 2 - y) / (h - 2 - top)) ** 1.6;
  solid(t, 0, 0, t.w, h, (x, y) => y >= top && y < h - 1 && Math.abs(x - cx(y)) <= 1.7 + (y > h - 6 ? 1 : 0), ['#d59a5a', '#a86c3c', '#6d4229']);
  for (let y = top + 3; y < h - 3; y += 4) for (let x = -1; x <= 1; x++) t.set(Math.round(cx(y)) + x, y, '#6d4229');
  const X = cx(top), Y = top - 1, L = ['#c3e04c', '#6fae3a', '#357a3c'];
  const leaf = (dx, dy, len) => { const p = []; for (let k = 0; k <= len; k++) { const u = k / len; p.push([X + dx * k, Y + dy * k + u * u * len * 0.62, (1 - u) * 1.7 + 0.7]); } return p; };
  for (const [a, b, n] of [[-0.95, -0.35, 15], [0.95, -0.35, 15], [-0.7, -0.75, 13], [0.7, -0.75, 13], [-0.95, 0.12, 12], [0.95, 0.12, 12], [0.05, -0.9, 9]]) {
    const p = leaf(a, b, n);
    solid(t, 0, 0, t.w, h, (x, y) => x > 0 && y > 0 && x < t.w - 1 && p.some((q) => Math.hypot((x - q[0]) * 0.9, y - q[1]) <= q[2]), L, '#1d3a24');
  }
  for (const [a, b] of [[-2, 2], [1, 3]]) { t.rect(Math.round(X) + a, Y + b, 2, 2, '#7a4a28'); t.set(Math.round(X) + a, Y + b, '#c68556'); }
};
slot('palm', 40, 50, palm(50, 5, false));
slot('palm2', 40, 42, palm(42, 4, true));
slot('palmTall', 42, 60, palm(60, 7, false));
slot('fern', 20, 13, (t) => {
  for (const [a, b] of [[2, 6], [17, 6], [5, 2], [14, 2], [10, 1]]) solid(t, 0, 0, 20, 13, (x, y) => x > 0 && y > 0 && x < 19 && y < 12 && inCaps(x, y, 9.5, 11, a, b, 1.1), ['#c3e04c', '#6fae3a', '#357a3c'], '#1d3a24');
});
const branchy = (tones, cap) => (t) => {
  const c = [[11, 33, 11, 15, 2], [11, 20, 4, 11, 1.2], [4, 11, 2, 5, 0.8], [11, 16, 17, 8, 1.2], [17, 8, 19, 3, 0.8], [14, 12, 21, 11, 0.7], [11, 15, 10, 4, 1]];
  solid(t, 0, 0, t.w, t.h, (x, y) => x > 0 && y > 0 && x < t.w - 1 && y < t.h - 1 && c.some((k) => inCaps(x, y, ...k)), tones);
  if (cap) for (let x = 0; x < t.w; x++) for (let y = 1; y < 24; y++) if (key(t.get(x, y)) === INK && t.get(x, y)[3] && !t.get(x, y - 1)[3] && t.get(x, y + 1)[3]) t.set(x, y, '#ffffff');
};
slot('deadTree', 24, 35, branchy(['#d2a06a', '#99683f', '#5e3d2a']));
slot('deadSnow', 24, 35, branchy(['#9c8a92', '#6c5a68', '#433848'], true));
const BONE = { '#': INK, a: '#fff8e0', b: '#e0cfa4', c: '#a98d62' };
slot('skull', 15, 12, (t) => ascii(t, 0, 0, ['.#.........#...', '#a#.#####.#a#..', '#ba#aaaab#ab#..', '.#baaaaaabb#...', '..#a##a##b#....', '..#a##a##b#....', '..#baaaabc#....', '...#ba#bc#.....', '...#aaabc#.....', '...#a#a#c#.....', '....#.#.#......'], BONE));
slot('ribs', 24, 12, (t) => ascii(t, 0, 0, ['...##..##..##..##.......', '..#a##a###a###a##.......', '.#a#.#a#.#a#.#a#.#......', '.#a#.#a#.#a#.#a#.#......', '#a#.#a#.#a#.#a#.##......', '#b#.#b#.#b#.#b#.#.......', '#b##b##b##b##b####......', '#aaaabaaaabaaaabaab##...', '.#bcbcbcbcbcbcbcbcba#...', '..################c##...'], BONE));
slot('bone', 13, 7, (t) => ascii(t, 0, 0, ['.##......##..', '#aa#....#aa#.', '#abaaaaaaba#.', '.#bbbbbbbb#..', '#ab#####bab#.', '#cb#...#cc#..', '.##.....##...'], BONE));
const ROCK = ['#f6d596', '#dda665', '#a8703f'];
const pillar = (h, broken) => (t) => {
  solid(t, 0, 0, t.w, h, (x, y) => (y > h - 6 && y < h - 1 && x > 0 && x < t.w - 1) || (y >= (broken ? 3 + ((x * 5) % 4) : 5) && y < h - 1 && x > 2 && x < t.w - 3) || (!broken && y > 0 && y < 6 && x > 0 && x < t.w - 1), ROCK, '#3b2217');
  for (let y = broken ? 9 : 9; y < h - 8; y += 1) for (const x of [6, 10]) if (y % 9) t.set(x, y, '#b0743f');
};
slot('column', 17, 38, pillar(38, false));
slot('columnBroken', 17, 21, pillar(21, true));
slot('obelisk', 18, 48, (t) => {
  solid(t, 0, 0, 18, 48, (x, y) => (y > 41 && y < 47 && x > 0 && x < 17) || (y > 0 && y <= 42 && Math.abs(x - 8.5) <= (y < 9 ? y * 0.5 : 4 + y * 0.045)), ROCK, '#3b2217');
  for (const [x, y, w] of [[7, 14, 4], [8, 18, 2], [7, 22, 4], [7, 26, 2], [7, 30, 4], [9, 34, 2]]) t.rect(x, y, w, 2, '#a8703f');
  for (const x of [8, 9]) t.set(x, 5, '#7fe8ff');
});
slot('pot', 14, 17, (t) => {
  solid(t, 0, 0, 14, 17, (x, y) => (y > 0 && y < 4 && x > 3 && x < 10) || (y >= 3 && inEll(x, y, 6.5, 9.5, 5.4, 6)), ['#f0a868', '#c86f42', '#8a432c']);
  for (let x = 2; x < 12; x++) if (t.get(x, 8)[3] && key(t.get(x, 8)) !== INK) t.set(x, 8 + (x & 1), '#ffe0a0');
});
slot('pot2', 13, 14, (t) => {
  solid(t, 0, 0, 13, 14, (x, y) => (y > 0 && y < 3 && x > 2 && x < 10) || (y >= 2 && inEll(x, y, 6, 7.5, 5, 5)), ['#8fd0c8', '#4c9a98', '#2c6470']);
  for (let x = 2; x < 11; x++) if (t.get(x, 7)[3] && key(t.get(x, 7)) !== INK) t.set(x, 7, '#ffe0a0');
});
const CRY = ['#f2feff', '#9fdcf6', '#4c93d0'];
const crystal = (parts) => (t) => solid(t, 0, 0, t.w, t.h, (x, y) => y > 0 && y < t.h - 1 && x > 0 && x < t.w - 1 && parts.some(([cx, top, w, bot, lean]) => { const k = (y - top) / (bot - top); if (k < 0 || k > 1) return false; const half = k < 0.3 ? (k / 0.3) * w : w * (1 - (k - 0.3) * 0.25); return Math.abs(x - cx - lean * (1 - k)) <= half; }), CRY, '#1d3560');
slot('iceL', 24, 30, crystal([[12, 1, 4, 28, 0], [6, 11, 3, 28, -3], [18, 8, 3, 28, 3]]));
slot('iceM', 18, 20, crystal([[9, 1, 3.4, 18, 1], [5, 8, 2.4, 18, -2], [14, 9, 2, 18, 1]]));
slot('iceS', 13, 12, crystal([[5, 1, 2.6, 10, -1], [9, 4, 2, 10, 1]]));
slot('snowman', 18, 27, (t) => {
  const W = ['#ffffff', '#e4f0fb', '#a9c4e2'];
  solid(t, 0, 0, 18, 27, (x, y) => inEll(x, y, 8.5, 19.5, 6.6, 5.8), W, '#2b3f6b');
  solid(t, 0, 0, 18, 27, (x, y) => inEll(x, y, 8.5, 10, 4.6, 4.2), W, '#2b3f6b');
  t.rect(4, 5, 10, 1, INK); t.rect(6, 1, 6, 5, '#464762'); t.rect(6, 4, 6, 1, '#b4202a');
  for (const [x, y] of [[7, 9], [10, 9], [9, 18], [9, 21]]) t.set(x, y, INK);
  t.rect(9, 11, 4, 1, '#fa6a0a');
  t.rect(5, 14, 8, 1, '#b4202a'); t.rect(11, 15, 2, 3, '#b4202a');
  for (const [x, y] of [[1, 15], [2, 16], [0, 13], [16, 15], [15, 16], [17, 13]]) t.set(x, y, '#4f342f');
});
slot('snowPile', 22, 11, (t) => solid(t, 0, 0, 22, 11, (x, y) => y < 10 && (inEll(x, y, 8, 9, 6.6, 6.2) || inEll(x, y, 15, 9.5, 5.6, 4.4)), ['#ffffff', '#eaf3fc', '#b7cfe8'], '#6a8fbf'));
slot('snowRock', 18, 15, (t) => {
  solid(t, 0, 0, 18, 15, (x, y) => y < 14 && inEll(x, y, 8.5, 9, 7.2, 7), ['#9db4d2', '#6d86ab', '#465a80'], '#1c2740');
  for (let y = 0; y < 8; y++) for (let x = 0; x < 18; x++) if (t.get(x, y)[3] && y < 5 + ((x * 3) % 4) && key(t.get(x, y)) !== '#1c2740') t.set(x, y, y > 4 ? '#dbe9f7' : '#ffffff');
});
// manchas do chão: areia movediça e gelo liso (desenhadas achatadas, com a borda irregular)
const patch = (w, h, fn) => (t) => { for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { const a = Math.atan2(y - h / 2, x - w / 2), wob = 1 + 0.06 * Math.sin(a * 5 + 1) + 0.05 * Math.sin(a * 9), d = Math.hypot((x - w / 2 + 0.5) / (w / 2 - 1), (y - h / 2 + 0.5) / (h / 2 - 1)) * wob; if (d <= 1) t.set(x, y, fn(d, x, y, a)); } };
slot('quicksand', 60, 44, patch(60, 44, (d, x, y, a) => { const s = Math.sin(d * 16 - a * 2); return d > 0.93 ? '#a9743c' : d < 0.1 ? '#7e5029' : s > 0.55 ? '#e0b169' : s < -0.55 ? '#b27c42' : '#c99653'; }));
slot('ice', 60, 44, patch(60, 44, (d, x, y) => (d > 0.93 ? '#f4fbff' : (x + y * 2) % 23 < 3 && d < 0.8 ? '#ddf4ff' : (x * 2 - y * 3 + 200) % 41 < 2 && d < 0.75 ? '#7fb4df' : d > 0.8 ? '#a9d6f2' : '#93c8ec')));
ex.save(A + 'biomas/extras.png');

// ------------------------------------------------------------------ personagens
const anims = (id, src, map, dict, touch) => {
  fs.mkdirSync(`${A}chars/${id}`, { recursive: true });
  for (const [to, from] of Object.entries(map)) {
    let im = swap(load(`${A}${src}/${from}.png`), dict);
    if (touch) im = touch(im, to) || im;
    im.save(`${A}chars/${id}/${to}.png`);
  }
};
const F = 'fortaleza/Characters/Character_', I = 'ilha/Characters/Character_';
const ONE = { Idle: 'Idle', Walk: 'Walk', Attack: 'Attack', Hurt: 'Hart', Death: 'Dead' }, TWO = { ...ONE, Attack: 'Attack_1', Attack2: 'Attack_2' }, NOATK = { ...ONE, Attack: 'Walk' };
// deserto
anims('scarab', I + '4', NOATK, { '#e88a36': '#2aa39a', '#f6d896': '#ffd86a', '#b9451d': '#1b5f74', '#ffffff': '#c8fff2' });
anims('mummy', F + '9', TWO, { '#464762': '#d9c69a', '#9a97b9': '#cdb685', '#c5c7dd': '#f2e6c4', '#ffe0b7': '#2a1d1a', '#4f342f': '#6d4229' }, (im) => {
  // faixas enroladas e dois olhos acesos no escuro do rosto
  for (let f = 0; f < im.w; f += 32) {
    let face = [];
    for (let y = 0; y < 32; y++) for (let x = f; x < f + 32; x++) {
      const k = key(im.get(x, y));
      if (k === '#2a1d1a') face.push([x, y]);
      if ((k === '#d9c69a' || k === '#cdb685') && (y * 2 + (x - f)) % 7 < 2) im.set(x, y, '#a58c5e');
    }
    if (!face.length) continue;
    const y = Math.round(face.reduce((a, c) => a + c[1], 0) / face.length), row = face.filter((c) => c[1] === y).map((c) => c[0]);
    if (row.length > 2) { im.set(row[0] + 1, y, '#ffb52a'); im.set(row[row.length - 1], y, '#ffb52a'); }
  }
});
anims('bandit', F + '7', TWO, { '#c5c7dd': '#e9dcc0', '#9a97b9': '#b98f5e', '#fa6a0a': '#b4202a', '#ffe0b7': '#c98a5a' });
anims('nomad', F + '3', { Idle: 'Idle', Walk: 'Walk', Attack: 'Attack', Shot: 'Shot', Hurt: 'Hart', Death: 'Dead' }, { '#c5c7dd': '#3f7fb5', '#9a97b9': '#2b5687', '#8c5b3e': '#c68556' });
anims('sunpriest', I + '8', ONE, { '#e2b27e': '#ffc93a', '#8c5b3e': '#d9851f', '#f6d896': '#fff0a0', '#b28b78': '#d9851f', '#939446': '#e9dcc0', '#61683a': '#b98f5e', '#673931': '#b4202a' });
// neve
anims('wolf', I + '6', NOATK, { '#f1641f': '#93a5c2', '#b9451d': '#5f7192', '#282c3c': '#333f5a' });
anims('yeti', I + '7', ONE, { '#939446': '#eef6ff', '#61683a': '#b4cbe6', '#673931': '#86a6cf', '#4f342f': '#5a84b8', '#181c19': '#1d3560' }, (im) => {
  // focinho azul sob os olhos
  for (let i = 0; i < im.d.length; i += 4) if (key([im.d[i], im.d[i + 1], im.d[i + 2]]) === '#86a6cf' && (i / 4 / im.w | 0) < 22) im.d.set([94, 140, 190, 255], i);
});
anims('iceguard', F + '8', { ...TWO, Shield: 'Shield' }, { '#c5c7dd': '#b9e4f7', '#9a97b9': '#6fb0de', '#5d9b79': '#3566a8' });
anims('sentinel', F + '6', TWO, { '#c5c7dd': '#a8daf4', '#9a97b9': '#5c9fd4', '#ffe0b7': '#17305c', '#452a1b': '#2b4f86', '#4f342f': '#3a669f' }, (im) => {
  for (let f = 0; f < im.w; f += 32) {
    const c = [];
    for (let y = 0; y < 32; y++) for (let x = f; x < f + 32; x++) if (key(im.get(x, y)) === '#17305c') c.push([x, y]);
    if (!c.length) continue;
    const y = c[c.length >> 1][1], r = c.filter((k) => k[1] === y).map((k) => k[0]);
    im.set(r[0] + 1, y, '#8ffcff'); if (r.length > 3) im.set(r[r.length - 1] - 1, y, '#8ffcff');
  }
});
anims('witch', I + '9', ONE, { '#673931': '#5b4fa8', '#4f342f': '#3a3278', '#939446': '#b9dcf2', '#61683a': '#7aa7d0', '#c5c7dd': '#c8f4ff' });

/** Folha com n quadros 32x32 desenhados por fn(img, x0, k de 0 a 1, i). */
const sheet = (id, anim, n, fn) => {
  fs.mkdirSync(`${A}chars/${id}`, { recursive: true });
  const im = new Img(32 * n, 32);
  for (let i = 0; i < n; i++) { const t = new Img(32, 32); fn(t, i / n, i); im.draw(t, 0, 0, 32, 32, i * 32, 0); }
  im.save(`${A}chars/${id}/${anim}.png`);
};
// escorpião: corpo baixo, pinças à frente e cauda em arco com o ferrão
const scorpion = (id, T) => {
  const draw = (t, { legs = 0, tail = 0, claw = 0, sink = 0 }) => {
    const Y = 25 + sink, all = (x, y) => x > 0 && x < 31 && y > 0 && y < 31;
    for (let k = 0; k < 3; k++) for (const s of [0, 1]) { const w = Math.round(Math.sin(legs * 6.283 + k * 2 + s * 3) * 1.4); t.set(9 + k * 4 + w, Y + 5 - sink, INK); t.set(9 + k * 4 + (w >> 1), Y + 4 - sink, T[2]); t.set(9 + k * 4, Y + 3, INK); }
    // cauda: do fim do corpo sobe e se curva para a frente; tail > 0 projeta o ferrão
    const p = [[6, Y], [3, Y - 5], [4, Y - 11 + tail * 2], [9 + tail * 6, Y - 14 + tail * 5], [13 + tail * 9, Y - 12 + tail * 8]];
    for (let k = 0; k < 4; k++) solid(t, 0, 0, 32, 32, (x, y) => all(x, y) && inCaps(x, y, ...p[k], ...p[k + 1], 1.7 - k * 0.12), T);
    const [sx, sy] = p[4].map(Math.round);
    t.rect(sx, sy, 2, 2, T[3]); t.set(sx + 2, sy + 2, T[3]); t.set(sx + 3, sy + 2, INK); t.set(sx + 2, sy + 3, INK);
    solid(t, 0, 0, 32, 32, (x, y) => all(x, y) && inEll(x, y, 13, Y, 8, 3.7), T);
    for (const x of [9, 13, 17]) for (let y = Y - 2; y < Y + 2; y++) t.set(x, y, T[2]);
    for (const [dy, r] of [[-1, 2.4], [2, 2.6]]) {
      const cx = Math.round(25 + claw * 2);
      solid(t, 0, 0, 32, 32, (x, y) => all(x, y) && (inCaps(x, y, 19, Y + dy * 0.5, cx - 2, Y + dy * 1.6, 0.9) || inEll(x, y, cx, Y + dy * 1.6, 2.8, r - 0.6)), T);
      t.set(cx + 2, Y + Math.round(dy * 1.6), INK); t.set(cx + 1, Y + Math.round(dy * 1.6), claw > 0.5 ? INK : T[1]);
    }
    t.set(19, Y - 2, '#ffffff'); t.set(20, Y - 2, INK);
  };
  sheet(id, 'Idle', 4, (t, k) => draw(t, { tail: 0.06 + 0.06 * Math.sin(k * 6.283) }));
  sheet(id, 'Walk', 4, (t, k) => draw(t, { legs: k, tail: 0.05 * Math.sin(k * 6.283), claw: k > 0.4 && k < 0.8 ? 0.4 : 0 }));
  sheet(id, 'Attack', 5, (t, k, i) => draw(t, { tail: [-0.15, -0.25, 0.55, 1, 0.4][i], claw: [0, 0, 1, 1, 0][i] }));
  sheet(id, 'Hurt', 2, (t, k, i) => draw(t, { tail: -0.2, sink: i }));
  sheet(id, 'Death', 4, (t, k, i) => draw(t, { tail: [0, -0.1, 0.2, 0.35][i], sink: Math.min(3, i) }));
};
scorpion('scorpion', ['#f7b35c', '#d9762f', '#96411f', '#ff4a3a']);
scorpion('scorpqueen', ['#c77bff', '#7f3fb8', '#4a2378', '#9dff4a']);
// serpente: corpo em onda, cabeça erguida e chocalho
{
  const T = ['#e9d27a', '#c0953c', '#7a5426'];
  const draw = (t, { ph = 0, reach = 0, flat = 0, mouth = 0 }) => {
    const pts = [];
    for (let k = 0; k <= 22; k++) pts.push([3 + k * 0.72, 27 + Math.sin(k * 0.62 + ph * 6.283) * 1.9 * (1 - flat)]);
    const [bx, by] = pts[22], hx = Math.min(27, bx + 2 + reach * 7), hy = by - (9 - reach * 4) * (1 - flat);
    const has = (x, y) => x > 0 && x < 31 && y > 0 && y < 31 && (pts.some((p, k) => Math.hypot(x - p[0], y - p[1]) <= (k < 4 ? 1 : 1.9)) || inCaps(x, y, bx, by, hx - 1, hy + 1, 1.9) || inEll(x, y, hx + 1, hy, 3.5, 2.4));
    solid(t, 0, 0, 32, 32, has, T);
    for (let k = 4; k < 22; k += 4) t.rect(Math.round(pts[k][0]), Math.round(pts[k][1]) - 1, 2, 2, '#7a3f1f');
    t.set(2, Math.round(pts[0][1]) - 1, '#fff0c0'); t.set(3, Math.round(pts[0][1]), '#fff0c0');
    t.set(Math.round(hx) + 2, Math.round(hy) - 1, flat ? INK : '#ff3a2a');
    if (mouth) { t.set(Math.round(hx) + 5, Math.round(hy) + 1, '#ff5a6a'); t.set(Math.round(hx) + 6 - (hx > 25 ? 1 : 0), Math.round(hy) + (mouth > 1 ? 0 : 2), '#ff5a6a'); }
  };
  sheet('snake', 'Idle', 4, (t, k, i) => draw(t, { ph: Math.sin(k * 6.283) * 0.05, mouth: i === 2 ? 1 : 0 }));
  sheet('snake', 'Walk', 6, (t, k) => draw(t, { ph: -k, reach: 0.15 }));
  sheet('snake', 'Attack', 4, (t, k, i) => draw(t, { reach: [0, 0.1, 1, 0.5][i], mouth: i > 1 ? 2 : 0 }));
  sheet('snake', 'Hurt', 2, (t, k, i) => draw(t, { ph: 0.2 * i, reach: 0.1 }));
  sheet('snake', 'Death', 3, (t, k, i) => draw(t, { flat: [0.4, 0.8, 1][i] }));
}
// espírito da nevasca: redemoinho de neve com rosto
{
  const T = ['#ffffff', '#c9ecfb', '#86b9e6'];
  const draw = (t, { ph = 0, open = 0, melt = 0 }) => {
    const bob = Math.sin(ph * 6.283) * 1.2, top = 8 + bob + melt * 12;
    solid(t, 0, 0, 32, 32, (x, y) => {
      if (y < top || y > 29 || x < 1 || x > 30) return false;
      const k = (y - top) / (29 - top), sway = Math.sin(k * 5 + ph * 6.283) * 2.4 * k;
      const half = k < 0.45 ? 7 * Math.sqrt(1 - ((0.45 - k) / 0.45) ** 2) : 7 * (1 - (k - 0.45) / 0.55) ** 0.8;
      return Math.abs(x - 15.5 - sway) <= half && !(k > 0.6 && (x * 3 + y * 5 + Math.floor(ph * 8)) % 11 === 0);
    }, T, '#33558c');
    const e = Math.round(top + 7);
    if (melt < 0.7) { t.rect(15, e, 2, 3, '#17305c'); t.rect(20, e, 2, 3, '#17305c'); t.rect(17, e + 5, 3, 1 + open * 2, '#17305c'); }
    for (let k = 0; k < 5; k++) { const a = ph * 6.283 + k * 1.257, x = Math.round(15.5 + Math.cos(a) * 12), y = Math.round(18 + bob + Math.sin(a) * 6); if (!t.get(x, y)[3]) t.set(x, y, k % 2 ? '#ffffff' : '#a9d6f2'); }
  };
  sheet('wraith', 'Idle', 6, (t, k) => draw(t, { ph: k }));
  sheet('wraith', 'Walk', 6, (t, k) => draw(t, { ph: k }));
  sheet('wraith', 'Attack', 4, (t, k, i) => draw(t, { ph: k, open: i > 1 ? 1 : 0 }));
  sheet('wraith', 'Hurt', 2, (t, k) => draw(t, { ph: k, open: 1, melt: 0.1 }));
  sheet('wraith', 'Death', 4, (t, k, i) => draw(t, { ph: k, open: 1, melt: [0.2, 0.45, 0.75, 0.95][i] }));
}
// chefe da neve: o yeti com chifres e juba
anims('yetiking', I + '7', ONE, { '#939446': '#dcecff', '#61683a': '#93b2dc', '#673931': '#4b6ca4', '#4f342f': '#8fdcf8', '#181c19': '#1d3560' }, (im) => {
  const out = new Img(im.w, 32);
  for (let f = 0; f < im.w; f += 32) {
    // o topo da cabeça: o pixel claro mais alto do lado esquerdo do quadro
    let hx = 0, n = 0, hy = 99;
    for (let y = 0; y < 32; y++) for (let x = f; x < f + 24; x++) if (key(im.get(x, y)) === '#93b2dc') { if (y < hy) hy = y; if (y <= hy + 2) { hx += x; n++; } }
    if (n) {
      hx = Math.round(hx / n);
      for (const s of [-1, 1]) for (const [dx, dy] of [[4, 1], [5, 0], [6, -1], [6, -2], [7, -3], [6, -4]]) { const x = hx + s * dx, y = hy + dy; for (const [a, b] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) if (x + a >= f && x + a < f + 32 && !out.get(x + a, y + b)[3]) out.set(x + a, y + b, INK); }
      out.draw(im, f, 0, 32, 32, f, 0);
      for (const s of [-1, 1]) for (const [dx, dy, c] of [[4, 1, '#c79a5a'], [5, 0, '#c79a5a'], [6, -1, '#e8c88a'], [6, -2, '#e8c88a'], [7, -3, '#fff4d0'], [6, -4, '#fff4d0']]) { const x = hx + s * dx; if (x >= f && x < f + 32) out.set(x, hy + dy, c); }
    } else out.draw(im, f, 0, 32, 32, f, 0);
  }
  return out;
});
console.log('extras:', Object.entries(SPR).map(([k, v]) => `${k}: ['extra', ${v.join(', ')}]`).join(', '));

if (process.argv[2]) {
  // amostra ampliada para conferir
  const ids = ['scarab', 'mummy', 'bandit', 'nomad', 'sunpriest', 'scorpion', 'scorpqueen', 'snake', 'wolf', 'yeti', 'iceguard', 'sentinel', 'witch', 'wraith', 'yetiking'];
  const m = new Img(32 * 18, 34 * 15);
  m.rect(0, 0, m.w, m.h, '#8a9a8a');
  ids.forEach((id, r) => { let x = 0; for (const a of ['Idle', 'Walk', 'Attack', 'Hurt', 'Death']) { const s = load(`${A}chars/${id}/${a}.png`); const n = Math.min(4, s.w / 32); for (let k = 0; k < n && x < m.w; k++) { m.draw(s, k * 32, 0, 32, 32, x, r * 34); x += 32; } } });
  m.scaled(3).save(process.argv[2] + '/chars.png');
  const e = new Img(ex.w, ex.h); e.rect(0, 0, e.w, 80, '#e6bd74'); e.rect(0, 80, e.w, 80, '#dbe8f5'); e.draw(ex, 0, 0, ex.w, ex.h, 0, 0); e.scaled(4).save(process.argv[2] + '/extras.png');
}
