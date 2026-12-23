'use strict';
/* Telas e menus: carregamento, inicial, classes, controles, pausa, inventário, mapa, morte, fim de jogo e vitória. */
DG.Screens = class {
  constructor(game) {
    this.g = game;
    this.sel = 0;
    this.t = 0;
    this.prev = null;
    this.invSel = { area: 'bag', i: 0 };
    this.invPlayer = 0; // de quem é o inventário aberto
    this.newCoop = false; // o jogo novo que está sendo montado é a dois?
    this.buttons = [];
  }

  openInventory(p) {
    if (this.invPlayer !== p.index) this.invSel = { area: 'bag', i: 0 };
    this.invPlayer = p.index;
    this.open('inventory');
  }
  /** Herói dono do inventário aberto. */
  get hero() {
    return this.g.players[this.invPlayer] || this.g.player;
  }
  /** Passa para a próxima combinação de teclado/controles dos dois jogadores. */
  swapControls() {
    const I = DG.Input;
    I.coopChoice = (I.coopChoice + 1) % I.coopOptions().length;
    this.g.assignControllers();
    this.picks = null;
    DG.Sfx.play('click');
  }

  open(name) {
    const g = this.g;
    this.win = null;
    if (name === 'controls') this.prev = g.state;
    if (name === 'coopSelect') this.picks = null;
    g.state = name;
    this.sel = name === 'difficulty' ? DG.DIFFICULTY_ORDER.indexOf('normal') : 0;
    this.t = 0;
    this.noteT = 0;
    this.lastClick = -9; // o clique duplo não vale entre uma abertura e outra
    if (name === 'title' && !g.dun) g.setupTitleBackdrop();
    DG.Sfx.play('click');
    DG.Input.endFrame();
  }

  /** Janela com o X de fechar no canto (close = true). */
  window(ctx, x, y, w, h, title, close, wood) {
    DG.UI.window(ctx, x, y, w, h, title, { close, wood });
    if (close) this.win = { x: x + w - 18, y: y - 4, w: 22, h: 20 };
  }
  /** Clicaram no X da janela aberta? */
  closeClicked() {
    const I = DG.Input, m = this.g.mouseUI(), r = this.win;
    if (!r || !I.mouse.clicked || !DG.UI.inRect(m.x, m.y, r.x, r.y, r.w, r.h)) return false;
    I.endFrame();
    I.mouse.down = false;
    return true;
  }

  // ------------------------------------------------------------------ menus genéricos
  /** items: [{label, action, disabled}] — navegação por teclado e mouse. */
  menu(items, cx, y, w = 150, h = 20, gap = 6) {
    const I = DG.Input, m = this.g.mouseUI();
    const enabled = items.map((it, i) => (!it.disabled ? i : -1)).filter((i) => i >= 0);
    if (!enabled.includes(this.sel)) this.sel = enabled[0] ?? 0;
    if (I.isPressed('up') || I.mouse.wheel < 0) { this.sel = enabled[(enabled.indexOf(this.sel) - 1 + enabled.length) % enabled.length]; DG.Sfx.play('click'); }
    if (I.isPressed('down') || I.mouse.wheel > 0) { this.sel = enabled[(enabled.indexOf(this.sel) + 1) % enabled.length]; DG.Sfx.play('click'); }
    this.buttons = items.map((it, i) => ({ x: cx - w / 2, y: y + i * (h + gap), w, h, it, i }));
    for (const b of this.buttons) {
      if (!b.it.disabled && DG.UI.inRect(m.x, m.y, b.x, b.y, b.w, b.h)) {
        if (I.mouse.active && this.sel !== b.i && this.lastMouse !== `${m.x},${m.y}`) this.sel = b.i;
        if (I.mouse.clicked) { this.sel = b.i; DG.Sfx.play('click'); I.endFrame(); I.mouse.down = false; return b.it.action(); }
      }
    }
    this.lastMouse = `${m.x},${m.y}`;
    if (I.isPressed('confirm') || I.isPressed('interact')) {
      const it = items[this.sel];
      if (it && !it.disabled) { DG.Sfx.play('click'); I.endFrame(); return it.action(); }
    }
  }
  drawMenu(ctx) {
    for (const b of this.buttons) {
      const sel = b.i === this.sel;
      ctx.globalAlpha = b.it.disabled ? 0.4 : 1;
      DG.UI.button(ctx, b.x, b.y, b.w, b.h, b.it.label, { hover: sel });
      ctx.globalAlpha = 1;
      if (sel) DG.UI.pointer(ctx, b.x - 12 + Math.round(Math.sin(this.t * 5)), b.y + 3);
    }
  }

  // ------------------------------------------------------------------ atualização
  update(dt) {
    this.t += dt;
    const g = this.g, I = DG.Input;
    switch (g.state) {
      case 'title': {
        const items = [
          { label: 'Novo jogo', action: () => { this.newCoop = false; this.open(g.hasSave() ? 'confirmNew' : 'difficulty'); } },
          { label: 'Continuar', disabled: !g.hasSave(), action: () => g.continueRun() },
          { label: 'Controles', action: () => this.open('controls') },
          { label: 'Som: ' + (DG.Sfx.enabled ? 'ligado' : 'desligado'), action: () => DG.Sfx.toggle() },
        ];
        // dois jogadores no mesmo teclado ou com controles: só no computador
        if (!I.touchMode) items.splice(2, 0, { label: 'Cooperativo (2 jogadores)', action: () => { this.newCoop = true; this.open(g.hasSave(true) ? 'coopMenu' : 'difficulty'); } });
        this.menu(items, g.uiW / 2, Math.min(g.uiH * 0.52, g.uiH - 20 - items.length * 26), 170);
        break;
      }
      case 'coopMenu':
        if (I.isPressed('back') || this.closeClicked()) return this.open('title');
        this.menu([
          { label: 'Continuar a dois', action: () => g.continueRun(true) },
          { label: 'Novo jogo a dois', action: () => this.open('confirmNew') },
          { label: 'Voltar', action: () => this.open('title') },
        ], g.uiW / 2, g.uiH / 2 - 20, 160);
        break;
      case 'coopSelect':
        this.updateCoopSelect();
        break;
      case 'confirmNew':
        if (I.isPressed('back') || this.closeClicked()) return this.open('title');
        this.menu([
          { label: 'Voltar', action: () => this.open('title') },
          { label: 'Começar de novo', action: () => this.open('difficulty') },
        ], g.uiW / 2, g.uiH / 2 + 4, 160);
        break;
      case 'difficulty': {
        const leave = () => this.open(this.newCoop && g.hasSave(true) ? 'coopMenu' : 'title');
        if (I.isPressed('back') || this.closeClicked()) return leave();
        this.menu([
          ...DG.DIFFICULTY_ORDER.map((id) => ({ label: DG.DIFFICULTY[id].name, action: () => { g.difficulty = id; this.open(this.newCoop ? 'coopSelect' : 'classSelect'); } })),
          { label: 'Voltar', action: leave },
        ], g.uiW / 2, g.uiH / 2 - 40, 160);
        break;
      }
      case 'classSelect': {
        if (I.isPressed('left')) { this.sel = (this.sel + DG.CLASS_ORDER.length - 1) % DG.CLASS_ORDER.length; DG.Sfx.play('click'); }
        if (I.isPressed('right')) { this.sel = (this.sel + 1) % DG.CLASS_ORDER.length; DG.Sfx.play('click'); }
        if (I.isPressed('back')) return this.open('difficulty');
        const m = g.mouseUI();
        const cards = this.classCards();
        cards.forEach((c, i) => {
          if (DG.UI.inRect(m.x, m.y, c.x, c.y, c.w, c.h)) {
            if (I.mouse.active && this.lastMouse !== `${m.x},${m.y}`) this.sel = i; // parado, não briga com o teclado
            if (I.mouse.clicked) { I.endFrame(); g.newRun(DG.CLASS_ORDER[i]); }
          }
        });
        this.lastMouse = `${m.x},${m.y}`;
        if (g.state !== 'classSelect') break;
        if (I.isPressed('confirm') || I.isPressed('interact')) { I.endFrame(); g.newRun(DG.CLASS_ORDER[this.sel]); }
        break;
      }
      case 'controls':
        if (I.isPressed('back') || I.isPressed('confirm') || I.mouse.clicked) this.open(this.prev || 'title');
        break;
      case 'paused': // não usado (mantido por compatibilidade)
      case 'pause': {
        if ((I.isPressed('pause') && this.t > 0.1) || this.closeClicked()) { g.state = 'playing'; I.endFrame(); return; }
        this.menu([
          { label: 'Continuar', action: () => { g.state = 'playing'; } },
          { label: 'Inventário', action: () => this.openInventory(g.player) },
          { label: 'Mapa', action: () => this.open('map') },
          { label: 'Controles', action: () => this.open('controls') },
          ...(g.coop ? [{ label: 'Trocar controles', disabled: I.coopOptions().length < 2, action: () => this.swapControls() }] : []),
          { label: 'Som: ' + (DG.Sfx.enabled ? 'ligado' : 'desligado'), action: () => DG.Sfx.toggle() },
          { label: 'Salvar e sair', action: () => { g.save(); g.dun = null; g.player = null; this.open('title'); } },
        ], g.uiW / 2, g.uiH / 2 - (g.coop ? 83 : 70), 160);
        break;
      }
      case 'map':
        if ((I.isPressed('map') || I.isPressed('back') || I.mouse.clicked) && this.t > 0.1) { g.state = 'playing'; I.endFrame(); I.mouse.down = false; }
        break;
      case 'inventory':
        this.updateInventory();
        break;
      case 'shop':
        this.updateShop();
        break;
      case 'dead': {
        if (this.t < 1) return;
        const p = g.player;
        const items = p.lives > 0
          ? [{ label: `Renascer (${p.lives} vida${p.lives > 1 ? 's' : ''})`, action: () => g.respawn() }, { label: 'Desistir', action: () => { g.clearSave(); this.open('gameover'); } }]
          : [{ label: 'Continuar', action: () => { g.clearSave(); this.open('gameover'); } }];
        this.menu(items, g.uiW / 2, g.uiH * 0.6, 170);
        break;
      }
      case 'gameover':
      case 'victory':
        g.fx.update(dt); // confete
        if (this.t < 1) return;
        this.menu([{ label: 'Voltar ao menu', action: () => { g.dun = null; g.player = null; this.open('title'); } }], g.uiW / 2, this.endLayout().menuY, 170);
        break;
    }
  }

  // ------------------------------------------------------------------ desenho
  draw(ctx) {
    const g = this.g;
    switch (g.state) {
      case 'title': return this.drawTitle(ctx);
      case 'confirmNew': return this.drawConfirmNew(ctx);
      case 'difficulty': return this.drawDifficulty(ctx);
      case 'classSelect': return this.drawClassSelect(ctx);
      case 'coopMenu': return this.drawCoopMenu(ctx);
      case 'coopSelect': return this.drawCoopSelect(ctx);
      case 'controls': return this.drawControls(ctx);
      case 'pause': return this.drawPause(ctx);
      case 'inventory': return this.drawInventory(ctx);
      case 'shop': return this.drawShop(ctx);
      case 'map': return this.drawMap(ctx);
      case 'dead': return this.drawDead(ctx);
      case 'gameover': return this.drawEnd(ctx, false);
      case 'victory': return this.drawEnd(ctx, true);
      case 'transition': return this.drawTransition(ctx);
    }
  }

  dim(ctx, a = 0.6) {
    ctx.fillStyle = `rgba(6,4,14,${a})`;
    ctx.fillRect(0, 0, this.g.uiW, this.g.uiH);
  }

  logo(ctx, cx, y, scale = 2) {
    const U = DG.UI, big = 16 * (scale + 1), small = 8 * (scale + 1);
    // letras grandes com contorno, sombra e brilho; embaixo, os quatro heróis
    const write = (s, yy, size, hi, lo) => {
      for (const [dx, dy] of [[-2, 0], [2, 0], [0, -2], [0, 2], [-2, 2], [2, 2], [0, 4], [-2, -2], [2, -2]]) U.text(ctx, s, cx + dx, yy + dy, { align: 'center', size, color: '#1a1226', shadow: false });
      U.text(ctx, s, cx, yy + 1, { align: 'center', size, color: lo, shadow: false });
      U.text(ctx, s, cx, yy, { align: 'center', size, color: hi, shadow: false });
    };
    write('Ecos da', y, small, '#fff4c8', '#c98a2a');
    write('ILHA', y + small + 2, big, '#ffe14a', '#d8641c');
    const hy = y + small + big + 12;
    DG.CLASS_ORDER.forEach((id, i) => {
      const spr = DG.CLASSES[id].sprite, s = scale, n = DG.Assets.frames(spr, 'Walk');
      const x = Math.round(cx + (i - 1.5) * 26 * s);
      DG.Gfx.shadow(ctx, x, hy + 16 * s, s, 0.5);
      ctx.drawImage(DG.Assets.strip(spr, 'D', 'Walk'), (Math.floor(this.t * 8 + i) % n) * 32, 0, 32, 32, x - 16 * s, hy - 15 * s, 32 * s, 32 * s);
    });
  }

  drawLoading(ctx) {
    const g = this.g, U = DG.UI;
    const w = 200, x = g.uiW / 2 - w / 2, y = g.uiH / 2;
    U.text(ctx, 'Carregando...', x, y - 14, { color: '#e8dcc8' });
    ctx.fillStyle = U.WOOD;
    ctx.fillRect(x, y, w, 8);
    ctx.fillStyle = '#68c97e';
    ctx.fillRect(x + 1, y + 1, (w - 2) * g.loadProgress, 6);
  }

  drawTitle(ctx) {
    const g = this.g, U = DG.UI;
    this.dim(ctx, 0.35);
    const scale = g.uiW > 520 && g.uiH > 330 ? 2 : 1;
    this.logo(ctx, g.uiW / 2, Math.round(g.uiH * 0.12), scale);
    const b0 = this.buttons[0], b1 = this.buttons[this.buttons.length - 1], ty = Math.round(g.uiH * 0.12) + 42 * scale + 40;
    // em telas baixas não sobra lugar para o subtítulo entre os heróis e o menu
    if (!b0 || ty + 12 < b0.y - 10) U.text(ctx, 'Da praia ao deserto, da neve à fortaleza', g.uiW / 2, ty, { align: 'center', color: '#e0d4c4', outline: true });
    if (b0) U.panel(ctx, b0.x - 20, b0.y - 10, b0.w + 40, b1.y + b1.h - b0.y + 20, 'paper');
    this.drawMenu(ctx);
    U.text(ctx, DG.Input.touchMode ? 'Toque para escolher' : 'Setas/WASD + Enter ou mouse', g.uiW / 2, g.uiH - 14, { align: 'center', color: '#b4b0c2' });
    U.text(ctx, 'v' + DG.VERSION, g.uiW - 4, g.uiH - 14, { align: 'right', color: '#5c586a' });
  }

  drawConfirmNew(ctx) {
    const g = this.g, U = DG.UI;
    this.dim(ctx, 0.7);
    const w = 230, h = 116, x = g.uiW / 2 - w / 2, y = g.uiH / 2 - 52;
    this.window(ctx, x, y, w, h, this.newCoop ? 'Novo jogo a dois' : 'Novo jogo', true);
    U.ink(ctx, this.newCoop ? 'Vocês têm um jogo salvo.' : 'Você tem um jogo salvo.', x + w / 2, y + 24, { align: 'center' });
    U.ink(ctx, 'Começar de novo apaga o progresso.', x + w / 2, y + 36, { align: 'center', color: '#ff9a9a' });
    this.drawMenu(ctx);
  }

  drawDifficulty(ctx) {
    const g = this.g, U = DG.UI;
    this.dim(ctx, 0.7);
    const w = 270, h = 176, x = g.uiW / 2 - w / 2, y = g.uiH / 2 - 72;
    this.window(ctx, x, y, w, h, 'Dificuldade', true);
    const d = DG.DIFFICULTY[DG.DIFFICULTY_ORDER[this.sel]];
    if (d) U.ink(ctx, d.desc, x + w / 2, y + h - 32, { align: 'center', color: d.color });
    U.ink(ctx, 'Não pode ser mudada durante a jornada.', x + w / 2, y + h - 18, { align: 'center', color: '#b4b0c2' });
    this.drawMenu(ctx);
  }

  drawCoopMenu(ctx) {
    const g = this.g, U = DG.UI;
    this.dim(ctx, 0.7);
    const w = 220, h = 128, x = g.uiW / 2 - w / 2, y = g.uiH / 2 - 58;
    this.window(ctx, x, y, w, h, 'Cooperativo local', true);
    U.ink(ctx, 'Dois jogadores na mesma tela', x + w / 2, y + 22, { align: 'center', color: '#e8dcc8' });
    this.drawMenu(ctx);
  }

  // ------------------------------------------------------------------ escolha de heróis a dois
  coopLayout() {
    const g = this.g;
    const n = DG.CLASS_ORDER.length, gap = 8;
    const cw = Math.min(124, (g.uiW - 12 - gap * (n - 1)) / n), ph = 84, ch = Math.min(170, g.uiH - ph - 74);
    const total = cw * n + gap * (n - 1), x0 = g.uiW / 2 - total / 2;
    const y = Math.max(34, Math.round((g.uiH - ch - ph - 40) / 2) + 10);
    const pw = Math.min(200, (g.uiW - 30) / 2), py = y + ch + 8;
    return {
      cards: DG.CLASS_ORDER.map((_, i) => ({ x: x0 + i * (cw + gap), y, w: cw, h: ch })),
      info: [0, 1].map((i) => ({ x: g.uiW / 2 + (i ? 5 : -pw - 5), y: py, w: pw, h: ph })),
      swap: { x: g.uiW / 2 - 75, y: py + ph + 5, w: 150, h: 18 },
    };
  }

  updateCoopSelect() {
    const g = this.g, I = DG.Input, L = this.coopLayout(), m = g.mouseUI();
    if (!this.picks) this.picks = [{ sel: 0, ok: false }, { sel: 1, ok: false }];
    const C = I.controllers(2), P = this.picks;
    if (I.coopOptions().length > 1 && ((I.mouse.clicked && DG.UI.inRect(m.x, m.y, L.swap.x, L.swap.y, L.swap.w, L.swap.h)) || I.pressed.Tab)) return this.swapControls();
    if (I.isPressed('back')) {
      // Esc (ou B no controle) desfaz a escolha; sem nada escolhido, volta
      const who = C.findIndex((c, i) => c.kind === 'pad' && c.pad && c.pad.pressed.back && P[i].ok);
      if (who >= 0) P[who].ok = false;
      else if (P.some((p) => p.ok)) P.forEach((p) => (p.ok = false));
      else return this.open('difficulty');
      DG.Sfx.play('click');
      return;
    }
    C.forEach((c, i) => {
      const p = P[i];
      if (!p.ok) {
        const step = (c.isPressed('right') ? 1 : 0) - (c.isPressed('left') ? 1 : 0);
        if (step) { p.sel = (p.sel + step + DG.CLASS_ORDER.length) % DG.CLASS_ORDER.length; DG.Sfx.play('click'); }
      }
      if (c.isPressed('confirm') || (c.kind === 'pad' && c.isPressed('attack'))) { p.ok = !p.ok; DG.Sfx.play(p.ok ? 'pickup' : 'click'); }
    });
    // clique: escolhe por quem está com o mouse; se ele já escolheu, pelo parceiro
    if (I.mouse.clicked) L.cards.forEach((c, k) => {
      if (!DG.UI.inRect(m.x, m.y, c.x, c.y, c.w, c.h)) return;
      const own = Math.max(0, C.findIndex((x) => x.mouse)), i = P[own].ok ? 1 - own : own;
      P[i] = { sel: k, ok: true };
      DG.Sfx.play('pickup');
    });
    if (P[0].ok && P[1].ok) {
      I.endFrame();
      I.mouse.down = false;
      g.newRun(DG.CLASS_ORDER[P[0].sel], DG.CLASS_ORDER[P[1].sel]);
    }
  }

  drawCoopSelect(ctx) {
    const g = this.g, U = DG.UI, I = DG.Input, L = this.coopLayout(), C = I.controllers(2);
    const P = this.picks || [{ sel: 0, ok: false }, { sel: 1, ok: false }];
    ctx.fillStyle = '#1f1512';
    ctx.fillRect(0, 0, g.uiW, g.uiH);
    U.text(ctx, 'Escolham seus heróis', g.uiW / 2, Math.max(8, L.cards[0].y - 26), { align: 'center', size: 16, color: '#ffe14a' });
    L.cards.forEach((c, k) => {
      const cls = DG.CLASSES[DG.CLASS_ORDER[k]];
      const who = [0, 1].filter((i) => P[i].sel === k);
      this.window(ctx, c.x, c.y, c.w, c.h, cls.name, false, !who.length);
      const anim = who.length ? 'Walk' : 'Idle', sc = c.w >= 100 && c.h >= 130 ? 3 : 2;
      const img = DG.Assets.strip(cls.sprite, 'D', anim), f = Math.floor(this.t * (who.length ? 9 : 6)) % DG.Assets.frames(cls.sprite, anim);
      DG.Gfx.shadow(ctx, c.x + c.w / 2, c.y + 22 + 16 * sc, sc, 0.5);
      ctx.drawImage(img, f * 32, 14, 32, 18, Math.round(c.x + c.w / 2 - 16 * sc), c.y + 22 - sc, 32 * sc, 18 * sc);
      let ty = c.y + 28 + 17 * sc;
      for (const l of U.wrap(ctx, cls.desc, c.w - 14)) { if (ty < c.y + c.h - 10) U.ink(ctx, l, c.x + 7, ty, { color: '#e8dcc8' }); ty += 10; }
      // marcas de quem está nesta carta
      for (const i of who) {
        const mx = i ? c.x + c.w - 27 : c.x + 5;
        ctx.strokeStyle = DG.PLAYER_COLORS[i];
        ctx.lineWidth = P[i].ok ? 3 : 1;
        const o = who.length > 1 && i ? 4 : 1;
        ctx.strokeRect(c.x + o, c.y + o, c.w - o * 2, c.h - o * 2);
        ctx.lineWidth = 1;
        ctx.fillStyle = 'rgba(8,6,16,0.85)';
        ctx.fillRect(mx, c.y + 20, 22, 13);
        U.text(ctx, 'J' + (i + 1), mx + 11, c.y + 23, { align: 'center', color: DG.PLAYER_COLORS[i] });
      }
    });
    L.info.forEach((r, i) => {
      const c = C[i], k = (a) => c.label(a);
      U.panel(ctx, r.x, r.y, r.w, r.h, 'windowWood');
      U.text(ctx, 'Jogador ' + (i + 1), r.x + 8, r.y + 3, { color: DG.PLAYER_COLORS[i] });
      U.text(ctx, P[i].ok ? 'Pronto!' : 'Escolhendo...', r.x + r.w - 8, r.y + 3, { align: 'right', color: P[i].ok ? '#7dff7d' : '#e0d4c4' });
      const ok = c.kind === 'pad' ? 'A' : c.kind === 'kb1' ? 'F' : c.kind === 'kb2' ? 'J ou Enter' : 'Enter';
      const lines = [
        c.name,
        'Confirmar: ' + ok,
        'Mover: ' + k('move') + '   Ataque: ' + k('attack'),
        'Habilidades: ' + k('skill1') + ' e ' + k('skill2') + '   Esquiva: ' + (k('dash') === 'Esp' ? 'Espaço' : k('dash')),
        'Usar: ' + k('interact') + '   Inventário: ' + k('inventory'),
      ];
      lines.forEach((l, n) => U.ink(ctx, l, r.x + 8, r.y + 21 + n * 12, { color: n ? '#e8dcc8' : '#ffe9a0' }));
    });
    const m = g.mouseUI(), s = L.swap;
    if (I.coopOptions().length > 1) U.button(ctx, s.x, s.y, s.w, s.h, 'Trocar controles (Tab)', { hover: U.inRect(m.x, m.y, s.x, s.y, s.w, s.h) });
    else U.text(ctx, 'Conecte um controle para jogar com ele. Esc volta.', g.uiW / 2, s.y + 5, { align: 'center', color: '#b4b0c2' });
  }

  classCards() {
    const g = this.g;
    const n = DG.CLASS_ORDER.length, gap = 8;
    const cw = Math.min(124, (g.uiW - 12 - gap * (n - 1)) / n), ch = Math.min(192, g.uiH - 90);
    const total = cw * n + gap * (n - 1);
    const x0 = g.uiW / 2 - total / 2, y = Math.max(48, g.uiH / 2 - ch / 2 + 10);
    return DG.CLASS_ORDER.map((_, i) => ({ x: x0 + i * (cw + gap), y, w: cw, h: ch }));
  }

  drawClassSelect(ctx) {
    const g = this.g, U = DG.UI;
    ctx.fillStyle = '#1f1512';
    ctx.fillRect(0, 0, g.uiW, g.uiH);
    U.text(ctx, 'Escolha seu herói', g.uiW / 2, 16, { align: 'center', size: 16, color: '#ffe14a' });
    const cards = this.classCards();
    cards.forEach((c, i) => {
      const cls = DG.CLASSES[DG.CLASS_ORDER[i]];
      const sel = i === this.sel;
      this.window(ctx, c.x, c.y, c.w, c.h, cls.name, false, !sel);
      if (sel) U.select(ctx, c.x - 1, c.y, c.w + 2, c.h);
      // sprite animado (idle ou ataque quando selecionado)
      const anim = sel && Math.floor(this.t) % 3 === 2 ? 'Attack' : sel ? 'Walk' : 'Idle';
      const img = DG.Assets.strip(cls.sprite, 'D', anim);
      const n = DG.Assets.frames(cls.sprite, anim);
      const f = Math.floor(this.t * (anim === 'Idle' ? 6 : 9)) % n;
      const sc = c.h >= 190 && c.w >= 110 ? 4 : c.h >= 170 ? 3 : 2; // os desenhos ocupam a metade de baixo do quadro
      DG.Gfx.shadow(ctx, c.x + c.w / 2, c.y + 24 + 16 * sc, sc, 0.5);
      ctx.drawImage(img, f * 32, 14 , 32, 18, Math.round(c.x + c.w / 2 - 16 * sc), c.y + 24 - sc, 32 * sc, 18 * sc);
      let ty = c.y + 32 + 17 * sc;
      for (const l of U.wrap(ctx, cls.desc, c.w - 14)) { U.ink(ctx, l, c.x + 7, ty, { color: '#e8dcc8' }); ty += 10; }
      ty += 4;
      const b = cls.base;
      const row = (label, v, icon, set) => { U.badge(ctx, icon, c.x + 8, ty, set); U.ink(ctx, label, c.x + 21, ty, { color: '#e0d4c4' }); U.ink(ctx, '' + v, c.x + c.w - 7, ty, { align: 'right' }); ty += 10; };
      if (ty + 50 < c.y + c.h) {
        row('Vida', b.hp, DG.ICON.heart, 1);
        row('Mana', b.mp, DG.ICON.bolt, 6);
        row('Ataque', b.atk, DG.ICON.sword, 3);
        row('Defesa', b.def, DG.ICON.shield, 5);
        row('Crítico', b.crit + '%', DG.ICON.star, 3);
      }
    });
    U.text(ctx, DG.Input.touchMode ? 'Toque em um herói para começar' : '< > para escolher, Enter para começar, Esc para voltar', g.uiW / 2, g.uiH - 16, { align: 'center', color: '#b4b0c2' });
  }

  drawControls(ctx) {
    const g = this.g, U = DG.UI;
    this.dim(ctx, 0.8);
    const w = Math.min(330, g.uiW - 20), h = Math.min(250, g.uiH - 20), x = g.uiW / 2 - w / 2, y = g.uiH / 2 - h / 2;
    this.window(ctx, x, y, w, h, 'Controles', true);
    const touch = DG.Input.touchMode;
    if (g.coop) return this.drawCoopControls(ctx, x, y, w, h);
    const rows = touch
      ? [
        ['Mover', 'Arraste no lado esquerdo'], ['Ataque', 'Botão grande (segure)'], ['Habilidades', 'Botões ao lado do ataque'],
        ['Esquiva', 'Botão da bota'], ['Interagir', 'Botão de confirmar'], ['Poções', 'Toque no cinto'], ['Mira', 'Automática no inimigo'],
        ['Inventário / Mapa', 'Botões no alto'], ['Pausa', 'Botão de pausa'],
      ]
      : [
        ['Mover', 'WASD / Setas'], ['Ataque', 'J / Botão esquerdo'], ['Habilidade 1', 'K / Q / Botão direito'], ['Habilidade 2', 'L / R'],
        ['Esquiva', 'Espaço / Shift'], ['Interagir', 'E / F'], ['Poções', '1  2  3  4'], ['Inventário', 'I / Tab'], ['Mapa', 'M'], ['Pausa', 'Esc / P'],
      ];
    const step = Math.min(18, (h - 50) / rows.length);
    rows.forEach((r, i) => {
      U.ink(ctx, r[0], x + 14, y + 26 + i * step, { color: '#e0d4c4' });
      U.ink(ctx, r[1], x + w - 14, y + 26 + i * step, { align: 'right' });
    });
    U.ink(ctx, touch ? 'Toque para voltar' : 'Clique ou Enter para voltar', x + w / 2, y + h - 16, { align: 'center', color: '#b4b0c2' });
  }

  drawCoopControls(ctx, x, y, w, h) {
    const U = DG.UI, C = this.g.players.map((p) => p.ctl);
    const rows = [['Mover', 'move'], ['Ataque', 'attack'], ['Habilidade 1', 'skill1'], ['Habilidade 2', 'skill2'], ['Esquiva', 'dash'], ['Usar / reanimar', 'interact'], ['Inventário', 'inventory']]
      .map(([t, a]) => [t, ...C.map((c) => (c.label(a) === 'Esp' ? 'Espaço' : c.label(a)))]);
    rows.push(['Poções', ...C.map((c) => ['pot1', 'pot2', 'pot3', 'pot4'].map((a) => c.label(a)).join(' '))]);
    const c1 = x + w * 0.52, c2 = x + w * 0.82;
    C.forEach((c, i) => {
      U.ink(ctx, 'Jogador ' + (i + 1), i ? c2 : c1, y + 24, { align: 'center', color: DG.PLAYER_COLORS[i] });
      U.ink(ctx, c.name.replace('Teclado: ', '').replace(' e mouse', ''), i ? c2 : c1, y + 35, { align: 'center', color: '#e0d4c4' });
    });
    const step = Math.min(17, (h - 96) / rows.length);
    rows.forEach((r, i) => {
      U.ink(ctx, r[0], x + 14, y + 52 + i * step, { color: '#e0d4c4' });
      U.ink(ctx, r[1], c1, y + 52 + i * step, { align: 'center' });
      U.ink(ctx, r[2], c2, y + 52 + i * step, { align: 'center' });
    });
    const mouse = C.findIndex((c) => c.mouse);
    if (C.some((c) => c.kind === 'kb2')) U.ink(ctx, 'Numérico: 1 2 3 atacam, 0 esquiva, Enter usa, 7 8 9 poções', x + w / 2, y + h - 40, { align: 'center', color: '#ffe9a0' });
    if (mouse >= 0) U.ink(ctx, 'O mouse também mira e ataca pelo jogador ' + (mouse + 1), x + w / 2, y + h - 28, { align: 'center', color: '#ffe9a0' });
    U.ink(ctx, 'Clique ou Enter para voltar', x + w / 2, y + h - 16, { align: 'center', color: '#b4b0c2' });
  }

  drawPause(ctx) {
    const g = this.g, U = DG.UI;
    this.dim(ctx, 0.6);
    const w = 190, h = g.coop ? 216 : 190, x = g.uiW / 2 - w / 2, y = g.uiH / 2 - (g.coop ? 113 : 100);
    this.window(ctx, x, y, w, h, 'Pausado - ' + g.diff.name, true);
    this.drawMenu(ctx);
  }

  drawTransition(ctx) {
    const g = this.g, U = DG.UI;
    ctx.fillStyle = '#07060b';
    ctx.fillRect(0, 0, g.uiW, g.uiH);
    const a = Math.min(1, this.g.transT * 2);
    ctx.globalAlpha = a;
    U.text(ctx, 'Região ' + g.floor, g.uiW / 2, g.uiH / 2 - 24, { align: 'center', size: 16, color: '#ffe14a' });
    U.text(ctx, DG.LAYOUTS[g.floor].name, g.uiW / 2, g.uiH / 2 + 2, { align: 'center', color: '#e8dcc8' });
    U.text(ctx, DG.BOSSES[g.floor].name + ' aguarda adiante...', g.uiW / 2, g.uiH / 2 + 22, { align: 'center', color: '#ff7070' });
    // heróis descendo
    g.players.forEach((p, i) => {
      const x = g.uiW / 2 - 32 + (i - (g.players.length - 1) / 2) * 44;
      const f = Math.floor(g.transT * 9) % DG.Assets.frames(p.cls.sprite, 'Walk');
      ctx.drawImage(DG.Assets.strip(p.cls.sprite, 'D', 'Walk'), f * 32, 0, 32, 32, Math.round(x), Math.round(g.uiH / 2 + 34), 64, 64);
    });
    ctx.globalAlpha = 1;
  }

  drawMap(ctx) {
    const g = this.g, U = DG.UI;
    this.dim(ctx, 0.75);
    const w = Math.min(g.uiW - 20, 440), h = Math.min(g.uiH - 20, 330), x = g.uiW / 2 - w / 2, y = g.uiH / 2 - h / 2;
    this.window(ctx, x, y, w, h, 'Mapa - Região ' + g.floor + ': ' + DG.LAYOUTS[g.floor].name, true);
    const zoom = Math.max(1, Math.floor(Math.min((w - 24) / g.dun.W, (h - 48) / g.dun.H) * 2) / 2);
    DG.HUD.drawMinimap(ctx, g, x + 10, y + 20, w - 20, h - 44, zoom, true);
    const leg = [...(g.coop ? [[DG.PLAYER_COLORS[0], 'J1'], [DG.PLAYER_COLORS[1], 'J2']] : [['#ffffff', 'Você']]), ['#ffd23f', 'Baú'], ['#3fe0c0', 'Mercador'], ['#7fb2ff', 'Saída'], ['#e8434b', 'Inimigo'], ['#dca03c', 'Porta']];
    let lx = x + 12;
    for (const [c, t] of leg) {
      ctx.fillStyle = c;
      ctx.fillRect(lx, y + h - 17, 5, 5);
      U.ink(ctx, t, lx + 8, y + h - 19, { color: '#e0d4c4' });
      lx += U.width(ctx, t) + 20;
    }
    const S = g.dun.secrets;
    U.ink(ctx, 'Segredos ' + S.filter((s) => s.open).length + '/' + S.length, x + w - 12, y + h - 19, { align: 'right', color: '#ffe14a' });
  }

  drawDead(ctx) {
    const g = this.g, U = DG.UI, p = g.player;
    this.dim(ctx, Math.min(0.75, this.t * 0.6));
    if (this.t < 0.6) return;
    U.text(ctx, g.coop ? 'Vocês caíram' : 'Você caiu', g.uiW / 2, g.uiH * 0.3, { align: 'center', size: 16, color: '#ff5050' });
    U.text(ctx, 'Derrotado por: ' + (g.lastKiller || '?'), g.uiW / 2, g.uiH * 0.3 + 24, { align: 'center', color: '#e0d4c4' });
    U.text(ctx, p.lives > 0 ? 'Renascer custa 1 vida e 30% do ouro' : 'Sem vidas restantes...', g.uiW / 2, g.uiH * 0.3 + 38, { align: 'center', color: '#e8dcc8' });
    if (this.t >= 1) this.drawMenu(ctx);
  }

  /** Posições da tela de fim: resumo encolhe em telas baixas para caber título, resumo e botão. */
  endLayout() {
    const g = this.g;
    const menuY = Math.min(g.uiH * 0.8, g.uiH - 26);
    const w = Math.min(300, g.uiW - 20), x = g.uiW / 2 - w / 2;
    let h = 200, y = Math.round(g.uiH * 0.42 - h / 2);
    if (y < 48 || y + h > menuY - 6) {
      y = 48;
      h = Math.min(200, menuY - 6 - y);
    }
    return { w, h, x, y, menuY };
  }

  drawEnd(ctx, victory) {
    const g = this.g, U = DG.UI, p = g.player;
    if (victory) {
      ctx.fillStyle = 'rgba(10,8,4,0.85)';
      ctx.fillRect(0, 0, g.uiW, g.uiH);
    } else this.dim(ctx, 0.9);
    // em telas baixas (celular deitado) o resumo encolhe para caber título, resumo e botão
    const { w, h, x, y } = this.endLayout();
    U.text(ctx, victory ? 'Vitória!' : 'Fim de jogo', g.uiW / 2, y - 40, { align: 'center', size: 16, color: victory ? '#ffe14a' : '#ff5050' });
    U.medals(ctx, g.uiW / 2, y - 33, victory ? 62 : 74, victory);
    U.text(ctx, victory ? 'Sir Aldren caiu e a ilha voltou a ser livre.' : 'A ilha ficou com mais um náufrago.', g.uiW / 2, y - 18, { align: 'center', color: '#e8dcc8' });
    this.window(ctx, x, y, w, h, 'Resumo da jornada', false, !victory);
    if (!p) return;
    const s = { ...p.stats };
    for (const q of g.players.slice(1)) for (const k in s) if (k !== 'time') s[k] += q.stats[k] || 0; // soma da dupla
    const t = Math.floor(s.time);
    const rows = [
      g.coop ? ['Heróis', g.players.map((q) => q.cls.name + ' nv ' + q.level).join(' e ')] : ['Herói', p.cls.name + ' nível ' + p.level], ['Região alcançada', g.floor + ' de ' + DG.FINAL_FLOOR + ' (' + g.diff.name + ')'], ['Inimigos derrotados', s.kills], ['Chefes derrotados', s.bosses],
      ['Ouro coletado', DG.fmt(s.gold)], ['Baús abertos', s.chests], ['Segredos achados', s.secrets], ['Dano causado', DG.fmt(s.damage)],
      ['Mortes', s.deaths], ['Tempo', Math.floor(t / 60) + 'min ' + (t % 60) + 's'],
    ];
    const step = Math.min(16, (h - 30) / rows.length);
    rows.forEach((r, i) => {
      U.ink(ctx, r[0], x + 14, y + 24 + i * step, { color: '#e0d4c4' });
      U.ink(ctx, '' + r[1], x + w - 14, y + 24 + i * step, { align: 'right' });
    });
    if (victory && Math.random() < 0.3) g.fx.burst(g.cam.x + Math.random() * g.viewW, g.cam.y + Math.random() * g.viewH * 0.6, 8, ['#ffe14a', '#ff9f1c', '#7fd06a', '#3fbfff'], { speed: 80 });
    if (this.t >= 1) this.drawMenu(ctx);
  }

  // ------------------------------------------------------------------ inventário
  invLayout() {
    const g = this.g;
    const w = Math.min(400, g.uiW - 8), h = Math.min(290, g.uiH - 8);
    const x = Math.round(g.uiW / 2 - w / 2), y = Math.round(g.uiH / 2 - h / 2);
    const ss = 26;
    const bagX = x + w - 5 * (ss + 2) - 10, bagY = y + (h >= 280 ? 30 : 27);
    const eq = {
      weapon: { x: x + 12, y: y + 30 },
      armor: { x: x + 12, y: y + 30 + ss + 4 },
      shield: { x: x + 98, y: y + 30 },
      ring: { x: x + 98, y: y + 30 + ss + 4 },
    };
    return { x, y, w, h, ss, bagX, bagY, eq };
  }

  invItemAt(sel) {
    const inv = this.hero.inv;
    return sel.area === 'bag' ? inv.bag[sel.i] : inv.equip[sel.i];
  }

  updateInventory() {
    const g = this.g, I = DG.Input, p = this.hero, inv = p.inv, L = this.invLayout();
    if (((I.isPressed('inventory') || I.isPressed('back')) && this.t > 0.1) || this.closeClicked()) { g.state = 'playing'; I.endFrame(); return; }
    const s = this.invSel;
    if (s.area === 'bag') {
      if (I.isPressed('left')) {
        // da primeira coluna, a seta para a esquerda passa para o equipamento
        if (s.i % 5 === 0) { this.invSel = { area: 'equip', i: s.i < 5 ? 'shield' : 'ring' }; I.consume('left'); return; }
        s.i--;
      }
      if (I.isPressed('right')) s.i = (s.i + 1) % DG.BAG_SIZE;
      if (I.isPressed('up')) s.i = (s.i + DG.BAG_SIZE - 5) % DG.BAG_SIZE;
      if (I.isPressed('down')) s.i = (s.i + 5) % DG.BAG_SIZE;
    } else {
      const go = { left: { shield: 'weapon', ring: 'armor' }, right: { weapon: 'shield', armor: 'ring' }, up: { armor: 'weapon', ring: 'shield' }, down: { weapon: 'armor', shield: 'ring' } };
      for (const k in go) if (I.isPressed(k)) {
        if (go[k][s.i]) s.i = go[k][s.i];
        else if (k === 'right') { this.invSel = { area: 'bag', i: s.i === 'shield' ? 0 : 5 }; return; }
        break;
      }
    }
    const doEquip = () => {
      if (s.area === 'bag') {
        if (inv.equipFromBag(s.i)) { DG.Sfx.play('pickup'); p.recalc(); }
      } else if (!inv.equip[s.i]) return;
      else if (inv.unequip(s.i)) { DG.Sfx.play('click'); p.recalc(); }
      else g.message('Mochila cheia!', '#ff9a9a');
    };
    const doSalvage = () => {
      if (s.area !== 'bag' || !inv.bag[s.i]) return;
      const v = inv.salvage(s.i);
      p.stats.gold += v;
      if (p !== g.player) { g.player.inv.gold += inv.gold; inv.gold = 0; } // o ouro é da dupla
      g.message(`Item desmanchado: +${v} ouro`, '#ffd23f');
      DG.Sfx.play('coin');
    };
    const doGive = () => {
      const mate = g.players[1 - p.index], item = s.area === 'bag' ? inv.bag[s.i] : null;
      if (!mate || !item) return;
      if (item.slot === 'weapon' && item.cls !== mate.clsId) { DG.Sfx.play('error'); this.note('O parceiro não usa esta arma'); return; }
      if (mate.inv.addItem(item) < 0) { DG.Sfx.play('error'); this.note('A mochila do parceiro está cheia'); return; }
      inv.bag[s.i] = null;
      DG.Sfx.play('pickup');
      this.note(item.name + ' foi para o jogador ' + (mate.index + 1));
    };
    if (I.isPressed('confirm') || I.isPressed('interact')) doEquip();
    if (I.isPressed('discard')) doSalvage();
    if (g.coop && I.isPressed('give')) doGive();
    const m = g.mouseUI();
    this.hover = null;
    for (let i = 0; i < DG.BAG_SIZE; i++) {
      const bx = L.bagX + (i % 5) * (L.ss + 2), by = L.bagY + Math.floor(i / 5) * (L.ss + 2);
      if (DG.UI.inRect(m.x, m.y, bx, by, L.ss, L.ss)) {
        this.hover = { area: 'bag', i };
        if (I.mouse.clicked) {
          if (s.area === 'bag' && s.i === i && this.t - (this.lastClick || 0) < 0.4) doEquip();
          this.invSel = { area: 'bag', i };
          this.lastClick = this.t;
        }
        if (I.mouse.rclicked) { this.invSel = { area: 'bag', i }; doEquip(); }
      }
    }
    for (const slot of DG.SLOTS) {
      const r = L.eq[slot];
      if (DG.UI.inRect(m.x, m.y, r.x, r.y, L.ss, L.ss)) {
        this.hover = { area: 'equip', i: slot };
        if (I.mouse.clicked) {
          if (s.area === 'equip' && s.i === slot && this.t - (this.lastClick || 0) < 0.4) doEquip();
          this.invSel = { area: 'equip', i: slot };
          this.lastClick = this.t;
        }
        if (I.mouse.rclicked) { this.invSel = { area: 'equip', i: slot }; doEquip(); }
      }
    }
    // botões
    for (const b of this.invButtons || []) {
      if (DG.UI.inRect(m.x, m.y, b.x, b.y, b.w, b.h) && I.mouse.clicked) {
        if (b.id === 'equip') doEquip();
        else if (b.id === 'salvage') doSalvage();
        else if (b.id === 'give') doGive();
        else if (b.id === 'swap') return this.openInventory(g.players[1 - p.index]);
        else if (b.id === 'close') { g.state = 'playing'; I.endFrame(); I.mouse.down = false; }
      }
    }
    // consumíveis do cinto
    for (const b of this.beltRects || []) if (DG.UI.inRect(m.x, m.y, b.x, b.y, b.w, b.h) && I.mouse.clicked && p.alive) p.useConsumable(g, b.id);
  }

  /** Aviso curto no rodapé do inventário. */
  note(text) {
    this.noteText = text;
    this.noteT = this.t + 2.5;
  }

  drawInventory(ctx) {
    const g = this.g, U = DG.UI, p = this.hero, inv = p.inv, L = this.invLayout();
    this.dim(ctx, 0.55);
    this.window(ctx, L.x, L.y, L.w, L.h, g.coop ? 'Inventário - Jogador ' + (p.index + 1) : 'Inventário', true);
    const ss = L.ss;
    const sel = this.invSel;
    const drawItemSlot = (x, y, item, selected, emptySlot) => {
      U.slot(ctx, x, y, ss, { tint: item && item.rarity ? DG.RARITY[item.rarity].color : null, selected });
      if (item) U.gear(ctx, item.slot, item.rarity, x + 5, y + 5);
      else if (emptySlot) {
        ctx.globalAlpha = 0.25;
        U.gear(ctx, emptySlot, 0, x + 5, y + 5);
        ctx.globalAlpha = 1;
      }
    };
    // equipamentos + herói
    U.ink(ctx, 'Equipamento', L.x + 12, L.y + 20, { color: '#e0d4c4' });
    for (const slot of DG.SLOTS) {
      const r = L.eq[slot];
      drawItemSlot(r.x, r.y, inv.equip[slot], sel.area === 'equip' && sel.i === slot, slot);
    }
    const img = DG.Assets.strip(p.cls.sprite, 'D', 'Idle');
    const f = Math.floor(this.t * 6) % 4;
    DG.Gfx.shadow(ctx, L.x + 69, L.y + 24 + 64, 2, 0.5);
    ctx.drawImage(img, f * 32, 0, 32, 32, L.x + 69 - 32, L.y + 27, 64, 64);
    // detalhes do item: à direita, abaixo do cinto; em telas baixas (celular deitado) não cabem ali,
    // então ocupam a coluna da esquerda, no lugar dos atributos, enquanto houver item selecionado
    const detailSel = this.hover || sel;
    const item = this.invItemAt(detailSel);
    const beltY = L.bagY + 4 * (ss + 2) + 6;
    const btnY = L.y + L.h - 26;
    const compact = btnY - 4 - (beltY + 28) < 72;
    // atributos
    let sy = L.y + 98;
    const stat = (label, v, icon, set) => {
      U.badge(ctx, icon, L.x + 12, sy, set);
      U.ink(ctx, label, L.x + 25, sy, { color: '#e0d4c4' });
      U.ink(ctx, v, L.x + 128, sy, { align: 'right' });
      sy += 11;
    };
    if (!(compact && item)) {
    stat('Nível', p.level + '  (' + Math.floor(p.xp) + '/' + DG.xpForLevel(p.level) + ')', DG.ICON.star, 3);
    stat('Vida', Math.ceil(p.hp) + '/' + p.maxHp, DG.ICON.heart, 1);
    stat('Mana', Math.floor(p.mp) + '/' + p.maxMp, DG.ICON.bolt, 6);
    stat('Ataque', Math.round(p.atk), DG.ICON.sword, 3);
    stat('Defesa', Math.round(p.def) + '  (-' + Math.round(DG.Combat.guard(p.def) * 100) + '% dano)', DG.ICON.shield, 5);
    stat('Crítico', Math.round(p.crit) + '%', DG.ICON.star, 1);
    if (p.block) stat('Bloqueio', Math.round(p.block) + '%', DG.ICON.shield, 6);
    if (p.lifesteal) stat('Roubo vida', p.lifesteal.toFixed(1) + '%', DG.ICON.heart, 4);
    stat('Ouro', DG.fmt(g.player.inv.gold), DG.ICON.gem, 3);
    }
    // mochila
    U.ink(ctx, 'Mochila ' + (DG.BAG_SIZE - inv.freeSlots()) + '/' + DG.BAG_SIZE, L.bagX, L.bagY - 10, { color: '#e0d4c4' });
    for (let i = 0; i < DG.BAG_SIZE; i++) {
      const bx = L.bagX + (i % 5) * (ss + 2), by = L.bagY + Math.floor(i / 5) * (ss + 2);
      drawItemSlot(bx, by, inv.bag[i], sel.area === 'bag' && sel.i === i);
    }
    // cinto
    this.beltRects = [];
    DG.CONSUMABLE_ORDER.forEach((id, i) => {
      const bx = L.bagX + i * 34, by = beltY;
      U.slot(ctx, bx, by, 22);
      ctx.globalAlpha = inv.belt[id] ? 1 : 0.4;
      U.item(ctx, id, bx + 3, by + 3);
      ctx.globalAlpha = 1;
      U.ink(ctx, 'x' + inv.belt[id], bx + 24, by + 7, { color: inv.belt[id] ? '#ffffff' : '#b4b0c2' });
      this.beltRects.push({ x: bx, y: by, w: 22, h: 22, id });
    });
    // detalhes do item
    let dx = L.bagX, dy = beltY + 28, dw = L.x + L.w - 10 - dx, dh = L.y + L.h - 30 - dy;
    if (compact) {
      dx = L.x + 8;
      dy = L.y + 96;
      dw = L.bagX - 10 - dx;
      dh = btnY - 4 - dy;
    }
    if (!compact || item) U.panel(ctx, dx, dy, dw, Math.max(30, dh), 'paper');
    if (item) {
      const rar = DG.RARITY[item.rarity];
      U.ink(ctx, item.name, dx + 6, dy + 5, { color: rar.color });
      U.ink(ctx, rar.name + ' - ' + DG.SLOT_NAME[item.slot] + ' nv ' + item.lvl, dx + 6, dy + 16, { color: '#e0d4c4' });
      const eq = inv.equip[item.slot];
      const lines = DG.Items.statLines(item);
      const many = lines.length > 4; // cinco atributos: linhas mais juntas para não encostar no rodapé
      lines.forEach((l, i) => U.ink(ctx, l, dx + 6, dy + (many ? 26 : 28) + i * (many ? 9 : 10)));
      if (detailSel.area === 'bag') {
        const diff = DG.Items.score(item) - DG.Items.score(eq);
        // comparação e valor na última linha do painel, para não cobrir os atributos
        const ly = dy + Math.max(30, dh) - 13;
        if (!eq) U.ink(ctx, 'Slot vazio', dx + 6, ly, { color: '#7dff7d' });
        else if (Math.abs(diff) < 0.5) U.ink(ctx, 'Equivalente', dx + 6, ly, { color: '#e0d4c4' });
        else {
          U.badge(ctx, diff >= 0 ? DG.ICON.up : DG.ICON.down, dx + 6, ly, diff >= 0 ? 4 : 1);
          U.ink(ctx, diff > 0 ? 'Melhor' : 'Pior', dx + 19, ly, { color: diff > 0 ? '#7dff7d' : '#ff6b6b' });
        }
        U.ink(ctx, 'Valor: ' + Math.round(DG.Items.value(item) * 0.5), dx + dw - 6, ly, { align: 'right', color: '#ffd23f' });
      } else U.ink(ctx, 'Equipado', dx + 6, dy + Math.max(30, dh) - 13, { color: '#ffe14a' });
    } else if (!compact) U.ink(ctx, 'Selecione um item', dx + 6, dy + 5, { color: '#b4b0c2' });
    // botões
    const by = L.y + L.h - 26;
    const curItem = this.invItemAt(sel);
    this.invButtons = [
      { id: 'equip', label: sel.area === 'equip' ? 'Remover' : 'Equipar', x: L.bagX, y: by, w: 64, h: 18 },
      { id: 'salvage', label: 'Desmanchar', x: L.bagX + 66, y: by, w: 5 * (ss + 2) - 68, h: 18 },
      { id: 'close', label: 'Fechar', x: L.x + 12, y: by, w: 60, h: 18 },
    ];
    if (g.coop) this.invButtons.push(
      { id: 'swap', label: 'Ver J' + (2 - p.index), x: L.x + 76, y: by, w: 48, h: 18 },
      { id: 'give', label: 'Dar ao J' + (2 - p.index), x: L.x + 128, y: by, w: 74, h: 18 },
    );
    const m = g.mouseUI();
    for (const b of this.invButtons) {
      const disabled = (b.id === 'equip' && !curItem) || ((b.id === 'salvage' || b.id === 'give') && (sel.area !== 'bag' || !curItem));
      ctx.globalAlpha = disabled ? 0.4 : 1;
      U.button(ctx, b.x, b.y, b.w, b.h, b.label, { hover: U.inRect(m.x, m.y, b.x, b.y, b.w, b.h), color: b.id === 'equip' ? 'green' : 'brown' });
      ctx.globalAlpha = 1;
    }
    // dica abaixo do painel, só se couber na tela
    if (g.coop && this.t < (this.noteT || 0)) U.ink(ctx, this.noteText, L.x + 12, by - 14, { color: '#ffe14a' });
    if (L.y + L.h + 12 <= g.uiH) U.text(ctx, g.coop ? 'Enter: equipar   X: desmanchar   G: dar ao parceiro' : DG.Input.touchMode ? 'Toque em um item e use os botões abaixo' : 'Enter/clique duplo: equipar  X: desmanchar', L.x + L.w / 2, L.y + L.h + 2, { align: 'center', color: '#b4b0c2' });
  }
};
