/* Вкладка «Сегодня», схема 10 «Разбор»: три колонки текста (характер, сильные стороны, сегодня) в виде свитка.
   Рисует SVG по ответу /api/analysis (ai.py): либо текст, дополненный через интернет, либо запасные готовые тексты. Кирпичики — из chart.js. */
const ANALYSIS = (() => {
  const {GOLD, GOLDB, CYAN, CREAM, backdrop, spark} = SKY;
  const {L, T, sph} = CHART.kit;
  const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({'&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'}[c]));
  const W = 1800, COL = 540, GAP = 30, X0 = 60, LINE = 42, CH = 33;  // CH — знаков в строке при кегле ≈ 30 (пол читаемости для схемы 1800 шириной)
  const BALL = {char: 'sun', power: 'jup', today: 'moon'};

  const wrap = (s, n) => {
    const out = [];
    let cur = '';
    for (const w of String(s).split(/\s+/)) {
      if (cur && (cur + ' ' + w).length > n) { out.push(cur); cur = w; } else cur = cur ? cur + ' ' + w : w;
    }
    if (cur) out.push(cur);
    return out;
  };

  function layout(d) {
    const cols = d.sections.map(sec => ({...sec, lines: wrap(sec.text, CH)}));
    const H = 270 + Math.max(...cols.map(c => c.lines.length)) * LINE + 80;
    return {cols, H};
  }

  function body(d, lay) {
    const {cols, H} = lay;
    const ai = d.source === 'ai';
    let s = T(60, 60, 'РАЗБОР ДНЯ', {a: 'start', sz: 34, w: 600, ls: 7, fill: GOLDB}) +
      T(60, 96, ai ? 'дополнен через интернет по знакам, домам и числам вашей карты' : 'из готовых текстов программы по знакам, домам и числам вашей карты', {a: 'start', sz: 26, c: 'ba', it: 1, op: .92});
    s += T(1740, 60, ai ? 'ДОПОЛНЕН' : 'ГОТОВЫЕ ТЕКСТЫ', {a: 'end', c: 'sy', sz: 26, w: 700, ls: 4, fill: CYAN}) + spark(1760, 60, 10, GOLDB, .7);
    cols.forEach((c, i) => {
      const x = X0 + i * (COL + GAP), y0 = 150;
      s += `<rect x="${x}" y="${y0}" width="${COL}" height="${H - y0 - 30}" rx="14" fill="rgba(3,5,18,.55)" stroke="${GOLD}" stroke-opacity=".35"/>` +
        `<rect x="${x + 8}" y="${y0 + 8}" width="${COL - 16}" height="${H - y0 - 46}" rx="9" fill="none" stroke="${GOLD}" stroke-opacity=".14"/>`;
      s += sph(x + 44, y0 + 46, 16, BALL[c.k]) + T(x + 78, y0 + 46, c.title.toUpperCase(), {a: 'start', c: 'sy', sz: 26, w: 700, ls: 3, fill: GOLDB, nh: 1}) +
        L(x + 28, y0 + 82, x + COL - 28, y0 + 82, GOLD, 1, .5);
      c.lines.forEach((ln, k) => { s += T(x + 32, y0 + 126 + k * LINE, esc(ln), {a: 'start', sz: 27, c: 'ba', it: 1, op: 1, nh: 1}); });
    });
    return s;
  }

  function draw(d) {
    const lay = layout(d);
    return {svg: `<svg viewBox="0 0 ${W} ${lay.H}" xmlns="http://www.w3.org/2000/svg" role="img" aria-label="Разбор">${backdrop(W, lay.H, 1, 37, Math.round(W * lay.H / 3700))}${body(d, lay)}</svg>`, ratio: `${W} / ${lay.H}`};
  }

  /** Полный текст и список того, что отправляется в сеть, — HTML под схемой (текст можно выделить и скопировать). */
  function textHtml(d) {
    return d.sections.map(sec => `<h4>${esc(sec.title)}</h4><p>${esc(sec.text)}</p>`).join('');
  }
  function factsHtml(d) {
    let h = '';
    for (const f of d.facts) h += /:$/.test(f) ? `${h ? '</p>' : ''}<p><b>${esc(f.slice(0, -1))}</b>` : `<br>${esc(f)}`;
    return h + '</p>';
  }
  return {draw, textHtml, factsHtml};
})();
