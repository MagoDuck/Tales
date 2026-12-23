'use strict';
/* Mapa em tempo de execução: colisão, linha de visão dos inimigos e tiros, campo de fluxo (perseguição), exploração e segredos. */
DG.Dungeon = class {
  constructor(data) {
    Object.assign(this, data);
    const n = this.W * this.H;
    this.blockers = new Uint8Array(n); // portas fechadas etc.
    this.explored = new Uint8Array(n);
    this.hidden = new Uint8Array(n); // células de segredos fechados, disfarçadas de terreno (disguise)
    this.floorDeco = new Map();
    this.secretCellIndex = new Map();
    for (const s of this.secrets) for (const c of s.cells) this.secretCellIndex.set(c[1] * this.W + c[0], s);
    this.flow = new Int16Array(n);
    this.flowQueue = new Int32Array(n);
    this.flowTarget = -1;
    this.flowTimer = 0;
    this.canvas = null; // desenhado no primeiro render()
    DG.Tiles.biome = this.biome; // cores do cenário
    this.classify();
  }

  /**
   * water: mar (não se anda, mas atira-se por cima).
   */
  classify() {
    const { W, H } = this, Z = DG.ZONE, n = W * H;
    const looksFloor = (i) => this.grid[i] === 1 && !this.tunnel[i];
    const water = (this.water = new Uint8Array(n));
    for (let i = 0; i < n; i++) if (!looksFloor(i) && !this.tunnel[i] && this.zone[i] === Z.beach) water[i] = 1;
    // faixas de terra finas demais no meio do mar somem
    for (let pass = 0; pass < 3; pass++)
      for (let y = 1; y < H - 1; y++)
        for (let x = 1; x < W - 1; x++) {
          const i = y * W + x;
          if (water[i] || this.grid[i] === 1 || this.zone[i] < 2 || this.secretCellIndex.has(i)) continue;
          if ((water[i - 1] && water[i + 1]) || (water[i - W] && water[i + W])) water[i] = 1;
        }
    // e nada de água encostada numa construção
    for (let y = 1; y < H - 1; y++)
      for (let x = 1; x < W - 1; x++) {
        const i = y * W + x;
        if (water[i]) for (let k = 0; k < 9; k++) if (this.zone[i + (((k / 3) | 0) - 1) * W + (k % 3) - 1] < 2) { water[i] = 0; break; }
      }
  }
  /**
   * Tira das praias as pontinhas de 1 ou 2 tiles que só têm mar em volta: ficavam como espinhos no contorno da ilha.
   * Só saem becos sem saída, então nenhum caminho se fecha. O que tem alguma coisa em cima (things) também fica.
   */
  trimShore(things) {
    const { W, H, water, zone, grid } = this, beach = DG.ZONE.beach, taken = new Set();
    for (const t of things) {
      if (!t) continue;
      const rx = t.kind === 'patch' || t.spr === 'tent' ? 32 : 8;
      for (let y = t.y - 18; y <= t.y + (t.kind === 'patch' ? 24 : 0); y += 8) for (let x = t.x - rx; x <= t.x + rx; x += 8) taken.add((y >> 4) * W + (x >> 4));
    }
    const land = (i) => zone[i] === beach && !water[i] && grid[i] === 1 && !this.tunnel[i] && !this.secretCellIndex.has(i) && !taken.has(i);
    for (let again = true; again; ) {
      again = false;
      for (let y = 2; y < H - 2; y++)
        for (let x = 2; x < W - 2; x++) {
          const i = y * W + x;
          if (!land(i)) continue;
          for (const [s, f] of [[1, W], [1, -W], [W, 1], [W, -1]]) {
            // s: ao longo da ponta; f: para onde ela aponta
            if (!water[i - s] || !water[i + f]) continue;
            const cut = water[i + s] ? [i] : land(i + s) && water[i + s + f] && water[i + s * 2] ? [i, i + s] : null;
            if (!cut) continue;
            for (const j of cut) { water[j] = 1; grid[j] = 0; }
            // um tronco comprido que ficou com a ponta na onda vai um pouco para dentro
            for (const t of things) {
              if (!t || !t.flat || !t.spr || DG.SPR[t.spr][3] <= 20) continue;
              for (const j of cut) {
                const mid = (j % W) * 16 + 8, reach = DG.SPR[t.spr][3] / 2 + 14; // meio tile e a espuma
                if (((j / W) | 0) === Math.floor(t.y - 2) >> 4 && Math.abs(t.x - mid) < reach) t.x = Math.round(mid + (t.x < mid ? -reach : reach));
              }
            }
            again = true;
            break;
          }
        }
    }
  }
  /** Detém tiros e golpes? (tudo o que é sólido, menos a água) */
  stopsShot(px, py) {
    const x = Math.floor(px / 16), y = Math.floor(py / 16);
    return this.isSolidCell(x, y) && !(this.inBounds(x, y) && this.water[y * this.W + x]);
  }
  /** Dá para andar em linha reta? (ao contrário da linha de visão, a água atrapalha) */
  walkable(x0, y0, x1, y1) {
    const steps = Math.ceil(DG.dist(x0, y0, x1, y1) / 6);
    for (let i = 1; i < steps; i++) if (this.solidAt(x0 + ((x1 - x0) * i) / steps, y0 + ((y1 - y0) * i) / steps)) return false;
    return true;
  }
  zoneAt(px, py) {
    const x = Math.floor(px / 16), y = Math.floor(py / 16);
    return this.inBounds(x, y) ? this.zone[y * this.W + x] : 255;
  }

  idx(x, y) {
    return y * this.W + x;
  }
  inBounds(x, y) {
    return x >= 0 && y >= 0 && x < this.W && y < this.H;
  }
  isFloorCell(x, y) {
    return this.inBounds(x, y) && this.grid[y * this.W + x] === 1;
  }
  isSolidCell(x, y) {
    if (!this.inBounds(x, y)) return true;
    const i = y * this.W + x;
    return this.grid[i] !== 1 || this.blockers[i] !== 0;
  }
  solidAt(px, py) {
    return this.isSolidCell(Math.floor(px / 16), Math.floor(py / 16));
  }
  /** AABB (em pixels) colide com parede/porta fechada? */
  boxSolid(x, y, w, h) {
    const x0 = Math.floor(x / 16), y0 = Math.floor(y / 16);
    const x1 = Math.floor((x + w - 0.01) / 16), y1 = Math.floor((y + h - 0.01) / 16);
    for (let ty = y0; ty <= y1; ty++) for (let tx = x0; tx <= x1; tx++) if (this.isSolidCell(tx, ty)) return true;
    return false;
  }

  /** Linha de visão por amostragem (paredes e portas fechadas bloqueiam). */
  los(x0, y0, x1, y1) {
    const d = DG.dist(x0, y0, x1, y1);
    const steps = Math.ceil(d / 4);
    for (let i = 1; i < steps; i++) {
      const t = i / steps;
      if (this.stopsShot(x0 + (x1 - x0) * t, y0 + (y1 - y0) * t)) return false;
    }
    return true;
  }

  roomAt(px, py) {
    const tx = Math.floor(px / 16), ty = Math.floor(py / 16);
    for (const r of this.rooms) if (tx >= r.x && tx < r.x + r.w && ty >= r.y && ty < r.y + r.h) return r;
    return null;
  }

  /** Campo de distâncias (BFS) até o herói mais próximo, usado pelos inimigos para contornar paredes. */
  updateFlow(heroes, dt) {
    this.flowTimer -= dt;
    const from = heroes.map((p) => this.idx(Math.floor(p.x / 16), Math.floor((p.y - 3) / 16)));
    const t = from.join();
    if (t === this.flowTarget && this.flowTimer > 0) return;
    this.flowTarget = t;
    this.flowTimer = 0.4;
    const f = this.flow;
    f.fill(-1);
    const q = this.flowQueue;
    let qh = 0, qt = 0;
    for (const i of from) if (f[i] !== 0) {
      f[i] = 0;
      q[qt++] = i;
    }
    const W = this.W;
    while (qh < qt) {
      const c = q[qh++];
      const cd = f[c];
      if (cd > 60) continue;
      const x = c % W, y = (c / W) | 0;
      for (let k = 0; k < 4; k++) {
        const nx = x + (k === 0 ? 1 : k === 1 ? -1 : 0);
        const ny = y + (k === 2 ? 1 : k === 3 ? -1 : 0);
        if (this.isSolidCell(nx, ny)) continue;
        const n = ny * W + nx;
        if (f[n] !== -1) continue;
        f[n] = cd + 1;
        q[qt++] = n;
      }
    }
  }
  /** Direção para descer no campo de fluxo a partir de (px,py). */
  flowDir(px, py) {
    const x = Math.floor(px / 16), y = Math.floor(py / 16);
    const here = this.flow[this.idx(x, y)];
    if (here <= 0) return null;
    let best = here, bx = 0, by = 0;
    for (let dy = -1; dy <= 1; dy++)
      for (let dx = -1; dx <= 1; dx++) {
        if (!dx && !dy) continue;
        const nx = x + dx, ny = y + dy;
        if (this.isSolidCell(nx, ny)) continue;
        if (dx && dy && (this.isSolidCell(x + dx, y) || this.isSolidCell(x, y + dy))) continue; // sem cortar quinas
        const v = this.flow[this.idx(nx, ny)];
        if (v >= 0 && v < best) { best = v; bx = dx; by = dy; }
      }
    if (!bx && !by) return null;
    // mira o centro do próximo tile
    return DG.norm((x + bx) * 16 + 8 - px, (y + by) * 16 + 8 - py);
  }

  /** Tudo o que aparece na tela (x, y, w, h em pixels) entra no mapa. */
  explore(x, y, w, h) {
    const x0 = Math.max(0, Math.floor(x / 16)), x1 = Math.min(this.W - 1, Math.floor((x + w) / 16));
    for (let b = Math.max(0, Math.floor(y / 16)); b <= Math.min(this.H - 1, Math.floor((y + h) / 16)); b++) this.explored.fill(1, b * this.W + x0, b * this.W + x1 + 1);
  }

  hiddenAt(px, py) {
    const x = Math.floor(px / 16), y = Math.floor(py / 16);
    return this.inBounds(x, y) && this.hidden[y * this.W + x] === 1;
  }

  /**
   * O cenário fica todo à vista, então salas secretas e túneis fechados são desenhados como o terreno em volta
   * (mata, penhasco ou muralha) até alguém abrir a passagem. Chamado depois de povoar o andar.
   */
  disguise() {
    const { W, H } = this, n = W * H, zone0 = Uint8Array.from(this.zone);
    this.realZone = zone0;
    this.veils = []; // { room | secret, cells }
    const open = (s) => s.open;
    for (const r of this.rooms) {
      if (!r.secret || this.secrets.some((s) => open(s) && (s.a === r.id || s.b === r.id))) continue;
      const cells = [];
      for (let y = r.y - 1; y <= r.y + r.h; y++) for (let x = r.x - 1; x <= r.x + r.w; x++) cells.push(y * W + x);
      this.veils.push({ room: r.id, cells });
    }
    for (const s of this.secrets) {
      if (open(s)) continue;
      const mouth = new Set(s.cells.map((c) => c[1] * W + c[0]));
      this.veils.push({ secret: s.id, cells: s.path.map((c) => c[1] * W + c[0]).filter((i) => !mouth.has(i) && zone0[i] < 2 && !this.rooms.some((r) => !r.secret && DG.Generator.onRing(r, i % W, (i / W) | 0))) });
    }
    for (const v of this.veils) for (const i of v.cells) { this.hidden[i] = 1; this.tunnel[i] = this.tunnel[i] || (this.grid[i] === 1 ? 2 : 0); }
    // cada uma ganha o terreno aberto mais próximo (nunca praia: viraria uma mancha de areia no mar)
    const spread = new Uint8Array(n).fill(255), ground = DG.ZONE[DG.LAYOUTS[this.floor].ground];
    let q = [];
    for (let i = 0; i < n; i++) if (!this.hidden[i] && zone0[i] >= 2) { spread[i] = zone0[i] === DG.ZONE.beach ? ground : zone0[i]; q.push(i); }
    while (q.length) {
      const next = [];
      for (const i of q) for (const j of [i % W ? i - 1 : -1, i % W < W - 1 ? i + 1 : -1, i - W, i + W]) if (j >= 0 && j < n && spread[j] === 255) { spread[j] = spread[i]; next.push(j); }
      q = next;
    }
    for (let i = 0; i < n; i++) if (this.hidden[i]) this.zone[i] = spread[i];
  }

  /** Abre uma passagem secreta (some a parede falsa) e redesenha só o pedaço do mapa que mudou. */
  openSecret(s) {
    if (s.open) return false;
    s.open = true;
    for (const c of s.cells) {
      this.grid[this.idx(c[0], c[1])] = 1;
      this.secretCellIndex.delete(this.idx(c[0], c[1]));
    }
    const { W } = this, touched = s.path.map((c) => this.idx(c[0], c[1]));
    // tira o disfarce do túnel e das salas secretas a que ele leva
    this.veils = this.veils.filter((v) => {
      if (v.secret !== s.id && v.room !== s.a && v.room !== s.b) return true;
      for (const i of v.cells) {
        this.hidden[i] = 0;
        this.zone[i] = this.realZone[i];
        if (this.tunnel[i] === 2) this.tunnel[i] = 0;
        touched.push(i);
      }
      return false;
    });
    // o que ainda pertence a outro segredo fechado continua escondido
    for (const v of this.veils) for (const i of v.cells) if (!this.hidden[i]) { this.hidden[i] = 1; if (this.grid[i] === 1 && !this.tunnel[i]) this.tunnel[i] = 2; }
    for (const c of s.path) this.tunnel[this.idx(c[0], c[1])] = 0;
    // túnel de pedra no meio da mata: paredes dos lados
    for (const [x, y] of s.path) {
      const z = this.zone[this.idx(x, y)];
      if (z >= 2) continue;
      for (let k = 0; k < 9; k++) {
        const i = this.idx(x + (k % 3) - 1, y + ((k / 3) | 0) - 1);
        if (this.grid[i] !== 1 && this.zone[i] >= 2 && !this.water[i] && !this.hidden[i] && !this.secretCellIndex.has(i)) this.zone[i] = z;
      }
    }
    if (this.canvas) DG.Tiles.repaint(this, touched);
    this.flowTimer = 0;
    return true;
  }

  render() {
    if (!this.canvas) DG.Tiles.render(this);
    return this.canvas;
  }
};
