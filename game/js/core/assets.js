'use strict';
/*
 * Catálogo e carregador de recursos.
 * As imagens dos dois pacotes novos ficam em game/assets/ilha/ e game/assets/fortaleza/ (só as que o jogo usa).
 * As janelas, os botões e os ícones coloridos da interface estão em game/assets/gui/ (pacote de interface da CraftPix).
 * Os blocos de interiores, o rato e os ícones pequenos vêm do Ecos da Masmorra e estão em game/assets/ecos/.
 */
DG.ASSET_ROOT = '../';

DG.PATH = (() => {
  const ISLE = 'game/assets/ilha/';
  const FORT = 'game/assets/fortaleza/';
  const E = 'game/assets/ecos/';
  const T = E + '2 Dungeon Tileset/', AO = T + '3 Animated objects/', G = E + '4 GUI/', CO = E + '1 Characters/Other/', EO = E + '3 Dungeon Enemies/Other/';
  return {
    ISLE, FORT,
    tileset: T + '1 Tiles/Tileset.png', // interiores
    isle: ISLE + 'Tileset/Tiled.png',
    fort: FORT + 'Tileset/Tiled_Map.png',
    isleBase: ISLE + 'Tileset/Tiled.png', // sempre a folha original (o oásis do deserto continua verde)
    extra: 'game/assets/biomas/extras.png', // cactos, palmeiras, ruínas, cristais...
    /** Folhas com as cores do deserto e da neve (feitas por tools/make_biomes.js). */
    biomes: Object.fromEntries(['desert', 'snow'].map((b) => [b, { isle: `game/assets/biomas/${b}_ilha.png`, fort: `game/assets/biomas/${b}_fortaleza.png`, tileset: `game/assets/biomas/${b}_interior.png` }])),
    fx: {
      bolt: FORT + 'Characters/Charge_1.png',
      knife: FORT + 'Characters/Knife.png', // 8 quadros girando
      arrow: CO + 'Arrow.png',
      fireball: CO + 'Fireball.png',
      efireball: EO + 'Fireball.png',
      shadow: CO + 'Shadow.png',
      blood_D: CO + 'D_Blood.png', blood_S: CO + 'S_Blood.png', blood_U: CO + 'U_Blood.png',
      eblood_D: EO + 'D_Blood.png', eblood_S: EO + 'S_Blood.png', eblood_U: EO + 'U_Blood.png',
    },
    anim: {
      bigDoorH: AO + 'BigDoor_D.png', // porta dupla deitada (passagem norte/sul)
      bigDoorV: AO + 'BigDoor_S.png', // porta dupla em pé (passagem leste/oeste)
      spikes: AO + 'Spikes.png',
      fire: AO + 'Fire1.png',
      lever: AO + 'Lever1.png',
      trapdoor: AO + 'Trapdoor_D.png',
      chestFort: FORT + 'Tileset/Chest.png',
      campfire: FORT + 'Tileset/Fire.png',
      roast: FORT + 'Tileset/Meat.png',
      torch: FORT + 'Tileset/Torch.png',
      gate: FORT + 'Tileset/Gate.png',
    },
    obj: (folder, n) => `${T}2 Objects/${folder}/${n}.png`,
    gui: {
      icons: (n) => `${G}3 Icons/Iconset${n}.png`,
      logo: G + '6 Logo/1.png',
      fog: G + 'Fog.png',
      /** Peças da interface (ver DG.UI). */
      kit: Object.fromEntries(Object.entries({ windows: 'janelas', edges: 'bordas', buttons: 'botoes', slots: 'espacos', icons: 'icones', portrait: 'retrato', end: 'fim' }).map(([k, n]) => [k, `game/assets/gui/${n}.png`])),
      frames: FORT + 'UI/UI.png', // molduras e ícones brancos dos pacotes novos
    },
  };
})();

/*
 * Personagens. Os dos pacotes novos só têm desenho de lado (olhando para a direita), com os pés no fim do quadro;
 * o rato do Ecos tem três direções (D, S, U) e olha para a esquerda. O número de quadros sai da largura da imagem.
 */
DG.SPRITES = (() => {
  const side = (pack, n, extra = {}, foot = 32) => {
    const anims = {};
    for (const [k, f] of Object.entries({ Idle: 'Idle', Walk: 'Walk', Attack: 'Attack', Hurt: 'Hart', Death: 'Dead', ...extra })) anims[k] = `${pack}Characters/Character_${n}/${f}.png`;
    return { foot, anims };
  };
  const own = (id, list) => ({ foot: 32, anims: Object.fromEntries(list.map((a) => [a, `game/assets/chars/${id}/${a}.png`])) });
  const I = DG.PATH.ISLE, F = DG.PATH.FORT, five = ['Idle', 'Walk', 'Attack', 'Hurt', 'Death'];
  const two = { Attack: 'Attack_1', Attack2: 'Attack_2' }, sh = { ...two, Shield: 'Shield' };
  const rat = { foot: 21, dirs: true, anims: {} };
  for (const a of ['Idle', 'Walk', 'Attack', 'Hurt', 'Death']) rat.anims[a] = (d) => `game/assets/ecos/3 Dungeon Enemies/1/${d}_${a}.png`;
  return {
    // heróis
    knight: side(F, 1, { ...sh, Cast: 'Cast' }),
    archer: side(F, 3, { Shot: 'Shot', Cast: 'Cast' }),
    scout: side(I, 1, sh),
    alchemist: own('alchemist', ['Idle', 'Walk', 'Attack', 'Attack2', 'Hurt', 'Death']),
    merchant: own('merchant', ['Idle']),
    // ilha
    rat,
    slime: side(I, 3), crab: side(I, 4, { Attack: 'Walk' }, 27), boar: side(I, 5), fox: side(I, 6, { Attack: 'Walk' }),
    goblin: side(I, 7), masked: side(I, 8), hunter: side(I, 9),
    // fortaleza
    twinblade: side(F, 2, { ...two, Walk: 'Walk' }), executioner: side(F, 4, two), spear: side(F, 5, { ...two, Walk: 'Run' }),
    halberd: side(F, 6, two), rapier: side(F, 7, two), guard: side(F, 8, sh), mace: side(F, 9, two),
    // deserto e neve (feitos por tools/make_biomes.js)
    scarab: { ...own('scarab', five), foot: 27 }, scorpion: own('scorpion', five), snake: own('snake', five), scorpqueen: own('scorpqueen', five),
    mummy: own('mummy', [...five, 'Attack2']), bandit: own('bandit', [...five, 'Attack2']), nomad: own('nomad', [...five, 'Shot']), sunpriest: own('sunpriest', five),
    wolf: own('wolf', five), yeti: own('yeti', five), wraith: own('wraith', five), witch: own('witch', five), yetiking: own('yetiking', five),
    iceguard: own('iceguard', [...five, 'Attack2', 'Shield']), sentinel: own('sentinel', [...five, 'Attack2']),
  };
})();
DG.CHAR_DIRS = ['D', 'S', 'U'];

/** Quantidade de arquivos por pasta de objetos do Ecos (decoração de interiores e itens). */
DG.OBJ_COUNTS = { Blockage: 8, Bookshelf: 12, 'Bookshelf decor': 40, Boxes: 16, Chairs: 14, Other: 44, Tables: 8, Torches: 8 };

/** Recortes dos cenários novos: [folha, x, y, largura, altura]. */
DG.SPR = {
  // árvores e arbustos da ilha
  pineBig: ['isle', 272, 368, 32, 64], pine: ['isle', 241, 384, 29, 48], pineSlim: ['isle', 320, 384, 16, 48], pineSmall: ['isle', 304, 400, 16, 32],
  oak: ['isle', 272, 448, 32, 48], oakTwin: ['isle', 304, 432, 48, 64], oakTall: ['isle', 352, 432, 38, 64],
  bushS: ['isle', 400, 480, 16, 16], bushM: ['isle', 417, 466, 31, 28], bushL: ['isle', 449, 467, 30, 26], sprout: ['isle', 241, 480, 14, 16], sprout2: ['isle', 260, 480, 11, 16],
  // árvores da fortaleza
  fOak: ['fort', 160, 48, 32, 47], fTree: ['fort', 193, 65, 30, 31], fSmall: ['fort', 224, 72, 16, 23], fPine: ['fort', 241, 48, 31, 48], fPineS: ['fort', 272, 66, 16, 30],
  // pedras
  rock1: ['isle', 80, 48, 16, 15], rock2: ['isle', 98, 52, 13, 10], rock3: ['isle', 129, 50, 14, 11], rock4: ['isle', 144, 48, 16, 16], rock5: ['isle', 80, 64, 16, 13], rock6: ['isle', 144, 64, 16, 13],
  peb1: ['isle', 116, 54, 8, 6], peb2: ['isle', 99, 70, 8, 7], peb3: ['isle', 116, 69, 10, 7], boulder: ['fort', 247, 22, 21, 18], fRock1: ['fort', 208, 19, 16, 12], fRock2: ['fort', 225, 19, 14, 12],
  // galhos, flores e tufos
  log1: ['isle', 81, 198, 14, 7], log2: ['isle', 96, 199, 16, 7], log3: ['isle', 113, 196, 31, 9], stick: ['fort', 242, 8, 11, 6], stick2: ['fort', 257, 6, 15, 8],
  flower1: ['isle', 17, 68, 12, 11], flower2: ['isle', 35, 70, 9, 9], flower3: ['isle', 51, 69, 11, 10], berries: ['isle', 66, 69, 11, 10],
  fFlower1: ['fort', 212, 164, 9, 9], fFlower2: ['fort', 227, 164, 9, 7], fFlower3: ['fort', 257, 163, 13, 10],
  tuft1: ['isle', 129, 468, 8, 6], tuft2: ['isle', 146, 468, 12, 12], tuft3: ['isle', 163, 467, 10, 7], vine: ['isle', 144, 144, 16, 63],
  // acampamento e objetos
  tent: ['isle', 17, 144, 62, 48], bed1: ['isle', 83, 150, 26, 20], bed2: ['isle', 116, 151, 24, 16],
  crate: ['fort', 256, 107, 16, 21], barrel: ['fort', 256, 139, 16, 21], sack: ['fort', 227, 112, 13, 16], candle: ['fort', 229, 135, 6, 9],
  fence1: ['fort', 160, 113, 21, 15], fence2: ['fort', 160, 129, 21, 15], fencePost: ['fort', 198, 113, 5, 15], fenceBroken: ['fort', 192, 129, 16, 15],
  window: ['fort', 96, 16, 16, 32], slit: ['fort', 128, 32, 16, 16],
  // mata verde do oásis (as mesmas da ilha, sem as cores do deserto)
  oBushS: ['isleBase', 400, 480, 16, 16], oBushM: ['isleBase', 417, 466, 31, 28], oBushL: ['isleBase', 449, 467, 30, 26], oSprout: ['isleBase', 241, 480, 14, 16], oTuft1: ['isleBase', 129, 468, 8, 6], oTuft2: ['isleBase', 146, 468, 12, 12], oTuft3: ['isleBase', 163, 467, 10, 7],
  // deserto
  cactusL: ['extra', 1, 1, 24, 36], cactusM: ['extra', 27, 1, 18, 25], cactusS: ['extra', 47, 1, 15, 13], palm: ['extra', 64, 1, 40, 50], palm2: ['extra', 106, 1, 40, 42], palmTall: ['extra', 148, 1, 42, 60], fern: ['extra', 192, 1, 20, 13], deadTree: ['extra', 214, 1, 24, 35],
  skull: ['extra', 266, 1, 15, 12], ribs: ['extra', 283, 1, 24, 12], bone: ['extra', 1, 63, 13, 7], column: ['extra', 16, 63, 17, 38], columnBroken: ['extra', 35, 63, 17, 21], obelisk: ['extra', 54, 63, 18, 48], pot: ['extra', 74, 63, 14, 17], pot2: ['extra', 90, 63, 13, 14], quicksand: ['extra', 230, 63, 60, 44],
  // neve
  deadSnow: ['extra', 240, 1, 24, 35], iceL: ['extra', 105, 63, 24, 30], iceM: ['extra', 131, 63, 18, 20], iceS: ['extra', 151, 63, 13, 12], snowman: ['extra', 166, 63, 18, 27], snowPile: ['extra', 186, 63, 22, 11], snowRock: ['extra', 210, 63, 18, 15], ice: ['extra', 1, 113, 60, 44],
};

DG.Assets = {
  images: {},
  total: 0,
  loaded: 0,
  failed: [],

  list() {
    const P = DG.PATH;
    const out = [P.tileset, P.isle, P.fort, P.extra];
    for (const b of Object.values(P.biomes)) out.push(...Object.values(b));
    for (const s of Object.values(DG.SPRITES)) for (const a of Object.values(s.anims)) out.push(...(s.dirs ? DG.CHAR_DIRS.map(a) : [a]));
    out.push(...Object.values(P.fx), ...Object.values(P.anim));
    for (const [folder, n] of Object.entries(DG.OBJ_COUNTS)) for (let i = 1; i <= n; i++) out.push(P.obj(folder, i));
    for (let n = 1; n <= 7; n++) out.push(P.gui.icons(n));
    out.push(...Object.values(P.gui.kit), P.gui.logo, P.gui.fog, P.gui.frames);
    return [...new Set(out)];
  },

  load(onProgress) {
    const paths = this.list();
    this.total = paths.length;
    const step = () => onProgress && onProgress(this.loaded / this.total);
    const imgs = paths.map(
      (p) =>
        new Promise((resolve) => {
          const im = new Image();
          const url = encodeURI(DG.ASSET_ROOT + p).replace(/\+/g, '%2B');
          let tries = 0;
          const end = () => {
            this.loaded++;
            step();
            resolve();
          };
          im.onload = end;
          im.onerror = () => {
            // hospedagens como o GitHub Pages às vezes respondem 503 de passagem: tenta de novo
            if (++tries <= 3) {
              setTimeout(() => (im.src = url + '?r=' + tries), 400 * tries);
              return;
            }
            this.failed.push(p);
            end();
          };
          im.src = url;
          this.images[p] = im;
        })
    );
    return Promise.all(imgs);
  },

  get(p) {
    return this.images[p];
  },
  obj(folder, n) {
    return this.images[DG.PATH.obj(folder, n)];
  },
  /** Faixa de animação de um personagem de DG.SPRITES. Animação que ele não tem vira a parecida mais próxima. */
  strip(id, dir, anim) {
    const s = DG.SPRITES[id], a = s.anims[anim] || s.anims[{ Attack2: 'Attack', Shot: 'Attack', Cast: 'Attack', Shield: 'Idle' }[anim]] || s.anims.Idle;
    return this.images[s.dirs ? a(dir) : a];
  },
  frames(id, anim) {
    const im = this.strip(id, 'D', anim);
    return im && im.width ? Math.max(1, Math.round(im.width / 32)) : 1;
  },
};
