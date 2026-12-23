'use strict';
/* Projéteis: flechas, facas, frascos da alquimista e bolas de fogo (do herói e dos inimigos). */
DG.Projectile = class {
  constructor(o) {
    Object.assign(this, {
      vx: 0, vy: 0, z: 9, dmg: 1, owner: 'player', kind: 'arrow', radius: 3, pierce: 0, aoe: 0,
      life: 1.2, scale: 1, bolt: null, dead: false, knock: 90, meteor: false, big: false,
    }, o);
    this.hit = new Set();
    this.t = 0;
    this.angle = Math.atan2(this.vy, this.vx);
  }

  /** Flecha ou faca (o resto queima, brilha e explode). */
  get solid() {
    return this.kind === 'arrow' || this.kind === 'knife';
  }
  /** Altura em que o tiro aparece na tela. (x, y) é o ponto no chão, usado só contra paredes e objetos. */
  get hy() {
    return this.y - this.z;
  }

  /** O tiro, onde é desenhado, encosta no corpo do inimigo (dos pés à cabeça)? */
  touches(e) {
    const s = e.scale || 1;
    const dy = this.hy - DG.clamp(this.hy, e.y - 12 * s, e.y - 4 * s);
    return DG.dist2(this.x, dy, e.x, 0) <= (e.radius + this.radius) ** 2;
  }

  update(dt, game) {
    this.t += dt;
    this.life -= dt;
    if (this.life <= 0) return this.finish(game, true);
    const steps = Math.ceil((Math.hypot(this.vx, this.vy) * dt) / 3) || 1;
    for (let s = 0; s < steps && !this.dead; s++) {
      this.x += (this.vx * dt) / steps;
      this.y += (this.vy * dt) / steps;
      // paredes e portas
      if (game.dun.stopsShot(this.x, this.y)) {
        if (this.owner === 'player') game.damageSecretAt(this.x, this.y, this.meteor ? 3 : 1);
        return this.finish(game, false);
      }
      // objetos sólidos (caixas quebram com projéteis do herói)
      for (const o of game.solids) {
        if (!o.solidBox || o.isActor) continue;
        const b = o.solidBox;
        if (this.x >= b.x && this.x <= b.x + b.w && this.y >= b.y - 6 && this.y <= b.y + b.h) {
          if (o.breakable && this.owner === 'player') o.damage(game, 1);
          if (o.breakable || o.blocksShots) return this.finish(game, false);
        }
      }
      // alvos
      if (this.owner === 'player' || this.owner === 'trap') {
        for (const e of game.enemies) {
          if (e.dead || this.hit.has(e)) continue;
          if (this.touches(e)) {
            this.hit.add(e);
            if (this.aoe) return this.finish(game, false);
            const n = DG.norm(this.vx, this.vy);
            DG.Combat.hitEnemy(game, e, this.dmg, { by: this.by, kx: n.x * this.knock, ky: n.y * this.knock, trap: this.owner === 'trap' });
            if (this.pierce-- <= 0) return this.finish(game, false);
          }
        }
      }
      if (this.owner !== 'player') {
        for (const p of game.players) {
          if (!p.alive || DG.dist2(this.x, this.hy, p.cx, p.cy) > (5 + this.radius) ** 2) continue;
          if (this.aoe) return this.finish(game, false);
          const n = DG.norm(this.vx, this.vy);
          DG.Combat.hitPlayer(game, p, this.dmg, { kx: n.x * 110, ky: n.y * 110, source: this.ownerName, effect: this.effect });
          return this.finish(game, false);
        }
      }
    }
    if (!this.solid && DG.rand.chance(0.7)) {
      const col = this.owner === 'player' ? ['#ffd23f', '#ff9f1c', '#ff5a1f'] : this.enemyLook().spark;
      game.fx.spawn({ x: this.x + DG.rand.range(-1, 1), y: this.y, z: this.z, vx: -this.vx * 0.1, vy: -this.vy * 0.1, vz: 0, g: 0, life: 0.25 * this.scale, color: DG.rand.pick(col), size: this.scale > 1 ? 2 : 1 });
    }
  }

  /** Cores do tiro inimigo: verde (padrão), azul (tempestade), dourado (capelão) ou roxo (Zugra). */
  enemyLook() {
    if (this.bolt === 'gold') return { spark: ['#fff6b0', '#ffe14a', '#ffffff'], smoke: '#e8d890', light: 'o', glow: '#ffe88a', tint: 'rgba(255,225,90,0.7)' };
    if (this.bolt === 'purple') return { spark: ['#d8a0ff', '#a050ff', '#f0d8ff'], smoke: '#9a6ad0', light: 'b', glow: '#b060ff', tint: 'rgba(170,70,255,0.65)' };
    return this.bolt === 'blue'
      ? { spark: ['#8fd0ff', '#3f8cff', '#e0f4ff'], smoke: '#6aa8e0', light: 'b', glow: '#5ab0ff', tint: 'rgba(60,150,255,0.6)' }
      : { spark: ['#b6ff5a', '#7ad13b', '#ffe36e'], smoke: '#9bd36a', light: 'g', glow: '#9bff5a', tint: 'rgba(120,255,80,0.55)' };
  }

  finish(game, expired) {
    if (this.dead) return;
    this.dead = true;
    if (this.aoe) {
      const enemyShot = this.owner !== 'player';
      const look = this.enemyLook();
      const col = enemyShot ? look.spark : ['#ffd23f', '#ff9f1c', '#ff5a1f', '#fff1a8'];
      game.fx.burst(this.x, this.y, this.meteor ? 40 : 12, col, { z: this.z, speed: this.meteor ? 120 : 60 });
      game.fx.smoke(this.x, this.y, this.meteor ? 8 : 3, { alpha: 0.4, tint: enemyShot ? look.smoke : '#ffb347' });
      game.addLight(this.x, this.y, this.aoe * 2.2, 0.25, enemyShot ? look.light : 'o');
      if (this.meteor) game.shake(3, 0.25);
      DG.Sfx.play('fire');
      if (enemyShot) {
        for (const p of game.players) {
          if (!p.alive || DG.dist(this.x, this.hy, p.cx, p.cy) > this.aoe + 5) continue;
          const n = DG.norm(p.cx - this.x, p.cy - this.hy);
          DG.Combat.hitPlayer(game, p, this.dmg, { kx: n.x * 120, ky: n.y * 120, source: this.ownerName, effect: this.effect });
        }
      } else {
        for (const e of game.enemies) {
          if (e.dead) continue;
          const d = DG.dist(this.x, this.hy, e.cx, e.cy);
          if (d <= this.aoe + e.radius || this.hit.has(e)) {
            const n = DG.norm(e.cx - this.x, e.cy - this.hy);
            const fall = this.hit.has(e) ? 1 : 0.75;
            DG.Combat.hitEnemy(game, e, this.dmg * fall, { by: this.by, kx: n.x * 140, ky: n.y * 140, fire: true });
          }
        }
        game.hitBreakables(this.x, this.y, this.aoe, null, this.meteor ? 3 : 1);
        if (this.meteor) game.damageSecretAt(this.x, this.y, 3, this.aoe);
      }
    } else if (!expired) {
      game.fx.burst(this.x, this.y, 4, this.owner === 'player' ? '#d8c8a8' : '#c8b088', { z: this.z, speed: 40 });
    }
  }

  draw(ctx) {
    const x = DG.snap(this.x), y = DG.snap(this.y - this.z);
    if (this.kind === 'arrow') {
      const img = DG.Assets.get(this.owner === 'trap' ? DG.PATH.fx.arrow : DG.PATH.fx.bolt);
      ctx.save();
      ctx.translate(x, y);
      ctx.rotate(this.angle); // as duas apontam para a direita
      const s = this.big ? 1.5 : 1;
      if (this.big) {
        ctx.globalAlpha = 0.5;
        ctx.fillStyle = '#9fe7ff';
        ctx.fillRect(-6 * s, -2.5 * s, 12 * s, 5 * s);
        ctx.globalAlpha = 1;
      }
      if (this.owner === 'trap') ctx.drawImage(img, -5.5, -1.5, 11, 3);
      else ctx.drawImage(img, -8 * s, -9.5 * s, 15 * s, 16 * s);
      ctx.restore();
    } else if (this.kind === 'knife') {
      let img = DG.Assets.get(DG.PATH.fx.knife);
      if (this.effect === 'poison') img = DG.Gfx.tinted(img, 'rgba(120,230,40,0.55)');
      ctx.drawImage(img, (Math.floor(this.t * 22) % 8) * 16, 0, 16, 16, DG.snap(x - 8), DG.snap(y - 8), 16, 16);
    } else if (this.kind === 'flask') {
      const img = DG.Assets.obj('Bookshelf decor', 14);
      ctx.save();
      ctx.translate(x, y);
      ctx.rotate(this.t * 14 * (this.vx < 0 ? -1 : 1));
      ctx.drawImage(img, -img.width / 2, -img.height / 2);
      ctx.restore();
    } else {
      const img = DG.Assets.get(this.kind === 'efireball' ? DG.PATH.fx.efireball : DG.PATH.fx.fireball);
      const s = this.scale;
      ctx.globalAlpha = 0.35;
      ctx.fillStyle = this.owner === 'player' ? '#ff9f1c' : this.enemyLook().glow;
      ctx.beginPath();
      ctx.arc(x, y, 3.5 * s, 0, Math.PI * 2);
      ctx.fill();
      ctx.globalAlpha = 1;
      const src = this.owner !== 'player' ? DG.Gfx.tinted(img, this.enemyLook().tint) : img;
      ctx.drawImage(src, DG.snap(x - 2 * s), DG.snap(y - 2 * s), 4 * s, 4 * s);
      // sombra
      ctx.globalAlpha = 0.3;
      ctx.fillStyle = '#000';
      ctx.fillRect(x - 1 * s, DG.snap(this.y) - 1, 3 * s, 1);
      ctx.globalAlpha = 1;
    }
  }
};
