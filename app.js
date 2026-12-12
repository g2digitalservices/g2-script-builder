(function () {
  const $ = id => document.getElementById(id);
  const FIELDS = ['client', 'module', 'project', 'preparedBy', 'version', 'date', 'expected', 'theme', 'watermark', 'wmStrength', 'fontSize', 'wordFont'];
  const KEY = 'g2-script-builder-v1';
  const logos = Object.assign({}, window.G2_LOGOS);
  let state = { pages: [], data: null }, timer;
  const MAIN = [['title', 'Title', 1], ['hook', 'Hook', 2], ['content', 'Content', 8], ['cta', 'Call to Action', 2]];
  const EXTRA = ['Objective', 'Visual Direction', 'Voiceover / Dialogue', 'On-Screen Text', 'Shot / Camera Direction', 'Audio / Music', 'Duration'];
  const blank = () => ({ title: '', hook: '', content: '', cta: '', extra: {} });
  let scripts = [blank()], active = 0;
  const filled = s => MAIN.some(([k]) => s[k].trim()) || Object.values(s.extra).some(v => v.trim());
  const fromParsed = p => Object.assign(blank(), { title: p.title, hook: p.hook, content: p.content, cta: p.cta, extra: Object.fromEntries(p.extra.map(e => [e.name, e.text])) });
  const toData = s => ({ title: s.title.trim(), hook: s.hook.trim(), content: s.content.trim(), cta: s.cta.trim(), extra: EXTRA.filter(n => (s.extra[n] || '').trim()).map(n => ({ name: n, text: s.extra[n].trim() })) });

  function field(label, value, rows, set) {
    const l = document.createElement('label'), i = document.createElement(rows > 1 ? 'textarea' : 'input');
    if (rows > 1) i.rows = rows;
    i.value = value; i.oninput = () => { set(i.value); schedule(); };
    l.append(label, i); return l;
  }
  function button(text, on, cls) {
    const b = document.createElement('button'); b.type = 'button'; b.textContent = text; b.className = cls || ''; b.onclick = on; return b;
  }
  function drawTabs() {
    const tabs = scripts.map((s, i) => {
      const b = button(`Script ${i + 1}`, () => { active = i; drawEditor(); }, 'tab');
      b.setAttribute('aria-pressed', i === active);
      const x = button('×', () => removeScript(i), 'x'); x.setAttribute('aria-label', `Remove Script ${i + 1}`);
      const w = document.createElement('span'); w.className = 'chip'; w.append(b); if (scripts.length > 1) w.append(x); return w;
    });
    $('tabs').replaceChildren(...tabs, button('+ Add script', () => { scripts.push(blank()); active = scripts.length - 1; drawEditor(); schedule(); }, 'tab add'));
  }
  function remember(message) {
    const old = JSON.stringify(scripts), at = active, logo = logos.client;
    const fields = ['client', 'module', 'project', 'expected', 'version', 'date'].map(f => [f, $(f).value]);
    $('status').replaceChildren(message + ' ', button('Undo', () => {
      scripts = JSON.parse(old); active = at; fields.forEach(([f, v]) => $(f).value = v);
      if (logo) logos.client = logo; $('status').textContent = ''; drawEditor(); flush();
    }, 'link'));
  }
  function removeScript(i) {
    remember(`Script ${i + 1} removed.`);
    scripts.splice(i, 1); if (!scripts.length) scripts = [blank()];
    if (active > i) active--; active = Math.min(active, scripts.length - 1); drawEditor(); flush();
  }
  function drawEditor() {
    const s = scripts[active];
    const more = document.createElement('details'), sum = document.createElement('summary');
    sum.textContent = 'More questions (optional)'; more.append(sum);
    more.open = Object.values(s.extra).some(Boolean);
    more.append(...EXTRA.map(n => field(n, s.extra[n] || '', 2, v => s.extra[n] = v)));
    $('editor').replaceChildren(...MAIN.map(([k, name, rows]) => field(name, s[k], rows, v => s[k] = v)), more);
    drawTabs();
  }

  const SAMPLE = `Script 1: Why Your Ads Are Not Converting
Hook: Spending on ads but getting no enquiries?
Content:
Most businesses blame the platform. The real problem is usually the message.

1. Talk about one customer problem
2. Show one clear solution
3. Give one simple next step
Call to Action: Message us for a free ad review.

Script 2: Your First 3 Seconds
Hook: People decide to scroll in three seconds.
Content:
Open with a question, a bold statement or a visible result. Skip the long introduction.
CTA: Follow for more growth ideas.`;

  function today() { const d = new Date(); return new Date(d - d.getTimezoneOffset() * 60000).toISOString().slice(0, 10); }
  const niceDate = v => v ? new Date(v + 'T00:00:00').toLocaleDateString('en-GB', { day: '2-digit', month: 'long', year: 'numeric' }) : '';
  const options = () => ({ theme: $('theme').value, watermark: $('watermark').value, wmStrength: +$('wmStrength').value, fontSize: $('fontSize').value, highlight: $('highlight').checked, wordFont: $('wordFont').value });

  function save() {
    try { const o = {}; FIELDS.forEach(f => o[f] = $(f).value); o.highlight = $('highlight').checked; o.clientLogo = logos.client || null; o.scripts = scripts; localStorage.setItem(KEY, JSON.stringify(o)); } catch (e) {}
  }
  function load() {
    try {
      const o = JSON.parse(localStorage.getItem(KEY) || 'null'); if (!o) return;
      FIELDS.forEach(f => { if (o[f] != null) $(f).value = o[f]; });
      if (o.highlight != null) $('highlight').checked = o.highlight;
      if (o.clientLogo) logos.client = o.clientLogo;
      if (o.scripts && o.scripts.length) scripts = o.scripts;
      else if (o.raw) { const p = G2Parser.parse(o.raw).scripts.map(fromParsed); if (p.length) scripts = p; }
    } catch (e) {}
  }

  function report(used) {
    const n = used.length, warn = [];
    const exp = parseInt($('expected').value, 10);
    if (n && exp && exp !== n) warn.push(`You entered ${exp} total scripts, but ${n} are filled.`);
    scripts.forEach((s, i) => {
      if (!filled(s)) { if (scripts.length > 1) warn.push(`Script ${i + 1} is empty, so it is left out of the file.`); return; }
      const miss = MAIN.filter(([k]) => !s[k].trim() && !(k === 'content' && toData(s).extra.length)).map(x => x[1]);
      if (miss.length) warn.push(`Script ${i + 1}: ${miss.join(', ')} is empty.`);
    });
    $('count').textContent = n ? `${n} script${n > 1 ? 's' : ''} filled` : 'No scripts yet';
    $('warnings').replaceChildren(...warn.map(w => { const li = document.createElement('li'); li.textContent = w; return li; }));
  }

  function render() {
    const used = scripts.filter(filled).map(toData);
    report(used);
    state.data = { client: $('client').value.trim(), module: $('module').value.trim(), project: $('project').value.trim(), preparedBy: $('preparedBy').value.trim(), version: $('version').value.trim(), date: niceDate($('date').value), scripts: used };
    state.pages = G2Layout.build(state.data, options(), logos);
    $('pages').replaceChildren(...state.pages.map((p, i) => {
      const fig = document.createElement('figure'), sheet = document.createElement('div'), cap = document.createElement('figcaption'), b = document.createElement('button');
      sheet.className = 'sheet'; sheet.innerHTML = G2Layout.toSVG(p, logos);
      cap.textContent = `Page ${i + 1} of ${state.pages.length}`;
      b.textContent = 'Save this page as JPEG'; b.className = 'link'; b.onclick = () => guard(() => jpeg(i));
      cap.append(b); fig.append(sheet, cap); return fig;
    }));
    ['btnPdf', 'btnJpg', 'btnWord', 'btnEdit'].forEach(id => $(id).disabled = !used.length);
    $('removeLogo').hidden = !logos.client;
  }
  const schedule = () => { clearTimeout(timer); timer = setTimeout(() => { render(); save(); }, 250); };
  const flush = () => { clearTimeout(timer); render(); save(); };

  const fileName = () => [state.data.client, state.data.module].filter(Boolean).join(' - ').replace(/[\\/:*?"<>|]+/g, ' ').trim() || 'G2 Script Module';
  function download(blob, name) {
    const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = name; document.body.append(a); a.click(); a.remove();
    setTimeout(() => URL.revokeObjectURL(a.href), 60000);
  }
  const status = m => $('status').textContent = m;
  async function guard(fn) {
    try { await fn(); } catch (e) { console.error(e); status('Export failed: ' + e.message + '. Try again in Chrome or Edge.'); }
  }
  async function jpegBlob(i, cache) {
    const c = await G2Layout.toCanvas(state.pages[i], logos, 300, cache);
    const b = await new Promise(r => c.toBlob(r, 'image/jpeg', 0.95)); c.width = c.height = 0;
    if (!b) throw new Error('the browser could not create the image');
    return b;
  }
  async function jpeg(only) {
    flush();
    const cache = {}, p2 = n => String(n).padStart(2, '0');
    if (only != null) { download(await jpegBlob(only, cache), `${fileName()} - page ${p2(only + 1)}.jpg`); return status('JPEG saved.'); }
    const zip = new JSZip();
    for (let i = 0; i < state.pages.length; i++) { status(`Creating JPEG ${i + 1} of ${state.pages.length}…`); zip.file(`${fileName()} - page ${p2(i + 1)}.jpg`, await jpegBlob(i, cache)); }
    download(await zip.generateAsync({ type: 'blob' }), `${fileName()} - JPEG pages.zip`);
    status('JPEG pages saved as one ZIP (300 DPI).');
  }
  function preparePrint() { $('printRoot').innerHTML = state.pages.map(p => `<div class="print-page">${G2Layout.toSVG(p, logos)}</div>`).join(''); }
  async function pageImages() {
    const cache = {}, out = [];
    for (let i = 0; i < state.pages.length; i++) {
      status(`Preparing page ${i + 1} of ${state.pages.length}…`);
      out.push(new Uint8Array(await (await jpegBlob(i, cache)).arrayBuffer()));
    }
    return out;
  }
  // Minimal PDF: one A4 page per preview page, each a 300 DPI JPEG
  function makePdf(images) {
    const enc = new TextEncoder(), parts = [], at = [];
    let len = 0;
    const put = d => { const b = typeof d === 'string' ? enc.encode(d) : d; parts.push(b); len += b.length; };
    const obj = (id, dict, stream) => { at[id] = len; put(`${id} 0 obj\n${dict}\n`); if (stream) { put('stream\n'); put(stream); put('\nendstream\n'); } put('endobj\n'); };
    put('%PDF-1.4\n');
    obj(1, '<</Type/Catalog/Pages 2 0 R>>');
    obj(2, `<</Type/Pages/Count ${images.length}/Kids[${images.map((_, i) => `${3 + i * 3} 0 R`).join(' ')}]>>`);
    const w = 2480, h = 3508, draw = 'q 595.28 0 0 841.89 0 0 cm /I Do Q';
    images.forEach((img, i) => {
      const n = 3 + i * 3;
      obj(n, `<</Type/Page/Parent 2 0 R/MediaBox[0 0 595.28 841.89]/Resources<</XObject<</I ${n + 2} 0 R>>>>/Contents ${n + 1} 0 R>>`);
      obj(n + 1, `<</Length ${draw.length}>>`, draw);
      obj(n + 2, `<</Type/XObject/Subtype/Image/Width ${w}/Height ${h}/ColorSpace/DeviceRGB/BitsPerComponent 8/Filter/DCTDecode/Length ${img.length}>>`, img);
    });
    const x = len, count = 3 + images.length * 3;
    put(`xref\n0 ${count}\n0000000000 65535 f \n` + at.slice(1).map(o => String(o).padStart(10, '0') + ' 00000 n \n').join(''));
    put(`trailer\n<</Size ${count}/Root 1 0 R>>\nstartxref\n${x}\n%%EOF`);
    return new Blob(parts, { type: 'application/pdf' });
  }
  async function pdf() { flush(); download(makePdf(await pageImages()), `${fileName()}.pdf`); status('PDF saved.'); }
  async function word() {
    flush();
    const D = window.docx, images = await pageImages();
    // inline pictures (not floating): Word, WPS, Google Docs and phone viewers place these the same way
    const sections = images.map(data => ({
      properties: { page: { size: { width: 11906, height: 16838 }, margin: { top: 0, bottom: 0, left: 0, right: 0, header: 0, footer: 0 } } },
      children: [new D.Paragraph({ spacing: { before: 0, after: 0 }, children: [new D.ImageRun({ type: 'jpg', data, transformation: { width: 790, height: 1117 } })] })]
    }));
    const doc = new D.Document({ sections });
    download(await D.Packer.toBlob(doc), `${fileName()}.docx`); status('Word document saved.');
  }
  async function editableWord() { flush(); status('Creating Word document…'); download(await G2Word.make(state.data, options(), logos), `${fileName()} - editable.docx`); status('Editable Word saved.'); }

  async function init() {
    $('date').value = today(); load(); if (!$('date').value) $('date').value = today();
    const sample = 'Aa₹²—…', tamil = 'தமிழ்';
    try { await Promise.all([400, 500, 700].flatMap(w => [document.fonts.load(`${w} 12px G2Sans`, sample), document.fonts.load(`${w} 12px G2Tamil`, tamil)])); await document.fonts.ready; } catch (e) {}
    drawEditor();
    FIELDS.concat('highlight').forEach(f => { $(f).addEventListener('input', schedule); $(f).addEventListener('change', schedule); });
    $('btnPdf').onclick = () => guard(pdf); $('btnEdit').onclick = () => guard(editableWord); $('btnJpg').onclick = () => guard(() => jpeg()); $('btnWord').onclick = () => guard(word);
    window.addEventListener('beforeprint', preparePrint);
    const addParsed = text => {
      const p = G2Parser.parse(text).scripts.map(fromParsed).filter(filled);
      if (!p.length) return false;
      const keep = scripts.filter(filled);
      scripts = keep.concat(p); active = keep.length; drawEditor(); flush(); return true;
    };
    $('btnImport').onclick = () => { if (addParsed($('raw').value)) { $('raw').value = ''; status('Scripts added.'); } else status('No scripts found in the pasted text.'); };
    $('btnDel').onclick = () => removeScript(active);
    $('btnSample').onclick = () => {
      if (scripts.some(filled)) remember('Scripts replaced with the sample.');
      scripts = []; if (!$('client').value) $('client').value = 'Sample Client'; if (!$('module').value) $('module').value = 'Sample Script Module'; addParsed(SAMPLE); active = 0; drawEditor();
    };
    $('btnNew').onclick = () => {
      remember('New module started.');
      ['client', 'module', 'project', 'expected'].forEach(f => $(f).value = ''); $('raw').value = ''; $('version').value = '1.0'; $('date').value = today();
      scripts = [blank()]; active = 0; drawEditor();
      delete logos.client; $('clientLogo').value = ''; flush();
    };
    $('clientLogo').onchange = e => {
      const file = e.target.files[0]; if (!file) return;
      const r = new FileReader();
      r.onload = () => { const im = new Image(); im.onload = () => {
        const k = Math.min(1, 800 / Math.max(im.width, im.height)), c = document.createElement('canvas');
        c.width = Math.max(1, Math.round(im.width * k)); c.height = Math.max(1, Math.round(im.height * k)); c.getContext('2d').drawImage(im, 0, 0, c.width, c.height);
        logos.client = { src: c.toDataURL('image/png'), w: c.width, h: c.height }; flush(); }; im.onerror = () => status('That file is not a readable image.'); im.src = r.result; };
      r.readAsDataURL(file);
    };
    $('removeLogo').onclick = () => { delete logos.client; $('clientLogo').value = ''; flush(); };
    render();
    window.G2App = { state, flush };
  }
  init();
})();
