'use strict';
/*
 * Desenho do terreno.
 *
 * Lugares fechados (construções e cavernas) usam o Tileset.png do Ecos, com encaixe de paredes pelos vizinhos que são piso.
 * Ao ar livre: areia, terra ou lajotas por baixo; grama por cima, com bordas encaixadas em quartos de tile; penhascos e
 * muralhas como platôs (topo, beirada, face e base); mata com árvores de verdade. O mar e a espuma da praia são animados
 * e desenhados a cada quadro (drawSea), por baixo e por cima do mapa já pronto.
 *
 * plan() decide tudo (o que é grama, onde vai cada árvore, qual pedaço de praia); render() pinta num canvas.
 */
DG.Tiles = {
  VOID: 53,
  FLOOR: 40,
  FLOOR_VARIANTS: [41, 42, 59, 60, 61, 78, 79, 80, 66, 135],
  CIRCLE: [129, 130, 148, 149], // círculo 2x2 no piso (altar / alçapão)
  CIRCLE_CRACKED: [167, 168, 186, 187],

  // peças de parede dos interiores (índices do Tileset.png)
  W: {
    top: [21, 22, 23, 22, 21], // piso abaixo: topo + face de tijolos
    bottom: [97, 98, 99, 98], // piso acima
    left: [39, 39, 39, 58, 77], // piso à direita
    right: [43, 43, 43, 62, 81], // piso à esquerda
    thinH: [173], // piso acima e abaixo
    thinV: [39], // piso dos dois lados
    tl: 20, tr: 24, bl: 96, br: 100, // cantos externos (piso só na diagonal)
    endL: 172, endR: 174, endT: 139, endB: 177,
    pillar: 28,
    crackV: 58, crackH: 45, // paredes rachadas (passagem secreta)
  },

  // platôs: [folha, x, y, linhas] com 4 colunas; linhas: 0 topo, 1-2 meio, 3 beirada, depois as faces e, por último, a base
  PLATEAU: { grey: ['isle', 432, 16, 7], brown: ['isle', 512, 16, 6], castle: ['fort', 16, 32, 7] },

  // praia: linha (em tiles) da folha da ilha; 9 quadros a partir da coluna 17 (ou 1, nos cantos internos)
  SHORE: { NW: [17, 1], NE: [17, 6], SW: [17, 16], SE: [17, 22], N: [17, 3], N2: [17, 5], W: [17, 8], W2: [17, 12], E: [17, 10], E2: [17, 14], S: [17, 18], S2: [17, 20], nw: [1, 19], ne: [1, 15], sw: [1, 17], se: [1, 13] },

  CAVE_TINT: '#a0683a',

  biome: null, // null (ilha e fortaleza), 'desert' ou 'snow': o do último mapa criado
  /** O que cresce em cada região, conforme o céu. big: árvores; low: mata baixa; tiny: brotos; shore: beira d'água; peak e peakLow: alto dos penhascos. */
  FLORA: {
    day: { big: ['oak', 'pine', 'pineBig', 'oakTall', 'oak', 'fOak'] },
    dusk: { big: ['pine', 'pineBig', 'pineBig', 'fPine', 'oak'] },
    night: { big: ['fPine', 'fOak', 'pine', 'fTree'] },
    desert: {
      big: ['palm', 'palm2', 'palmTall', 'palm', 'palm2'], low: ['oBushM', 'fern', 'oBushL', 'fern'], tiny: ['oBushS', 'fern', 'oSprout', 'oBushS'], hide: 'oBushS',
      shore: ['oBushS', 'fern', 'oSprout'], shoreRock: ['rock1', 'rock4', 'rock5', 'rock6', 'rock3'],
      peak: ['cactusL', 'cactusM', 'deadTree', 'cactusM', 'cactusL'], peakLow: ['cactusS', 'rock1', 'skull', 'cactusS', 'rock6', 'bushS'],
      grass: ['oTuft1', 'oTuft2', 'oTuft3', 'flower1', 'oTuft2', 'flower3', 'berries'], sand: ['peb1', 'peb2', 'tuft1', 'bone', 'peb3', 'tuft3'],
    },
    snow: {
      big: ['pineBig', 'pine', 'pineBig', 'fPine', 'pine', 'deadSnow'], low: ['bushM', 'snowPile', 'bushL', 'snowPile'], tiny: ['bushS', 'pineSmall', 'snowPile', 'sprout'], hide: 'bushS',
      shore: ['iceS', 'pineSmall', 'iceM'], shoreRock: ['snowRock', 'rock1', 'snowRock', 'iceS', 'rock5'],
      peak: ['pine', 'pineSmall', 'iceM', 'deadSnow', 'pineSlim'], peakLow: ['snowRock', 'iceS', 'snowPile', 'rock1', 'snowRock'],
      grass: ['tuft1', 'tuft2', 'tuft3', 'peb2', 'tuft2'], sand: ['peb1', 'peb2', 'peb3', 'stick', 'tuft1'],
    },
  },

  wallTile(isFloor, x, y, seed) {
    const n = isFloor(x, y - 1), s = isFloor(x, y + 1), w = isFloor(x - 1, y), e = isFloor(x + 1, y);
    const W = this.W;
    const v = (arr) => arr[Math.floor(DG.hash2(x, y, seed) * arr.length)];
    const count = n + s + w + e;
    if (count === 4) return W.pillar;
    if (count === 3) {
      if (!e) return W.endL; // parede continua para a direita
      if (!w) return W.endR; // continua para a esquerda
      if (!s) return W.endT; // continua para baixo
      return W.endB; // continua para cima
    }
    if (n && s) return v(W.thinH);
    if (w && e) return v(W.thinV);
    if (s && e) return W.br; // canto côncavo
    if (s && w) return W.bl;
    if (n && e) return W.tr;
    if (n && w) return W.tl;
    if (s) return v(W.top);
    if (n) return v(W.bottom);
    if (e) return v(W.left);
    if (w) return v(W.right);
    // só diagonais
    if (isFloor(x + 1, y + 1)) return W.tl;
    if (isFloor(x - 1, y + 1)) return W.tr;
    if (isFloor(x + 1, y - 1)) return W.bl;
    if (isFloor(x - 1, y - 1)) return W.br;
    return this.VOID;
  },

  floorTile(x, y, seed) {
    const h = DG.hash2(x, y, seed + 17);
    if (h < 0.13) return this.FLOOR_VARIANTS[Math.floor(DG.hash2(x, y, seed + 3) * this.FLOOR_VARIANTS.length)];
    return this.FLOOR;
  },

  /** Ruído suave (0 a 1): manchas de grama. */
  noise(x, y, size, seed) {
    const fx = x / size, fy = y / size, ix = Math.floor(fx), iy = Math.floor(fy);
    const u = fx - ix, v = fy - iy, s = (t) => t * t * (3 - 2 * t);
    const h = (a, b) => DG.hash2(ix + a, iy + b, seed);
    return DG.lerp(DG.lerp(h(0, 0), h(1, 0), s(u)), DG.lerp(h(0, 1), h(1, 1), s(u)), s(v));
  },

  // ------------------------------------------------------------------ plano
  plan(dun) {
    const { W, H, zone, grid, tunnel, water, seed } = dun, Z = DG.ZONE, n = W * H;
    const at = (x, y) => (x < 0 || y < 0 || x >= W || y >= H ? -1 : y * W + x);
    const floor = (x, y) => { const i = at(x, y); return i >= 0 && grid[i] === 1 && !tunnel[i]; };
    const wet = (x, y) => { const i = at(x, y); return i >= 0 && water[i] === 1; };
    const inRoom = new Uint8Array(n);
    for (const r of dun.rooms) for (let y = r.y; y < r.y + r.h; y++) for (let x = r.x; x < r.x + r.w; x++) inRoom[y * W + x] = 1;

    // trilhas: de cada passagem até o meio da clareira
    const trail = new Uint8Array(n);
    for (const r of dun.rooms) {
      if (r.zone !== Z.wood) continue;
      const gates = [];
      for (let x = r.x; x < r.x + r.w; x++) for (const y of [r.y - 1, r.y + r.h]) if (floor(x, y)) gates.push([x, y]);
      for (let y = r.y; y < r.y + r.h; y++) for (const x of [r.x - 1, r.x + r.w]) if (floor(x, y)) gates.push([x, y]);
      for (const [gx, gy] of gates) {
        const len = Math.ceil(DG.dist(gx, gy, r.cx, r.cy));
        for (let k = 0; k <= len; k++) {
          const bend = Math.sin((k / len) * Math.PI) * 1.4 * (DG.hash2(r.id, gates.length, seed) > 0.5 ? 1 : -1);
          const x = Math.round(DG.lerp(gx, r.cx, k / len) + bend * (gy < r.y || gy >= r.y + r.h ? 1 : 0)), y = Math.round(DG.lerp(gy, r.cy, k / len) + bend * (gx < r.x || gx >= r.x + r.w ? 1 : 0));
          for (const [a, b] of [[0, 0], [1, 0], [0, 1]]) { const j = at(x + a, y + b); if (j >= 0) trail[j] = 1; }
        }
      }
    }

    // distância até o piso mais próximo
    const far = new Uint8Array(n).fill(99);
    let q = [];
    for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) if (floor(x, y)) { far[y * W + x] = 0; q.push(y * W + x); }
    for (let d = 1; q.length && d < 12; d++) {
      const nx = [];
      for (const i of q) for (const j of [i % W ? i - 1 : -1, i % W < W - 1 ? i + 1 : -1, i - W, i + W]) if (j >= 0 && j < n && far[j] === 99) { far[j] = d; nx.push(j); }
      q = nx;
    }

    // P: platôs (penhasco e muralha); shore: areia que encosta na água; grass: grama
    const plateau = new Uint8Array(n), grass = new Uint8Array(n);
    const shore = new Map();
    for (let y = 0; y < H; y++)
      for (let x = 0; x < W; x++) {
        const i = y * W + x, z = zone[i];
        if (z < 2 || water[i]) continue;
        const N = wet(x, y - 1), S = wet(x, y + 1), L = wet(x - 1, y), R = wet(x + 1, y);
        const v = (k) => ((x * 7 + y * 3) & 1 ? k + '2' : k);
        const parts = [];
        if (N && L) parts.push('NW'); else if (N && R) parts.push('NE'); else if (S && L) parts.push('SW'); else if (S && R) parts.push('SE');
        else if (N && S) parts.push(v('N'), v('S')); else if (L && R) parts.push(v('W'), v('E'));
        else if (N) parts.push(v('N')); else if (S) parts.push(v('S')); else if (L) parts.push(v('W')); else if (R) parts.push(v('E'));
        else if (wet(x - 1, y - 1)) parts.push('nw'); else if (wet(x + 1, y - 1)) parts.push('ne'); else if (wet(x - 1, y + 1)) parts.push('sw'); else if (wet(x + 1, y + 1)) parts.push('se');
        if (parts.length) { shore.set(i, parts); continue; }
        const f = floor(x, y);
        if (!f && (z === Z.cliff || z === Z.keep)) { plateau[i] = 1; continue; }
        const m = this.noise(x, y, 4, seed + 5);
        if (z === Z.wood) grass[i] = !f || (inRoom[i] && !trail[i] && m > 0.12) ? 1 : 0;
        else if (z === Z.beach) grass[i] = f && m > 0.74 ? 1 : 0;
        else if (z === Z.cliff) grass[i] = m > (dun.biome === 'snow' ? 0.34 : 0.6) ? 1 : 0;
        else grass[i] = f && m > 0.76 ? 1 : 0;
      }

    // árvores, arbustos e pedras
    const things = [];
    const H2 = (x, y, k) => DG.hash2(x, y, seed + k);
    const put = (spr, x, y, o = {}) => things.push({ spr, x: Math.round(x), y: Math.round(y), flip: H2(x, y, 7) > 0.5, a: 1, ...o });
    const F = this.FLORA[dun.sky], hide = F.hide || 'bushS';
    const pick = (arr, h) => arr[Math.min(arr.length - 1, Math.floor(h * arr.length))];
    const big = F.big, low = F.low || ['bushM', 'bushL', 'bushM', 'fSmall'], tiny = F.tiny || ['bushS', 'sprout', 'bushS', 'pineSmall'];
    const secret = (i) => (dun.hidden[i] ? undefined : dun.secretCellIndex.get(i));
    for (let y = 0; y < H; y++)
      for (let x = 0; x < W; x++) {
        const i = y * W + x, z = zone[i];
        if (z < 2 || water[i] || floor(x, y)) continue;
        const h = H2(x, y, 11), cx = x * 16 + 8, by = y * 16 + 15, sc = secret(i);
        if (sc) {
          if (!plateau[i]) put(hide, cx, by, sc.kind === 'crack' ? { tint: '#9a6a3a', d: far[i] } : { d: far[i] });
          continue;
        }
        const up = floor(x, y - 1) || floor(x, y - 2); // na beira de baixo de uma clareira: só mata baixa, para não tapar o herói
        if (z === Z.beach || shore.has(i)) {
          if (h < 0.5) put(pick(F.shoreRock || ['rock1', 'rock4', 'rock5', 'rock6', 'boulder', 'rock3'], h * 2), cx, by, { d: far[i], still: true });
          else put(pick(F.shore || ['bushS', 'sprout', 'pineSmall'], (h - 0.5) * 2), cx, by, { d: far[i] });
        } else if (z === Z.wood) {
          if (up) {
            if ((x + y) & 1) put(pick(low, h), cx + (h - 0.5) * 4, by, { d: far[i] });
            else put(pick(tiny, h), cx, by + 1, { d: far[i] });
          } else if ((x + y) & 1) put(pick(big, h), cx + (H2(x, y, 13) - 0.5) * 6, by + (H2(x, y, 14) - 0.5) * 4, { d: far[i] });
          else if (far[i] === 1) put(pick(F.tiny || ['bushS', 'bushM', 'sprout', 'pineSmall'], h), cx, by, { d: far[i] });
        }
      }
    // mato sobre os platôs do penhasco
    const depthOf = (x, y) => {
      let d = 1;
      for (; d < 6; d++) { const j = at(x, y + d); if (j < 0 || (!plateau[j] && zone[j] < 2)) return 9; if (!plateau[j]) return d; }
      return 9;
    };
    dun.plan = { plateau, grass, shore, far, depthOf, at, floor, inRoom };
    for (let y = 1; y < H - 1; y++)
      for (let x = 1; x < W - 1; x++) {
        const i = y * W + x;
        if (!plateau[i] || zone[i] !== Z.cliff || depthOf(x, y) < 5 || !plateau[i - 1] || !plateau[i + 1] || !plateau[i - W]) continue;
        const h = H2(x, y, 21);
        if (h < 0.05) put(pick(F.peak || ['pine', 'pineSmall', 'fPineS', 'pineSlim'], h * 20), x * 16 + 8, y * 16 + 13, { d: far[i], high: true });
        else if (h < 0.13) put(pick(F.peakLow || ['rock1', 'rock3', 'bushS', 'sprout2', 'rock6'], (h - 0.05) * 12.5), x * 16 + 8, y * 16 + 12, { d: far[i], high: true, still: true });
      }
    things.sort((a, b) => a.y - b.y || a.x - b.x);
    // Só o que pode ficar na frente ou atrás de alguém é ordenado com os personagens a cada quadro (e balança); o resto
    // é gravado no mapa. Quem fica na frente de uma árvore ordenada também precisa ser ordenado, para cobri-la.
    const live = new Set(), rows = [];
    for (const t of things) {
      const [, , , w, h] = DG.SPR[t.spr], l = t.x - w / 2 - 2, r = t.x + w / 2 + 2, top = t.y - h;
      let on = false;
      if (t.d <= 4) {
        const c1 = Math.floor(r / 16), r1 = Math.floor((t.y + 26) / 16); // alguém de pé na célula ocupa até uns 26 px acima
        for (let y = Math.floor(top / 16); y <= r1 && !on; y++) for (let x = Math.floor(l / 16); x <= c1 && !on; x++) on = floor(x, y) || !!secret(y * W + x);
        for (let k = Math.max(0, (top / 16) | 0); k <= (t.y / 16 | 0) && !on; k++) on = (rows[k] || []).some((u) => u.x + u.w > l + 3 && u.x - u.w < r - 3 && u.y > top + 3);
      }
      if (!on) continue;
      live.add(t);
      (rows[(t.y / 16) | 0] = rows[(t.y / 16) | 0] || []).push({ x: t.x, y: t.y, w: w / 2 });
    }
    dun.scenery = things.filter((t) => live.has(t));
    // (o que é gravado na beira d'água ficaria cortado pelas ondas, desenhadas por cima do mapa)
    dun.baked = things.filter((t) => !live.has(t) && !shore.has(((t.y - 8) >> 4) * W + (t.x >> 4)));
    // por linha do mapa, para achar depressa o que está na tela
    dun.sceneRows = [];
    for (const t of dun.scenery) (dun.sceneRows[(t.y / 16) | 0] = dun.sceneRows[(t.y / 16) | 0] || []).push(t);
    // água: pedras e reflexos
    dun.sea = [];
    for (let y = 1; y < H - 1; y++)
      for (let x = 1; x < W - 1; x++) {
        const i = y * W + x;
        if (!water[i] || !water[i - 1] || !water[i + 1] || !water[i - W] || !water[i + W]) continue;
        const h = H2(x, y, 31);
        if (h < 0.022) dun.sea.push({ x, y, rock: pick([1, 5, 7, 9], h / 0.022) });
        else if (h < 0.16) dun.sea.push({ x, y, glint: h * 40 });
      }
  },

  // ------------------------------------------------------------------ pintura
  /** Folha de cenário, já com as cores da região. */
  sheet(name) {
    const b = this.biome && DG.PATH.biomes[this.biome][name];
    return DG.Assets.get(b || DG.PATH[name]);
  },
  sprite(ctx, key, x, y, flip = false) {
    const [s, sx, sy, w, h] = DG.SPR[key];
    const left = Math.round(x - w / 2), top = Math.round(y - h);
    if (!flip) return ctx.drawImage(this.sheet(s), sx, sy, w, h, left, top, w, h);
    ctx.save();
    ctx.translate(left + w, top);
    ctx.scale(-1, 1);
    ctx.drawImage(this.sheet(s), sx, sy, w, h, 0, 0, w, h);
    ctx.restore();
  },

  /** Refaz o plano e redesenha a parte do mapa em volta das células que mudaram (e das árvores que mudaram de camada). */
  repaint(dun, cells) {
    const { W } = dun, key = (t) => t.x + ',' + t.y + ',' + t.spr;
    const before = new Map(dun.baked.map((t) => [key(t), t]));
    this.plan(dun);
    let x0 = 1e9, y0 = 1e9, x1 = -1, y1 = -1;
    const grow = (a, b, c, d) => { x0 = Math.min(x0, a); y0 = Math.min(y0, b); x1 = Math.max(x1, c); y1 = Math.max(y1, d); };
    for (const i of cells) grow((i % W) - 4, ((i / W) | 0) - 4, (i % W) + 4, ((i / W) | 0) + 4);
    const tree = (t) => { const [, , , w, h] = DG.SPR[t.spr]; grow(Math.floor((t.x - w / 2) / 16), Math.floor((t.y - h) / 16), Math.floor((t.x + w / 2) / 16), Math.floor(t.y / 16)); };
    for (const t of dun.baked) if (!before.delete(key(t))) tree(t);
    for (const t of before.values()) tree(t);
    this.render(dun, x0, y0, x1, y1);
  },

  /** Pré-renderiza o mapa num canvas: inteiro na primeira vez, depois só o retângulo de tiles pedido. */
  render(dun, x0 = 0, y0 = 0, x1 = dun.W - 1, y1 = dun.H - 1) {
    let c = dun.canvas;
    if (!c) {
      c = document.createElement('canvas');
      c.width = dun.W * 16;
      c.height = dun.H * 16;
      this.plan(dun);
    }
    x0 = Math.max(0, x0); y0 = Math.max(0, y0); x1 = Math.min(dun.W - 1, x1); y1 = Math.min(dun.H - 1, y1);
    const ctx = c.getContext('2d');
    const { W, seed, zone, water } = dun, P = dun.plan, Z = DG.ZONE;
    ctx.save();
    ctx.beginPath();
    ctx.rect(x0 * 16, y0 * 16, (x1 - x0 + 1) * 16, (y1 - y0 + 1) * 16);
    ctx.clip();
    ctx.imageSmoothingEnabled = false;
    ctx.clearRect(x0 * 16, y0 * 16, (x1 - x0 + 1) * 16, (y1 - y0 + 1) * 16);
    const isle = this.sheet('isle'), fort = this.sheet('fort');
    // cavernas: terra na ilha, arenito escuro no deserto e gelo azul na neve
    const green = this.sheet('isleBase'), oasis = (i) => dun.biome === 'desert' && zone[i] !== Z.cliff;
    const inside = this.sheet('tileset'), cave = DG.Gfx.recolored(inside, dun.biome === 'snow' ? '#3a86d0' : this.CAVE_TINT, dun.biome === 'snow' ? 0.6 : 0.75);
    const tile = (id, x, y, sheet) => ctx.drawImage(sheet, (id % 19) * 16, Math.floor(id / 19) * 16, 16, 16, x * 16, y * 16, 16, 16);
    const isFloor = (x, y) => (P.floor(x, y) ? 1 : 0);
    const each = (fn) => { for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) fn(x, y, y * W + x); };

    // chão
    each((x, y, i) => {
      if (water[i]) return;
      const z = zone[i], px = x * 16, py = y * 16;
      if (z < 2) {
        ctx.fillStyle = z === Z.cave ? '#120c0a' : '#100d18';
        ctx.fillRect(px, py, 16, 16);
        return;
      }
      const h = DG.hash2(x, y, seed + 41);
      if (z === Z.beach || P.shore.has(i) || (z === Z.wood && dun.sky === 'day') || dun.biome === 'desert') ctx.drawImage(isle, 352 + (h > 0.8 ? 16 : 0), 384 + (h > 0.9 ? 16 : 0), 16, 16, px, py, 16, 16);
      else if (z === Z.keep) {
        ctx.drawImage(fort, h > 0.93 ? 128 : 112, h > 0.93 ? 95 : 79, 16, 16, px, py, 16, 16);
        ctx.fillStyle = 'rgba(44,32,58,0.42)'; // mais escuro que o alto das muralhas
        ctx.fillRect(px, py, 16, 16);
      }
      else ctx.drawImage(fort, h > 0.72 ? 254 : 240, h > 0.86 ? 206 : 192, 15, 15, px, py, 16, 16);
    });

    // grama, em quartos de tile
    // no deserto há dois tapetes: a grama do oásis e as ondas de areia; um não emenda no outro
    const G = (x, y, own) => { const j = P.at(x, y); return j < 0 || zone[j] < 2 || (P.grass[j] === 1 && oasis(j) === own); };
    each((x, y, i) => {
      if (!P.grass[i]) return;
      const h = DG.hash2(x, y, seed + 43), own = oasis(i), mat = own ? green : isle;
      for (let k = 0; k < 4; k++) {
        const qx = k & 1, qy = k >> 1, dx = qx ? 1 : -1, dy = qy ? 1 : -1;
        const a = G(x + dx, y, own), b = G(x, y + dy, own), d = G(x + dx, y + dy, own);
        let sx, sy;
        if (a && b && d) { sx = 192 + (h > 0.72 ? 16 : 0) + qx * 8; sy = 448 + (h > 0.86 ? 16 : 0) + qy * 8; }
        else if (a && b) { sx = qx ? 104 : 112; sy = qy ? 472 : 480; }
        else if (a) { sx = 192 + (x & 1) * 16 + qx * 8; sy = 432 + qy * 56; }
        else if (b) { sx = 176 + qx * 56; sy = 448 + (y & 1) * 16 + qy * 8; }
        else { sx = 176 + qx * 56; sy = 432 + qy * 56; }
        ctx.drawImage(mat, sx, sy, 8, 8, x * 16 + qx * 8, y * 16 + qy * 8, 8, 8);
      }
    });

    // miudezas do chão
    each((x, y, i) => {
      if (zone[i] < 2 || water[i] || P.shore.has(i) || P.plateau[i]) return;
      const h = DG.hash2(x, y, seed + 47), z = zone[i], g = P.grass[i];
      const pick = (arr, top) => arr[Math.floor((h / top) * arr.length)];
      const X = x * 16 + 8, Y = y * 16 + 12;
      const F = this.FLORA[dun.sky];
      if (F.sand) {
        if (g && (oasis(i) || dun.biome === 'snow') && h < 0.1) this.sprite(ctx, pick(F.grass, 0.1), X, Y);
        else if (h < 0.045) this.sprite(ctx, pick(F.sand, 0.045), X, Y);
        return;
      }
      if (g && h < 0.13) this.sprite(ctx, pick(dun.sky === 'day' ? ['flower1', 'flower2', 'flower3', 'tuft1', 'tuft2', 'tuft3', 'tuft2', 'berries'] : ['fFlower1', 'fFlower2', 'tuft1', 'tuft2', 'tuft3', 'tuft3', 'berries', 'fFlower3'], 0.13), X, Y);
      else if (!g && h < 0.055) this.sprite(ctx, pick(z === Z.keep ? ['peb1', 'peb2', 'tuft1', 'tuft3'] : z === Z.beach ? ['peb1', 'peb2', 'peb3', 'log1', 'log2'] : ['peb1', 'peb2', 'peb3', 'tuft1', 'tuft2', 'stick'], 0.055), X, Y);
    });

    // platôs
    const PL = (x, y) => { const j = P.at(x, y); return j < 0 || P.plateau[j] === 1 || (zone[j] < 2 && !P.floor(x, y)); };
    const rowOf = (x, y) => {
      const d = P.depthOf(x, y);
      let u = 1;
      while (u < 5 && PL(x, y - u)) u++;
      const T = d >= 6 ? 9 : u + d - 1;
      return { d, u, T, kind: d === 1 ? 'base' : d === 2 && T > 2 ? 'face' : (d === 2 && T === 2) || d === 3 ? 'lip' : u === 1 ? 'top' : 'mid' };
    };
    const surface = (k) => k === 'mid' || k === 'top';
    each((x, y, i) => {
      if (!P.plateau[i]) return;
      const st = this.PLATEAU[zone[i] === Z.keep ? 'castle' : dun.sky === 'day' ? 'brown' : 'grey'];
      const img = this.sheet(st[0]), rows = st[3], r = rowOf(x, y);
      const open = (dx) => { const j = P.at(x + dx, y); return !PL(x + dx, y) || (surface(r.kind) && j >= 0 && P.plateau[j] && !surface(rowOf(x + dx, y).kind) && rowOf(x + dx, y).d < 3); };
      const L = open(-1), R = open(1), vary = DG.hash2(x, y, seed + 57), mid = surface(r.kind) ? 1 + (vary > 0.5 ? 1 : 0) : 1 + (x & 1);
      const row = r.kind === 'top' ? 0 : r.kind === 'mid' ? 1 + (DG.hash2(x, y, seed + 51) > 0.5 ? 1 : 0) : r.kind === 'lip' ? 3 : r.kind === 'face' ? (rows > 6 ? 4 + (y & 1) : 4) : rows - 1;
      const cell = (sr, oy, oh) => {
        const src = (col, ox, ow) => ctx.drawImage(img, st[1] + col * 16 + ox, st[2] + sr * 16 + oy, ow, oh, x * 16 + ox, y * 16 + oy, ow, oh);
        if (L && R) { src(0, 0, 8); src(3, 8, 8); } else src(L ? 0 : R ? 3 : mid, 0, 16);
      };
      if (r.kind === 'mid' && !L && !R && vary < 0.62) {
        // a maior parte do alto é lisa: assim o desenho não se repete a cada dois tiles
        if (st[0] === 'fort') ctx.drawImage(img, 32, 48, 16, 16, x * 16, y * 16, 16, 16);
        else ctx.drawImage(img, st[1] === 432 ? 460 : 530, 36, 1, 1, x * 16, y * 16, 16, 16);
      } else if (r.T === 1) { cell(3, 0, 9); cell(rows - 1, 9, 7); } else cell(row, 0, 16);
      if (r.u === 1 && r.kind === 'lip') cell(0, 0, 5);
      const sc = dun.hidden[i] ? null : dun.secretCellIndex.get(i);
      if (sc && sc.kind === 'crack') this.crack(ctx, x * 16, y * 16);
      else if (st[0] === 'fort' && r.kind === 'face' && !L && !R && DG.hash2(x, y, seed + 53) < 0.12) ctx.drawImage(fort, 128, 32, 16, 16, x * 16, y * 16, 16, 16);
      else if (st[0] === 'isle' && surface(r.kind) && !L && !R && DG.hash2(x, y, seed + 55) < 0.16) this.sprite(ctx, ['tuft1', 'tuft2', 'tuft3'][x % 3], x * 16 + 8, y * 16 + 12);
    });

    // sombras ao pé de penhascos, muralhas e árvores
    each((x, y, i) => {
      if (zone[i] < 2 || !P.floor(x, y)) return;
      const j = P.at(x, y - 1);
      if (j < 0 || P.floor(x, y - 1) || water[j]) return;
      const k = P.plateau[j] || zone[j] < 2 ? 0.3 : 0.16;
      for (let s = 0; s < 4; s++) { ctx.fillStyle = `rgba(20,12,40,${k * (1 - s / 4)})`; ctx.fillRect(x * 16, y * 16 + s * 2, 16, 2); }
    });

    // lugares fechados
    each((x, y, i) => {
      if (zone[i] >= 2) return;
      const sheet = zone[i] === Z.cave ? cave : inside;
      if (P.floor(x, y)) return tile(dun.floorDeco.get(i) ?? this.floorTile(x, y, seed), x, y, sheet);
      const sc = dun.secretCellIndex.get(i);
      tile(sc && sc.kind === 'crack' ? (sc.orient === 'V' ? this.W.crackV : this.W.crackH) : this.wallTile(isFloor, x, y, seed), x, y, sheet);
    });

    // mata ao longe
    for (const t of dun.baked) if (t.y > y0 * 16 && t.y < y1 * 16 + 90 && t.x > x0 * 16 - 32 && t.x < x1 * 16 + 48) this.sprite(ctx, t.spr, t.x, t.y, t.flip);
    ctx.restore();
    dun.canvas = c;
    return c;
  },

  /** Rachadura desenhada sobre a pedra (passagem secreta ao ar livre). */
  crack(ctx, x, y) {
    ctx.fillStyle = '#17121f';
    for (const [a, b, w, h] of [[7, 1, 2, 3], [6, 4, 2, 2], [8, 5, 3, 1], [7, 6, 2, 3], [5, 8, 3, 1], [8, 9, 2, 3], [10, 11, 2, 1], [6, 12, 3, 2], [4, 9, 2, 1], [11, 4, 1, 2]]) ctx.fillRect(x + a, y + b, w, h);
    ctx.fillStyle = 'rgba(255,255,255,0.28)';
    for (const [a, b, h] of [[9, 1, 3], [9, 7, 2], [10, 9, 2]]) ctx.fillRect(x + a, y + b, 1, h);
  },

  /** Mar por baixo do mapa (a água é transparente no canvas do mapa). */
  drawSeaBelow(ctx, dun, x, y, w, h, t) {
    const isle = this.sheet('isle');
    ctx.drawImage(isle, 404, 388, 1, 1, x, y, w, h); // a cor sai da própria folha, para casar com as ondas e as pedras
    for (const s of dun.sea) {
      const X = s.x * 16, Y = s.y * 16;
      if (X < x - 16 || Y < y - 16 || X > x + w || Y > y + h) continue;
      if (s.rock) ctx.drawImage(isle, 176 + (Math.floor(t * 4) % 4) * 16, s.rock * 16, 16, 16, X, Y, 16, 16);
      else {
        const a = Math.sin(t * 1.3 + s.glint * 5);
        if (a < 0) continue;
        ctx.globalAlpha = a * 0.75;
        ctx.fillStyle = '#9be8f5';
        const ox = Math.round(Math.sin(t * 0.7 + s.glint) * 2);
        ctx.fillRect(X + 3 + ox, Y + 6, 7, 1);
        ctx.fillRect(X + 7 + ox, Y + 8, 5, 1);
        ctx.globalAlpha = 1;
      }
    }
  },
  /** Ondas quebrando na areia, por cima do mapa. */
  drawShore(ctx, dun, x, y, w, h, t) {
    const isle = this.sheet('isle'), f = Math.floor(t * 5.5) % 9, S = dun.plan.shore, W = dun.W;
    const x0 = Math.max(0, Math.floor(x / 16)), y0 = Math.max(0, Math.floor(y / 16)), x1 = Math.min(W - 1, Math.floor((x + w) / 16)), y1 = Math.min(dun.H - 1, Math.floor((y + h) / 16));
    for (let b = y0; b <= y1; b++)
      for (let a = x0; a <= x1; a++) {
        const parts = S.get(b * W + a);
        if (!parts) continue;
        parts.forEach((k, n) => {
          const [c, r] = this.SHORE[k], sx = (c + f) * 16, sy = r * 16;
          if (parts.length === 1) return ctx.drawImage(isle, sx, sy, 16, 16, a * 16, b * 16, 16, 16);
          const tall = k[0] === 'W' || k[0] === 'E', ox = tall ? n * 8 : 0, oy = tall ? 0 : n * 8, ow = tall ? 8 : 16, oh = tall ? 16 : 8;
          ctx.drawImage(isle, sx + ox, sy + oy, ow, oh, a * 16 + ox, b * 16 + oy, ow, oh);
        });
      }
  },

  /** Árvore ou arbusto: a copa balança com o vento e fica transparente quando há um herói atrás. */
  drawScenery(ctx, t, game) {
    const [s, sx, sy, w, h] = DG.SPR[t.spr];
    let img = this.sheet(s);
    if (t.tint) img = DG.Gfx.recolored(img, t.tint, 0.85);
    const behind = h > 20 && game.players.some((p) => p.y < t.y && p.y > t.y - h + 6 && Math.abs(p.x - t.x) < w / 2 + 3);
    t.a += ((behind ? 0.45 : 1) - t.a) * 0.15;
    if (t.a < 0.98) ctx.globalAlpha = t.a;
    const left = t.x - (w >> 1), top = t.y - h;
    const sway = t.still ? 0 : Math.round(Math.sin(game.time * 1.4 + t.x * 0.03 + t.y * 0.05) * 0.8);
    const cut = Math.round(h * 0.55);
    if (t.flip) {
      ctx.save();
      ctx.translate(left + w, top);
      ctx.scale(-1, 1);
      ctx.drawImage(img, sx, sy, w, cut, -sway, 0, w, cut);
      ctx.drawImage(img, sx, sy + cut, w, h - cut, 0, cut, w, h - cut);
      ctx.restore();
    } else {
      ctx.drawImage(img, sx, sy, w, cut, left + sway, top, w, cut);
      ctx.drawImage(img, sx, sy + cut, w, h - cut, left, top + cut, w, h - cut);
    }
    ctx.globalAlpha = 1;
  },
};
