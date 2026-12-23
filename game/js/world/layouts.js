'use strict';
/*
 * Planta das cinco regiões: fixas, desenhadas à mão (iguais em toda partida).
 *
 * Cada região é uma malha de 7 colunas x 6 linhas; cada casa tem 21x18 tiles e a sala fica centrada nela.
 *
 * rooms:   nome: [coluna, linha, largura, altura, tipo, profundidade, terreno, { dx, dy, key }]
 *   - tipos comuns: start, combat, hall (com pilares, pedras ou árvores no meio), library, storage, barracks, treasure,
 *     trap, ante (antessala do chefe, sem inimigos: é onde fica o mercador) e boss
 *   - tipos secretos: vault (baú lendário), cache (baú simples e ouro), lair (tesouro guardado por elites)
 *   - profundidade (1 a 15, três por região): dificuldade dos inimigos e qualidade do loot daquela sala
 *   - terreno: 'beach' (praia), 'wood' (floresta), 'cliff' (penhasco), 'keep' (pátio de fortaleza) são ao ar livre;
 *     'in' (construção) e 'cave' (caverna) são lugares fechados, com os blocos do Ecos da Masmorra.
 *     Biblioteca e armadilhas (library, trap) só existem em lugares fechados.
 *   - dx/dy deslocam a sala dentro da casa; key: a chave da porta do chefe está aqui
 * ground:  terreno ao ar livre que preenche o resto da região
 * sky:     hora e clima (DG.SKY); biome: 'desert' ou 'snow' trocam as cores do cenário e quem vive nele
 * halls:   [sala, sala, modo] — sem modo o caminho é o mais direto possível; '~' e '~~' fazem curva em Z;
 *   'h' / 'v' fazem um L (começando na horizontal / vertical)
 * secrets: [de, para, parede, sala da alavanca] — as praias não têm passagens (a água não esconde nada)
 *   - crack: parede (ou mata) frágil, quebra com ataques
 *   - illusion: parece uma parede comum, some ao ser tocada (solta um pouco de poeira)
 *   - lever: só abre com a alavanca que está na sala indicada
 */
DG.FINAL_FLOOR = 5;

DG.LAYOUTS = {
  // Naufrágio na praia do sul; a floresta sobe até a arena do javali, no alto da ilha.
  1: {
    name: 'Costa do Naufrágio',
    ground: 'wood',
    sky: 'day',
    rooms: {
      naufragio: [2, 5, 15, 9, 'start', 1, 'beach'],
      enseada: [1, 5, 14, 8, 'combat', 1, 'beach'],
      pedras: [0, 5, 12, 9, 'combat', 1, 'beach'],
      dunas: [3, 5, 14, 8, 'combat', 1, 'beach'],
      destrocos: [4, 5, 13, 9, 'storage', 1, 'beach'],
      farol: [6, 5, 9, 8, 'treasure', 2, 'in'],

      mangue: [0, 4, 11, 9, 'combat', 1, 'beach'],
      trilhaOeste: [1, 4, 12, 9, 'combat', 1, 'wood'],
      entrada: [2, 4, 15, 11, 'hall', 1, 'wood'],
      pomar: [4, 4, 13, 9, 'combat', 2, 'wood'],
      vilaPesca: [5, 4, 13, 9, 'barracks', 2, 'wood'],
      praiaLeste: [6, 4, 11, 9, 'combat', 2, 'beach'],

      poco: [0, 3, 10, 9, 'trap', 2, 'cave'],
      riacho: [2, 3, 13, 9, 'combat', 2, 'wood'],
      carvalhal: [3, 3, 15, 12, 'hall', 2, 'wood'],
      acampamento: [4, 3, 14, 10, 'barracks', 2, 'wood'],
      ruinaBaixa: [5, 3, 11, 8, 'combat', 2, 'in'],
      biblioteca: [6, 3, 11, 8, 'library', 2, 'in'],

      gruta: [0, 2, 11, 9, 'combat', 2, 'cave'],
      toca: [1, 2, 11, 8, 'combat', 2, 'cave'],
      matagal: [2, 2, 13, 9, 'combat', 2, 'wood'],
      refugio: [3, 2, 13, 8, 'ante', 3, 'wood'],
      clareira: [4, 2, 13, 9, 'combat', 3, 'wood'],
      claustro: [6, 2, 11, 9, 'trap', 2, 'in'],

      ninhoGoblin: [1, 1, 13, 9, 'barracks', 3, 'wood'],
      arena: [3, 0.5, 21, 14, 'boss', 3, 'cliff'],
      colina: [5, 1, 13, 9, 'combat', 3, 'wood'],
      santuario: [6, 1, 10, 8, 'storage', 3, 'in'],

      altar: [0, 0, 9, 7, 'treasure', 3, 'in'],
      penhasco: [1, 0, 13, 9, 'combat', 3, 'cliff'],
      espreita: [2, 0, 11, 8, 'combat', 3, 'wood', { dx: -2 }],
      altoBosque: [4, 0, 11, 9, 'combat', 3, 'wood', { dx: 2 }],
      covil: [5, 0, 13, 9, 'barracks', 3, 'wood', { key: true }],

      // secretas
      grutaSubmersa: [5, 5, 7, 6, 'cache', 2, 'cave'],
      raizes: [3, 4, 7, 6, 'cache', 1, 'cave'],
      ocoCarvalho: [1, 3, 7, 6, 'lair', 2, 'cave'],
      camaraSelada: [5, 2, 7, 6, 'vault', 3, 'in'],
      ossadas: [0, 1, 7, 6, 'vault', 2, 'cave'],
      esconderijo: [2, 1, 6, 6, 'cache', 3, 'in', { dx: -2 }],
      tumuloPirata: [4, 1, 6, 6, 'lair', 3, 'in', { dx: 2 }],
      oferenda: [6, 0, 7, 5, 'vault', 3, 'in'],
    },
    halls: [
      ['naufragio', 'enseada'], ['enseada', 'pedras', '~'], ['pedras', 'mangue'], ['mangue', 'trilhaOeste'], ['trilhaOeste', 'entrada', '~~'],
      ['naufragio', 'entrada'], ['naufragio', 'dunas'], ['dunas', 'destrocos', '~'], ['destrocos', 'pomar'], ['pomar', 'vilaPesca'],
      ['vilaPesca', 'praiaLeste', '~'], ['praiaLeste', 'farol'], ['entrada', 'riacho'], ['riacho', 'carvalhal'], ['carvalhal', 'acampamento', '~~'],
      ['pomar', 'acampamento'], ['acampamento', 'ruinaBaixa'], ['ruinaBaixa', 'vilaPesca'], ['ruinaBaixa', 'biblioteca'], ['biblioteca', 'claustro'],
      ['claustro', 'santuario'], ['santuario', 'colina'], ['colina', 'covil'], ['covil', 'altoBosque'], ['clareira', 'acampamento'],
      ['clareira', 'refugio', '~'], ['carvalhal', 'refugio'], ['riacho', 'matagal'], ['matagal', 'toca'], ['toca', 'gruta'], ['gruta', 'poco'],
      ['toca', 'ninhoGoblin'], ['ninhoGoblin', 'penhasco'], ['penhasco', 'altar'], ['penhasco', 'espreita'], ['refugio', 'arena'],
    ],
    secrets: [
      ['farol', 'grutaSubmersa', 'crack'], ['grutaSubmersa', 'vilaPesca', 'illusion'],
      ['entrada', 'raizes', 'crack'], ['raizes', 'carvalhal', 'illusion'],
      ['trilhaOeste', 'ocoCarvalho', 'crack'], ['ocoCarvalho', 'toca', 'illusion'],
      ['ruinaBaixa', 'camaraSelada', 'lever', 'santuario'],
      ['gruta', 'ossadas', 'illusion'], ['ossadas', 'altar', 'crack'],
      ['matagal', 'esconderijo', 'crack'], ['esconderijo', 'espreita', 'illusion'],
      ['clareira', 'tumuloPirata', 'illusion'], ['tumuloPirata', 'altoBosque', 'crack'],
      ['covil', 'oferenda', 'crack'],
    ],
  },

  // Penhascos ao entardecer, furados por minas e tocas; o ninho de Zugra fica a leste.
  2: {
    name: 'Penhascos dos Goblins',
    ground: 'cliff',
    sky: 'dusk',
    rooms: {
      mirante: [0, 0, 12, 9, 'start', 4, 'cliff'],
      desfiladeiro: [1, 0, 14, 8, 'combat', 4, 'cliff'],
      vigia: [2, 0, 12, 8, 'combat', 4, 'cliff'],
      minaVelha: [4, 0, 11, 8, 'storage', 4, 'cave'],
      veio: [5, 0, 12, 8, 'combat', 5, 'cave'],
      fundicao: [6, 0, 11, 9, 'trap', 5, 'cave'],

      trilha: [0, 1, 11, 9, 'combat', 4, 'cliff'],
      feira: [2, 1, 15, 11, 'barracks', 4, 'cliff'],
      pedreira: [3, 1, 13, 9, 'combat', 4, 'cliff'],
      ponteAlta: [4, 1, 15, 12, 'hall', 5, 'cliff'],
      galeria: [6, 1, 11, 9, 'combat', 5, 'cave'],

      pinheiral: [0, 2, 12, 9, 'combat', 4, 'wood'],
      bosqueTorto: [1, 2, 15, 11, 'hall', 4, 'wood'],
      garganta: [2, 2, 13, 9, 'combat', 4, 'cliff'],
      posto: [4, 2, 11, 8, 'barracks', 5, 'in', { dx: -2 }],
      altarOsso: [6, 2, 10, 8, 'library', 6, 'cave', { dx: 2 }],
      ninho: [5, 2.5, 21, 14, 'boss', 6, 'cliff'],

      cabanas: [1, 3, 14, 10, 'barracks', 4, 'wood'],
      tocaFunda: [2, 3, 11, 9, 'trap', 5, 'cave'],
      pocoEco: [3, 3, 11, 9, 'combat', 5, 'cave'],
      patio: [4, 3, 12, 8, 'ante', 6, 'cliff', { dx: -2 }],
      esgoto: [6, 3, 10, 9, 'combat', 6, 'cave', { dx: 2 }],

      ravina: [0, 4, 12, 9, 'combat', 4, 'cliff'],
      cachoeira: [1, 4, 13, 9, 'combat', 5, 'cliff'],
      arenaOssos: [3, 4, 15, 12, 'hall', 5, 'cliff'],
      quartel: [4, 4, 12, 9, 'combat', 6, 'in'],
      picoLeste: [6, 4, 12, 9, 'combat', 6, 'cliff'],

      saque: [0, 5, 9, 8, 'treasure', 5, 'in'],
      ossario: [2, 5, 11, 8, 'library', 5, 'in'],
      cozinha: [3, 5, 12, 8, 'combat', 5, 'in'],
      arsenal: [4, 5, 10, 8, 'storage', 6, 'in'],
      torreChefe: [5, 5, 13, 9, 'barracks', 6, 'in', { key: true }],
      tesouroPico: [6, 5, 9, 8, 'treasure', 6, 'cave'],

      // secretas
      atalhoMina: [3, 0, 7, 5, 'cache', 4, 'cave'],
      tumuloAntigo: [1, 1, 7, 6, 'vault', 4, 'cave'],
      veioOuro: [5, 1, 7, 6, 'lair', 5, 'cave'],
      fendaEco: [3, 2, 7, 6, 'cache', 5, 'cave'],
      pocoSeco: [0, 3, 7, 6, 'vault', 5, 'cave'],
      covaRasa: [2, 4, 6, 6, 'lair', 5, 'cave'],
      cofreGoblin: [5, 4, 7, 6, 'vault', 6, 'in'],
      despensaOculta: [1, 5, 7, 6, 'cache', 5, 'in'],
    },
    halls: [
      ['mirante', 'desfiladeiro'], ['mirante', 'trilha'], ['desfiladeiro', 'vigia', '~'], ['vigia', 'feira'], ['trilha', 'pinheiral'],
      ['pinheiral', 'bosqueTorto', '~~'], ['bosqueTorto', 'garganta'], ['garganta', 'feira'], ['feira', 'pedreira', '~'], ['pedreira', 'ponteAlta'],
      ['ponteAlta', 'minaVelha'], ['minaVelha', 'veio'], ['veio', 'fundicao'], ['fundicao', 'galeria'], ['galeria', 'altarOsso'],
      ['altarOsso', 'esgoto'], ['esgoto', 'picoLeste'], ['picoLeste', 'tesouroPico'], ['ponteAlta', 'posto'], ['posto', 'patio'],
      ['bosqueTorto', 'cabanas'], ['cabanas', 'cachoeira'], ['cachoeira', 'ravina', '~'], ['ravina', 'saque'], ['garganta', 'tocaFunda'],
      ['tocaFunda', 'pocoEco'], ['pocoEco', 'arenaOssos'], ['arenaOssos', 'quartel'], ['arenaOssos', 'cozinha'], ['cozinha', 'ossario', '~'],
      ['cozinha', 'arsenal'], ['arsenal', 'torreChefe'], ['quartel', 'patio'], ['patio', 'ninho'],
    ],
    secrets: [
      ['vigia', 'atalhoMina', 'crack'], ['atalhoMina', 'minaVelha', 'illusion'],
      ['desfiladeiro', 'tumuloAntigo', 'illusion'],
      ['veio', 'veioOuro', 'crack'], ['veioOuro', 'ponteAlta', 'illusion'],
      ['pedreira', 'fendaEco', 'crack'], ['fendaEco', 'pocoEco', 'illusion'],
      ['pinheiral', 'pocoSeco', 'lever', 'saque'],
      ['tocaFunda', 'covaRasa', 'illusion'], ['covaRasa', 'arenaOssos', 'crack'],
      ['quartel', 'cofreGoblin', 'crack'], ['cofreGoblin', 'torreChefe', 'lever', 'ossario'],
      ['saque', 'despensaOculta', 'illusion'], ['despensaOculta', 'ossario', 'crack'],
    ],
  },

  // Deserto depois dos penhascos: dunas e oásis a leste, tumbas da rainha a oeste; a chave está na câmara real.
  3: {
    name: 'Deserto de Âmbar',
    ground: 'cliff',
    sky: 'desert',
    biome: 'desert',
    rooms: {
      mirante: [6, 0, 12, 8, 'start', 7, 'cliff'],
      passagem: [5, 0, 14, 8, 'combat', 7, 'cliff'],
      caravana: [4, 0, 14, 9, 'barracks', 7, 'cliff'],
      dunaAlta: [3, 0, 13, 8, 'combat', 7, 'cliff'],
      salaoSol: [2, 0, 13, 9, 'hall', 8, 'in'],
      biblioteca: [0, 0, 11, 8, 'library', 9, 'in'],

      espelho: [6, 1, 12, 9, 'combat', 7, 'beach'],
      oasisNorte: [5, 1, 15, 11, 'hall', 7, 'wood'],
      mercadoVelho: [4, 1, 13, 9, 'storage', 7, 'cliff'],
      portico: [2, 1, 13, 9, 'combat', 8, 'cliff'],
      camaraAreia: [1, 1, 11, 9, 'trap', 8, 'in'],
      sarcofagos: [0, 1, 11, 9, 'combat', 9, 'in'],

      fonteSeca: [6, 2, 9, 8, 'treasure', 7, 'cave'],
      lagoa: [4, 2, 14, 9, 'combat', 7, 'beach'],
      palmeiral: [3, 2, 15, 11, 'combat', 7, 'wood'],
      colunas: [2, 2, 15, 11, 'hall', 8, 'cliff'],
      corredorReis: [1, 2, 13, 10, 'hall', 8, 'in'],

      covilNomade: [6, 3, 12, 9, 'barracks', 7, 'cliff'],
      desfiladeiro: [5, 3, 13, 9, 'combat', 7, 'cliff'],
      ossadas: [4, 3, 13, 9, 'combat', 8, 'cliff'],
      santuario: [3, 3, 13, 8, 'ante', 9, 'cliff'],
      pocoEscaravelhos: [1, 3, 11, 9, 'trap', 8, 'cave'],
      camaraReal: [0, 3, 12, 9, 'barracks', 9, 'in', { key: true }],

      minaSal: [6, 4, 11, 8, 'storage', 8, 'cave'],
      dunaMorta: [4, 4, 12, 9, 'combat', 8, 'cliff', { dx: 2 }],
      arena: [3, 4.5, 21, 14, 'boss', 9, 'cliff'],
      ninhoEscaravelho: [2, 4, 11, 9, 'combat', 8, 'cave', { dx: -2 }],
      galeriaPoeira: [1, 4, 12, 9, 'combat', 8, 'cave'],
      tesouroReal: [0, 4, 9, 8, 'treasure', 9, 'in'],

      pocoFundo: [6, 5, 11, 8, 'trap', 8, 'cave'],
      acampamentoSal: [5, 5, 14, 9, 'barracks', 8, 'cliff'],
      miragem: [4, 5, 12, 9, 'combat', 8, 'beach', { dx: 2 }],
      formigueiro: [1, 5, 12, 8, 'combat', 8, 'cave'],

      // secretas
      tumbaPerdida: [1, 0, 7, 6, 'vault', 8, 'in'],
      despensa: [3, 1, 7, 6, 'cache', 7, 'in'],
      camaraOuro: [0, 2, 7, 6, 'vault', 9, 'in'],
      tocaFeneco: [5, 2, 7, 6, 'lair', 7, 'cave'],
      passagemPo: [2, 3, 7, 6, 'cache', 8, 'cave'],
      covaContrabando: [5, 4, 7, 6, 'lair', 8, 'cave'],
      criptaRainha: [0, 5, 7, 6, 'vault', 9, 'in'],
      cofreMudo: [2, 5, 6, 6, 'cache', 8, 'cave', { dx: -2 }],
    },
    halls: [
      ['mirante', 'passagem'], ['passagem', 'caravana', '~'], ['caravana', 'dunaAlta'], ['dunaAlta', 'salaoSol'], ['mirante', 'espelho'],
      ['espelho', 'oasisNorte', '~'], ['oasisNorte', 'mercadoVelho'], ['mercadoVelho', 'caravana'], ['mercadoVelho', 'lagoa'], ['lagoa', 'palmeiral', '~'],
      ['palmeiral', 'colunas'], ['espelho', 'fonteSeca'], ['fonteSeca', 'covilNomade'], ['covilNomade', 'desfiladeiro'], ['desfiladeiro', 'ossadas', '~'],
      ['ossadas', 'lagoa'], ['ossadas', 'santuario'], ['palmeiral', 'santuario'], ['ossadas', 'dunaMorta'], ['dunaMorta', 'miragem'],
      ['miragem', 'acampamentoSal'], ['acampamentoSal', 'pocoFundo'], ['pocoFundo', 'minaSal'], ['minaSal', 'covilNomade'], ['colunas', 'portico'],
      ['portico', 'salaoSol'], ['portico', 'camaraAreia'], ['camaraAreia', 'sarcofagos'], ['sarcofagos', 'biblioteca'], ['camaraAreia', 'corredorReis'],
      ['corredorReis', 'colunas'], ['corredorReis', 'pocoEscaravelhos'], ['pocoEscaravelhos', 'camaraReal'], ['camaraReal', 'tesouroReal'],
      ['pocoEscaravelhos', 'galeriaPoeira'], ['galeriaPoeira', 'ninhoEscaravelho'], ['galeriaPoeira', 'formigueiro'], ['santuario', 'arena'],
    ],
    secrets: [
      ['salaoSol', 'tumbaPerdida', 'crack'], ['tumbaPerdida', 'biblioteca', 'illusion'],
      ['portico', 'despensa', 'illusion'], ['despensa', 'mercadoVelho', 'crack'],
      ['sarcofagos', 'camaraOuro', 'lever', 'tesouroReal'],
      ['oasisNorte', 'tocaFeneco', 'crack'], ['tocaFeneco', 'desfiladeiro', 'illusion'],
      ['colunas', 'passagemPo', 'crack'], ['passagemPo', 'pocoEscaravelhos', 'illusion'],
      ['desfiladeiro', 'covaContrabando', 'crack'], ['covaContrabando', 'acampamentoSal', 'illusion'],
      ['tesouroReal', 'criptaRainha', 'illusion'], ['criptaRainha', 'formigueiro', 'crack'],
      ['ninhoEscaravelho', 'cofreMudo', 'lever', 'biblioteca'],
    ],
  },

  // Montanhas geladas: sobe-se do bosque nevado, no sul, até o cume; a chave fica na torre em ruínas, a noroeste.
  4: {
    name: 'Picos Gelados',
    ground: 'cliff',
    sky: 'snow',
    biome: 'snow',
    rooms: {
      sope: [3, 5, 14, 9, 'start', 10, 'wood'],
      trilhaNeve: [2, 5, 13, 8, 'combat', 10, 'wood'],
      lagoGelado: [1, 5, 14, 9, 'combat', 10, 'beach'],
      grutaAzul: [0, 5, 11, 8, 'combat', 11, 'cave'],
      pinhalBranco: [4, 5, 13, 9, 'combat', 10, 'wood'],
      cabana: [6, 5, 9, 8, 'treasure', 11, 'in'],

      estalactites: [0, 4, 11, 9, 'trap', 11, 'cave'],
      aldeia: [2, 4, 14, 10, 'barracks', 10, 'wood'],
      bosqueGelo: [3, 4, 15, 12, 'hall', 10, 'wood'],
      clareira: [4, 4, 13, 9, 'combat', 10, 'wood'],
      margemFria: [5, 4, 13, 9, 'combat', 11, 'beach'],
      ilhota: [6, 4, 11, 9, 'storage', 11, 'beach'],

      pocoGelo: [0, 3, 11, 9, 'combat', 11, 'cave'],
      encosta: [1, 3, 13, 9, 'combat', 11, 'cliff'],
      ponteGelo: [2, 3, 15, 11, 'hall', 11, 'cliff'],
      campoNevado: [4, 3, 13, 9, 'combat', 11, 'cliff'],
      matilha: [5, 3, 14, 9, 'combat', 11, 'wood'],
      passoVento: [6, 3, 11, 9, 'combat', 11, 'cliff'],

      portaoGelo: [1, 2, 12, 9, 'combat', 11, 'in'],
      ruinas: [2, 2, 15, 11, 'hall', 11, 'in'],
      bibliotecaFria: [3, 2, 11, 8, 'library', 11, 'in'],
      vigilia: [4, 2, 13, 9, 'barracks', 12, 'cliff'],
      abrigo: [5, 2, 15, 9, 'ante', 12, 'cliff'],
      subida: [6, 2, 11, 9, 'combat', 12, 'cliff'],

      forjaFria: [0, 1, 11, 9, 'storage', 12, 'in'],
      salaoCristal: [1, 1, 12, 9, 'trap', 12, 'in'],
      geleira: [3, 1, 13, 9, 'combat', 12, 'cliff'],
      fendaGelo: [4, 1, 11, 9, 'combat', 12, 'cave', { dx: -2 }],
      cume: [5, 0.5, 21, 14, 'boss', 12, 'cliff'],

      torreAurora: [0, 0, 12, 8, 'barracks', 12, 'in', { key: true }],
      corredorEspelhos: [1, 0, 12, 8, 'combat', 12, 'in'],
      observatorio: [2, 0, 11, 8, 'library', 12, 'in'],
      cavernaUrso: [4, 0, 9, 8, 'treasure', 12, 'cave', { dx: -2 }],

      // secretas
      tocaNeve: [5, 5, 7, 6, 'cache', 10, 'cave'],
      covilLobos: [1, 4, 7, 6, 'lair', 11, 'cave'],
      despensaFria: [3, 3, 7, 6, 'cache', 11, 'cave'],
      criptaAzul: [0, 2, 7, 6, 'vault', 12, 'in'],
      camaraEspelho: [2, 1, 7, 6, 'vault', 12, 'in'],
      ninhoCoruja: [3, 0, 7, 5, 'cache', 12, 'cave'],
      fendaCume: [6, 1, 6, 6, 'lair', 12, 'cave', { dx: 2 }],
      tesouroCume: [6, 0, 6, 6, 'vault', 12, 'in', { dx: 2 }],
    },
    halls: [
      ['sope', 'trilhaNeve'], ['trilhaNeve', 'lagoGelado', '~'], ['lagoGelado', 'grutaAzul'], ['grutaAzul', 'estalactites'], ['estalactites', 'pocoGelo'],
      ['pocoGelo', 'encosta'], ['encosta', 'ponteGelo', '~'], ['trilhaNeve', 'aldeia'], ['aldeia', 'bosqueGelo', '~~'], ['sope', 'bosqueGelo'],
      ['sope', 'pinhalBranco', '~'], ['pinhalBranco', 'clareira'], ['clareira', 'margemFria'], ['bosqueGelo', 'clareira'], ['clareira', 'campoNevado'],
      ['campoNevado', 'matilha'], ['matilha', 'passoVento'], ['matilha', 'margemFria'], ['margemFria', 'ilhota', '~'], ['ilhota', 'cabana'],
      ['ilhota', 'passoVento'], ['passoVento', 'subida'], ['subida', 'abrigo'], ['matilha', 'abrigo'], ['aldeia', 'ponteGelo'],
      ['ponteGelo', 'ruinas'], ['encosta', 'portaoGelo'], ['portaoGelo', 'ruinas'], ['ruinas', 'bibliotecaFria'], ['bibliotecaFria', 'vigilia'],
      ['vigilia', 'campoNevado'], ['bibliotecaFria', 'geleira'], ['geleira', 'fendaGelo'], ['fendaGelo', 'cavernaUrso'], ['portaoGelo', 'salaoCristal'],
      ['salaoCristal', 'forjaFria'], ['forjaFria', 'torreAurora'], ['torreAurora', 'corredorEspelhos'], ['corredorEspelhos', 'observatorio'],
      ['abrigo', 'cume'],
    ],
    secrets: [
      ['pinhalBranco', 'tocaNeve', 'crack'], ['tocaNeve', 'cabana', 'illusion'],
      ['aldeia', 'covilLobos', 'illusion'], ['covilLobos', 'encosta', 'crack'],
      ['ponteGelo', 'despensaFria', 'crack'], ['despensaFria', 'campoNevado', 'illusion'],
      ['pocoGelo', 'criptaAzul', 'lever', 'observatorio'],
      ['salaoCristal', 'camaraEspelho', 'crack'], ['camaraEspelho', 'geleira', 'illusion'],
      ['observatorio', 'ninhoCoruja', 'illusion'], ['ninhoCoruja', 'cavernaUrso', 'crack'],
      ['subida', 'fendaCume', 'crack'], ['fendaCume', 'tesouroCume', 'lever', 'forjaFria'],
    ],
  },

  // A fortaleza à noite: entra-se pelo portão leste e a volta inteira leva à torre da chave, a oeste.
  5: {
    name: 'Fortaleza de Ferro',
    ground: 'keep',
    sky: 'night',
    rooms: {
      portao: [6, 3, 11, 9, 'start', 13, 'keep'],
      barbaca: [5, 3, 13, 9, 'combat', 13, 'keep'],
      muralhaSul: [6, 4, 11, 9, 'combat', 13, 'keep'],
      torreSudeste: [6, 5, 9, 8, 'treasure', 13, 'in'],
      vila: [5, 5, 14, 9, 'barracks', 13, 'keep'],
      horta: [4, 5, 13, 9, 'combat', 13, 'wood'],
      poterna: [3, 5, 13, 8, 'combat', 13, 'keep'],
      adega: [2, 5, 11, 8, 'storage', 14, 'in'],
      tortura: [1, 5, 11, 9, 'trap', 14, 'in'],

      calabouco: [0, 4, 11, 9, 'combat', 14, 'in'],
      celas: [1, 4, 12, 8, 'combat', 14, 'in'],
      cozinhaReal: [2, 4, 12, 8, 'combat', 14, 'in'],
      forja: [4, 4, 12, 9, 'combat', 13, 'in'],

      arsenalReal: [0, 3, 11, 8, 'storage', 14, 'in'],
      escudos: [2, 3, 11, 9, 'trap', 14, 'in'],
      patioCentral: [3, 3, 15, 12, 'hall', 14, 'keep'],
      estabulos: [4, 3, 13, 9, 'barracks', 13, 'keep'],

      galeriaArmas: [0, 2, 11, 9, 'trap', 14, 'in'],
      antessala: [1, 2, 13, 8, 'ante', 15, 'in'],
      salaoNobre: [2, 2, 15, 11, 'hall', 15, 'in'],
      jardim: [3, 2, 13, 9, 'combat', 14, 'wood'],
      treino: [5, 2, 14, 10, 'combat', 14, 'keep'],

      trono: [1, 0.5, 21, 14, 'boss', 15, 'in'],
      torreOeste: [0, 1, 11, 9, 'barracks', 15, 'in', { key: true, dx: -3 }],
      salaGuerra: [2, 1, 12, 9, 'combat', 15, 'in', { dx: 2 }],
      patioAlto: [4, 1, 15, 12, 'hall', 14, 'keep'],
      quartelReal: [5, 1, 12, 9, 'barracks', 14, 'in'],
      ameiasLeste: [6, 1, 11, 9, 'combat', 14, 'keep'],

      capela: [2, 0, 11, 8, 'library', 15, 'in', { dx: 2 }],
      muralhaNorte: [3, 0, 14, 8, 'combat', 15, 'keep'],
      torreNorte: [4, 0, 9, 8, 'treasure', 15, 'in'],
      ameiasNorte: [5, 0, 14, 8, 'combat', 14, 'keep'],
      torreNordeste: [6, 0, 10, 8, 'storage', 14, 'in'],

      // secretas
      relicario: [0, 0, 7, 6, 'vault', 15, 'in', { dx: -3 }],
      passagemServo: [3, 1, 7, 6, 'cache', 15, 'in', { dx: 1 }],
      covilEscudeiro: [4, 2, 7, 6, 'lair', 14, 'in'],
      cofreMuralha: [6, 2, 7, 6, 'vault', 14, 'in'],
      escadaCega: [1, 3, 7, 6, 'cache', 14, 'in'],
      minaFortaleza: [3, 4, 7, 6, 'cache', 14, 'cave'],
      contrabando: [5, 4, 7, 6, 'lair', 13, 'cave'],
      tumuloRei: [0, 5, 7, 6, 'vault', 14, 'in'],
    },
    halls: [
      ['portao', 'barbaca'], ['barbaca', 'treino'], ['barbaca', 'estabulos', '~'], ['portao', 'muralhaSul'], ['muralhaSul', 'torreSudeste'],
      ['torreSudeste', 'vila'], ['vila', 'horta', '~~'], ['horta', 'poterna'], ['poterna', 'adega'], ['adega', 'tortura'],
      ['adega', 'cozinhaReal'], ['cozinhaReal', 'celas'], ['celas', 'calabouco', '~'], ['calabouco', 'arsenalReal'], ['arsenalReal', 'galeriaArmas'],
      ['galeriaArmas', 'torreOeste'], ['estabulos', 'patioCentral'], ['estabulos', 'forja'], ['patioCentral', 'escudos'], ['patioCentral', 'jardim'],
      ['jardim', 'salaoNobre'], ['escudos', 'salaoNobre'], ['escudos', 'cozinhaReal'], ['salaoNobre', 'antessala'], ['salaoNobre', 'salaGuerra'],
      ['salaGuerra', 'capela'], ['capela', 'muralhaNorte'], ['muralhaNorte', 'torreNorte'], ['torreNorte', 'ameiasNorte'], ['torreNorte', 'patioAlto'],
      ['patioAlto', 'quartelReal'], ['quartelReal', 'ameiasLeste', '~'], ['quartelReal', 'treino'], ['ameiasNorte', 'torreNordeste'],
      ['torreNordeste', 'ameiasLeste'], ['antessala', 'trono'],
    ],
    secrets: [
      ['torreOeste', 'relicario', 'lever', 'capela'],
      ['salaGuerra', 'passagemServo', 'crack'], ['passagemServo', 'jardim', 'illusion'],
      ['patioAlto', 'covilEscudeiro', 'illusion'], ['covilEscudeiro', 'estabulos', 'crack'],
      ['ameiasLeste', 'cofreMuralha', 'crack'], ['cofreMuralha', 'treino', 'illusion'],
      ['antessala', 'escadaCega', 'crack'], ['escadaCega', 'celas', 'illusion'],
      ['patioCentral', 'minaFortaleza', 'illusion'], ['minaFortaleza', 'poterna', 'crack'],
      ['forja', 'contrabando', 'crack'], ['contrabando', 'muralhaSul', 'illusion'],
      ['calabouco', 'tumuloRei', 'lever', 'tortura'], ['tumuloRei', 'tortura', 'crack'],
    ],
  },
};
