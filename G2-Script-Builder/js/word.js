/* Editable Word (.docx) export: real flowing text, real headers, footers and page numbers. */
(function () {
  const GOLD = 'FFD000', pad = n => String(n).padStart(2, '0');
  const bytes = uri => Uint8Array.from(atob(uri.split(',')[1]), c => c.charCodeAt(0));

  async function faded(logo, opacity) {
    const im = new Image(); im.src = logo.src; await im.decode();
    const c = document.createElement('canvas'); c.width = logo.w; c.height = logo.h;
    const g = c.getContext('2d'); g.globalAlpha = opacity; g.drawImage(im, 0, 0);
    return c.toDataURL('image/png');
  }

  async function make(data, opt, logos) {
    const D = window.docx;
    const dark = opt.theme === 'black';
    const ink = dark ? 'FFFFFF' : '111111', body = dark ? 'E8E8E8' : '2B2B2B', soft = '8C8C8C', line = dark ? '2C2C2C' : 'DDDDDD', tint = dark ? '1A1600' : 'FFF8DB';
    const font = { ascii: 'Montserrat', hAnsi: 'Montserrat', eastAsia: 'Montserrat', cs: 'Nirmala UI' };
    // Calibri-safe: Montserrat is used only if the reader has it installed
    if (opt.wordFont !== 'Montserrat') font.ascii = font.hAnsi = font.eastAsia = opt.wordFont;

    const run = (text, o = {}) => new D.TextRun({ text, font, color: o.color || body, size: o.size || 22, sizeComplexScript: o.size || 22, bold: o.bold, boldComplexScript: o.bold, characterSpacing: o.ls, shading: o.fill ? { type: D.ShadingType.CLEAR, color: 'auto', fill: o.fill } : undefined });
    const para = (children, o = {}) => new D.Paragraph({ children: [].concat(children), ...o });
    const pic = (key, w, extra = {}, src) => new D.ImageRun({ type: 'png', data: bytes(src || logos[key].src), transformation: { width: w, height: Math.round(w * logos[key].h / logos[key].w) }, ...extra });
    const none = { style: D.BorderStyle.NONE, size: 0, color: 'auto' };
    const noBorders = { top: none, bottom: none, left: none, right: none };
    const TW = 9986; // text width in twips (A4 minus margins)
    const table = (widths, rows) => new D.Table({ width: { size: TW, type: D.WidthType.DXA }, columnWidths: widths, layout: D.TableLayoutType.FIXED,
      borders: { ...noBorders, insideHorizontal: none, insideVertical: none }, rows });
    const cell = (w, children, o = {}) => new D.TableCell({ width: { size: w, type: D.WidthType.DXA }, borders: o.borders || noBorders, verticalAlign: o.v || D.VerticalAlign.TOP, margins: { top: 60, bottom: 60, left: 0, right: 100 }, children });
    const rule = { bottom: { style: D.BorderStyle.SINGLE, size: 6, color: line, space: 8 } };

    const light = dark ? 'Light' : 'Dark';
    let wm = null, wmKey, wmSrc;
    if (opt.watermark !== 'none') { wmKey = (opt.watermark === 'logo' ? 'logo' : 'mark') + light; wmSrc = await faded(logos[wmKey], opt.wmStrength / 100); }
    const watermark = () => {
      if (!wmSrc) return [];
      const w = opt.watermark === 'logo' ? 570 : 385;
      return [pic(wmKey, w, { floating: { behindDocument: true, allowOverlap: true,
        horizontalPosition: { relative: D.HorizontalPositionRelativeFrom.PAGE, align: D.HorizontalPositionAlign.CENTER },
        verticalPosition: { relative: D.VerticalPositionRelativeFrom.PAGE, align: D.VerticalPositionAlign.CENTER } } }, wmSrc)];
    };

    const header = (right, logoWidth) => new D.Header({ children: [
      table([5600, TW - 5600], [new D.TableRow({ children: [
        cell(5600, [para(pic('logo' + light, logoWidth))], { v: D.VerticalAlign.CENTER }),
        cell(TW - 5600, [
          ...(right ? [para(run(right, { color: ink, size: 30, bold: true, ls: 20 }), { alignment: D.AlignmentType.RIGHT })] : []),
          para(run(data.client || '', { color: soft, size: 18 }), { alignment: D.AlignmentType.RIGHT })
        ], { v: D.VerticalAlign.CENTER })
      ] })]),
      para(watermark(), { border: rule, spacing: { after: 0 } })
    ] });
    const footer = () => new D.Footer({ children: [para([
      run('G² DIGITAL SERVICES  |  SCRIPT MODULE', { color: soft, size: 15, bold: true, ls: 20 }),
      new D.TextRun({ font, color: soft, size: 16, bold: true, children: ['\t', D.PageNumber.CURRENT, ' / ', D.PageNumber.TOTAL_PAGES] })
    ], { tabStops: [{ type: D.TabStopType.RIGHT, position: TW }], border: { top: { style: D.BorderStyle.SINGLE, size: 4, color: line, space: 8 } } })] });

    const page = { size: { width: 11906, height: 16838 }, margin: { top: 2250, bottom: 1300, left: 960, right: 960, header: 700, footer: 560 } };
    const section = (right, logoWidth, children) => ({ properties: { page }, headers: { default: header(right, logoWidth) }, footers: { default: footer() }, children });
    const heading = name => para(run(name, { color: ink, size: 19, bold: true, ls: 30 }), { keepNext: true, spacing: { before: 280, after: 120 }, indent: { left: 170 }, border: { left: { style: D.BorderStyle.SINGLE, size: 24, color: GOLD, space: 8 } } });

    /* cover */
    const half = TW / 2;
    const info = [['CLIENT NAME', data.client], ['PROJECT NAME', data.project], ['PREPARED BY', data.preparedBy], ['TOTAL SCRIPTS', pad(data.scripts.length)], ['VERSION', data.version], ['DATE', data.date]];
    const under = { ...noBorders, bottom: { style: D.BorderStyle.SINGLE, size: 4, color: line } };
    const infoRows = [0, 2, 4].map(i => new D.TableRow({ cantSplit: true, children: info.slice(i, i + 2).map(([k, v]) =>
      cell(half, [para(run(k, { color: soft, size: 15, bold: true, ls: 24 }), { spacing: { before: 60, after: 60 } }), para(run(v || '—', { color: ink, size: 23 }), { spacing: { after: 60 } })], { borders: under })) }));
    const cover = [
      para(run('SCRIPT MODULE', { color: soft, size: 20, bold: true, ls: 60 }), { spacing: { after: 100 } }),
      para(run(data.module || 'Module Name', { color: ink, size: 52, bold: true }), { heading: D.HeadingLevel.TITLE, spacing: { after: 200 }, border: { bottom: { style: D.BorderStyle.SINGLE, size: 24, color: GOLD, space: 10 } } }),
    ];
    if (logos.client) { let w = 120; if (w * logos.client.h / logos.client.w > 60) w = Math.round(60 * logos.client.w / logos.client.h); cover.push(para(pic('client', w), { alignment: D.AlignmentType.RIGHT })); }
    cover.push(table([half, half], infoRows),
      para(run(`MODULE CONTENT  —  ${pad(data.scripts.length)} SCRIPT${data.scripts.length === 1 ? '' : 'S'}`, { color: ink, size: 22, bold: true, ls: 24 }), { keepNext: true, spacing: { before: 400, after: 160 } }),
      table([760, TW - 760], data.scripts.map((s, i) => new D.TableRow({ cantSplit: true, children: [
        cell(760, [para(run(` ${pad(i + 1)} `, { color: '000000', size: 19, bold: true, fill: GOLD }), { spacing: { before: 30 } })], { borders: under }),
        cell(TW - 760, [para(run(s.title || 'Untitled script', { size: 21 }), { spacing: { before: 30, after: 30 } })], { borders: under })
      ] }))));

    const size = Math.round((Number(opt.fontSize) || 11) * 2);
    const sections = [section('', 250, cover)];
    data.scripts.forEach((s, i) => {
      const kids = [
        para(run(`  SCRIPT ${pad(i + 1)}  `, { color: '000000', size: 22, bold: true, fill: GOLD, ls: 20 }), { spacing: { after: 220 } }),
        para(run(s.title || 'Untitled script', { color: ink, size: 40, bold: true }), { heading: D.HeadingLevel.HEADING_1, keepNext: true, spacing: { after: 60 } })
      ];
      [['HOOK', s.hook, true], ['CONTENT', s.content], ...s.extra.map(e => [e.name.toUpperCase(), e.text]), ['CALL TO ACTION', s.cta, true]].forEach(([name, text, key]) => {
        if (!text) return;
        kids.push(heading(name));
        const boxed = key && opt.highlight;
        text.split('\n').forEach(l => kids.push(para(run(l, { size }), { spacing: { after: l ? 60 : 0, line: 312, lineRule: 'auto' },
          ...(boxed ? { shading: { type: D.ShadingType.CLEAR, color: 'auto', fill: tint }, indent: { left: 170, right: 170 } } : {}) })));
      });
      sections.push(section(`SCRIPT ${pad(i + 1)}`, 235, kids));
    });

    const doc = new D.Document({ creator: 'G² Digital Services', title: data.module || 'Script Module',
      ...(dark ? { background: { color: '000000' } } : {}),
      styles: { default: { document: { run: { font, color: body, size: 22 } } } }, sections });
    let blob = await D.Packer.toBlob(doc);
    if (dark) { // tell Word to actually show the black page colour
      const zip = await JSZip.loadAsync(blob);
      let xml = await zip.file('word/settings.xml').async('string');
      if (!xml.includes('displayBackgroundShape')) xml = xml.replace(/(<w:settings\b[^>]*>)/, '$1<w:displayBackgroundShape/>');
      zip.file('word/settings.xml', xml);
      blob = await zip.generateAsync({ type: 'blob', mimeType: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document' });
    }
    return blob;
  }
  window.G2Word = { make };
})();
