'use strict';
/*
 * Inimigos com IA por estados: ocioso (patrulha) → perseguição (linha de visão + campo de fluxo) → ataque (preparação,
 * golpe, recuperação).
 *
 * behavior: melee (chega e bate), skitter (zigue-zague), sidle (anda de lado, bote curto), hop (aos pulos),
 *   caster (mantém distância e atira), thief (rouba ouro e foge).
 * Extras: charge (investida), shot ('knife' ou 'arrow' no lugar da bola de fogo), sweep (golpe em volta), shock (onda ao
 *   bater no chão), shield (bloqueia de frente), splits (vira duas ao morrer), heavy (quase não é empurrado),
 *   effect (deixa lento ou envenena), blast (explode ao morrer), shots (tiros em leque), heals (cura os aliados por perto),
 *   rises (levanta uma vez depois de cair, com essa parte da vida; fogo impede), size (escala do desenho).
 */
DG.CHARGE = { wind: 0.45, speed: 150, dur: 0.45, mult: 1.3, min: 34, max: 90, cd: [3.5, 5.5] };
DG.ENEMY_TYPES = (() => {
  const green = ['#7f9a2c', '#4d6a1c'], steel = ['#c0303a', '#8a1c24'];
  return {
    // bichos
    rat: { name: 'Rato de Porão', sprite: 'rat', hp: 13, dmg: 4, def: 0, speed: 60, range: 12, detect: 105, cd: 0.9, windup: 0.2, xp: 4, behavior: 'skitter', radius: 5 },
    crab: { name: 'Caranguejo da Costa', sprite: 'crab', hp: 21, dmg: 6, def: 3, speed: 58, range: 12, detect: 100, cd: 1.0, windup: 0.26, xp: 6, behavior: 'sidle', radius: 6, bloodColor: ['#ff9f3c', '#c0601c'] },
    slime: { name: 'Gosma', sprite: 'slime', hp: 24, dmg: 6, def: 0, speed: 40, range: 12, detect: 100, cd: 1.0, windup: 0.3, xp: 7, behavior: 'hop', radius: 6, splits: 2, bloodColor: ['#8fe03a', '#5aa02c'] },
    boar: { name: 'Javali Bravo', sprite: 'boar', hp: 42, dmg: 10, def: 2, speed: 42, range: 14, detect: 125, cd: 1.3, windup: 0.35, xp: 13, behavior: 'melee', radius: 7, charge: { wind: 0.55, speed: 195, dur: 0.62, mult: 1.35, min: 36, max: 130, cd: [2.6, 4] } },
    fox: { name: 'Raposa Ladina', sprite: 'fox', hp: 20, dmg: 3, def: 0, speed: 88, range: 12, detect: 130, cd: 1.0, windup: 0.18, xp: 11, behavior: 'thief', radius: 6 },
    // goblins
    goblin: { name: 'Goblin Porreteiro', sprite: 'goblin', hp: 26, dmg: 7, def: 1, speed: 44, range: 15, detect: 115, cd: 1.1, windup: 0.32, xp: 8, behavior: 'melee', radius: 6, bloodColor: green },
    hunter: { name: 'Caçadora Goblin', sprite: 'hunter', hp: 24, dmg: 7, def: 0, speed: 46, range: 95, detect: 140, cd: 1.7, windup: 0.35, xp: 12, behavior: 'caster', shot: 'knife', radius: 6, bloodColor: green },
    masked: { name: 'Xamã Mascarado', sprite: 'masked', hp: 30, dmg: 9, def: 1, speed: 36, range: 110, detect: 150, cd: 2.0, windup: 0.45, xp: 15, behavior: 'caster', radius: 6, bloodColor: green },
    // guarnição da fortaleza
    spear: { name: 'Lanceiro', sprite: 'spear', hp: 36, dmg: 10, def: 3, speed: 41, range: 28, detect: 130, cd: 1.4, windup: 0.42, xp: 14, behavior: 'melee', radius: 6, bloodColor: steel },
    guard: { name: 'Escudeiro Verde', sprite: 'guard', hp: 44, dmg: 10, def: 4, speed: 39, range: 16, detect: 125, cd: 1.3, windup: 0.4, xp: 17, behavior: 'melee', radius: 7, shield: 3, bloodColor: steel },
    crossbow: { name: 'Besteiro da Muralha', sprite: 'archer', color: '#a03a3a', hp: 30, dmg: 9, def: 2, speed: 38, range: 125, detect: 165, cd: 1.9, windup: 0.5, xp: 15, behavior: 'caster', shot: 'arrow', radius: 6, bloodColor: steel },
    rapier: { name: 'Duelista', sprite: 'rapier', hp: 36, dmg: 11, def: 2, speed: 54, range: 17, detect: 135, cd: 1.1, windup: 0.26, xp: 17, behavior: 'melee', radius: 6, charge: { wind: 0.28, speed: 240, dur: 0.24, mult: 1.1, min: 26, max: 70, cd: [2.2, 3.4] }, bloodColor: steel },
    halberd: { name: 'Alabardeiro', sprite: 'halberd', hp: 54, dmg: 13, def: 4, speed: 35, range: 25, detect: 130, cd: 1.7, windup: 0.6, xp: 20, behavior: 'melee', radius: 7, sweep: true, bloodColor: steel },
    mace: { name: 'Guarda da Maça', sprite: 'mace', hp: 66, dmg: 14, def: 6, speed: 31, range: 17, detect: 120, cd: 1.8, windup: 0.62, xp: 22, behavior: 'melee', radius: 7, heavy: true, shock: 40, bloodColor: steel },
    executioner: { name: 'Carrasco', sprite: 'executioner', hp: 60, dmg: 15, def: 3, speed: 38, range: 20, detect: 130, cd: 1.5, windup: 0.5, xp: 23, behavior: 'melee', radius: 7, charge: { ...DG.CHARGE, speed: 165 }, bloodColor: steel },
    chaplain: { name: 'Capelão de Guerra', sprite: 'knight', color: '#ffd76a', hp: 38, dmg: 8, def: 3, speed: 36, range: 110, detect: 150, cd: 2.4, windup: 0.6, xp: 21, behavior: 'caster', castAnim: 'Cast', bolt: 'gold', heals: 0.2, radius: 6, bloodColor: steel },
    // deserto
    scarab: { name: 'Escaravelho de Jade', sprite: 'scarab', hp: 24, dmg: 7, def: 6, speed: 62, range: 12, detect: 110, cd: 0.9, windup: 0.24, xp: 9, behavior: 'skitter', radius: 6, bloodColor: ['#7fe8d8', '#1b5f74'] },
    scorpion: { name: 'Escorpião das Dunas', sprite: 'scorpion', hp: 38, dmg: 9, def: 4, speed: 46, range: 20, detect: 125, cd: 1.3, windup: 0.4, xp: 15, behavior: 'sidle', radius: 7, effect: 'poison', bloodColor: ['#c8e05a', '#6a7a1c'] },
    snake: { name: 'Serpente de Areia', sprite: 'snake', hp: 25, dmg: 8, def: 1, speed: 66, range: 17, detect: 115, cd: 1.2, windup: 0.26, xp: 12, behavior: 'skitter', radius: 6, effect: 'poison', bloodColor: ['#c0303a', '#8a1c24'] },
    bandit: { name: 'Saqueador das Dunas', sprite: 'bandit', hp: 36, dmg: 10, def: 2, speed: 56, range: 17, detect: 135, cd: 1.0, windup: 0.28, xp: 16, behavior: 'melee', radius: 6, charge: { wind: 0.32, speed: 225, dur: 0.26, mult: 1.1, min: 28, max: 75, cd: [2.6, 4] } },
    nomad: { name: 'Arqueiro Nômade', sprite: 'nomad', hp: 30, dmg: 9, def: 1, speed: 44, range: 125, detect: 165, cd: 1.7, windup: 0.42, xp: 15, behavior: 'caster', shot: 'arrow', radius: 6 },
    mummy: { name: 'Múmia Errante', sprite: 'mummy', hp: 48, dmg: 13, def: 2, speed: 30, range: 17, detect: 115, cd: 1.6, windup: 0.5, xp: 19, behavior: 'melee', radius: 7, heavy: true, rises: 0.45, bloodColor: ['#d9c69a', '#8a7448'] },
    sunpriest: { name: 'Sacerdote do Sol', sprite: 'sunpriest', hp: 36, dmg: 9, def: 2, speed: 36, range: 115, detect: 155, cd: 2.2, windup: 0.5, xp: 19, behavior: 'caster', bolt: 'gold', shots: 2, radius: 6 },
    // neve
    wolf: { name: 'Lobo da Neve', sprite: 'wolf', hp: 34, dmg: 10, def: 1, speed: 74, range: 14, detect: 150, cd: 1.0, windup: 0.22, xp: 15, behavior: 'melee', radius: 6, charge: { wind: 0.3, speed: 230, dur: 0.3, mult: 1.2, min: 34, max: 90, cd: [2.4, 4] } },
    yeti: { name: 'Yeti', sprite: 'yeti', hp: 74, dmg: 14, def: 3, speed: 36, range: 21, detect: 125, cd: 1.7, windup: 0.55, xp: 24, behavior: 'melee', radius: 8, size: 1.3, heavy: true, shock: 44 },
    witch: { name: 'Bruxa da Geada', sprite: 'witch', hp: 34, dmg: 9, def: 1, speed: 40, range: 115, detect: 155, cd: 2.0, windup: 0.45, xp: 19, behavior: 'caster', bolt: 'blue', effect: 'chill', radius: 6, bloodColor: ['#8fd0ff', '#3f8cff'] },
    wraith: { name: 'Espírito da Nevasca', sprite: 'wraith', hp: 30, dmg: 9, def: 0, speed: 58, range: 14, detect: 130, cd: 1.1, windup: 0.26, xp: 16, behavior: 'skitter', radius: 6, effect: 'chill', bloodColor: ['#ffffff', '#a9d6f2'] },
    iceguard: { name: 'Guardião de Gelo', sprite: 'iceguard', hp: 48, dmg: 11, def: 5, speed: 38, range: 16, detect: 125, cd: 1.3, windup: 0.4, xp: 20, behavior: 'melee', radius: 7, shield: 3, effect: 'chill', bloodColor: ['#c8f4ff', '#4c93d0'] },
    sentinel: { name: 'Sentinela Glacial', sprite: 'sentinel', hp: 56, dmg: 13, def: 5, speed: 34, range: 25, detect: 130, cd: 1.7, windup: 0.6, xp: 23, behavior: 'melee', radius: 7, sweep: true, effect: 'chill', bloodColor: ['#c8f4ff', '#4c93d0'] },
    // só como chefe
    scorpqueen: { name: 'Rainha Escorpião', sprite: 'scorpqueen', boss: true, hp: 90, dmg: 14, def: 5, speed: 50, range: 18, detect: 130, cd: 1.2, windup: 0.4, xp: 40, behavior: 'melee', radius: 7, bloodColor: ['#9dff4a', '#4a2378'] },
    yetiking: { name: 'Rei Yeti', sprite: 'yetiking', boss: true, hp: 90, dmg: 15, def: 5, speed: 44, range: 18, detect: 130, cd: 1.2, windup: 0.4, xp: 40, behavior: 'melee', radius: 7 },
    twinblade: { boss: true, name: 'Lâmina Dupla', sprite: 'twinblade', hp: 90, dmg: 16, def: 6, speed: 44, range: 18, detect: 130, cd: 1.2, windup: 0.4, xp: 40, behavior: 'melee', radius: 7, bloodColor: steel },
  };
})();
for (const id in DG.ENEMY_TYPES) DG.ENEMY_TYPES[id].id = id;

/*
 * Variantes: usam os sprites de um inimigo base com outra cor, mas são monstros próprios (nome, atributos e truque).
 * O que não é dito aqui vem do inimigo base. from: profundidade (1 a 15) em que começam a aparecer;
 * biome: só nessa região ('desert' ou 'snow'); not: em todas, menos nessa.
 */
DG.ENEMY_VARIANTS = {
  iceRat: { base: 'rat', from: 1, not: 'desert', name: 'Rato Gélido', color: '#2f7dff', hp: 17, dmg: 4, speed: 56, xp: 6, effect: 'chill', bloodColor: ['#8fd0ff', '#3f8cff'] },
  plagueRat: { base: 'rat', from: 3, not: 'snow', name: 'Rato da Peste', color: '#8fd400', hp: 15, dmg: 3, speed: 64, xp: 7, effect: 'poison', bloodColor: ['#b6ff5a', '#6a9a10'] },
  stoneCrab: { base: 'crab', from: 1, not: 'snow', name: 'Caranguejo de Pedra', color: '#8b8f98', hp: 34, dmg: 8, def: 8, speed: 38, xp: 10, heavy: true, bloodColor: ['#c5ccdc', '#5c6680'] },
  goldCrab: { base: 'crab', from: 1, not: 'snow', name: 'Caranguejo Dourado', color: '#ffd000', hp: 18, dmg: 5, speed: 80, xp: 12, rich: 3, bloodColor: ['#ffe14a', '#b07a10'] },
  frostSlime: { base: 'slime', from: 2, not: 'desert', name: 'Gosma Gélida', color: '#36a8ff', hp: 28, dmg: 6, xp: 10, effect: 'chill', bloodColor: ['#8fd0ff', '#3f8cff'] },
  venomSlime: { base: 'slime', from: 3, not: 'desert', name: 'Gosma Venenosa', color: '#b04aff', hp: 26, dmg: 5, xp: 11, effect: 'poison', bloodColor: ['#d8a0ff', '#8a3dff'] },
  magmaSlime: { base: 'slime', from: 5, not: 'snow', name: 'Gosma de Magma', color: '#ff5a1f', hp: 30, dmg: 8, xp: 14, splits: 0, blast: 11, bloodColor: ['#ffd23f', '#ff5a1f'] },
  direBoar: { base: 'boar', from: 4, not: 'snow', name: 'Javali Infernal', color: '#d02020', hp: 56, dmg: 12, speed: 50, xp: 20, blast: 9, bloodColor: ['#ff9f1c', '#c0303a'] },
  silverFox: { base: 'fox', from: 5, name: 'Raposa Prateada', color: '#a8b8d8', hp: 26, dmg: 5, speed: 100, xp: 18, rich: 2, bloodColor: ['#c5ccdc', '#8a1c24'] },
  shadowGoblin: { base: 'goblin', from: 2, name: 'Goblin Sombrio', color: '#8a3dff', hp: 19, dmg: 9, def: 0, speed: 62, detect: 85, cd: 0.8, windup: 0.22, xp: 11, bloodColor: ['#a86aff', '#5a2aa0'] },
  bombGoblin: { base: 'goblin', from: 4, name: 'Goblin Explosivo', color: '#ff7a00', hp: 22, dmg: 6, speed: 50, xp: 11, blast: 12, bloodColor: ['#ffd23f', '#ff7a1c'] },
  venomHunter: { base: 'hunter', from: 4, name: 'Caçadora de Víboras', color: '#3fae5a', hp: 26, dmg: 6, xp: 16, effect: 'poison', shots: 2, bloodColor: ['#b6ff5a', '#6a9a10'] },
  stormMasked: { base: 'masked', from: 4, name: 'Xamã da Tempestade', color: '#00a8ff', hp: 28, dmg: 7, cd: 2.4, windup: 0.55, xp: 20, shots: 3, bolt: 'blue', bloodColor: ['#8fd0ff', '#3f8cff'] },
  healerMasked: { base: 'masked', from: 5, name: 'Curandeira de Osso', color: '#ff5fb8', hp: 36, dmg: 6, cd: 2.6, xp: 22, heals: 0.25, bloodColor: ['#ffa0d8', '#c03a8a'] },
  // deserto
  sandSlime: { base: 'slime', from: 7, biome: 'desert', name: 'Gosma de Areia', color: '#dca24a', hp: 34, dmg: 7, def: 3, xp: 13, splits: 3, bloodColor: ['#f6d596', '#b0743f'] },
  sandFox: { base: 'fox', from: 7, biome: 'desert', name: 'Feneco Gatuno', color: '#e8c07a', hp: 24, dmg: 5, speed: 104, xp: 17, rich: 2 },
  goldScarab: { base: 'scarab', from: 7, biome: 'desert', name: 'Escaravelho de Ouro', color: '#ffcf1a', hp: 26, dmg: 6, speed: 78, xp: 18, rich: 3, bloodColor: ['#ffe14a', '#b07a10'] },
  blackScorpion: { base: 'scorpion', from: 8, biome: 'desert', name: 'Escorpião Imperador', color: '#4a4a6a', hp: 54, dmg: 11, def: 7, speed: 40, xp: 22, heavy: true, bloodColor: ['#9dff4a', '#4a5a1c'] },
  redSnake: { base: 'snake', from: 8, biome: 'desert', name: 'Víbora Rubra', color: '#e0402a', hp: 28, dmg: 10, speed: 82, cd: 0.9, xp: 18 },
  royalMummy: { base: 'mummy', from: 9, biome: 'desert', name: 'Múmia Real', color: '#e8b400', hp: 58, dmg: 14, def: 4, xp: 26, rises: 0.6, rich: 2 },
  // neve
  silverCrab: { base: 'crab', from: 10, biome: 'snow', name: 'Caranguejo Glacial', color: '#5ab8f0', hp: 32, dmg: 8, def: 6, speed: 60, xp: 14, effect: 'chill', bloodColor: ['#c8f4ff', '#4c93d0'] },
  iceBoar: { base: 'boar', from: 10, biome: 'snow', name: 'Javali do Gelo', color: '#8fb4e0', hp: 54, dmg: 12, def: 4, xp: 21, effect: 'chill' },
  blackWolf: { base: 'wolf', from: 11, biome: 'snow', name: 'Lobo Negro', color: '#3f4668', hp: 44, dmg: 12, speed: 82, cd: 0.85, xp: 21 },
  bloodYeti: { base: 'yeti', from: 12, biome: 'snow', name: 'Yeti Sanguinário', color: '#d84a4a', hp: 80, dmg: 15, speed: 46, cd: 1.3, xp: 32, charge: { ...DG.CHARGE, speed: 160 } },
  stormWitch: { base: 'witch', from: 11, biome: 'snow', name: 'Bruxa da Nevasca', color: '#ff5fb8', hp: 36, dmg: 8, cd: 2.4, xp: 25, shots: 3 },
  darkWraith: { base: 'wraith', from: 11, biome: 'snow', name: 'Espírito Faminto', color: '#8a5aff', hp: 36, dmg: 11, speed: 66, xp: 21, effect: 'poison', bloodColor: ['#d8a0ff', '#8a3dff'] },
  // fortaleza
  royalSpear: { base: 'spear', from: 14, name: 'Lanceiro Real', color: '#e8b400', hp: 44, dmg: 12, def: 4, speed: 48, cd: 1.0, xp: 21 },
  frostDuelist: { base: 'rapier', from: 14, name: 'Duelista Gélido', color: '#4ab8ff', hp: 38, dmg: 11, xp: 22, effect: 'chill' },
  ironGuard: { base: 'guard', from: 14, name: 'Escudeiro de Ferro', color: '#8b8f98', hp: 60, dmg: 12, def: 8, speed: 32, xp: 24, shield: 5, heavy: true },
  fireCrossbow: { base: 'crossbow', from: 14, name: 'Besteiro de Elite', color: '#e06a00', hp: 34, dmg: 8, xp: 21, shots: 3 },
};
for (const id in DG.ENEMY_VARIANTS) {
  const v = DG.ENEMY_VARIANTS[id];
  DG.ENEMY_TYPES[id] = { ...DG.ENEMY_TYPES[v.base], ...v, id };
}

DG.Enemy = class extends DG.Actor {
  /** depth: profundidade da sala (1 a 15), que define a força do inimigo. */
  constructor(type, x, y, depth, elite = false) {
    super(x, y);
    const d = (this.def0 = DG.ENEMY_TYPES[type]);
    this.type = type;
    this.depth = depth;
    const hpM = DG.Combat.toughness(depth), dmgM = DG.Combat.threat(depth);
    this.elite = elite;
    this.maxHp = Math.round(d.hp * hpM * (elite ? 2.3 : 1));
    this.hp = this.maxHp;
    this.dmg = d.dmg * dmgM * (elite ? 1.35 : 1);
    this.def = d.def + Math.floor(depth / 2) + (elite ? 2 : 0);
    this.speed = d.speed * (elite ? 1.1 : 1) * DG.rand.range(0.92, 1.08);
    this.xp = Math.round(d.xp * (1 + 0.2 * (depth - 1)) * (elite ? 2.5 : 1));
    this.name = (elite ? 'Elite: ' : '') + d.name;
    this.level = depth + (elite ? 2 : 0);
    this.radius = d.radius;
    this.scale = d.size || 1;
    this.bloodColor = d.bloodColor;
    this.state = 'idle';
    this.stateT = 0;
    this.home = { x, y };
    this.wander = null;
    this.wanderT = DG.rand.range(0.5, 2.5);
    this.attackCd = DG.rand.range(0.4, 1.2);
    this.specialCd = DG.rand.range(2, 4);
    this.losT = 0;
    this.hasLos = false;
    this.lostT = 0;
    this.invuln = 0;
    this.hurtT = 0;
    this.poiseT = 0; // depois de ter um golpe interrompido, por um tempo não é interrompido de novo
    this.stuckT = 0; // há quanto tempo tenta andar e não sai do lugar
    this.detourT = 0; // contornando um obstáculo
    this.detour = null;
    this.deathT = 0;
    this.remove = false;
    this.wobble = DG.rand.range(0, 10);
    this.recolor = d.color || null;
    // nas variantes o véu da elite é leve, para a cor delas continuar reconhecível
    if (elite) this.tint = d.color ? 'rgba(255,60,40,0.14)' : 'rgba(255,60,40,0.38)';
    this.dir = 'D';
  }

  get spriteBase() {
    return this.def0.sprite;
  }
  /** Quanto a velocidade dos tiros cresce com a profundidade (para de crescer na região 3). */
  get pace() {
    return Math.min(9, this.depth);
  }

  /** Escudo erguido na direção do golpe? (kx, ky) é para onde o golpe empurra. */
  guards(kx, ky) {
    if (!this.def0.shield || this.brokenT > 0 || this.hurtT > 0 || this.state === 'attack' || !this.alerted) return false;
    const n = DG.norm(kx, ky);
    return n.x * this.face.x + n.y * this.face.y < -0.25;
  }
  /** Depois de aparar alguns golpes, a guarda se quebra por um tempo. */
  onGuard(game) {
    this.guardT = 0.3;
    this.guardHits = (this.guardHits || 0) + 1;
    DG.Sfx.play('locked');
    game.fx.burst(this.cx + this.face.x * 8, this.cy, 5, ['#ffffff', '#c5ccdc', '#ffe14a'], { speed: 60 });
    if (this.guardHits < this.def0.shield) return;
    this.guardHits = 0;
    this.brokenT = 2.6;
    game.fx.text(this.x, this.y - 26, 'Guarda quebrada!', '#ffe14a', { life: 1 });
  }

  /** Múmia: cai, fica um instante no chão e se levanta. */
  fall(game) {
    this.risen = true;
    this.hp = Math.round(this.maxHp * this.def0.rises);
    this.invuln = 1.5;
    this.state = 'fallen';
    this.stateT = 0;
    this.alerted = true;
    this.hurtT = 0;
    this.kx = this.ky = 0;
    game.fx.burst(this.cx, this.cy, 14, this.bloodColor, { speed: 60 });
    DG.Sfx.play('enemyDeath');
  }

  takeHit(game, dmg, kx, ky, guarded = false, fire = false) {
    this.hp -= dmg;
    if (this.hp <= 0 && this.def0.rises && !this.risen && !fire) return this.fall(game);
    this.flash = 0.15;
    const resist = this.boss ? 0.15 : this.def0.heavy ? 0.25 : this.elite ? 0.6 : 1;
    this.kx += kx * resist;
    this.ky += ky * resist;
    if (!this.boss && !guarded) {
      this.hurtT = 0.18;
      if (this.state === 'attack' && this.stateT < this.def0.windup * 0.8 && this.poiseT <= 0) {
        this.state = 'chase'; // o golpe do herói interrompe a preparação
        this.poiseT = 1.6;
      }
    }
    if (!this.alerted) this.alert(game);
    if (this.hp <= 0) this.die(game);
  }

  alert(game) {
    this.alerted = true;
    if (this.state === 'idle') this.state = 'chase';
    for (const o of game.enemies) if (!o.dead && !o.alerted && o !== this && !game.dun.hiddenAt(o.x, o.y - 2) && DG.dist(o.x, o.y, this.x, this.y) < 70) {
      o.alerted = true;
      if (o.state === 'idle') o.state = 'chase';
    }
  }

  die(game) {
    if (this.dead) return;
    this.dead = true;
    this.hp = 0;
    this.deathT = 0;
    this.animT = 0;
    if (this.def0.blast) {
      const dmg = this.dmg * (this.def0.blast / this.def0.dmg);
      game.addHazard({ type: 'ring', x: this.x, y: this.y - 4, r: 4, maxR: 46, speed: 95, dmg, color: '#ff9f1c', owner: this.name, delay: 0.3 });
      game.fx.burst(this.x, this.y - 6, 24, ['#ffd23f', '#ff9f1c', '#ff5a1f'], { speed: 90 });
      game.addLight(this.x, this.y - 6, 60, 0.5, 'o');
      DG.Sfx.play('fire');
    }
    if (this.loot > 0) {
      game.objects.push(new DG.Obj.Pickup({ type: 'gold', amount: this.loot, x: this.x, y: this.y, z: 4, vz: 90 }));
      this.loot = 0;
    }
    if (this.def0.splits && !this.small) this.split(game);
    game.onEnemyKilled(this);
  }

  /** Gosma: vira gosminhas. */
  split(game) {
    for (let k = 0; k < this.def0.splits; k++) {
      const e = new DG.Enemy(this.type, this.x, this.y, this.depth, false);
      const dx = k ? 7 : -7;
      if (!e.blocked(game, this.x + dx, this.y)) e.x += dx;
      e.small = true;
      e.scale = 0.7;
      e.radius = 4;
      e.hp = e.maxHp = Math.max(1, Math.round(this.maxHp * 0.3 / (this.elite ? 2 : 1)));
      e.dmg *= 0.6;
      e.speed *= 1.25;
      e.xp = Math.max(1, Math.round(this.xp * 0.25));
      e.minion = true; // não deixa itens e não fica no andar se os heróis caírem
      e.alerted = true;
      e.state = 'chase';
      e.attackCd = 0.8;
      e.invuln = 0.25; // o golpe que partiu a gosma não acerta também as gosminhas
      e.kx = dx * 16;
      e.ky = DG.rand.range(-60, 60);
      game.enemies.push(e);
    }
    game.fx.burst(this.x, this.y - 4, 16, this.bloodColor, { speed: 80 });
  }

  update(dt, game) {
    this.animT += dt;
    if (this.flash > 0) this.flash -= dt;
    if (this.invuln > 0) this.invuln -= dt;
    if (this.dead) {
      this.deathT += dt;
      if (this.hop > 0) this.hop = Math.max(0, this.hop - dt * 40);
      this.applyKnock(game, dt);
      if (this.deathT > 1.0) this.remove = true;
      return;
    }
    this.attackCd -= dt;
    this.specialCd -= dt;
    if (this.guardT > 0) this.guardT -= dt;
    if (this.brokenT > 0) this.brokenT -= dt;
    if (this.hop > 0 && this.state !== 'chase') this.hop = Math.max(0, this.hop - dt * 40);
    if (this.poiseT > 0) this.poiseT -= dt;
    if (this.sandT > 0) this.sandT -= dt;
    this.losT -= dt;
    let p = this.prey;
    if (!game.players.includes(p)) p = game.player;
    if (this.losT <= 0 || (!p.alive && game.anyAlive)) {
      this.losT = 0.2 + DG.rand.range(0, 0.1);
      p = this.pickPrey(game, p);
      // com água no caminho, vê mas não alcança em linha reta: dá a volta
      this.straight = this.hasLos && game.dun.walkable(this.x, this.y - 3, p.x, p.y - 3);
    }
    this.prey = p;
    const dist = DG.dist(this.x, this.y, p.x, p.y);
    if (this.hurtT > 0) {
      this.hurtT -= dt;
      this.play('Hurt', 10);
      this.applyKnock(game, dt);
      return;
    }
    this.applyKnock(game, dt);
    this.think(dt, game, p, dist);
  }

  /** Escolhe quem perseguir: o herói à vista mais próximo (no meio de um golpe, não troca de alvo). */
  pickPrey(game, cur) {
    const sees = (p) => DG.dist(this.x, this.y, p.x, p.y) < 260 && game.dun.los(this.cx, this.cy, p.cx, p.cy);
    const busy = this.action || (this.state !== 'idle' && this.state !== 'chase' && this.state !== 'fight' && this.state !== 'dormant');
    if (game.players.length < 2 || (busy && cur.alive)) {
      this.hasLos = sees(cur);
      return cur;
    }
    let best = null, score = 1e9, los = false;
    for (const p of game.players) {
      if (!p.alive) continue;
      const v = sees(p);
      const s = DG.dist(this.x, this.y, p.x, p.y) + (v ? 0 : 1000) - (p === cur ? 20 : 0);
      if (s < score) { best = p; score = s; los = v; }
    }
    this.hasLos = los;
    return best || cur;
  }

  /** Multiplica a vida (dificuldade escolhida e dois heróis em campo). */
  toughen(k) {
    this.maxHp = Math.round(this.maxHp * k);
    this.hp = this.maxHp;
  }

  think(dt, game, p, dist) {
    const d = this.def0;
    this.stateT += dt;
    if (!p.alive) {
      this.play('Idle', 6);
      return;
    }
    switch (this.state) {
      case 'idle': {
        if (dist < d.detect && this.hasLos) {
          this.alert(game);
          this.state = 'chase';
          game.fx.text(this.x, this.y - 22, '!', '#ffe14a', { life: 0.6 });
          break;
        }
        this.wanderT -= dt;
        if (this.wanderT <= 0) {
          this.wanderT = DG.rand.range(1.5, 3.5);
          this.wander = DG.rand.chance(0.6) ? { x: this.home.x + DG.rand.range(-24, 24), y: this.home.y + DG.rand.range(-20, 20) } : null;
        }
        if (this.wander && DG.dist(this.x, this.y, this.wander.x, this.wander.y) > 3) {
          const n = DG.norm(this.wander.x - this.x, this.wander.y - this.y);
          this.setFacing(n.x, n.y);
          if (this.moveBy(game, n.x * this.speed * 0.35 * dt, n.y * this.speed * 0.35 * dt)) this.wander = null;
          this.play('Walk', 7);
        } else this.play('Idle', 6);
        break;
      }

      case 'chase': {
        if (!this.hasLos) {
          this.lostT += dt;
          if (this.lostT > 7 && dist > 160) {
            this.state = 'idle';
            this.alerted = false;
            this.lostT = 0;
            this.home = { x: this.x, y: this.y };
            break;
          }
        } else this.lostT = 0;

        if (d.heals && this.specialCd <= 0) this.healAllies(game);

        let mv = null;
        if (d.behavior === 'caster' && this.hasLos) {
          if (dist < 60) mv = DG.norm(this.x - p.x, this.y - p.y); // recua
          else if (dist > 95) mv = DG.norm(p.x - this.x, p.y - this.y);
          else {
            const n = DG.norm(p.x - this.x, p.y - this.y);
            const side = Math.sin(this.wobble + this.stateT) > 0 ? 1 : -1;
            mv = { x: -n.y * side * 0.5, y: n.x * side * 0.5 };
          }
          if (this.attackCd <= 0 && dist < d.range + 30) return this.startAttack(p);
        } else {
          if (this.straight) mv = DG.norm(p.x - this.x, p.y - this.y);
          else mv = game.dun.flowDir(this.x, this.y - 3) || DG.norm(p.x - this.x, p.y - this.y);
          if (d.behavior === 'skitter') {
            const w = Math.sin(this.stateT * 9 + this.wobble) * 0.7;
            mv = DG.norm(mv.x - mv.y * w, mv.y + mv.x * w);
          }
          if (d.behavior === 'sidle' && dist > 26) {
            // de lado, trocando de lado de tempos em tempos
            const s = Math.sin(this.stateT * 2.2 + this.wobble) > 0 ? 1.15 : -1.15;
            mv = DG.norm(mv.x - mv.y * s, mv.y + mv.x * s);
          }
          if (d.charge && this.straight && this.specialCd <= 0 && dist > d.charge.min && dist < d.charge.max) {
            this.state = 'windupCharge';
            this.stateT = 0;
            this.chargeDir = DG.norm(p.x - this.x, p.y - this.y);
            this.setFacing(this.chargeDir.x, this.chargeDir.y);
            break;
          }
          if (dist <= d.range + 6 && this.attackCd <= 0 && this.hasLos) return this.startAttack(p);
        }
        let pace = 1;
        if (d.behavior === 'hop') {
          // no ar avança, no chão se encolhe
          const s = Math.sin(this.stateT * 7 + this.wobble);
          this.hop = Math.max(0, s) * 7 * this.scale;
          pace = s > 0 ? 2 : 0.1;
        }
        if (mv && (dist > d.range * 0.8 || d.behavior === 'caster')) {
          this.setFacing(this.hasLos ? p.x - this.x : mv.x, this.hasLos ? p.y - this.y : mv.y);
          if (d.behavior === 'caster' && this.hasLos) this.setFacing(p.x - this.x, p.y - this.y);
          this.walk(game, mv, this.speed * pace, dt);
          this.play('Walk', d.speed > 70 ? 13 : 9);
        } else {
          this.setFacing(p.x - this.x, p.y - this.y);
          this.play('Idle', 6);
        }
        break;
      }

      case 'fallen': {
        const n = this.frameCount('Death'), k = this.stateT < 1 ? Math.min(1, this.stateT * 4) : Math.max(0, 1 - (this.stateT - 1) * 2.4);
        this.play('Death');
        this.animT = Math.min(n - 0.01, k * n) / this.fps;
        if (this.stateT < 1.42) break;
        this.state = 'chase';
        this.stateT = 0;
        this.attackCd = 0.5;
        game.fx.text(this.x, this.y - 24, 'Levantou-se!', '#ffb52a', { life: 0.8 });
        break;
      }

      case 'attack': {
        const prog = this.stateT / (d.windup + 0.25);
        const anim = d.castAnim || (d.shot === 'arrow' ? 'Shot' : 'Attack');
        this.play(anim);
        this.animT = Math.min(0.999, prog) * (this.frameCount(anim) / this.fps);
        if (!this.struck && this.stateT >= d.windup) {
          this.struck = true;
          this.strike(game, p);
        }
        if (this.stateT >= d.windup + 0.25) {
          this.state = this.loot > 0 ? 'flee' : 'chase';
          this.fleeT = 0;
          this.stateT = 0;
          this.attackCd = d.cd * DG.rand.range(0.8, 1.2);
        }
        break;
      }

      case 'windupCharge': {
        this.play('Attack');
        this.animT = 0;
        if (Math.floor(this.stateT * 12) % 2) this.flash = 0.05;
        if (this.stateT > d.charge.wind) {
          this.state = 'charge';
          this.stateT = 0;
          this.chargeHit = new Set();
        }
        break;
      }

      case 'charge': {
        this.play('Walk', 16);
        const blocked = this.moveBy(game, this.chargeDir.x * d.charge.speed * dt, this.chargeDir.y * d.charge.speed * dt);
        if (DG.rand.chance(0.5)) game.fx.smoke(this.x, this.y - 2, 1, { alpha: 0.3, minF: 1, maxF: 2, life: 0.4 });
        for (const h of game.players) {
          if (this.chargeHit.has(h) || DG.dist(this.cx, this.cy, h.cx, h.cy) >= this.radius + 8) continue;
          this.chargeHit.add(h);
          DG.Combat.hitPlayer(game, h, this.dmg * d.charge.mult, { kx: this.chargeDir.x * 200, ky: this.chargeDir.y * 200, source: this.name, effect: d.effect });
        }
        if (this.stateT > d.charge.dur || blocked) {
          this.state = 'chase';
          this.stateT = 0;
          this.specialCd = DG.rand.range(...d.charge.cd);
          this.attackCd = 0.5;
        }
        break;
      }

      case 'flee': {
        // ladra: foge com o ouro e some se for longe o bastante
        this.fleeT += dt;
        const away = DG.norm(this.x - p.x, this.y - p.y);
        const w = Math.sin(this.stateT * 5 + this.wobble) * 0.5;
        const mv = DG.norm(away.x - away.y * w, away.y + away.x * w);
        this.setFacing(mv.x, mv.y);
        this.walk(game, mv, this.speed * 1.12, dt);
        this.play('Walk', 15);
        if (DG.rand.chance(dt * 5)) game.fx.spawn({ x: this.x, y: this.y - 6, z: 0, vx: 0, vy: -8, vz: 0, g: 0, life: 0.5, color: '#ffe14a', size: 1 });
        if (this.fleeT > 5 && dist > 190 && !this.hasLos) {
          game.message('A raposa fugiu com ' + this.loot + ' de ouro!', '#ff9a9a');
          this.remove = true;
        }
        break;
      }
    }
  }

  /** Anda na direção mv; se um móvel, pilar ou quina segurar, contorna em vez de ficar empurrando. */
  walk(game, mv, speed, dt) {
    if (this.sandT > 0) speed *= 0.6;
    if (this.detourT > 0) {
      this.detourT -= dt;
      mv = this.detour;
    }
    const x = this.x, y = this.y, want = Math.hypot(mv.x, mv.y) * speed * dt;
    this.moveBy(game, mv.x * speed * dt, mv.y * speed * dt);
    if (DG.dist(x, y, this.x, this.y) < want * 0.4) this.stuckT += dt;
    else this.stuckT = Math.max(0, this.stuckT - dt * 2);
    if (this.stuckT < 0.2) return;
    this.stuckT = 0;
    this.detourT = DG.clamp(22 / speed, 0.35, 0.9);
    const n = DG.norm(mv.x, mv.y), s = DG.rand.chance(0.5) ? 1 : -1;
    const sides = [{ x: -n.y * s, y: n.x * s }, { x: n.y * s, y: -n.x * s }];
    const flow = game.dun.flowDir(this.x, this.y - 3);
    if (flow && flow.x * n.x + flow.y * n.y < 0.9) sides.unshift(flow);
    this.detour = sides.find((d) => !this.blocked(game, this.x + d.x * 8, this.y + d.y * 8)) || sides[0];
  }

  /** Curandeiro: recupera parte da vida dos aliados feridos por perto (não de si mesmo nem do chefe). */
  healAllies(game) {
    let healed = false;
    for (const e of game.enemies) {
      if (e === this || e.dead || e.boss || e.hp >= e.maxHp || DG.dist(e.x, e.y, this.x, this.y) > 95) continue;
      const h = Math.min(e.maxHp - e.hp, Math.round(e.maxHp * this.def0.heals));
      e.hp += h;
      game.fx.text(e.x, e.y - 22, '+' + h, '#ff9ad8');
      game.fx.burst(e.cx, e.cy, 6, ['#ff9ad8', '#ffd0ee'], { speed: 30 });
      healed = true;
    }
    this.specialCd = healed ? 5 : 1;
  }

  startAttack(p) {
    this.state = 'attack';
    this.stateT = 0;
    this.struck = false;
    this.fps = this.frameCount('Attack') / (this.def0.windup + 0.25);
    this.setFacing(p.x - this.x, p.y - this.y);
  }

  strike(game, p) {
    const d = this.def0;
    if (d.behavior === 'caster') {
      const n = DG.norm(p.cx - this.cx, p.cy - this.cy);
      const shots = d.shots || 1, a0 = Math.atan2(n.y, n.x);
      for (let k = 0; k < shots; k++) {
        const a = a0 + (k - (shots - 1) / 2) * (d.shot ? 0.2 : 0.28), dir = { x: Math.cos(a), y: Math.sin(a) };
        if (d.shot) game.spawnEnemyShot(this, dir, this.dmg, { kind: d.shot, speed: (d.shot === 'arrow' ? 150 : 125) + this.pace * 4, effect: d.effect });
        else game.spawnEnemyFireball(this, dir, this.dmg, { speed: 105 + this.pace * 4, bolt: d.bolt, effect: d.effect });
      }
      DG.Sfx.play(d.shot ? 'shoot' : 'fire');
      return;
    }
    DG.Sfx.play('swing');
    const ang = Math.atan2(p.cy - this.cy, p.cx - this.cx);
    if (d.range > 14) game.slash(this, ang, d.range * 0.8, d.sweep ? 2.2 : d.range > 26 ? 0.25 : 0.9, { color: '#ffd8d0', dur: 0.18 });
    if (d.shock) {
      game.addHazard({ type: 'ring', x: this.x, y: this.y - 2, r: 6, maxR: d.shock, speed: 120, dmg: this.dmg * 0.6, color: '#d8c8a8', owner: this.name });
      game.fx.smoke(this.x + this.face.x * 8, this.y, 4, { alpha: 0.4 });
    }
    if (d.sweep) {
      for (const h of game.players) {
        if (!h.alive || DG.dist(this.cx, this.cy, h.cx, h.cy) > d.range + 7 || !game.dun.los(this.cx, this.cy, h.cx, h.cy)) continue;
        const n = DG.norm(h.x - this.x, h.y - this.y);
        DG.Combat.hitPlayer(game, h, this.dmg, { kx: n.x * 190, ky: n.y * 190, source: this.name, effect: d.effect });
      }
      return;
    }
    const dist = DG.dist(this.cx, this.cy, p.cx, p.cy);
    if (dist <= d.range + 9 && p.alive && game.dun.los(this.cx, this.cy, p.cx, p.cy)) {
      const n = DG.norm(p.x - this.x, p.y - this.y);
      const hit = DG.Combat.hitPlayer(game, p, this.dmg, { kx: n.x * 120, ky: n.y * 120, source: this.name, effect: d.effect });
      if (hit && d.behavior === 'thief' && !this.loot) this.steal(game);
    }
  }

  steal(game) {
    const purse = game.player.inv, n = Math.min(purse.gold, Math.round(6 + this.depth * 7 * DG.rand.range(0.7, 1.2)));
    if (n <= 0) return;
    purse.gold -= n;
    this.loot = n;
    game.fx.text(this.x, this.y - 24, 'Roubou ' + n + ' de ouro!', '#ffd23f', { life: 1.1 });
    DG.Sfx.play('coin');
  }

  draw(ctx) {
    if (this.dead) {
      const n = this.frameCount('Death'), f = Math.min(n - 1, Math.floor(this.deathT * n * 1.8));
      const a = this.deathT > 0.75 ? Math.max(0, 1 - (this.deathT - 0.75) * 4) : 1;
      this.drawSprite(ctx, this.spriteBase, { anim: 'Death', frame: f, alpha: a });
      return;
    }
    if (this.elite) {
      // aura no chão: distingue as elites, seja qual for a cor do monstro
      ctx.globalAlpha = 0.3 + 0.12 * Math.sin(this.wobble + this.animT * 4);
      ctx.fillStyle = '#ff3c28';
      ctx.beginPath();
      ctx.ellipse(this.x, this.y - 1, 10, 5, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.globalAlpha = 1;
    }
    if (this.state === 'windupCharge') {
      ctx.globalAlpha = 0.25;
      ctx.strokeStyle = '#ff4040';
      ctx.beginPath();
      ctx.moveTo(this.x, this.y - 4);
      ctx.lineTo(this.x + this.chargeDir.x * 70, this.y - 4 + this.chargeDir.y * 70);
      ctx.stroke();
      ctx.globalAlpha = 1;
    }
    const guard = this.def0.shield && !(this.brokenT > 0) && this.alerted && (this.guardT > 0 || (this.state === 'chase' && this.anim === 'Idle'));
    this.drawSprite(ctx, this.spriteBase, guard ? { anim: 'Shield', frame: 0 } : {});
    if (this.brokenT > 0) {
      ctx.fillStyle = '#ffe14a';
      for (let k = 0; k < 3; k++) {
        const a = this.animT * 5 + k * 2.1;
        ctx.fillRect(DG.snap(this.x + Math.cos(a) * 7), DG.snap(this.y - 19 + Math.sin(a) * 2), 2, 2);
      }
    }
    if (this.loot > 0) DG.UI.icon(ctx, DG.ICON.gem, this.x - 4, this.y - 27 + Math.sin(this.animT * 6), 3);
  }
};
