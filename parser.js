/* Turns one big pasted text into a list of scripts. */
(function (root) {
  const LABELS = [
    ['title', 'script title|video title|reel title|title|topic|தலைப்பு'],
    ['hook', 'hook line|opening hook|hook'],
    ['content', 'main content|script content|content|body|main script|script|voice ?over script'],
    ['cta', 'call[ -]?to[ -]?action(?: *\\(cta\\))?|cta'],
    ['Objective', 'objective'], ['Visual Direction', 'visual direction|visuals?'],
    ['Voiceover / Dialogue', 'voice ?over(?: */ *dialogue)?|dialogue'],
    ['On-Screen Text', 'on[ -]?screen text'], ['Shot / Camera Direction', 'shot(?: */ *camera)?(?: direction)?|camera(?: direction)?'],
    ['Audio / Music', 'audio(?: */ *music)?|music|bgm'], ['Duration', 'duration']
  ].map(([key, p]) => ({ key, colon: new RegExp('^(?:' + p + ')(?:\\s*\\([^)]*\\))?\\s*(?::|：| [-–—] )\\s*(.*)$', 'i'), alone: new RegExp('^(?:' + p + ')(?:\\s*\\([^)]*\\))?$', 'i') }));
  const HEAD = /^(?:script|reel|video|ஸ்கிரிப்ட்)\s*(?:no\.?|number|#)?\s*[-#:]?\s*(\d{1,3})(?:\s*$|\s*[:\-–—|.)]\s*(.*)$)/i;

  // strip markdown / emoji decoration so labels are recognised
  const bare = s => s.replace(/\*\*|__|`/g, '').replace(/^[\s>#*•▶►🎬🎥📌🎯✅🔥📝👉📢🪝️]+/u, '').replace(/[\s*#]+$/, '').trim();
  const keep = s => s.replace(/\*\*|__|`/g, '').replace(/^\s*#{1,6}\s+/, '').replace(/\s+$/, '');
  const isRule = s => /^\s*(?:[-_=*~]\s*){3,}$|^\s*[─━═—]{3,}\s*$/.test(s);

  function label(line) {
    const b = bare(line);
    for (const l of LABELS) {
      let m = b.match(l.colon); if (m) return { key: l.key, rest: m[1].trim() };
      if (l.alone.test(b)) return { key: l.key, rest: '' };
    }
    return null;
  }

  function parseBlock(lines, headTitle) {
    const sc = { title: headTitle || '', hook: [], content: [], cta: [], extra: [] };
    let cur = null;
    for (const raw of lines) {
      if (isRule(raw)) continue;
      const l = label(raw);
      if (l) {
        if (l.key === 'title') { if (!sc.title) { sc.title = l.rest; cur = l.rest ? null : 'title'; } else if (l.rest && l.rest !== sc.title) sc.content.push(l.rest); else cur = 'title'; continue; }
        if (l.key === 'hook' || l.key === 'content' || l.key === 'cta') cur = l.key;
        else { cur = { name: l.key, lines: [] }; sc.extra.push(cur); }
        if (l.rest) (typeof cur === 'string' ? sc[cur] : cur.lines).push(l.rest);
        continue;
      }
      const text = keep(raw);
      if (cur === 'title') { if (text.trim()) { if (!sc.title) sc.title = bare(text); else sc.content.push(text); cur = null; } continue; }
      if (cur === null) {
        if (!text.trim()) { if (sc.content.length) sc.content.push(''); continue; }
        if (!sc.title) { sc.title = bare(text); continue; }
        cur = 'content';
      }
      (typeof cur === 'string' ? sc[cur] : cur.lines).push(text);
    }
    const tidy = a => a.join('\n').replace(/\n{3,}/g, '\n\n').replace(/^\n+|\n+$/g, '');
    return { title: sc.title.replace(/^["“](.*)["”]$/, '$1'), hook: tidy(sc.hook), content: tidy(sc.content), cta: tidy(sc.cta),
      extra: sc.extra.map(e => ({ name: e.name, text: tidy(e.lines) })).filter(e => e.text) };
  }

  function parse(text) {
    const lines = String(text || '').replace(/\r\n?/g, '\n').split('\n');
    let blocks = [], pre = [], cur = null;
    for (const line of lines) {
      const m = bare(line).match(HEAD);
      if (m) { cur = { title: (m[2] || '').trim(), lines: [] }; blocks.push(cur); }
      else (cur ? cur.lines : pre).push(line);
    }
    if (!blocks.length) { // no "Script 1" headings: split on --- lines
      let b = [];
      for (const line of lines.concat('---')) {
        if (isRule(line)) { if (b.join('').trim()) blocks.push({ title: '', lines: b }); b = []; } else b.push(line);
      }
      pre = [];
    }
    const scripts = blocks.map(b => parseBlock(b.lines, b.title));
    return { scripts, ignored: pre.filter(l => l.trim() && !isRule(l)).join('\n') };
  }
  root.G2Parser = { parse };
  if (typeof module !== 'undefined') module.exports = { parse };
})(typeof window !== 'undefined' ? window : globalThis);
