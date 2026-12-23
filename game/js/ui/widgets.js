'use strict';
/*
 * Componentes de interface desenhados com as imagens de game/assets/gui (pergaminho, madeira e botões verdes):
 * janelas, painéis, botões, espaços de item, ícones coloridos e a moldura redonda do herói.
 * Os ícones pequenos de uma cor só (3 Icons/IconsetN) continuam sendo os do Ecos. As letras são de DG.PixelFont (pixelfont.js).
 */
DG.UI = {
  // cores tiradas das próprias imagens
  PAPER: '#e5d6a1',
  WOOD: '#825c2f',
  TAN: '#cda677',
  DARK: '#3e1f1d',
  INK: '#4a2a1c', // texto comum no pergaminho
  INK_SOFT: '#6e4a30', // rótulos e textos de apoio no pergaminho
  GOLD: '#8a4b10', // destaque no pergaminho
  TITLE: '#14251f', // letras escuras no cabeçalho e nos botões verdes

  // colunas em retrato.png: [ponta esquerda, meio, ponta direita] de cada barra (duas linhas: clara e escura)
  BAR_ROW: { red: 146, blue: 151, green: 156 },

  // ícones coloridos de 16x16: [coluna, linha] em icones.png
  ITEM: {
    weapon: [0, 8], weaponGold: [3, 8], shield: [1, 8], armor: [5, 6], ring: [5, 8], coin: [1, 9],
    hp: [3, 17], mp: [2, 17], elixir: [4, 18], scroll: [3, 6],
  },

  /** Clareia (na madeira) ou escurece (no pergaminho) uma cor até dar para ler. */
  tones: new Map(),
  tone(color, on) {
    if (on === 'paper') {
      const fixed = { '#f2ead8': this.INK, '#ffffff': this.INK, '#e8dcc8': this.INK, '#e0d4c4': this.INK_SOFT, '#b4b0c2': this.INK_SOFT, '#c9ccd6': this.INK, '#ffe14a': this.GOLD, '#ffd23f': this.GOLD, '#ffe9a0': this.GOLD }[color];
      if (fixed) return fixed;
    }
    const id = on + color;
    let out = this.tones.get(id);
    if (out) return out;
    const lum = (c) => c.map((v) => ((v /= 255) <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4)).reduce((a, v, i) => a + v * [0.2126, 0.7152, 0.0722][i], 0);
    const rgb = (h) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16));
    const back = lum(rgb(on === 'paper' ? this.PAPER : this.WOOD)), goal = on === 'paper' ? 5 : 3.9;
    let c = rgb(color);
    const ratio = () => { const a = lum(c) + 0.05, b = back + 0.05; return on === 'paper' ? b / a : a / b; };
    for (let i = 0; i < 40 && ratio() < goal; i++) c = c.map((v) => (on === 'paper' ? v * 0.94 : v + (255 - v) * 0.08));
    out = '#' + c.map((v) => Math.round(v).toString(16).padStart(2, '0')).join('');
    this.tones.set(id, out);
    return out;
  },

  /** Texto. o.on: 'paper' (tinta escura, sem sombra) ou 'wood' (cores clareadas até dar para ler). */
  text(ctx, str, x, y, o = {}) {
    const size = o.size || 8;
    if (o.on) o = { ...o, color: this.tone(o.color || '#f2ead8', o.on), shadow: o.on === 'paper' ? false : o.shadow };
    const F = DG.PixelFont, k = size / 8;
    if (o.align === 'center') x -= (F.width(str) * k) / 2;
    else if (o.align === 'right') x -= F.width(str) * k;
    x = Math.round(x);
    y = Math.round(y);
    if (o.outline) {
      // contorno: para texto sobre o cenário, que pode ter qualquer cor atrás
      for (const [dx, dy] of [[-1, 0], [1, 0], [0, -1], [0, 1], [-1, 1]]) F.draw(ctx, str, x + dx * k, y + dy * k, '#0a0814', k);
    }
    if (o.shadow !== false) F.draw(ctx, str, x + k, y + k, o.shadowColor || '#0a0814', k);
    F.draw(ctx, str, x, y, o.color || '#f2ead8', k);
  },
  /** Texto escrito no pergaminho. */
  ink(ctx, str, x, y, o = {}) {
    this.text(ctx, str, x, y, { ...o, on: 'paper' });
  },
  /** Texto escrito na madeira. */
  carve(ctx, str, x, y, o = {}) {
    this.text(ctx, str, x, y, { ...o, on: 'wood' });
  },
  width(ctx, str, size = 8) {
    return (DG.PixelFont.width(str) * size) / 8;
  },
  /** Quebra de linha simples por largura. */
  wrap(ctx, str, maxW, size = 8) {
    const words = String(str).split(' ');
    const lines = [];
    let cur = '';
    for (const w of words) {
      const t = cur ? cur + ' ' + w : w;
      if (this.width(ctx, t, size) > maxW && cur) {
        lines.push(cur);
        cur = w;
      } else cur = t;
    }
    if (cur) lines.push(cur);
    return lines;
  },

  img(name) {
    return DG.Assets.get(DG.PATH.gui.kit[name]);
  },

  /** Peça esticável: os cantos (l, t, r, b) ficam do tamanho original. src = [x, y, largura, altura] na folha. */
  nine(ctx, img, src, c, x, y, w, h) {
    if (!img) return;
    const [sx, sy, sw, sh] = src, [l, t, r, b] = c;
    const X = [[sx, l, x, l], [sx + l, sw - l - r, x + l, w - l - r], [sx + sw - r, r, x + w - r, r]];
    const Y = [[sy, t, y, t], [sy + t, sh - t - b, y + t, h - t - b], [sy + sh - b, b, y + h - b, b]];
    for (const [ax, aw, dx, dw] of X) for (const [ay, ah, dy, dh] of Y) if (dw > 0 && dh > 0) ctx.drawImage(img, ax, ay, aw, ah, dx, dy, dw, dh);
  },

  /** Borda repetida (não esticada) de bordas.png. As lascas da madeira só aparecem em um pedaço sim, outro não. */
  edge(ctx, sx, sy, size, x, y, len, vertical) {
    const img = this.img('edges');
    if (!img) return;
    for (let at = 0, k = 0; at < len; k++) {
      const from = k % 3 ? 48 : 0, n = Math.min(k % 3 ? 48 : 96, len - at);
      if (vertical) ctx.drawImage(img, sx, sy + from, size, n, x, y + at, size, n);
      else ctx.drawImage(img, sx + from, sy, n, size, x + at, y, n, size);
      at += n;
    }
  },

  /**
   * Painel. style: 'window' (pergaminho com cabeçalho verde), 'windowWood' (cabeçalho de madeira),
   * 'paper' (só o pergaminho) ou 'wood' (tábua). O cabeçalho tem 14 pixels de altura e sobra 2 de cada lado.
   */
  panel(ctx, x, y, w, h, style = 'window') {
    const img = this.img('windows');
    if (!img) return;
    x = Math.round(x); y = Math.round(y); w = Math.round(w); h = Math.round(h);
    const put = (sx, sy, sw, sh, dx, dy) => ctx.drawImage(img, sx, sy, sw, sh, dx, dy, sw, sh);
    if (style === 'wood') {
      ctx.fillStyle = this.WOOD;
      ctx.fillRect(x + 2, y + 3, w - 4, h - 6);
      this.edge(ctx, 192, 128, 3, x + 4, y, w - 8);
      this.edge(ctx, 96, 162, 3, x + 4, y + h - 3, w - 8);
      this.edge(ctx, 103, 0, 2, x, y + 4, h - 8, true);
      this.edge(ctx, 119, 0, 2, x + w - 2, y + 4, h - 8, true);
      put(103, 203, 4, 4, x, y); put(133, 203, 4, 4, x + w - 4, y);
      put(103, 225, 4, 4, x, y + h - 4); put(133, 225, 4, 4, x + w - 4, y + h - 4);
      return;
    }
    const top = style === 'paper' ? 0 : 14;
    ctx.fillStyle = this.PAPER;
    ctx.fillRect(x + 4, y + top + 4, w - 8, h - top - 8);
    this.edge(ctx, 71, 0, 4, x, y + top + 4, h - top - 8, true);
    this.edge(ctx, 85, 0, 4, x + w - 4, y + top + 4, h - top - 8, true);
    this.edge(ctx, 288, 152, 4, x + 6, y + h - 4, w - 12);
    put(208, 230, 6, 6, x, y + h - 6); put(250, 230, 6, 6, x + w - 6, y + h - 6);
    if (!top) {
      this.edge(ctx, 288, 132, 4, x + 6, y, w - 12);
      put(208, 196, 6, 6, x, y); put(250, 196, 6, 6, x + w - 6, y);
      return;
    }
    const green = style === 'window', sx = green ? 197 : 5;
    ctx.fillStyle = this.PAPER;
    ctx.fillRect(x + 4, y + top, w - 8, 4);
    this.edge(ctx, 192, green ? 96 : 160, 14, x + 6, y, w - 12);
    put(sx, 96, 8, 19, x - 2, y); put(sx + 30, 96, 8, 19, x + w - 6, y);
    ctx.fillStyle = this.TAN;
    ctx.fillRect(x + 4, y + top, w - 8, 1);
  },

  /** Janela com título. o.close desenha o X do canto (quem responde ao clique é DG.Screens.closeClicked). */
  window(ctx, x, y, w, h, title, o = {}) {
    this.panel(ctx, x, y, w, h, o.wood ? 'windowWood' : 'window');
    if (title) this.text(ctx, title, x + w / 2, y + 3, { align: 'center', color: o.wood ? '#ffe9b0' : this.TITLE, shadow: !!o.wood });
    if (o.close && this.img('windows')) ctx.drawImage(this.img('windows'), 356, 291, 9, 9, Math.round(x + w) - 12, Math.round(y) + 2, 9, 9);
  },

  /** Espaço de item. tint: cor da raridade. */
  slot(ctx, x, y, size, o = {}) {
    x = Math.round(x); y = Math.round(y);
    this.nine(ctx, this.img('slots'), [16, 48, 16, 16], [3, 3, 3, 3], x, y, size, size);
    if (o.tint) {
      const a = ctx.globalAlpha;
      ctx.fillStyle = o.tint;
      ctx.globalAlpha = a * 0.5;
      ctx.fillRect(x + 1, y + 1, size - 2, size - 2);
      ctx.globalAlpha = a;
      ctx.fillRect(x + 1, y + 1, size - 2, 1);
      ctx.fillRect(x + 1, y + size - 2, size - 2, 1);
      ctx.fillRect(x + 1, y + 2, 1, size - 4);
      ctx.fillRect(x + size - 2, y + 2, 1, size - 4);
    }
    if (o.selected) this.select(ctx, x, y, size, size);
  },
  /** Contorno de seleção, por fora do retângulo. */
  select(ctx, x, y, w, h) {
    ctx.lineWidth = 1;
    ctx.strokeStyle = '#294040';
    ctx.strokeRect(x - 1.5, y - 1.5, w + 3, h + 3);
    ctx.strokeStyle = '#7df07a';
    ctx.strokeRect(x - 0.5, y - 0.5, w + 1, h + 1);
  },

  /** Ícone colorido de 16x16 (nome em ITEM). */
  item(ctx, name, x, y, scale = 1) {
    const img = this.img('icons'), c = this.ITEM[name];
    if (img && c) ctx.drawImage(img, c[0] * 16, c[1] * 16, 16, 16, Math.round(x), Math.round(y), 16 * scale, 16 * scale);
  },
  /** Ícone de um equipamento: a arma lendária é a espada dourada. */
  gear(ctx, slot, rarity, x, y) {
    this.item(ctx, slot === 'weapon' && rarity === 4 ? 'weaponGold' : slot, x, y);
  },

  icon(ctx, i, x, y, set = 2, scale = 1) {
    const img = DG.Assets.get(DG.PATH.gui.icons(set));
    if (!img) return;
    ctx.drawImage(img, (i % 10) * 10 + 1, Math.floor(i / 10) * 10 + 1, 8, 8, Math.round(x), Math.round(y), 8 * scale, 8 * scale);
  },

  /** Barra: calha escura com as pontas e o miolo coloridos de retrato.png. ratio 0..1; marks = quantas divisões. */
  bar(ctx, x, y, w, ratio, color = 'red', h = 12, marks = 0) {
    const img = this.img('portrait');
    if (!img) return;
    x = Math.round(x); y = Math.round(y); w = Math.round(w);
    ctx.fillStyle = this.DARK;
    ctx.fillRect(x + 1, y, w - 2, h);
    ctx.fillRect(x, y + 1, w, h - 2);
    ctx.fillStyle = '#5c3529';
    ctx.fillRect(x + 1, y + 1, w - 2, h - 2);
    const fw = Math.round((w - 2) * DG.clamp(ratio, 0, 1)), sy = this.BAR_ROW[color], ih = h - 2;
    if (fw > 0) {
      ctx.drawImage(img, 73, sy, 1, 2, x + 1, y + 1, fw, ih);
      if (fw > 4) {
        ctx.drawImage(img, 70, sy, 2, 2, x + 1, y + 1, 2, ih);
        ctx.drawImage(img, 75, sy, 1, 2, x + fw - 1, y + 1, 2, ih);
      }
    }
    ctx.fillStyle = 'rgba(62,31,29,0.6)';
    for (let i = 1; i < marks; i++) ctx.fillRect(x + Math.round((w * i) / marks), y + 1, 1, ih);
  },

  /** Botão. o: hover, color ('green' ou 'brown'), on ('paper' ou 'wood': cor da sombra embaixo dele), pressed. */
  button(ctx, x, y, w, h, label, o = {}) {
    const img = this.img('buttons');
    x = Math.round(x); y = Math.round(y);
    const down = o.pressed || (o.hover && DG.Input.mouse.down && !DG.Input.touchMode);
    const brown = o.color === 'brown';
    let src;
    if (brown) src = [336 + (o.hover ? 32 : 0) + (down ? 16 : 0), down ? 340 : 339, 11, down ? 11 : 12];
    else src = [(o.hover ? 99 : 3) + (down ? 48 : 0), (o.on === 'wood' ? 96 : 112) + (down ? 1 : 0), 42, down ? 15 : 16];
    const c = brown ? [4, 4, 4, down ? 3 : 4] : [4, 4, 4, down ? 4 : 5];
    this.nine(ctx, img, src, c, x, y + (down ? 1 : 0), w, down ? h - 1 : h);
    if (label) this.text(ctx, label, x + w / 2, y + Math.round(h / 2) - 5 + (down ? 1 : 0), { align: 'center', color: brown ? '#ffeec2' : this.TITLE, shadow: brown, size: o.size || 8 });
  },
  /** Seta verde que aponta o item escolhido de um menu. */
  pointer(ctx, x, y) {
    if (this.img('buttons')) ctx.drawImage(this.img('buttons'), 391, 306, 9, 13, Math.round(x), Math.round(y), 9, 13);
  },

  /** Moldura redonda (30x30) com o herói dentro. */
  portrait(ctx, x, y, sprite, frame, gray) {
    const img = this.img('portrait');
    if (!img) return;
    ctx.save();
    ctx.beginPath();
    ctx.arc(x + 14.5, y + 15, 13, 0, Math.PI * 2);
    ctx.fillStyle = gray ? '#6a6470' : '#7f8fdc';
    ctx.fill();
    ctx.clip();
    ctx.drawImage(DG.Assets.strip(sprite, 'D', 'Idle'), frame * 32, 8, 32, 24, x - 1, y + 2, 32, 24);
    ctx.restore();
    this.ring(ctx, x + 14.5, y + 15, 15);
  },
  /** Aro de madeira de retrato.png (o recorte tira o começo das barras, que vem colado nele). */
  ring(ctx, cx, cy, r) {
    const img = this.img('portrait'), s = r / 15;
    if (!img) return;
    ctx.save();
    ctx.beginPath();
    ctx.arc(cx, cy, r, 0, Math.PI * 2);
    ctx.clip();
    ctx.drawImage(img, 2, 34, 29, 30, cx - 14.5 * s, cy - 15 * s, 29 * s, 30 * s);
    ctx.restore();
  },

  /** Botão redondo de toque: aro de madeira com fundo escuro (verde enquanto apertado). */
  knob(ctx, x, y, r, on) {
    ctx.beginPath();
    ctx.arc(x, y, r * 0.86, 0, Math.PI * 2);
    ctx.fillStyle = on ? '#50a978' : '#4a2a20';
    ctx.fill();
    this.ring(ctx, x, y, r);
  },

  /** Ícone pequeno em cima do pergaminho: ganha um fundo escuro para aparecer. */
  badge(ctx, i, x, y, set) {
    ctx.fillStyle = '#603928';
    ctx.fillRect(Math.round(x) - 1, Math.round(y) - 1, 10, 10);
    this.icon(ctx, i, x, y, set);
  },

  /** Estrelas (vitória) ou X (derrota) dos dois lados de um título. */
  medals(ctx, cx, y, half, win) {
    const img = this.img('end');
    if (!img) return;
    for (const k of [-1, 1]) {
      const x = Math.round(cx + k * half);
      if (win) {
        ctx.drawImage(img, 161, 386, 29, 28, x - 14, y - 14, 29, 28);
        ctx.drawImage(img, 199, 392, 17, 17, x + k * 24 - 8, y - 4, 17, 17);
      } else ctx.drawImage(img, 316, 387, 25, 25, x - 12, y - 12, 25, 25);
    }
  },

  inRect(mx, my, x, y, w, h) {
    return mx >= x && my >= y && mx < x + w && my < y + h;
  },
};
