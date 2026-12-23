'use strict';
/*
 * Planta das três regiões: fixas, desenhadas à mão (iguais em toda partida).
 *
 * Cada região é uma malha de 7 colunas x 6 linhas; cada casa tem 21x18 tiles e a sala fica centrada nela.
 *
 * rooms:   nome: [coluna, linha, largura, altura, tipo, profundidade, terreno, { dx, dy, key }]
 *   - tipos comuns: start, combat, hall (com pilares, pedras ou árvores no meio), library, storage, barracks, treasure,
 *     trap, ante (antessala do chefe, sem inimigos: é onde fica o mercador) e boss
 *   - tipos secretos: vault (baú lendário), cache (baú simples e ouro), lair (tesouro guardado por elites)
 *   - profundidade (1 a 9): dificuldade dos inimigos e qualidade do loot daquela sala
 *   - terreno: 'beach' (praia), 'wood' (floresta), 'cliff' (penhasco), 'keep' (pátio de fortaleza) são ao ar livre;
 *     'in' (construção) e 'cave' (caverna) são lugares fechados, com os blocos do Ecos da Masmorra.
 *     Biblioteca e armadilhas (library, trap) só existem em lugares fechados.
 *   - dx/dy deslocam a sala dentro da casa; key: a chave da porta do chefe está aqui
 * ground:  terreno ao ar livre que preenche o resto da região
 * halls:   [sala, sala, modo] — sem modo o caminho é o mais direto possível; '~' e '~~' fazem curva em Z;
 *   'h' / 'v' fazem um L (começando na horizontal / vertical)
 * secrets: [de, para, parede, sala da alavanca] — as praias não têm passagens (a água não esconde nada)
 *   - crack: parede (ou mata) frágil, quebra com ataques
 *   - illusion: parece uma parede comum, some ao ser tocada (solta um pouco de poeira)
 *   - lever: só abre com a alavanca que está na sala indicada
 */
DG.FINAL_FLOOR = 3;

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

  // A fortaleza à noite: entra-se pelo portão leste e a volta inteira leva à torre da chave, a oeste.
  3: {
    name: 'Fortaleza de Ferro',
    ground: 'keep',
    sky: 'night',
    rooms: {
      portao: [6, 3, 11, 9, 'start', 7, 'keep'],
      barbaca: [5, 3, 13, 9, 'combat', 7, 'keep'],
      muralhaSul: [6, 4, 11, 9, 'combat', 7, 'keep'],
      torreSudeste: [6, 5, 9, 8, 'treasure', 7, 'in'],
      vila: [5, 5, 14, 9, 'barracks', 7, 'keep'],
      horta: [4, 5, 13, 9, 'combat', 7, 'wood'],
      poterna: [3, 5, 13, 8, 'combat', 7, 'keep'],
      adega: [2, 5, 11, 8, 'storage', 8, 'in'],
      tortura: [1, 5, 11, 9, 'trap', 8, 'in'],

      calabouco: [0, 4, 11, 9, 'combat', 8, 'in'],
      celas: [1, 4, 12, 8, 'combat', 8, 'in'],
      cozinhaReal: [2, 4, 12, 8, 'combat', 8, 'in'],
      forja: [4, 4, 12, 9, 'combat', 7, 'in'],

      arsenalReal: [0, 3, 11, 8, 'storage', 8, 'in'],
      escudos: [2, 3, 11, 9, 'trap', 8, 'in'],
      patioCentral: [3, 3, 15, 12, 'hall', 8, 'keep'],
      estabulos: [4, 3, 13, 9, 'barracks', 7, 'keep'],

      galeriaArmas: [0, 2, 11, 9, 'trap', 8, 'in'],
      antessala: [1, 2, 13, 8, 'ante', 9, 'in'],
      salaoNobre: [2, 2, 15, 11, 'hall', 9, 'in'],
      jardim: [3, 2, 13, 9, 'combat', 8, 'wood'],
      treino: [5, 2, 14, 10, 'combat', 8, 'keep'],

      trono: [1, 0.5, 21, 14, 'boss', 9, 'in'],
      torreOeste: [0, 1, 11, 9, 'barracks', 9, 'in', { key: true, dx: -3 }],
      salaGuerra: [2, 1, 12, 9, 'combat', 9, 'in', { dx: 2 }],
      patioAlto: [4, 1, 15, 12, 'hall', 8, 'keep'],
      quartelReal: [5, 1, 12, 9, 'barracks', 8, 'in'],
      ameiasLeste: [6, 1, 11, 9, 'combat', 8, 'keep'],

      capela: [2, 0, 11, 8, 'library', 9, 'in', { dx: 2 }],
      muralhaNorte: [3, 0, 14, 8, 'combat', 9, 'keep'],
      torreNorte: [4, 0, 9, 8, 'treasure', 9, 'in'],
      ameiasNorte: [5, 0, 14, 8, 'combat', 8, 'keep'],
      torreNordeste: [6, 0, 10, 8, 'storage', 8, 'in'],

      // secretas
      relicario: [0, 0, 7, 6, 'vault', 9, 'in', { dx: -3 }],
      passagemServo: [3, 1, 7, 6, 'cache', 9, 'in', { dx: 1 }],
      covilEscudeiro: [4, 2, 7, 6, 'lair', 8, 'in'],
      cofreMuralha: [6, 2, 7, 6, 'vault', 8, 'in'],
      escadaCega: [1, 3, 7, 6, 'cache', 8, 'in'],
      minaFortaleza: [3, 4, 7, 6, 'cache', 8, 'cave'],
      contrabando: [5, 4, 7, 6, 'lair', 7, 'cave'],
      tumuloRei: [0, 5, 7, 6, 'vault', 8, 'in'],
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
