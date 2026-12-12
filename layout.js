/* A4 layout engine. One set of drawing instructions drives preview, PDF and JPEG. */
(function () {
  const W = 595.28, H = 841.89, M = 48, CW = W - M * 2, TOP = 132, BOTTOM = H - 72;
  const FONT = "G2Sans, G2Tamil, 'Noto Sans Tamil', 'Nirmala UI', sans-serif";
  const GOLD = '#FFD000';
  const THEMES = {
    white: { bg: '#FFFFFF', ink: '#111111', body: '#2B2B2B', soft: '#8A8A8A', line: '#E2E2E2', tint: '#FFF8DB', logo: 'logoDark', mark: 'markDark' },
    black: { bg: '#000000', ink: '#FFFFFF', body: '#E8E8E8', soft: '#8C8C8C', line: '#2C2C2C', tint: '#1A1600', logo: 'logoLight', mark: 'markLight' }
  };
  const ctx = document.createElement('canvas').getContext('2d');
  const pad = n => String(n).padStart(2, '0');

  function width(s, size, wt, ls) {
    ctx.font = `${wt} ${size}px ${FONT}`;
    return ctx.measureText(s).width + (ls || 0) * [...s].length;
  }
  const graphemes = s => window.Intl && Intl.Segmenter ? [...new Intl.Segmenter().segment(s)].map(x => x.segment) : [...s];

  function wrap(text, size, wt, max, ls) {
    const out = [];
    for (const para of String(text).split('\n')) {
      if (!para.trim()) { out.push(''); continue; }
      let line = '';
      for (const word of para.trim().split(/\s+/)) {
        const test = line ? line + ' ' + word : word;
        if (width(test, size, wt, ls) <= max) { line = test; continue; }
        if (line) out.push(line);
        line = '';
        if (width(word, size, wt, ls) <= max) { line = word; continue; }
        for (const g of graphemes(word)) { if (line && width(line + g, size, wt, ls) > max) { out.push(line); line = g; } else line += g; }
      }
      out.push(line);
    }
    return out;
  }
  function fit(s, size, wt, max, ls) { // single line with ellipsis
    if (width(s, size, wt, ls) <= max) return s;
    const g = graphemes(s); while (g.length && width(g.join('') + '…', size, wt, ls) > max) g.pop();
    return g.join('') + '…';
  }

  function build(data, opt, logos) {
    const th = THEMES[opt.theme] || THEMES.white, pages = [];
    let p;
    const text = (s, x, y, size, wt, color, o = {}) => p.push({ t: 'text', s, x, y, size, wt, color, ...o });
    const rect = (x, y, w, h, color, o = {}) => p.push({ t: 'rect', x, y, w, h, color, ...o });
    const img = (key, x, y, w, h, op) => p.push({ t: 'img', key, x, y, w, h, op });
    const ratio = k => logos[k].h / logos[k].w;

    function newPage() {
      p = []; pages.push(p);
      rect(0, 0, W, H, th.bg);
      if (opt.watermark !== 'none') {
        const key = opt.watermark === 'logo' ? th.logo : th.mark, w = opt.watermark === 'logo' ? 430 : 290, h = w * ratio(key);
        img(key, (W - w) / 2, (H - h) / 2 + 20, w, h, opt.wmStrength / 100);
      }
    }
    function header(right, sub) {
      const w = 176; img(th.logo, M, 46, w, w * ratio(th.logo));
      if (right) text(right, W - M, 61, 15, 700, th.ink, { align: 'right', ls: 1 });
      wrap(sub, 9, 500, 220).slice(0, 2).forEach((l, i) => text(l, W - M, (right ? 77 : 62) + i * 12, 9, 500, th.soft, { align: 'right' }));
      rect(M, 104, CW, 0.75, th.line); rect(M, 103.25, 44, 2.25, GOLD);
    }

    /* ---------- cover ---------- */
    newPage();
    const lw = 250; img(th.logo, M, 52, lw, lw * ratio(th.logo));
    if (logos.client) {
      let h = 46, w = h / ratio('client'); if (w > 120) { w = 120; h = w * ratio('client'); }
      img('client', W - M - w, 48, w, h);
    }
    rect(M, 118, CW, 0.75, th.line); rect(M, 117.25, 44, 2.25, GOLD);
    let y = 150;
    text('SCRIPT MODULE', M, y, 10, 700, th.soft, { ls: 3 }); y += 14;
    for (const l of wrap(data.module || 'Module Name', 27, 700, CW)) { y += 32; text(l, M, y - 4, 27, 700, th.ink); }
    y += 14; rect(M, y, 70, 4, GOLD); y += 26;

    const info = [['CLIENT NAME', data.client], ['PROJECT NAME', data.project], ['PREPARED BY', data.preparedBy],
      ['TOTAL SCRIPTS', pad(data.scripts.length)], ['VERSION', data.version], ['DATE', data.date]];
    const col = (CW - 24) / 2;
    for (let i = 0; i < info.length; i += 2) {
      const cells = info.slice(i, i + 2).map(([k, v]) => ({ k, lines: wrap(v || '—', 11.5, 500, col) }));
      const rows = Math.max(...cells.map(c => c.lines.length));
      cells.forEach((c, j) => { const x = M + j * (col + 24); text(c.k, x, y + 8, 7.5, 700, th.soft, { ls: 1.5 }); c.lines.forEach((l, n) => text(l, x, y + 25 + n * 15, 11.5, 500, th.ink)); });
      y += 25 + rows * 15; rect(M, y - 4, CW, 0.5, th.line); y += 8;
    }

    function indexHead(cont) {
      rect(M, y + 2, 4, 13, GOLD);
      text('MODULE CONTENT' + (cont ? ' — CONTINUED' : ''), M + 12, y + 13, 11, 700, th.ink, { ls: 1.5 });
      text(`${pad(data.scripts.length)} SCRIPT${data.scripts.length === 1 ? '' : 'S'}`, W - M, y + 13, 9, 700, th.soft, { align: 'right', ls: 1 });
      y += 30;
    }
    y += 12; if (y > BOTTOM - 70) { newPage(); header('', data.client); y = TOP; }
    indexHead(false);
    data.scripts.forEach((s, i) => {
      const lines = wrap(s.title || 'Untitled script', 10.5, 500, CW - 46), h = Math.max(1, lines.length) * 14 + 9;
      if (y + h > BOTTOM) { newPage(); header('', data.client); y = TOP; indexHead(true); }
      rect(M, y, 28, 16, GOLD); text(pad(i + 1), M + 14, y + 11.6, 9, 700, '#000000', { align: 'center' });
      lines.forEach((l, n) => text(l, M + 42, y + 12 + n * 14, 10.5, 500, th.body));
      y += h; rect(M + 42, y - 4, CW - 42, 0.4, th.line); y += 4;
    });

    /* ---------- one or more pages per script ---------- */
    const size = Number(opt.fontSize) || 11, lh = size * 1.62;
    data.scripts.forEach((s, i) => {
      const num = pad(i + 1);
      const start = cont => {
        newPage(); header(`SCRIPT ${num}`, data.client); y = TOP;
        const label = `SCRIPT ${num}` + (cont ? ' — CONTINUED' : ''), bw = width(label, 10, 700, 1) + 20;
        if (cont) { rect(M, y, bw, 22, GOLD); text(label, M + 10, y + 15, 10, 700, '#000000', { ls: 1 }); y += 38; }
      };
      start(false);
      for (const l of wrap(s.title || 'Untitled script', 20, 700, CW)) {
        if (y + 27 > BOTTOM) start(true);
        text(l, M, y + 18, 20, 700, th.ink); y += 27;
      }
      y += 8;
      const sections = [['HOOK', s.hook, 'hook'], ['CONTENT', s.content], ...s.extra.map(e => [e.name.toUpperCase(), e.text]), ['CALL TO ACTION', s.cta, 'cta']];
      for (const [name, body, kind] of sections) {
        if (!body) continue;
        const boxed = kind && opt.highlight, inset = boxed ? 14 : 0;
        const wt = kind ? 500 : 400, lines = wrap(body, size, wt, CW - inset * 2);
        if (y + 26 + lh * Math.min(2, lines.length) + (boxed ? 12 : 0) > BOTTOM) start(true);
        const heading = suffix => { rect(M, y + 1, 4, 11, GOLD); text(name + suffix, M + 12, y + 10.5, 9.5, 700, th.ink, { ls: 1.6 }); y += 21; };
        heading('');
        let k = 0;
        while (k < lines.length) {
          const room = Math.floor((BOTTOM - y - (boxed ? 16 : 0)) / lh);
          if (room < 1) { start(true); heading(' (CONTINUED)'); continue; }
          const chunk = lines.slice(k, k + room), bh = chunk.length * lh + (boxed ? 16 : 0);
          if (boxed) { rect(M, y, CW, bh, th.tint); rect(M, y, 2.5, bh, GOLD); y += 8; }
          chunk.forEach(l => { if (l) text(l, M + inset, y + size * 1.15, size, wt, th.body); y += lh; });
          if (boxed) y += 8;
          k += chunk.length;
          if (k < lines.length) { start(true); heading(' (CONTINUED)'); while (lines[k] === '') k++; }
        }
        y += 18;
      }
    });

    /* ---------- footers ---------- */
    pages.forEach((pg, i) => {
      p = pg;
      rect(M, H - 52, CW, 0.5, th.line);
      const foot = fit(`G² DIGITAL SERVICES  |  SCRIPT MODULE`, 7.5, 700, CW - 80, 1.5);
      text(foot, M, H - 34, 7.5, 700, th.soft, { ls: 1.5 });
      text(`${pad(i + 1)} / ${pad(pages.length)}`, W - M, H - 34, 8, 700, th.soft, { align: 'right', ls: 1 });
    });
    return pages;
  }

  const esc = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
  function toSVG(page, logos) {
    const body = page.map(o => {
      if (o.t === 'rect') return `<rect x="${o.x}" y="${o.y}" width="${o.w}" height="${o.h}" fill="${o.color}"/>`;
      if (o.t === 'img') return `<image href="${logos[o.key].src}" x="${o.x}" y="${o.y}" width="${o.w}" height="${o.h}" opacity="${o.op ?? 1}"/>`;
      const anchor = o.align === 'right' ? 'end' : o.align === 'center' ? 'middle' : 'start';
      const x = o.align === 'right' ? o.x + (o.ls || 0) : o.x; // ignore trailing letter-space
      return `<text xml:space="preserve" x="${x}" y="${o.y}" font-size="${o.size}" font-weight="${o.wt}" fill="${o.color}" text-anchor="${anchor}"${o.ls ? ` letter-spacing="${o.ls}"` : ''}>${esc(o.s)}</text>`;
    }).join('');
    return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${W} ${H}" font-family="${FONT.replace(/"/g, "'")}">${body}</svg>`;
  }

  async function toCanvas(page, logos, dpi, cache) {
    const k = dpi / 72, c = document.createElement('canvas');
    c.width = Math.round(W * k); c.height = Math.round(H * k);
    const g = c.getContext('2d'); g.scale(c.width / W, c.height / H); g.imageSmoothingQuality = 'high';
    for (const o of page) {
      g.globalAlpha = o.t === 'img' ? (o.op ?? 1) : 1;
      if (o.t === 'rect') { g.fillStyle = o.color; g.fillRect(o.x, o.y, o.w, o.h); }
      else if (o.t === 'img') {
        const src = logos[o.key].src;
        if (!cache[src]) { const im = new Image(); im.src = src; await im.decode(); cache[src] = im; }
        g.drawImage(cache[src], o.x, o.y, o.w, o.h);
      } else {
        g.font = `${o.wt} ${o.size}px ${FONT}`; g.fillStyle = o.color;
        g.textAlign = 'left';
        const spaced = 'letterSpacing' in g && o.ls;
        if ('letterSpacing' in g) g.letterSpacing = (o.ls || 0) + 'px';
        let w = g.measureText(o.s).width - (spaced ? o.ls : 0);
        g.fillText(o.s, o.align === 'right' ? o.x - w : o.align === 'center' ? o.x - w / 2 : o.x, o.y);
      }
    }
    return c;
  }
  window.G2Layout = { build, toSVG, toCanvas, W, H };
})();
