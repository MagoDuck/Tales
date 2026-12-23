'use strict';
/* Herói controlado pelo jogador. */
DG.PLAYER_COLORS = ['#5fc3ff', '#ffa53c'];
DG.Player = class extends DG.Actor {
  constructor(clsId, saved) {
    super(0, 0);
    this.clsId = clsId;
    this.cls = DG.CLASSES[clsId];
    this.level = 1;
    this.xp = 0;
    this.inv = new DG.Inventory();
    this.cd = { attack: 0, s0: 0, s1: 0, dash: 0 };
    this.state = 'normal';
    this.stateT = 0;
    this.invuln = 0;
    this.regenT = 0;
    this.chillT = 0; // lentidão (Rato Gélido)
    this.poisonT = 0; // veneno (Rato da Peste)
    this.poisonDmg = 0;
    this.lives = 3;
    this.stats = { kills: 0, gold: 0, chests: 0, secrets: 0, bosses: 0, time: 0, deaths: 0, damage: 0 };
    this.queued = null; // habilidade ou esquiva apertada no meio de outra ação: sai assim que ela termina
    this.ctl = new DG.Controller('solo');
    this.index = 0; // 0 = jogador 1, 1 = jogador 2 (cooperativo)
    this.interactTarget = null;
    this.reviveT = 0; // quanto falta para o parceiro levantar este herói
    this.hw = 4;
    this.hh = 3;
    if (saved) this.load(saved);
    this.recalc();
    this.hp = saved && saved.hp ? Math.min(saved.hp, this.maxHp) : this.maxHp;
    this.mp = saved && saved.mp >= 0 ? Math.min(saved.mp, this.maxMp) : this.maxMp;
  }

  recalc() {
    const b = this.cls.base, g = this.cls.grow, L = this.level - 1, e = this.inv.bonus();
    this.maxHp = Math.round(b.hp + g.hp * L + e.hp);
    this.maxMp = Math.round(b.mp + g.mp * L + e.mp);
    this.atk = b.atk + g.atk * L + e.atk;
    this.def = b.def + g.def * L + e.def;
    this.crit = b.crit + e.crit;
    this.speed = b.speed * (1 + e.speed / 100);
    this.lifesteal = e.lifesteal;
    this.mregen = b.mregen + e.mregen;
    this.block = Math.min(60, e.block);
    if (this.hp > this.maxHp) this.hp = this.maxHp;
    if (this.mp > this.maxMp) this.mp = this.maxMp;
  }

  serialize() {
    return { clsId: this.clsId, level: this.level, xp: this.xp, inv: this.inv.serialize(), lives: this.lives, stats: this.stats, hp: this.hp, mp: this.mp };
  }
  load(s) {
    this.level = s.level;
    this.xp = s.xp;
    this.inv = DG.Inventory.from(s.inv);
    this.lives = s.lives ?? 3;
    Object.assign(this.stats, s.stats || {});
  }

  gainXp(n, game) {
    this.xp += n;
    while (this.xp >= DG.xpForLevel(this.level)) {
      this.xp -= DG.xpForLevel(this.level);
      this.level++;
      this.recalc();
      if (this.alive) {
        this.hp = this.maxHp;
        this.mp = this.maxMp;
      }
      game.onLevelUp(this);
    }
  }

  get spriteBase() {
    return this.cls.sprite;
  }
  get moveSpeed() {
    return this.speed * (this.chillT > 0 ? 0.6 : 1) * (this.sandT > 0 ? 0.5 : 1);
  }

  /** Efeito de um golpe: 'chill' deixa lento, 'poison' tira vida aos poucos (mas nunca mata). */
  afflict(game, effect, dmg) {
    if (effect === 'chill') {
      if (this.chillT <= 0) game.fx.text(this.x, this.y - 34, 'Congelado!', '#8fd0ff');
      this.chillT = 2;
    } else if (effect === 'poison') {
      if (this.poisonT <= 0) game.fx.text(this.x, this.y - 34, 'Envenenado!', '#b6ff5a');
      this.poisonT = 4;
      this.poisonDmg = Math.max(1, Math.round(dmg * 0.6));
    }
  }
  cure() {
    this.chillT = this.poisonT = this.sandT = this.iceT = 0;
    this.slide = null;
    this.tint = null;
  }

  get alive() {
    return this.state !== 'dead';
  }

  /** No cooperativo a tela é uma só: ninguém se afasta do parceiro a ponto de sair dela. */
  blocked(game, x, y) {
    return super.blocked(game, x, y) || this.tethered(game, x, y);
  }
  tethered(game, x, y) {
    if (game.players.length < 2 || !this.alive) return false;
    for (const o of game.players) {
      if (o === this || !o.alive) continue;
      const nx = Math.abs(x - o.x), ny = Math.abs(y - o.y);
      if ((nx > game.tether.x && nx > Math.abs(this.x - o.x)) || (ny > game.tether.y && ny > Math.abs(this.y - o.y))) {
        this.tetherHint = game.time;
        return true;
      }
    }
    return false;
  }

  /** Mira: mouse (quando o comando veio do mouse) ou direção do personagem. */
  aimFrom(game, useMouse) {
    if (useMouse) {
      const m = game.mouseWorld();
      const n = DG.norm(m.x - this.cx, m.y - this.cy);
      if (n.x || n.y) return n;
    }
    const aim = this.ctl.aim; // alavanca direita do controle
    if (aim) return aim;
    if (this.ctl.assist) return this.assistAim(game);
    // no toque não há cursor: mira automática no inimigo visível mais próximo
    if (DG.Input.touchMode) {
      let best = null, bd = 150;
      for (const e of game.enemies) {
        if (e.dead || (e.boss && e.state === 'dormant')) continue;
        const d = DG.dist(this.cx, this.cy, e.cx, e.cy);
        if (d < bd && game.dun.los(this.cx, this.cy, e.cx, e.cy)) { bd = d; best = e; }
      }
      if (best) {
        const n = DG.norm(best.cx - this.cx, best.cy - this.cy);
        this.setFacing(n.x, n.y);
        return n;
      }
    }
    return this.face;
  }

  /** Mira pela direção do herói, corrigida para o inimigo à vista que estiver quase na frente dele. */
  assistAim(game) {
    const f = Math.atan2(this.face.y, this.face.x);
    let best = null, score = 1e9;
    for (const e of game.enemies) {
      if (e.dead || (e.boss && e.state === 'dormant')) continue;
      const d = DG.dist(this.cx, this.cy, e.cx, e.cy);
      if (d > 220) continue;
      const off = Math.abs(DG.angleDiff(f, Math.atan2(e.cy - this.cy, e.cx - this.cx)));
      if (off > 0.6 || d * (1 + off * 2) >= score || !game.dun.los(this.cx, this.cy, e.cx, e.cy)) continue;
      score = d * (1 + off * 2);
      best = e;
    }
    return best ? DG.norm(best.cx - this.cx, best.cy - this.cy) : this.face;
  }

  update(dt, game) {
    const I = DG.Input, C = this.ctl;
    for (const k in this.cd) if (this.cd[k] > 0) this.cd[k] -= dt;
    if (this.invuln > 0) this.invuln -= dt;
    if (this.flash > 0) this.flash -= dt;
    this.animT += dt;
    if (this.state === 'dead') {
      this.play('Death', 10);
      this.stateT += dt;
      if (this.stateT > 1.8 && !this.deathHandled) {
        this.deathHandled = true;
        game.onPlayerDeath(this);
      }
      return;
    }
    this.stats.time += dt;
    this.mp = Math.min(this.maxMp, this.mp + this.mregen * dt);
    if (this.chillT > 0) this.chillT -= dt;
    if (this.sandT > 0) this.sandT -= dt;
    this.glide(dt, game);
    if (this.poisonT > 0) {
      const tick = Math.ceil(this.poisonT);
      this.poisonT -= dt;
      if (Math.ceil(Math.max(0, this.poisonT)) < tick && this.hp > 1) {
        const lost = Math.min(this.poisonDmg, Math.ceil(this.hp) - 1);
        this.hp -= lost;
        game.fx.text(this.x, this.y - 24, '-' + lost, '#b6ff5a');
      }
    }
    this.tint = this.poisonT > 0 ? 'rgba(130,220,40,0.35)' : this.chillT > 0 ? 'rgba(70,150,255,0.4)' : null;
    if (this.regenT > 0) {
      this.regenT -= dt;
      this.hp = Math.min(this.maxHp, this.hp + this.maxHp * 0.05 * dt);
    }

    let mx = 0, my = 0;
    if (C.isDown('left')) mx -= 1;
    if (C.isDown('right')) mx += 1;
    if (C.isDown('up')) my -= 1;
    if (C.isDown('down')) my += 1;
    const stick = C.stick;
    if (stick) {
      mx += stick.x;
      my += stick.y;
    }
    const mv = DG.norm(mx, my);
    const moving = mv.x || mv.y;

    // clicked: clique mais curto que um quadro (no toque, um toque solto não ataca)
    const mouseAtk = C.mouse && (I.mouse.down || (I.mouse.clicked && !I.touchMode)) && !game.uiBlocksMouse;
    const wantAttack = C.isDown('attack') || mouseAtk;
    const rclick = C.mouse && I.mouse.rclicked && !game.uiBlocksMouse;
    if (C.isPressed('skill1') || rclick) this.queued = { act: 's0', t: 0.4, mouse: rclick };
    else if (C.isPressed('skill2')) this.queued = { act: 's1', t: 0.4 };
    else if (C.isPressed('dash')) this.queued = { act: 'dash', t: 0.4 };
    else if (this.queued && (this.queued.t -= dt) <= 0) this.queued = null;

    this.stateT += dt;
    switch (this.state) {
      case 'normal':
        if (moving) {
          this.setFacing(mv.x, mv.y);
          this.stride(game, mv, dt);
          this.play('Walk', 10);
          this.step(dt, game);
          if (DG.rand.chance(dt * 4)) game.fx.smoke(this.x, this.y - 1, 1, { alpha: 0.18, minF: 2, maxF: 3, life: 0.5 });
        } else this.play('Idle', 6);
        if (this.queued) {
          const q = this.queued;
          this.queued = null;
          if (q.act === 's0') this.useSkill(game, 0, q.mouse);
          else if (q.act === 's1') this.useSkill(game, 1, false);
          else if (this.cd.dash <= 0) this.startDash(game, moving ? mv : this.face, 0.17, 230, 'dash');
        }
        if (this.state === 'normal' && wantAttack && this.cd.attack <= 0) this.startAttack(game, mouseAtk);
        break;

      case 'attack': {
        const a = this.cls.attack;
        if (moving) this.moveBy(game, mv.x * this.moveSpeed * 0.35 * dt, mv.y * this.moveSpeed * 0.35 * dt);
        const anim = this.combo && a.type === 'melee' ? 'Attack2' : a.anim || 'Attack';
        this.play(anim);
        this.fps = this.frameCount(anim) / a.dur;
        if (!this.fired && this.stateT >= a.dur * 0.45) {
          this.fired = true;
          this.performAttack(game);
        }
        if (this.stateT >= a.dur) this.state = 'normal';
        break;
      }

      case 'dash':
      case 'charge': {
        this.play('Walk', 18);
        const blocked = this.moveBy(game, this.dashDir.x * this.dashSpeed * dt, this.dashDir.y * this.dashSpeed * dt);
        game.fx.smoke(this.x, this.y - 2, 1, { alpha: 0.35, minF: 1, maxF: 2, life: 0.4 });
        if (this.state === 'charge') {
          for (const e of game.enemies) {
            if (e.dead || this.chargeHit.has(e)) continue;
            if (DG.dist(this.cx, this.cy, e.cx, e.cy) < 14 + e.radius) {
              this.chargeHit.add(e);
              DG.Combat.hitEnemy(game, e, this.atk * 2.1, { by: this, kx: this.dashDir.x * 220, ky: this.dashDir.y * 220 });
            }
          }
          game.hitBreakables(this.cx, this.cy, 16, null, 3);
        }
        if (this.stateT >= this.dashDur || (blocked && this.stateT > 0.05)) this.state = 'normal';
        break;
      }

      case 'spin': {
        this.play('Attack', 14);
        this.left = Math.floor(this.stateT * 14) % 2 === 1;
        const pace = this.spinHits ? 0.95 : 0.5;
        if (moving) this.moveBy(game, mv.x * this.moveSpeed * pace * dt, mv.y * this.moveSpeed * pace * dt);
        // Dança das Lâminas: um giro a cada 0,28 s
        if (this.spinHits > 0 && this.stateT >= this.spinNext) {
          this.spinHits--;
          this.spinNext += 0.28;
          this.whirl(game, 34, 0.9, 12); // empurra pouco, para os próximos giros também acertarem
        }
        if (this.stateT >= this.spinDur) {
          this.state = 'normal';
          this.setFacing(this.spinFace.x, this.spinFace.y);
        }
        break;
      }

      case 'hurt':
        this.play('Hurt', 10);
        if (this.stateT >= 0.18) this.state = 'normal';
        break;
    }
    this.applyKnock(game, dt);

    // consumíveis
    DG.CONSUMABLE_ORDER.forEach((id, i) => {
      if (C.isPressed('pot' + (i + 1))) this.useConsumable(game, id);
    });
  }

  startAttack(game, useMouse) {
    const a = this.cls.attack;
    this.aimDir = this.aimFrom(game, useMouse);
    this.setFacing(this.aimDir.x, this.aimDir.y);
    this.state = 'attack';
    this.combo = !this.combo; // alterna os dois golpes
    this.stateT = 0;
    this.fired = false;
    this.animT = 0;
    this.cd.attack = a.cd;
  }

  performAttack(game) {
    const a = this.cls.attack;
    const d = this.aimDir;
    if (a.type === 'melee') {
      DG.Sfx.play('swing');
      let any = false;
      const ang = Math.atan2(d.y, d.x);
      for (const e of game.enemies) {
        if (e.dead) continue;
        const dist = DG.dist(this.cx, this.cy, e.cx, e.cy);
        if (dist > a.range + e.radius) continue;
        const ea = Math.atan2(e.cy - this.cy, e.cx - this.cx);
        if (Math.abs(DG.angleDiff(ang, ea)) > a.arc && dist > 8) continue;
        if (!game.dun.los(this.cx, this.cy, e.cx, e.cy)) continue;
        DG.Combat.hitEnemy(game, e, this.atk * a.mult, { by: this, kx: d.x * 130, ky: d.y * 130 });
        any = true;
      }
      game.hitBreakables(this.cx + d.x * 12, this.cy + d.y * 12, 13, null, 1);
      game.slash(this, ang, a.range * 0.86, a.arc, { rev: this.combo, color: any ? '#ffffff' : '#dfe8f8' });
    } else if (a.type === 'arrow') {
      DG.Sfx.play('shoot');
      game.spawnArrow(this, d, this.atk * a.mult, { speed: a.speed });
    } else {
      DG.Sfx.play('swing');
      game.spawnFireball(this, d, this.atk * a.mult, { speed: a.speed, aoe: a.aoe, kind: 'flask' });
    }
  }

  /** Golpe em volta do herói. */
  whirl(game, r, mult, knock) {
    for (const e of game.enemies) {
      if (e.dead) continue;
      if (DG.dist(this.cx, this.cy, e.cx, e.cy) <= r + e.radius && game.dun.los(this.cx, this.cy, e.cx, e.cy)) {
        const k = DG.norm(e.cx - this.cx, e.cy - this.cy);
        DG.Combat.hitEnemy(game, e, this.atk * mult, { by: this, kx: k.x * knock, ky: k.y * knock });
      }
    }
    game.hitBreakables(this.cx, this.cy, r - 2, null, 2);
    game.slash(this, DG.rand.range(0, 6.28), r * 0.8, Math.PI * 0.95, { dur: 0.26, wide: 5 });
    DG.Sfx.play('swing');
  }

  /** Som e poeira dos passos, conforme o chão. */
  /** Um passo na direção mv; no gelo liso quem manda é o embalo (glide). */
  stride(game, mv, dt) {
    if (this.iceT > 0) return;
    this.moveBy(game, mv.x * this.moveSpeed * dt, mv.y * this.moveSpeed * dt);
  }
  /** Embalo no gelo: a velocidade muda devagar, então o herói demora a virar e a parar. */
  glide(dt, game) {
    if (!(this.iceT > 0)) {
      this.slide = null;
      return;
    }
    this.iceT -= dt;
    const C = this.ctl;
    let mx = (C.isDown('right') ? 1 : 0) - (C.isDown('left') ? 1 : 0), my = (C.isDown('down') ? 1 : 0) - (C.isDown('up') ? 1 : 0);
    if (C.stick) { mx += C.stick.x; my += C.stick.y; }
    const w = this.state === 'normal' ? DG.norm(mx, my) : { x: 0, y: 0 }, v = this.moveSpeed * 1.25;
    if (!this.slide) this.slide = { x: w.x * v, y: w.y * v };
    const k = 1 - Math.exp(-dt * (w.x || w.y ? 2.6 : 1.3));
    this.slide.x += (w.x * v - this.slide.x) * k;
    this.slide.y += (w.y * v - this.slide.y) * k;
    if (this.state !== 'dash' && this.state !== 'charge' && Math.hypot(this.slide.x, this.slide.y) > 3 && this.moveBy(game, this.slide.x * dt, this.slide.y * dt)) this.slide.x = this.slide.y = 0;
  }

  step(dt, game) {
    this.stepT = (this.stepT || 0) - dt;
    if (this.stepT > 0) return;
    this.stepT = 0.27;
    const z = game.dun.zoneAt(this.x, this.y - 2);
    if (z === DG.ZONE.beach || (game.dun.biome && z >= 2)) game.fx.print(this.x, this.y - 1, this.face);
    else if (z === DG.ZONE.wood && DG.rand.chance(0.4)) game.fx.burst(this.x, this.y - 1, 2, ['#adb834', '#59683a'], { speed: 22 });
  }

  startDash(game, dir, dur, speed, kind) {
    this.state = kind;
    this.stateT = 0;
    this.dashDir = DG.norm(dir.x, dir.y);
    if (!this.dashDir.x && !this.dashDir.y) this.dashDir = { x: 0, y: 1 };
    this.dashDur = dur;
    this.dashSpeed = speed;
    this.invuln = Math.max(this.invuln, dur + 0.05);
    this.setFacing(this.dashDir.x, this.dashDir.y);
    if (kind === 'dash') this.cd.dash = 0.75;
    DG.Sfx.play('dash');
  }

  useSkill(game, i, useMouse) {
    const sk = this.cls.skills[i];
    const key = 's' + i;
    if (this.cd[key] > 0) return;
    if (this.mp < sk.mana) {
      game.fx.text(this.x, this.y - 26, 'Sem mana', '#5fb7ff');
      DG.Sfx.play('error');
      return;
    }
    this.mp -= sk.mana;
    this.cd[key] = sk.cd;
    const d = this.aimFrom(game, useMouse);
    this.setFacing(d.x, d.y);
    DG.Sfx.play('skill');
    switch (sk.id) {
      case 'spin':
        this.state = 'spin';
        this.stateT = 0;
        this.spinFace = d;
        this.spinDur = 0.36;
        this.spinHits = 0;
        this.whirl(game, 36, 1.7, 220);
        for (let k = 0; k < 24; k++) {
          const aa = (k / 24) * Math.PI * 2;
          game.fx.spawn({ x: this.cx + Math.cos(aa) * 22, y: this.cy + Math.sin(aa) * 16, z: 0, vx: Math.cos(aa + 1.6) * 60, vy: Math.sin(aa + 1.6) * 45, vz: 0, g: 0, life: 0.3, color: '#e8f0ff', size: 1 });
        }
        game.shake(2, 0.15);
        break;
      case 'dance':
        this.state = 'spin';
        this.stateT = 0;
        this.spinFace = d;
        this.spinDur = 1.15;
        this.spinHits = 4;
        this.spinNext = 0;
        break;
      case 'knives':
        this.state = 'attack';
        this.stateT = this.cls.attack.dur * 0.5;
        this.fired = true;
        this.aimDir = d;
        for (let k = -3; k <= 3; k++) {
          const a = Math.atan2(d.y, d.x) + k * 0.15;
          game.spawnArrow(this, { x: Math.cos(a), y: Math.sin(a) }, this.atk * 0.8, { speed: 235, kind: 'knife', pierce: 1 });
        }
        DG.Sfx.play('shoot');
        break;
      case 'charge':
        this.chargeHit = new Set();
        this.startDash(game, d, 0.3, 270, 'charge');
        break;
      case 'volley':
        this.state = 'attack';
        this.stateT = this.cls.attack.dur * 0.5;
        this.fired = true;
        this.aimDir = d;
        for (let k = -2; k <= 2; k++) {
          const a = Math.atan2(d.y, d.x) + k * 0.17;
          game.spawnArrow(this, { x: Math.cos(a), y: Math.sin(a) }, this.atk * 0.95, { speed: 250 });
        }
        break;
      case 'pierce':
        this.state = 'attack';
        this.stateT = this.cls.attack.dur * 0.5;
        this.fired = true;
        this.aimDir = d;
        game.spawnArrow(this, d, this.atk * 2.6, { speed: 340, pierce: 99, big: true });
        break;
      case 'nova':
        for (let k = 0; k < 14; k++) {
          const a = (k / 14) * Math.PI * 2;
          game.spawnFireball(this, { x: Math.cos(a), y: Math.sin(a) }, this.atk * 1.1, { speed: 150, life: 0.55, aoe: 10 });
        }
        game.shake(1.5, 0.15);
        break;
      case 'meteor':
        game.spawnFireball(this, d, this.atk * 3.2, { speed: 125, aoe: 44, scale: 3, meteor: true });
        break;
    }
  }

  useConsumable(game, id) {
    const inv = this.inv;
    if (inv.belt[id] <= 0) {
      DG.Sfx.play('error');
      return false;
    }
    if (id === 'hp' && this.hp >= this.maxHp) return false;
    if (id === 'mp' && this.mp >= this.maxMp) return false;
    // o pergaminho só queima quem está à vista e não é gasto à toa
    const burn = id !== 'scroll' ? [] : game.enemies.filter((e) => !e.dead && !(e.boss && e.state === 'dormant') && DG.dist(this.x, this.y, e.x, e.y) <= 150 && game.dun.los(this.cx, this.cy, e.cx, e.cy));
    if (id === 'scroll' && !burn.length) {
      game.fx.text(this.x, this.y - 26, 'Nenhum alvo', '#ffb347');
      DG.Sfx.play('error');
      return false;
    }
    inv.belt[id]--;
    const c = DG.CONSUMABLES[id];
    switch (id) {
      case 'hp': {
        const h = Math.round(this.maxHp * 0.45);
        this.hp = Math.min(this.maxHp, this.hp + h);
        game.fx.text(this.x, this.y - 26, '+' + h, '#7dff7d');
        break;
      }
      case 'mp': {
        const m = Math.round(this.maxMp * 0.6);
        this.mp = Math.min(this.maxMp, this.mp + m);
        game.fx.text(this.x, this.y - 26, '+' + m + ' MP', '#5fb7ff');
        break;
      }
      case 'elixir':
        this.hp = this.maxHp;
        this.mp = this.maxMp;
        this.regenT = 6;
        this.cure();
        game.fx.text(this.x, this.y - 26, 'Revigorado!', '#7dff7d');
        break;
      case 'scroll': {
        for (const e of burn) {
          DG.Combat.hitEnemy(game, e, this.atk * 3 + 10 * game.depthAt(this.x, this.y), { by: this, kx: 0, ky: 0, fire: true });
          game.fx.burst(e.cx, e.cy, 10, ['#ff9f1c', '#ffd23f', '#ff5a1f']);
        }
        for (let k = 0; k < 40; k++) game.fx.burst(this.x + DG.rand.range(-120, 120), this.y + DG.rand.range(-80, 80), 1, ['#ff9f1c', '#ffd23f'], { speed: 30 });
        game.shake(4, 0.3);
        game.flashScreen('#ff9f1c', 0.25);
        game.fx.text(this.x, this.y - 26, 'Chamas!', '#ffb347');
        break;
      }
    }
    game.fx.smoke(this.x, this.y - 10, 4, { tint: c.color, alpha: 0.5 });
    DG.Sfx.play('potion');
    return true;
  }

  draw(ctx, game) {
    if (game && game.players.length > 1) {
      // anel no chão com a cor do jogador
      ctx.globalAlpha = this.alive ? 0.85 : 0.4;
      ctx.strokeStyle = DG.PLAYER_COLORS[this.index];
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.ellipse(DG.snap(this.x), DG.snap(this.y - 1), 8, 4, 0, 0, Math.PI * 2);
      ctx.stroke();
      ctx.lineWidth = 1;
      ctx.globalAlpha = 1;
    }
    let alpha = 1;
    if (this.invuln > 0 && this.state !== 'dash' && this.state !== 'charge' && this.state !== 'dead') alpha = Math.floor(this.invuln * 20) % 2 ? 0.45 : 1;
    if (this.state === 'dead') {
      const f = Math.min(this.frameCount('Death') - 1, Math.floor(this.stateT * 3));
      this.drawSprite(ctx, this.cls.sprite, { anim: 'Death', frame: f });
      return;
    }
    if (this.state === 'dash' || this.state === 'charge') {
      ctx.globalAlpha = 0.25;
      const img = DG.Assets.strip(this.cls.sprite, this.dir, 'Walk');
      for (const back of [16, 8]) DG.Gfx.frame(ctx, img, this.currentFrame() * 32, 0, 32, 32, this.x - this.dashDir.x * back, this.y - this.dashDir.y * back, 16, 32, this.left);
      ctx.globalAlpha = 1;
    }
    this.drawSprite(ctx, this.cls.sprite, { alpha });
  }
};
