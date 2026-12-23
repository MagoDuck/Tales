# Ecos da Ilha

Dungeon crawler 2D visto de cima, em português, feito em JavaScript puro (Canvas, sem dependências nem compilação).
Usa as mecânicas de *Ecos da Masmorra* com heróis, inimigos, chefes e cenários novos.

## Como jogar

Com o Node instalado, a partir desta pasta:

```
node game/tools/server.js
```

Depois abra http://localhost:8081/game/ no navegador.

## O que há no jogo

- **5 regiões fixas e enormes**, cada uma com 33 salas, 8 delas secretas, e um chefe no fim:
  1. Costa do Naufrágio (praia, mata, ruínas): **Presa-Rubra**, o javali
  2. Penhascos dos Goblins (penhascos, cavernas, acampamentos): **Zugra**, a Máscara de Osso
  3. Deserto de Âmbar (dunas, oásis, tumbas; cuidado com a areia movediça): **Selkhara**, a Rainha Escorpião
  4. Picos Gelados (bosque nevado, lagos, ruínas de gelo; o chão escorrega): **Urrak**, o Abominável
  5. Fortaleza de Ferro (muralhas, pátios, salões): **Sir Aldren**, a Lâmina Dupla
- **4 heróis:** Cavaleiro, Exploradora, Besteiro e Alquimista
- **59 espécies de inimigos** (29 básicas e 30 variantes coloridas), cada uma no seu terreno
- Passagens secretas: paredes rachadas, paredes falsas e alavancas
- Mercador em cada região, itens com raridade, três dificuldades, jogo salvo automaticamente
- Um jogador, dois jogadores no mesmo computador (teclado ou controles) ou celular (toque)

## Controles (um jogador)

| Ação | Tecla |
| --- | --- |
| Mover | WASD ou setas |
| Atacar | J ou botão esquerdo |
| Habilidades | K / Q / botão direito e L / R |
| Esquiva | Espaço ou Shift |
| Interagir | E ou F |
| Poções | 1 2 3 4 |
| Inventário, mapa, pausa | I, M, Esc |

## Organização

- `game/js/world/layouts.js`: planta das regiões (salas, corredores, segredos)
- `game/js/world/populate.js`: o que vai em cada sala e quem vive em cada terreno (`HABITAT`)
- `game/js/entities/`: heróis (`classes.js`), inimigos (`enemies.js`), chefes (`bosses.js`)
- `game/js/ui/widgets.js`: janelas, botões, espaços de item e barras
- `game/js/core/assets.js`: caminhos e recortes das imagens
- `game/tools/make_biomes.js`: gera a arte do deserto e da neve (`game/assets/biomas` e parte de `game/assets/chars`)
- `game/tools/test_generator.js`: confere os mapas (`node game/tools/test_generator.js`)
- `game/assets/`: imagens usadas pelo jogo (`ilha`, `fortaleza`, `biomas`, `chars`, `gui` e `ecos`)

## Créditos

- Artes da ilha e da fortaleza: pacotes gratuitos da [CraftPix](https://craftpix.net), licença em https://craftpix.net/file-licenses/
- Janelas, botões e ícones coloridos (`game/assets/gui`): pacote gratuito de interface da CraftPix, mesma licença; o frasco verde é o vermelho com outra cor
- Interiores, rato e ícones pequenos: pacote usado em *Ecos da Masmorra* (licença em `game/assets/ecos/license.txt`)
- Os cenários do deserto e da neve são os da ilha e da fortaleza com outras cores; cactos, palmeiras, ruínas, cristais, escorpiões,
  serpente e espírito da nevasca foram desenhados para este jogo; os outros monstros novos são versões recoloridas
- A alquimista e o mercador são versões recoloridas de personagens do pacote da ilha (`game/assets/chars/`)
