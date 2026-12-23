'use strict';
/* Os quatro heróis jogáveis. attack.type decide o golpe básico; sprite é a chave em DG.SPRITES. */
DG.CLASSES = {
  knight: {
    id: 'knight',
    name: 'Cavaleiro',
    sprite: 'knight',
    desc: 'Espada e escudo. Muita vida e defesa.',
    base: { hp: 120, mp: 40, atk: 9, def: 5, crit: 5, speed: 62, mregen: 1.6 },
    grow: { hp: 15, mp: 4, atk: 2.2, def: 1.2 },
    attack: { type: 'melee', cd: 0.4, dur: 0.32, range: 24, arc: 1.2, mult: 1.2 },
    skills: [
      { id: 'spin', name: 'Golpe Giratório', desc: 'Atinge todos os inimigos ao redor.', mana: 14, cd: 3, icon: DG.ICON.gear },
      { id: 'charge', name: 'Investida', desc: 'Avança atravessando inimigos.', mana: 18, cd: 5, icon: DG.ICON.right },
    ],
    color: '#c9d4e8',
  },
  scout: {
    id: 'scout',
    name: 'Exploradora',
    sprite: 'scout',
    desc: 'Golpes rápidos e críticos. A mais veloz.',
    base: { hp: 95, mp: 55, atk: 8.5, def: 3, crit: 15, speed: 74, mregen: 2.2 },
    grow: { hp: 12, mp: 5, atk: 2.1, def: 0.9 },
    attack: { type: 'melee', cd: 0.28, dur: 0.24, range: 21, arc: 1.1, mult: 0.74 },
    skills: [
      { id: 'knives', name: 'Leque de Facas', desc: 'Lança sete facas à frente.', mana: 14, cd: 2.5, icon: DG.ICON.up },
      { id: 'dance', name: 'Dança das Lâminas', desc: 'Gira cortando tudo por perto enquanto anda.', mana: 20, cd: 5, icon: DG.ICON.gear },
    ],
    color: '#c6d64e',
  },
  archer: {
    id: 'archer',
    name: 'Besteiro',
    sprite: 'archer',
    desc: 'Virotes à distância. Rápido e preciso.',
    base: { hp: 85, mp: 55, atk: 8, def: 2, crit: 12, speed: 68, mregen: 2.2 },
    grow: { hp: 11, mp: 5, atk: 2.2, def: 0.8 },
    attack: { type: 'arrow', anim: 'Shot', cd: 0.42, dur: 0.3, speed: 240, mult: 1.0 },
    skills: [
      { id: 'volley', name: 'Rajada', desc: 'Dispara cinco virotes em leque.', mana: 14, cd: 2.5, icon: DG.ICON.up },
      { id: 'pierce', name: 'Virote Perfurante', desc: 'Virote poderoso que atravessa tudo.', mana: 20, cd: 4, icon: DG.ICON.bolt },
    ],
    color: '#8fc8ff',
  },
  alchemist: {
    id: 'alchemist',
    name: 'Alquimista',
    sprite: 'alchemist',
    desc: 'Frascos de fogo explosivos. Muita mana.',
    base: { hp: 75, mp: 95, atk: 10, def: 1, crit: 7, speed: 62, mregen: 4 },
    grow: { hp: 9, mp: 9, atk: 2.4, def: 0.5 },
    attack: { type: 'flask', cd: 0.5, dur: 0.32, speed: 175, mult: 1.0, aoe: 15 },
    skills: [
      { id: 'nova', name: 'Nova de Fogo', desc: 'Anel de chamas em todas as direções.', mana: 22, cd: 3.5, icon: DG.ICON.spark },
      { id: 'meteor', name: 'Meteoro', desc: 'Bola de fogo gigante com grande explosão.', mana: 30, cd: 6, icon: DG.ICON.star },
    ],
    color: '#c98aff',
  },
};
DG.CLASS_ORDER = ['knight', 'scout', 'archer', 'alchemist'];

DG.xpForLevel = (lvl) => Math.round(18 * Math.pow(lvl, 1.55) + 10);
