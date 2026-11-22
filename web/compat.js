/* Вкладка «Совместимость»: схема «две карты и связи между ними». Рисует SVG по ответу /api/synastry (расчёт — synastry.py).
   Приёмы и палитра — из утверждённого превью docs/preview-schemes.html (compBody, miniWheel); кирпичики — из chart.js. */
const COMPAT = (() => {
  const {GOLD, GOLDB, CYAN, CREAM, RED, f, backdrop} = SKY;
  const {P, pt, L, LA, C, T, sph, ann, spread, ELT, ZG, G, ASPSYM, ASPNAME, hc, hr, hpath} = CHART.kit;  // hc… — зоны нажатия (карточки — web/explain.js)
  const {META, SIGNS, signOf, dm, dateRu} = CHART;
  const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({'&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'}[c]));
  const W = 1800, H = 1090;
  const ORDER = ['sun', 'moon', 'mer', 'ven', 'mar', 'jup', 'sat', 'ura', 'nep', 'plu'];
  const TONE_C = {soft: CYAN, hard: RED, conj: GOLDB};
  const orbText = o => { const m = Math.round(o * 60); return Math.floor(m / 60) + '°' + String(m % 60).padStart(2, '0') + '′'; };
  const short = (s, n) => { const a = [...String(s || '')]; return a.length > n ? a.slice(0, n - 1).join('') + '…' : a.join(''); };
  const nameOf = (side, fallback) => (side.name || fallback);
  const when = side => `${dateRu(side.date)} · ${side.timeKnown ? side.time : 'время неизвестно'} · ${esc(short(side.place.name, 18))}`;

  function miniWheel(cx, cy, R, side, who) {  // who — 'a' | 'b': чья карта (ключи cp:<who>:<планета>)  // небольшое колесо: знаки, шкала градусов, планеты; асцендент слева, а без времени — 0° Овна
    const asc = side.timeKnown && side.asc != null ? side.asc : 0;
    const ang = l => 180 + (l - asc), r2 = R - 44, r3 = R - 58, rp = R - 100, pp = (r, l) => P(cx, cy, r, ang(l));
    let s = `<circle cx="${cx}" cy="${cy}" r="${R + 12}" fill="rgba(3,5,16,.62)"/>`;
    for (let i = 0; i < 12; i++) s += `<path d="${ann(cx, cy, r2, R, ang(i * 30), ang(i * 30 + 30))}" fill="${ELT[i % 4]}" fill-opacity=".13"/>`;
    s += C(cx, cy, R, {w: 1.5, o: .9}) + C(cx, cy, R + 6, {w: .6, o: .4}) + C(cx, cy, r2, {w: 1, o: .8}) + C(cx, cy, r3, {w: .7, o: .5}) + C(cx, cy, rp - 38, {w: 1, o: .5, fill: 'rgba(3,5,18,.45)'});
    let d = '';
    for (let g = 0; g < 360; g++) { const len = g % 10 === 0 ? 11 : g % 5 === 0 ? 7 : 4; d += `M${pt(pp(r2, g))}L${pt(pp(r2 - len, g))}`; }
    s += `<path d="${d}" stroke="${GOLD}" stroke-opacity=".55" stroke-width=".7" fill="none"/>`;
    for (let i = 0; i < 12; i++) {
      s += LA(pp(r2, i * 30), pp(R, i * 30), GOLD, 1, .5);
      const g = pp((R + r2) / 2, i * 30 + 15);
      s += T(g[0], g[1], ZG[i], {c: 'sym', sz: 28, fill: i % 4 === 2 ? CYAN : GOLDB});
    }
    if (side.timeKnown && side.asc != null) {
      const a = pp(rp - 38, asc), b = pp(R + 22, asc);
      s += LA(a, b, GOLDB, 1.6, .9) + T(cx - R - 20, cy - 18, 'ASC', {a: 'end', c: 'sy', sz: 24, w: 700, ls: 2, fill: GOLDB, nh: 1});
    }
    const ls = side.planets.map(p => p.lon), dsp = spread(ls, 17);
    side.planets.forEach((p, i) => {
      const t1 = pp(r3, p.lon), t2 = pp(r3 - 9, p.lon);
      s += LA(t1, t2, GOLDB, 1.4, .9) + LA(t2, pp(rp + 14, dsp[i]), GOLD, .7, .5);
      const q = pp(rp, dsp[i]);
      s += sph(q[0], q[1], 17, p.k) + T(q[0], q[1] + .5, G(META[p.k][1]), {c: 'sym', sz: 25, fill: '#fff', nh: 1});
    });
    side.planets.forEach((p, i) => { const q = pp(rp, dsp[i]); s += hc(q[0], q[1], 21, `cp:${who}:${p.k}`); });
    return s;
  }

  function body(d) {
    const A = d.a, B = d.b, cy = 410, R = 222, ax = 330, bx = 1530, colA = 765, colB = 1035, y0 = 246, dy = 62;
    const row = k => ORDER.indexOf(k), Y = k => y0 + row(k) * dy;
    let s = T(60, 60, 'СОВМЕСТИМОСТЬ · СИНАСТРИЯ', {a: 'start', sz: 34, w: 600, ls: 7, fill: GOLDB}) +
            T(60, 98, 'две натальные карты и связи между ними', {a: 'start', sz: 25, c: 'ba', it: 1, op: .92});
    s += miniWheel(ax, cy, R, A, 'a') + miniWheel(bx, cy, R, B, 'b');
    [[ax, A, 'ВЫ'], [bx, B, 'ВТОРОЙ ЧЕЛОВЕК']].forEach(([x, side, fb]) => {
      const nm = short(nameOf(side, fb).toUpperCase(), 18);
      s += T(x, cy + R + 52, esc(nm), {sz: [...nm].length > 13 ? 28 : 32, w: 700, ls: 5, fill: GOLDB}) + T(x, cy + R + 90, when(side), {c: 'ba', it: 1, sz: 25, op: .92});
    });
    s += T(1740, 58, '— гармония · соединение', {a: 'end', sz: 25, c: 'co', w: 600, fill: CYAN}) + T(1740, 92, '- - напряжение', {a: 'end', sz: 25, c: 'co', w: 600, fill: RED});
    // связи: две колонки планет и кривые между ними
    s += T(900, 160, 'СВЯЗИ МЕЖДУ КАРТАМИ', {c: 'sy', sz: 25, w: 700, ls: 3, fill: GOLDB, nh: 1});
    s += T(colA, 204, esc(short(nameOf(A, 'ВЫ'), 12)), {c: 'ba', it: 1, sz: 25, op: .95, nh: 1}) + T(colB, 204, esc(short(nameOf(B, 'ВТОРОЙ'), 12)), {c: 'ba', it: 1, sz: 25, op: .95, nh: 1});
    const used = new Set(), usedB = new Set();
    const list = d.aspects.slice(0, 16);
    list.forEach(a => { used.add(a.a); usedB.add(a.b); });
    [...list].reverse().forEach(a => {  // слабые — снизу, сильные — сверху
      const ya = Y(a.a), yb = Y(a.b), c = TONE_C[a.tone], x1 = colA + 22, x2 = colB - 22, w = 1 + a.strength * 3.2;
      const path = `M${x1},${ya}C${x1 + 110},${ya} ${x2 - 110},${yb} ${x2},${yb}`;
      s += `<path d="${path}" fill="none" stroke="${c}" stroke-width="${f(w + 7)}" stroke-opacity=".1"/><path d="${path}" fill="none" stroke="${c}" stroke-width="${f(w)}" stroke-opacity="${a.tone === 'hard' ? .85 : .92}" ${a.tone === 'hard' ? 'stroke-dasharray="7 6"' : ''}/>`;
    });
    const badges = [];
    list.filter(a => a.key).slice(0, 6).forEach(a => {  // значок аспекта на кривой — только у главных пар
      const ya = Y(a.a), yb = Y(a.b), y = (ya + yb) / 2, c = TONE_C[a.tone];
      let x = 900;  // два значка с одной серединой (зеркальные пары) не накладываем: второй — левее, третий — правее
      for (const dx of [0, -46, 46, -92, 92]) { x = 900 + dx; if (!badges.some(q => Math.abs(q[0] - x) < 40 && Math.abs(q[1] - y) < 40)) break; }
      badges.push([x, y, a]);
      s += `<circle cx="${x}" cy="${f(y)}" r="18" fill="#050818" stroke="${c}" stroke-opacity=".9"/>` + T(x, y + 1, G(ASPSYM[a.type]), {c: 'sym', sz: 24, fill: c, nh: 1});
    });
    ORDER.forEach((k, i) => {
      const y = y0 + i * dy, pa = A.planets[i], pb = B.planets[i];
      [[colA, pa, used, 'end', colA - 30], [colB, pb, usedB, 'start', colB + 30]].forEach(([x, p, set, anchor, tx]) => {
        const dim = set.has(k) ? 1 : .72;
        s += `<g opacity="${dim}">` + sph(x, y, 19, k) + T(x, y + .5, G(META[k][1]), {c: 'sym', sz: 25, fill: '#fff', nh: 1}) +
          T(tx, y - 14, META[k][0], {a: anchor, sz: 26, w: 700, c: 'co'}) +
          T(tx, y + 15, `${dm(p.lon)} ${ZG[signOf(p.lon)]}${p.retro ? ' <tspan fill="#ff9a8a" font-size="20">R</tspan>' : ''}`, {a: anchor, sz: 24, c: 'sym', op: .95, nh: 1}) + '</g>';
      });
    });
    // итог: балл и четыре сферы
    const mx = 900, my = 930;
    s += `<circle cx="${mx}" cy="${my}" r="160" fill="url(#hal-gold)" opacity=".35"/><circle cx="${mx}" cy="${my}" r="94" fill="#050818" stroke="${GOLDB}" stroke-width="1.8"/><circle cx="${mx}" cy="${my}" r="84" fill="none" stroke="${GOLD}" stroke-opacity=".5"/>`;
    s += T(mx, my - 10, d.score + '%', {sz: 62, w: 700, fill: '#fff6df'}) + T(mx, my + 42, 'ВМЕСТЕ', {c: 'sy', sz: 25, w: 700, ls: 2, fill: GOLDB, nh: 1});
    d.spheres.forEach((sp, i) => {
      const x = [340, 620, 1180, 1460][i], y = my + 6, v = sp.v / 100;
      s += T(x, y - 38, sp.name.toUpperCase(), {c: 'sy', sz: 25, w: 700, ls: 2, fill: CYAN, nh: 1}) +
        `<rect x="${x - 100}" y="${y - 4}" width="200" height="6" rx="3" fill="${CYAN}" fill-opacity=".15"/><rect x="${x - 100}" y="${y - 4}" width="${f(200 * v)}" height="6" rx="3" fill="url(#goldG)"/>` +
        `<circle cx="${f(x - 100 + 200 * v)}" cy="${y - 1}" r="7" fill="${GOLDB}" filter="url(#glow)"/>` + T(x, y + 42, sp.v + '%', {sz: 34, w: 700, fill: GOLDB, nh: 1});
    });
    s += T(mx, my + 130, esc(d.verdict), {c: 'ba', it: 1, sz: 25, op: .95});
    // зоны нажатия: строки планет, кривые связей, значки на кривых, сферы, общий балл
    ORDER.forEach((k, i) => { const y = y0 + i * dy; s += hr(colA - 290, y - 29, 322, 58, 'cp:a:' + k) + hr(colB - 32, y - 29, 322, 58, 'cp:b:' + k); });
    [...list].reverse().forEach(a => {
      const ya = Y(a.a), yb = Y(a.b), x1 = colA + 22, x2 = colB - 22;
      s += hpath(`M${x1},${ya}C${x1 + 110},${ya} ${x2 - 110},${yb} ${x2},${yb}`, `ca:${a.a}:${a.b}:${a.type}`, 18);
    });
    badges.forEach(([x, y, a]) => { s += hc(x, y, 20, `ca:${a.a}:${a.b}:${a.type}`); });
    d.spheres.forEach((sp, i) => { s += hr([340, 620, 1180, 1460][i] - 110, my - 44, 220, 130, 'cs:' + sp.k); });
    s += hc(mx, my, 100, 'cscore') + hr(mx - 560, my + 112, 1120, 40, 'cscore');
    return s;
  }

  const SPHERE_HINT = {
    feel: 'Солнце, Луна и Венера двух карт: тепло, забота, чувство «мы».',
    talk: 'Меркурий двух карт: разговоры, шутки, общий язык.',
    home: 'Сатурн и Юпитер: общие дела, обязательства, надёжность на долгий срок.',
    fire: 'Марс и Плутон с Венерой, Солнцем и Луной: притяжение, страсть, напор.',
  };
  const REL = {same: 'одна стихия', friend: 'дружат', neutral: 'нейтрально', foe: 'спорят'};
  const side = {sun: 'Солнце', moon: 'Луна'};

  function aspectLi(a, nameA, nameB) {
    const cls = a.tone;
    return `<li class="${cls}" data-x="ca:${a.a}:${a.b}:${a.type}"><span class="sym">${G(META[a.a][1])}</span><span class="sym a">${G(ASPSYM[a.type])}</span><span class="sym">${G(META[a.b][1])}${a.rough ? ' ≈' : ''}</span>` +
      `<span class="t">${META[a.a][0]} (${esc(nameA)}) — ${META[a.b][0]} (${esc(nameB)})</span><span class="o">${ASPNAME[a.type].toLowerCase()}, орбис ${orbText(a.orb)}</span></li>`;
  }

  function foundHtml(d) {
    const na = short(nameOf(d.a, 'вы'), 16), nb = short(nameOf(d.b, 'второй человек'), 16);
    let h = `<h4>Общий балл — ${d.score} из 100</h4><p>${esc(d.verdict)}</p><p class="note">${esc(d.how)}</p><h4>Четыре сферы</h4><ul>`;
    d.spheres.forEach(sp => {
      const mood = sp.v >= 65 ? 'сильная сторона пары' : sp.v >= 40 ? 'нейтрально, бывает по-разному' : 'зона напряжения — тут нужны терпение и разговоры';
      h += `<li><b>${sp.name}: ${sp.v}%</b> — ${mood}. ${SPHERE_HINT[sp.k]} ${sp.n ? `Учтено связей: ${sp.n}.` : 'Связей между этими планетами нет — значение нейтральное.'}</li>`;
    });
    h += '</ul><h4>Главные пары</h4>';
    const keys = d.aspects.filter(a => a.key).slice(0, 6);
    h += keys.length ? '<ul>' + keys.map(a => `<li><b>${META[a.a][0]} (${esc(na)}) ${ASPNAME[a.type].toLowerCase()} ${META[a.b][0]} (${esc(nb)})</b>${a.rough ? ' ≈' : ''} — ${esc(a.text)}</li>`).join('') + '</ul>'
      : '<p>Главных пар (Солнце–Луна, Венера–Марс, Меркурий–Меркурий, Сатурн к Солнцу, Луне и Венере и др.) в аспектах нет — связь строится на других планетах.</p>';
    h += `<h4>Все связи между картами (${d.aspects.length})</h4>`;
    h += d.aspects.length ? '<ul class="asp">' + d.aspects.map(a => aspectLi(a, na, nb)).join('') + '</ul>' : '<p>Ни одного аспекта в пределах допустимых отклонений.</p>';
    h += '<h4>Стихии Солнца и Луны</h4><ul>' + d.elements.rows.map(r => `<li>${side[r.a]} (${esc(na)}) — ${r.ea}, ${side[r.b].toLowerCase()} (${esc(nb)}) — ${r.eb}: ${REL[r.rel]}.</li>`).join('') +
      `</ul><p>Среднее совпадение стихий — ${Math.round(d.elements.fit)} из 100 (даёт 20% общего балла).</p>`;
    h += `<h4>Числа судьбы</h4><p>${esc(d.numbers.text)}</p><p class="note">${esc(d.numbers.how)}</p>`;
    d.notes.forEach(n => { h += `<p class="note">${esc(n)}</p>`; });
    return h;
  }

  const frame = d => `<svg viewBox="0 0 ${W} ${H}" xmlns="http://www.w3.org/2000/svg" role="img" aria-label="Совместимость">${backdrop(W, H, 1, 19, Math.round(W * H / 3700))}${body(d)}</svg>`;
  return {draw: frame, foundHtml, ratio: `${W} / ${H}`};
})();
