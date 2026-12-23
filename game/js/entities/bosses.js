'use strict';
/*
 * Chefes (um no fim de cada região). Usam sprites do pacote em escala inteira 2x (sem distorção),
 * com fases de combate, ataques especiais telegrafados e invocações.
 */
DG.BOSSES = {
  1: { id: 'boar', base: 'boar', name: 'Presa-Rubra', title: 'O javali que derruba árvores', hp: 3600, dmg: 26, def: 3, speed: 58, xp: 260, radius: 11, tint: 'rgba(200,40,20,0.26)', phases: [0.5] },
  2: { id: 'mask', base: 'masked', name: 'Zugra', title: 'A Máscara de Osso', hp: 7400, dmg: 66, def: 7, speed: 42, xp: 650, radius: 12, tint: 'rgba(130,60,255,0.24)', phases: [0.6, 0.3] },
  3: { id: 'queen', base: 'scorpqueen', name: 'Selkhara', title: 'A Rainha Escorpião', hp: 13500, dmg: 80, def: 9, speed: 56, xp: 1050, radius: 13, tint: null, phases: [0.6, 0.3] },
  4: { id: 'yeti', base: 'yetiking', name: 'Urrak', title: 'O Abominável', hp: 24000, dmg: 118, def: 10, speed: 46, xp: 1500, radius: 13, tint: null, phases: [0.6, 0.3], size: 3 },
  5: { id: 'lord', base: 'twinblade', name: 'Sir Aldren', title: 'A Lâmina Dupla de Ferro', hp: 25000, dmg: 130, def: 10, speed: 46, xp: 1300, radius: 12, tint: null, phases: [0.6, 0.3] },
};

DG.Boss = class extends DG.Enemy {
  constructor(floor, x, y, room) {
    const b = DG.BOSSES[floor];
    super(b.base, x, y, 1, false);
    this.bdef = b;
    this.boss = true;
    this.scale = b.size || 2;
    this.hw = 6;
    this.hh = 4;
    this.name = b.name;
    this.title = b.title;
    this.maxHp = this.hp = b.hp;
    this.dmg = b.dmg;
    this.def = b.def;
    this.speed = b.speed;
    this.xp = b.xp;
    this.radius = b.radius;
    this.tint = b.tint;
    this.level = floor * 3 + 2;
    this.room = room;
    this.state = 'dormant';
    this.phase = 1;
    this.action = null;
    this.actionT = 0;
    this.nextAction = 1.2;
    this.summonCd = 5;
  }

  // o corpo do chefe é o dobro do herói: as distâncias dos golpes são medidas entre os pés, não entre os centros
  // (pelos centros, quem ficava logo abaixo dele nunca era atingido)
  get cy() {
    return this.y - 16;
  }

  takeHit(game, dmg, kx, ky) {
    if (this.state === 'dormant' || this.buried) return;
    super.takeHit(game, dmg, kx, ky);
    if (this.dead) return;
    const ratio = this.hp / this.maxHp;
    const th = this.bdef.phases[this.phase - 1];
    if (th !== undefined && ratio <= th) {
      this.phase++;
      this.invuln = 0.9;
      this.hop = 0;
      this.sink = 0;
      this.action = null;
      this.telegraph = null;
      this.nextAction = 1;
      game.fx.text(this.x, this.y - 44, 'Fase ' + this.phase + '!', '#ff5050', { big: true, life: 1.4 });
      game.shake(5, 0.5);
      game.flashScreen('#ff2020', 0.2);
      DG.Sfx.play('boss');
      game.fx.smoke(this.x, this.y - 10, 10, { alpha: 0.5, tint: '#ff4040' });
    }
  }

  think(dt, game, p, dist) {
    this.stateT += dt;
    if (this.state === 'dormant') {
      this.play('Idle', 5);
      const r = game.dun.rooms[this.room];
      const inside = (h) => h.alive && h.x / 16 > r.x + 0.5 && h.x / 16 < r.x + r.w - 0.5 && h.y / 16 > r.y + 1 && h.y / 16 < r.y + r.h - 0.5;
      if (game.players.some(inside)) {
        this.state = 'intro';
        this.stateT = 0;
        game.onBossAwake(this);
      }
      return;
    }
    if (this.state === 'intro') {
      this.play('Attack', 6);
      this.setFacing(p.x - this.x, p.y - this.y);
      if (this.stateT > 1.4) {
        this.state = 'fight';
        this.stateT = 0;
      }
      return;
    }
    if (!p.alive) {
      this.play('Idle', 5);
      return;
    }
    const enr = 1 + (this.phase - 1) * 0.25; // acelera por fase
    this.summonCd -= dt;
    if (!this.action) {
      this.nextAction -= dt * enr;
      this.chase(dt, game, p, dist, enr);
      if (this.nextAction <= 0) this.pickAction(game, p, dist);
      return;
    }
    this.actionT += dt;
    this[this.action](dt, game, p, dist, enr);
  }

  endAction(delay) {
    this.action = null;
    this.telegraph = null;
    this.buried = false;
    this.sink = 0;
    this.actionT = 0;
    this.nextAction = delay;
  }

  /** Fere todos os heróis a menos de r pixels (cada um é empurrado para longe do chefe). */
  hitAround(game, r, dmg, knock, effect) {
    for (const h of game.players) {
      if (DG.dist(this.x, this.y, h.x, h.y) >= r) continue;
      const n = DG.norm(h.x - this.x, h.y - this.y);
      DG.Combat.hitPlayer(game, h, dmg, { kx: n.x * knock, ky: n.y * knock, source: this.name, effect });
    }
  }

  /** Perseguição padrão + golpe corpo a corpo. */
  chase(dt, game, p, dist, enr) {
    const keep = this.bdef.id === 'mask' ? 90 : 0;
    let mv;
    if (keep) {
      if (dist < keep - 20) mv = DG.norm(this.x - p.x, this.y - p.y);
      else if (dist > keep + 30) mv = DG.norm(p.x - this.x, p.y - this.y);
      else {
        const n = DG.norm(p.x - this.x, p.y - this.y);
        mv = { x: -n.y * 0.6, y: n.x * 0.6 };
      }
    } else mv = DG.norm(p.x - this.x, p.y - this.y);
    this.setFacing(p.x - this.x, p.y - this.y);
    if (!keep && dist < this.radius + 14) {
      if (this.attackCd <= 0) {
        this.action = 'melee';
        this.actionT = 0;
        this.struck = false;
        this.fps = 8;
        this.animT = 0;
      } else this.play('Idle', 6);
      return;
    }
    this.walk(game, mv, this.speed * enr, dt);
    this.play('Walk', 8);
  }

  melee(dt, game, p) {
    this.play('Attack', 8);
    if (!this.struck && this.actionT > 0.3) {
      this.struck = true;
      DG.Sfx.play('swing');
      this.hitAround(game, this.radius + 20, this.dmg, 220, this.bdef.id === 'queen' ? 'poison' : undefined);
      game.slash(this, Math.atan2(p.y - this.y, p.x - this.x), this.radius + 14, 1.4, { color: '#ffd8d0', wide: 6 });
    }
    if (this.actionT > 0.5) {
      this.attackCd = 0.8;
      this.endAction(0.4);
    }
  }

  pickAction(game, p, dist) {
    const id = this.bdef.id, ph = this.phase, R = DG.rand;
    const opts = [];
    if (id === 'boar') {
      opts.push(['dash', 3]);
      if (ph >= 2 && this.summonCd <= 0) opts.push(['summon', 4]);
      opts.push(['screech', 1.5]);
    } else if (id === 'lord') {
      opts.push(['slam', 3]);
      opts.push(['dash', 2]);
      if (ph >= 2) opts.push(['whirl', 3], ['blades', 2.5]);
      if (ph >= 3 && this.summonCd <= 0) opts.push(['summon', 3]);
    } else if (id === 'queen') {
      opts.push(['burrow', 3], ['spit', 2.5]);
      if (dist > 60) opts.push(['dash', 2]);
      if (ph >= 2) opts.push(['sweepSpit', 2.5]);
      if (ph >= 2 && this.summonCd <= 0) opts.push(['summon', 3]);
    } else if (id === 'yeti') {
      opts.push(['leap', 3], ['snowballs', 2.5]);
      if (ph >= 2) opts.push(['icefall', 3]);
      if (ph >= 2 && this.summonCd <= 0) opts.push(['summon', 2.5]);
      if (ph >= 3) opts.push(['slam', 2]);
    } else {
      opts.push(['fan', 3], ['ring', 2], ['teleport', 1.5]);
      if (ph >= 2) opts.push(['spiral', 3]);
      if (ph >= 2 && this.summonCd <= 0) opts.push(['summon', 3]);
    }
    this.action = R.weighted(opts);
    this.actionT = 0;
    this.shots = 0;
    this.chain = id === 'boar' && ph >= 2 ? 2 : (id === 'lord' && ph >= 3) || ((id === 'queen' || id === 'yeti') && ph >= 2) ? 1 : 0; // investidas, mergulhos ou saltos seguidos
    this.aim = DG.norm(p.x - this.x, p.y - this.y);
  }

  // ---------- ações ----------
  dash(dt, game, p, dist, enr) {
    if (this.actionT < 0.65) {
      this.play('Attack', 6);
      this.animT = 0;
      this.aim = DG.norm(p.x - this.x, p.y - this.y);
      this.setFacing(this.aim.x, this.aim.y);
      if (Math.floor(this.actionT * 14) % 2) this.flash = 0.05;
      this.telegraph = { type: 'line', len: 130 };
      this.dashHit = new Set();
      return;
    }
    this.telegraph = null;
    this.play('Walk', 18);
    const blocked = this.moveBy(game, this.aim.x * 260 * dt, this.aim.y * 260 * dt);
    game.fx.smoke(this.x, this.y - 2, 1, { alpha: 0.35, minF: 1, maxF: 2 });
    for (const h of game.players) {
      if (this.dashHit.has(h) || DG.dist(this.x, this.y, h.x, h.y) >= this.radius + 8) continue;
      this.dashHit.add(h);
      DG.Combat.hitPlayer(game, h, this.dmg * 1.4, { kx: this.aim.x * 260, ky: this.aim.y * 260, source: this.name });
    }
    if (blocked || this.actionT > 1.15) {
      if (blocked) {
        game.shake(3, 0.2);
        game.fx.smoke(this.x + this.aim.x * 10, this.y - 6, 5, { alpha: 0.5 });
      }
      if (this.chain > 0) {
        this.chain--;
        this.actionT = 0.25; // a próxima vem mais depressa
        return;
      }
      this.endAction(this.bdef.id === 'boar' ? 0.9 : 1.3);
    }
  }

  screech(dt, game, p) {
    this.play('Attack', 10);
    if (this.actionT > 0.4 && !this.shots) {
      this.shots = 1;
      game.addHazard({ type: 'ring', x: this.x, y: this.y - 4, r: 10, maxR: 90, speed: 140, dmg: this.dmg * 0.8, color: '#ffe27a', owner: this.name });
      DG.Sfx.play('boss');
    }
    if (this.actionT > 0.8) this.endAction(1.2);
  }

  summon(dt, game) {
    this.play('Attack', 8);
    if (this.actionT > 0.6 && !this.shots) {
      this.shots = 1;
      const [types, cry] = { boar: [['boar', 'rat', 'rat'], 'Rooonc!'], mask: [['goblin', 'hunter'], 'Levantem-se!'], queen: [['scarab', 'scarab', 'scorpion'], 'Filhos da areia!'], yeti: [['wolf', 'wolf'], 'Auuuu!'], lord: [['guard', 'crossbow'], 'Guardas, a mim!'] }[this.bdef.id];
      for (const t of types) game.spawnMinion(t, this.x + DG.rand.range(-30, 30), this.y + DG.rand.range(-20, 20));
      game.fx.text(this.x, this.y - 44, cry, '#ffb0b0', { life: 1.2 });
      this.summonCd = this.bdef.id === 'boar' ? 9 : 11;
    }
    if (this.actionT > 1) this.endAction(1);
  }

  slam(dt, game, p) {
    this.play('Attack', 6);
    if (this.actionT < 0.7) {
      this.animT = Math.min(0.49, this.actionT * 0.7);
      if (Math.floor(this.actionT * 14) % 2) this.flash = 0.05;
      this.telegraph = { type: 'circle', r: 26 };
      return;
    }
    this.telegraph = null;
    if (!this.shots) {
      this.shots = 1;
      game.shake(6, 0.4);
      DG.Sfx.play('break');
      game.fx.smoke(this.x, this.y, 10, { alpha: 0.6 });
      game.addHazard({ type: 'ring', x: this.x, y: this.y - 2, r: 8, maxR: 130, speed: 170, dmg: this.dmg * 1.1, color: '#d8b080', owner: this.name });
      if (this.phase >= 3) game.addHazard({ type: 'ring', x: this.x, y: this.y - 2, r: 8, maxR: 130, speed: 110, dmg: this.dmg, color: '#d8b080', owner: this.name, delay: 0.35 });
      this.hitAround(game, 30, this.dmg * 1.3, 0);
    }
    if (this.actionT > 1.1) this.endAction(1);
  }

  whirl(dt, game, p) {
    this.play('Attack', 16);
    this.left = Math.floor(this.actionT * 12) % 2 === 1;
    const n = DG.norm(p.x - this.x, p.y - this.y);
    this.moveBy(game, n.x * this.speed * 1.2 * dt, n.y * this.speed * 1.2 * dt);
    this.whirlT = (this.whirlT || 0) - dt;
    if (this.whirlT <= 0) {
      this.whirlT = 0.3;
      DG.Sfx.play('swing');
      this.hitAround(game, this.radius + 18, this.dmg * 0.7, 180);
      game.slash(this, this.actionT * 5, this.radius + 13, Math.PI * 0.9, { color: '#ffffff', wide: 6, dur: 0.28 });
    }
    game.fx.smoke(this.x, this.y - 4, 1, { alpha: 0.25, minF: 1, maxF: 2 });
    if (this.actionT > 2.6) this.endAction(1.3);
  }

  /** Selkhara: mergulha na areia, segue o herói por baixo e sai de repente debaixo dele. */
  burrow(dt, game, p) {
    const DIVE = 0.45, TRACK = 1.25, WAIT = 0.5;
    const t = this.actionT;
    if (t < DIVE) {
      this.play('Hurt', 8);
      this.sink = t / DIVE;
      if (DG.rand.chance(0.6)) game.fx.smoke(this.x, this.y - 2, 1, { alpha: 0.5, tint: '#d9a35c' });
      return;
    }
    if (t < DIVE + TRACK) {
      this.buried = true;
      this.sink = 1;
      const n = DG.norm(p.x - this.x, p.y - this.y), v = Math.min(210 * dt, DG.dist(p.x, p.y, this.x, this.y));
      this.moveBy(game, n.x * v, n.y * v);
      game.fx.smoke(this.x, this.y, 1, { alpha: 0.45, minF: 1, maxF: 3, tint: '#d9a35c', life: 0.5 });
      return;
    }
    if (t < DIVE + TRACK + WAIT) {
      this.telegraph = { type: 'circle', r: 30 };
      if (DG.rand.chance(0.5)) game.fx.burst(this.x, this.y - 1, 2, ['#e0b169', '#b27c42'], { speed: 40 });
      return;
    }
    if (this.buried) {
      this.buried = false;
      this.telegraph = null;
      this.sink = 0;
      this.animT = 0;
      game.shake(5, 0.35);
      DG.Sfx.play('break');
      game.fx.burst(this.x, this.y - 4, 34, ['#e0b169', '#f6d596', '#b27c42'], { speed: 110, vz: 120 });
      this.hitAround(game, 36, this.dmg * 1.35, 240, 'poison');
      if (this.phase >= 3) for (let k = 0; k < 10; k++) game.spawnEnemyFireball(this, { x: Math.cos((k / 10) * 6.283), y: Math.sin((k / 10) * 6.283) }, this.dmg * 0.6, { speed: 95, effect: 'poison' });
    }
    this.play('Attack', 10);
    if (t > DIVE + TRACK + WAIT + 0.55) {
      if (this.chain > 0) {
        this.chain--;
        this.actionT = 0.2;
        return;
      }
      this.endAction(1.2);
    }
  }

  /** Selkhara: rajadas de veneno na direção do herói. */
  spit(dt, game, p) {
    this.play('Attack', 9);
    this.setFacing(p.x - this.x, p.y - this.y);
    const waves = this.phase + 1;
    if (this.shots < waves && this.actionT > 0.5 + this.shots * 0.4) {
      this.shots++;
      const a0 = Math.atan2(p.cy - this.cy, p.cx - this.cx), n = this.shots % 2 ? 3 : 4;
      for (let k = 0; k < n; k++) { const a = a0 + (k - (n - 1) / 2) * 0.26; game.spawnEnemyFireball(this, { x: Math.cos(a), y: Math.sin(a) }, this.dmg * 0.7, { speed: 135, effect: 'poison' }); }
      DG.Sfx.play('fire');
    }
    if (this.actionT > 0.7 + waves * 0.4) this.endAction(0.9);
  }

  /** Selkhara: varre a arena com um jato de veneno que gira. */
  sweepSpit(dt, game, p) {
    this.play('Attack', 9);
    if (!this.shots) {
      this.shots = 1;
      this.arc = Math.atan2(p.cy - this.cy, p.cx - this.cx) - 1.5;
      this.arcT = 0;
    }
    this.arcT -= dt;
    if (this.actionT > 0.45 && this.actionT < 1.95 && this.arcT <= 0) {
      this.arcT = 0.085;
      const a = this.arc + (this.actionT - 0.45) * 2;
      this.setFacing(Math.cos(a), Math.sin(a));
      for (const off of this.phase >= 3 ? [0, Math.PI] : [0]) game.spawnEnemyFireball(this, { x: Math.cos(a + off), y: Math.sin(a + off) }, this.dmg * 0.6, { speed: 125, effect: 'poison' });
      DG.Sfx.play('shoot');
    }
    if (this.actionT > 2.2) this.endAction(1);
  }

  /** Urrak: salta sobre o herói; a queda racha o gelo. */
  leap(dt, game, p) {
    const WIND = 0.5, AIR = 0.75, t = this.actionT;
    if (t < WIND) {
      this.play('Hurt', 6);
      this.setFacing(p.x - this.x, p.y - this.y);
      if (Math.floor(t * 14) % 2) this.flash = 0.05;
      this.from = { x: this.x, y: this.y };
      const d = DG.dist(p.x, p.y, this.x, this.y), k = Math.min(1, 150 / (d || 1));
      this.to = { x: this.x + (p.x - this.x) * k, y: this.y + (p.y - this.y) * k };
      return;
    }
    if (t < WIND + AIR) {
      this.play('Walk', 4);
      const k = (t - WIND) / AIR, x = this.from.x + (this.to.x - this.from.x) * k, y = this.from.y + (this.to.y - this.from.y) * k;
      this.moveBy(game, x - this.x, y - this.y);
      this.hop = Math.sin(k * Math.PI) * 46;
      this.telegraph = { type: 'circle', r: 30, at: this.to };
      return;
    }
    if (!this.shots) {
      this.shots = 1;
      this.hop = 0;
      this.telegraph = null;
      game.shake(7, 0.4);
      DG.Sfx.play('break');
      game.fx.smoke(this.x, this.y, 12, { alpha: 0.6 });
      game.fx.burst(this.x, this.y - 2, 26, ['#ffffff', '#c8f4ff', '#6fb0de'], { speed: 110 });
      this.hitAround(game, 36, this.dmg * 1.35, 240, 'chill');
      game.addHazard({ type: 'ring', x: this.x, y: this.y - 2, r: 10, maxR: 105, speed: 150, dmg: this.dmg * 0.8, color: '#c8f4ff', owner: this.name });
    }
    this.play('Attack', 8);
    if (t > WIND + AIR + 0.45) {
      if (this.chain > 0) {
        this.chain--;
        this.actionT = 0.15;
        this.shots = 0;
        return;
      }
      this.endAction(1.2);
    }
  }

  /** Urrak: bolas de neve que esfriam. */
  snowballs(dt, game, p) {
    this.play('Attack', 9);
    this.setFacing(p.x - this.x, p.y - this.y);
    const waves = 2 + (this.phase >= 2 ? 1 : 0);
    if (this.shots < waves && this.actionT > 0.5 + this.shots * 0.45) {
      this.shots++;
      const a0 = Math.atan2(p.cy - this.cy, p.cx - this.cx), n = this.phase >= 3 ? 5 : 3;
      for (let k = 0; k < n; k++) { const a = a0 + (k - (n - 1) / 2) * 0.24; game.spawnEnemyFireball(this, { x: Math.cos(a), y: Math.sin(a) }, this.dmg * 0.7, { speed: 130, bolt: 'blue', effect: 'chill', scale: 1.6 }); }
      DG.Sfx.play('shoot');
    }
    if (this.actionT > 0.7 + waves * 0.45) this.endAction(0.9);
  }

  /** Urrak: ruge e estacas de gelo caem em volta dos heróis (a marca no chão avisa antes). */
  icefall(dt, game, p) {
    this.play('Attack', 6);
    if (!this.shots) {
      this.shots = 1;
      this.fallT = 0.35;
      game.shake(3, 0.5);
      DG.Sfx.play('boss');
      game.fx.text(this.x, this.y - 60, 'GRRRAAA!', '#c8f4ff', { big: true, life: 1.1 });
    }
    this.fallT -= dt;
    if (this.fallT <= 0 && this.actionT < 2.1) {
      this.fallT = this.phase >= 3 ? 0.17 : 0.24;
      const h = DG.rand.pick(game.players.filter((q) => q.alive)) || p, near = DG.rand.chance(0.4) ? 6 : 58;
      const x = h.x + DG.rand.range(-near, near), y = h.y + DG.rand.range(-near, near) * 0.8;
      if (!game.dun.solidAt(x, y)) game.addHazard({ type: 'ring', x, y, r: 3, maxR: 20, speed: 90, dmg: this.dmg * 0.75, color: '#c8f4ff', owner: this.name, delay: 0.8, warn: 0.8, icicle: true });
    }
    if (this.actionT > 2.5) this.endAction(1);
  }

  /** Sir Aldren: leques de lâminas arremessadas. */
  blades(dt, game, p) {
    this.play('Attack2', 8);
    this.setFacing(p.x - this.x, p.y - this.y);
    if (this.shots < 3 && this.actionT > 0.5 + this.shots * 0.4) {
      const a0 = Math.atan2(p.cy - this.cy, p.cx - this.cx) + (this.shots % 2 ? 0.1 : 0);
      this.shots++;
      for (let k = -2; k <= 2; k++) game.spawnEnemyShot(this, { x: Math.cos(a0 + k * 0.24), y: Math.sin(a0 + k * 0.24) }, this.dmg * 0.65, { kind: 'knife', speed: 165 });
      DG.Sfx.play('shoot');
    }
    if (this.actionT > 1.9) this.endAction(1);
  }

  fan(dt, game, p) {
    this.play('Attack', 8);
    this.setFacing(p.x - this.x, p.y - this.y);
    const waves = this.phase >= 3 ? 3 : 2;
    const t = 0.45 + this.shots * 0.45;
    if (this.shots < waves && this.actionT > t) {
      this.shots++;
      const a0 = Math.atan2(p.cy - this.cy, p.cx - this.cx);
      const n = this.phase >= 2 ? 7 : 5;
      for (let k = 0; k < n; k++) {
        const a = a0 + (k - (n - 1) / 2) * 0.2;
        game.spawnEnemyFireball(this, { x: Math.cos(a), y: Math.sin(a) }, this.dmg * 0.8, { speed: 120, bolt: this.phase >= 2 ? 'purple' : null });
      }
      DG.Sfx.play('fire');
    }
    if (this.actionT > 0.5 + waves * 0.45) this.endAction(0.9);
  }

  ring(dt, game) {
    this.play('Attack', 8);
    const waves = this.phase >= 3 ? 2 : 1;
    if (this.shots < waves && this.actionT > 0.5 + this.shots * 0.5) {
      this.shots++;
      const n = 16;
      for (let k = 0; k < n; k++) {
        const a = (k / n) * Math.PI * 2 + this.shots * 0.2;
        game.spawnEnemyFireball(this, { x: Math.cos(a), y: Math.sin(a) }, this.dmg * 0.75, { speed: 95 });
      }
      DG.Sfx.play('fire');
    }
    if (this.actionT > 1 + waves * 0.5) this.endAction(1);
  }

  spiral(dt, game) {
    this.play('Attack', 10);
    this.spiralT = (this.spiralT || 0) - dt;
    if (this.spiralT <= 0 && this.actionT > 0.3) {
      this.spiralT = this.phase >= 3 ? 0.09 : 0.13;
      const a = this.actionT * 4.2;
      for (const off of [0, Math.PI]) game.spawnEnemyFireball(this, { x: Math.cos(a + off), y: Math.sin(a + off) }, this.dmg * 0.6, { speed: 90, bolt: 'purple' });
    }
    if (this.actionT > 3) this.endAction(1.2);
  }

  teleport(dt, game, p) {
    if (!this.shots) {
      this.shots = 1;
      game.fx.smoke(this.x, this.y - 10, 10, { alpha: 0.6, tint: '#9a6aff' });
      DG.Sfx.play('skill');
      const r = game.dun.rooms[this.room];
      for (let i = 0; i < 30; i++) {
        const x = (r.x + 1 + DG.rand.range(0, r.w - 2)) * 16, y = (r.y + 2 + DG.rand.range(0, r.h - 3)) * 16;
        if (DG.dist(x, y, p.x, p.y) > 80 && !this.blocked(game, x, y)) {
          this.x = x;
          this.y = y;
          break;
        }
      }
      game.fx.smoke(this.x, this.y - 10, 10, { alpha: 0.6, tint: '#9a6aff' });
    }
    this.play('Idle', 6);
    if (this.actionT > 0.5) this.endAction(0.3);
  }

  draw(ctx) {
    if (this.telegraph && !this.dead) {
      ctx.globalAlpha = 0.25 + 0.15 * Math.sin(this.actionT * 30);
      ctx.fillStyle = '#ff3030';
      ctx.strokeStyle = '#ff3030';
      if (this.telegraph.type === 'line') {
        ctx.lineWidth = 10;
        ctx.beginPath();
        ctx.moveTo(this.x, this.y - 4);
        ctx.lineTo(this.x + this.aim.x * this.telegraph.len, this.y - 4 + this.aim.y * this.telegraph.len);
        ctx.stroke();
        ctx.lineWidth = 1;
      } else {
        ctx.beginPath();
        const at = this.telegraph.at || this;
        ctx.ellipse(at.x, at.y - 2, this.telegraph.r * 1.3, this.telegraph.r, 0, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.globalAlpha = 1;
    }
    if (this.state === 'dormant') {
      // aura sinistra enquanto adormecido
      ctx.globalAlpha = 0.3 + 0.1 * Math.sin(this.stateT * 3);
      ctx.fillStyle = '#a02030';
      ctx.beginPath();
      ctx.ellipse(this.x, this.y - 2, 18, 8, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.globalAlpha = 1;
    }
    if (this.buried && !this.dead) return; // debaixo da areia
    if (this.sink > 0 && !this.dead) {
      // afundando: some da cintura para baixo
      const s = this.scale;
      ctx.save();
      ctx.beginPath();
      ctx.rect(this.x - 40, this.y - 100, 80, 100);
      ctx.clip();
      ctx.translate(0, this.sink * 24 * s);
      super.draw(ctx);
      ctx.restore();
      return;
    }
    super.draw(ctx);
  }
};
