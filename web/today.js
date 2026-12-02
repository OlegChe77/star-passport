/* Вкладка «Сегодня»: схемы «Луна и транзиты», «Биоритмы», «Ба-Цзы». Рисуют SVG по ответу /api/today (расчёт — today.py).
   Приёмы и палитра — из утверждённого превью docs/preview-schemes.html (todayBody, bioBody, baziBody); кирпичики — из chart.js. */
const TODAY = (() => {
  const {GOLD, GOLDB, CYAN, CREAM, RED, f, rng, spark, backdrop} = SKY;
  const {P, pt, L, LA, C, T, chev, sph, ann, spread, ELT, ZG, G, ASPST, ASPNAME, ASPSYM, MONTHS, hc, hr, hl, hpath} = CHART.kit;  // hc… — зоны нажатия
  const {META, SIGNS, signOf, dm} = CHART;
  const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({'&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'}[c]));
  const TAU = Math.PI * 2;
  const SIGN_IN = ['Овне', 'Тельце', 'Близнецах', 'Раке', 'Льве', 'Деве', 'Весах', 'Скорпионе', 'Стрельце', 'Козероге', 'Водолее', 'Рыбах'];
  const TONE_C = {soft: CYAN, hard: RED, conj: GOLDB};
  let cnt = 0;

  // ---- общие заготовки: фильтры и градиенты, которых нет в sky.js / chart.js (ставятся один раз)
  (function installDefs() {
    const d = '<filter id="blur6" x="-30%" y="-30%" width="160%" height="160%"><feGaussianBlur stdDeviation="6"/></filter>' +
      '<filter id="blur14" x="-50%" y="-50%" width="200%" height="200%"><feGaussianBlur stdDeviation="14"/></filter>' +
      '<filter id="glow" x="-50%" y="-50%" width="200%" height="200%"><feGaussianBlur stdDeviation="4" result="b"/><feMerge><feMergeNode in="b"/><feMergeNode in="SourceGraphic"/></feMerge></filter>' +
      '<linearGradient id="goldG" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#ffe2a8"/><stop offset="1" stop-color="#c79b4a"/></linearGradient>' +
      '<radialGradient id="moonG" cx=".5" cy=".5" r=".5" fx=".7" fy=".3"><stop offset="0" stop-color="#fffaf0"/><stop offset=".55" stop-color="#e3dccb"/><stop offset="1" stop-color="#a9a597"/></radialGradient>';
    document.body.insertAdjacentHTML('beforeend', `<svg width="0" height="0" style="position:absolute" aria-hidden="true"><defs>${d}</defs></svg>`);
  })();

  const frame = (body, label, W, H, neb, seed) =>
    `<svg viewBox="0 0 ${W} ${H}" xmlns="http://www.w3.org/2000/svg" role="img" aria-label="${esc(label)}">${backdrop(W, H, neb, seed, Math.round(W * H / 3700))}${body}</svg>`;
  const head = (t, sub) => T(60, 60, t, {sz: 34, w: 600, ls: 7, fill: GOLDB, a: 'start'}) + T(60, 98, sub, {sz: 25, fill: CREAM, op: .92, a: 'start', c: 'ba', it: 1});
  const lines = (s, n) => {  // перенос по словам: не длиннее n знаков в строке
    const out = [];
    let cur = '';
    for (const w of String(s).split(' ')) {
      if (cur && (cur + ' ' + w).length > n) { out.push(cur); cur = w; } else cur = cur ? cur + ' ' + w : w;
    }
    if (cur) out.push(cur);
    return out;
  };
  const ymd = iso => iso.slice(0, 10).split('-').map(Number);
  const dayText = (iso, withYear) => { const [y, m, d] = ymd(iso); return `${d} ${MONTHS[m - 1]}` + (withYear ? ' ' + y : ''); };
  const addDays = (iso, n) => { const [y, m, d] = ymd(iso), t = new Date(y, m - 1, d + n); return `${t.getFullYear()}-${String(t.getMonth() + 1).padStart(2, '0')}-${String(t.getDate()).padStart(2, '0')}`; };
  const stampText = s => { const [d, t] = s.split(' '); return `${dayText(d)}, ${t}`; };  // 'ГГГГ-ММ-ДД ЧЧ:ММ' → '24 ноября, 19:53'
  const orbText = o => { const m = Math.round(o * 60); return Math.floor(m / 60) + '°' + String(m % 60).padStart(2, '0') + '′'; };
  const signed = n => (n > 0 ? '+' : n < 0 ? '−' : '') + Math.abs(n) + '%';

  // ---- Луна: диск с фазой (p — доля цикла 0…1; растёт при p < .5)
  function moonPath(cx, cy, r, p) {
    const waxing = p < .5, q = waxing ? p : 1 - p, k = Math.cos(q * TAU), rx = Math.abs(k) * r, sw = k > 0 ? 0 : 1;
    return {d: `M${cx},${cy - r}A${r},${r} 0 0 1 ${cx},${cy + r}A${f(rx)},${r} 0 0 ${sw} ${cx},${cy - r}Z`, flip: !waxing};
  }
  function moonSvg(cx, cy, r, p, o = {}) {
    const m = moonPath(cx, cy, r, p), id = 'tm' + (++cnt), Rn = rng(77);
    let tex = '';
    if (!o.plain) {
      for (let i = 0; i < 7; i++) tex += `<ellipse cx="${f(cx + (Rn() - .5) * r * 1.3)}" cy="${f(cy + (Rn() - .5) * r * 1.3)}" rx="${f(r * (.12 + Rn() * .2))}" ry="${f(r * (.1 + Rn() * .18))}" fill="#6f7385" fill-opacity="${f(.22 + Rn() * .18)}"/>`;
      for (let i = 0; i < 16; i++) {
        const x = cx + (Rn() - .5) * r * 1.5, y = cy + (Rn() - .5) * r * 1.5, rr = r * (.03 + Rn() * .07);
        tex += `<circle cx="${f(x)}" cy="${f(y)}" r="${f(rr)}" fill="none" stroke="#fff" stroke-opacity=".4" stroke-width="1.2"/><circle cx="${f(x + rr * .25)}" cy="${f(y + rr * .25)}" r="${f(rr * .85)}" fill="#8b8d97" fill-opacity=".25"/>`;
      }
    }
    return (o.plain ? '' : `<circle cx="${cx}" cy="${cy}" r="${r * 1.5}" fill="url(#sg)" opacity=".5"/>`) +
      `<circle cx="${cx}" cy="${cy}" r="${r}" fill="#0a0e20"/><circle cx="${cx}" cy="${cy}" r="${r}" fill="#2a3358" fill-opacity=".22"/>` +
      `<clipPath id="${id}"><path d="${m.d}"/></clipPath><g ${m.flip ? `transform="translate(${2 * cx},0) scale(-1,1)"` : ''}><g clip-path="url(#${id})"><circle cx="${cx}" cy="${cy}" r="${r}" fill="url(#moonG)"/>` +
      `<g filter="url(#blur2)">${tex}</g></g></g><circle cx="${cx}" cy="${cy}" r="${r}" fill="none" stroke="${CYAN}" stroke-opacity=".5" stroke-width="1.3"/>`;
  }

  // ---- 1. Луна и транзиты
  function todayBody(d, birth) {
    const mo = d.moon, tr = d.transits, W = 1800, H = 1090;
    let s = head((d.when.isToday === false ? 'ДЕНЬ · ' : 'СЕГОДНЯ · ') + dayText(d.when.date, true).toUpperCase(), `транзиты к натальной карте · фаза Луны · на ${d.when.time}`);
    // Луна
    const mx = 260, my = 380;
    s += moonSvg(mx, my, 140, mo.p);
    s += T(mx, my + 196, mo.phaseName.toUpperCase(), {c: 'sy', sz: 26, w: 700, ls: 3, fill: GOLDB}) +
         T(mx, my + 238, `освещено ${Math.round(mo.illum)}% · ${mo.lunarDay}-й лунный день`, {c: 'ba', it: 1, sz: 25, op: 1}) +
         T(mx, my + 282, `Луна в ${ZG[mo.sign]} ${SIGN_IN[mo.sign]}`, {c: 'sym', sz: 28, fill: CYAN});
    const nextFull = stampText(mo.nextFull), nextNew = stampText(mo.nextNew);
    s += T(mx, my + 330, `полнолуние — ${nextFull}`, {c: 'ba', it: 1, sz: 24, op: .92}) + T(mx, my + 364, `новолуние — ${nextNew}`, {c: 'ba', it: 1, sz: 24, op: .92});
    for (let i = 0; i < 8; i++) {  // восемь фаз цикла, сегодняшняя ярче
      const x = mx - 196 + i * 56, y = my + 436, cur = i === mo.phase;
      s += `<g opacity="${cur ? 1 : .6}">${moonSvg(x, y, 14, i / 8, {plain: 1})}</g>` + (cur ? `<circle cx="${x}" cy="${y}" r="21" fill="none" stroke="${GOLDB}" stroke-width="1.6"/>` : '');
    }
    // двойное колесо: натал внутри, транзиты снаружи
    const cx = 860, cy = 530, R = 310, r2 = 268, rt = 222, rn = 150, ASC = tr.asc ?? 0, ang = l => 180 + (l - ASC), pp = (r, l) => P(cx, cy, r, ang(l));
    s += `<circle cx="${cx}" cy="${cy}" r="${R + 14}" fill="rgba(3,5,16,.62)"/>`;
    for (let i = 0; i < 12; i++) s += `<path d="${ann(cx, cy, r2, R, ang(i * 30), ang(i * 30 + 30))}" fill="${ELT[i % 4]}" fill-opacity=".13"/>`;
    s += C(cx, cy, R, {w: 1.5, o: .9}) + C(cx, cy, R + 6, {w: .6, o: .4}) + C(cx, cy, r2, {w: 1, o: .8}) + C(cx, cy, rt + 30, {w: .7, o: .35, ex: 'stroke-dasharray="2 6"'}) +
         C(cx, cy, rn + 28, {w: .8, o: .4, fill: 'rgba(3,5,18,.4)'}) + C(cx, cy, rn - 30, {w: .7, o: .3, ex: 'stroke-dasharray="2 6"'});
    let dg = '';
    for (let g = 0; g < 360; g++) { const len = g % 10 === 0 ? 12 : g % 5 === 0 ? 8 : 4; dg += `M${pt(pp(r2, g))}L${pt(pp(r2 - len, g))}`; }
    s += `<path d="${dg}" stroke="${GOLD}" stroke-opacity=".55" stroke-width=".7" fill="none"/>`;
    for (let i = 0; i < 12; i++) {
      s += LA(pp(r2, i * 30), pp(R, i * 30), GOLD, 1, .5);
      const g = pp((R + r2) / 2, i * 30 + 15);
      s += T(g[0], g[1], ZG[i], {c: 'sym', sz: 28, fill: i % 4 === 2 ? CYAN : GOLDB});
    }
    if (tr.asc != null) {  // ось ASC слева
      const a = pp(rn - 30, ASC), b = pp(R + 26, ASC);
      s += LA(a, b, GOLDB, 1.6, .9) + T(cx - R - 58, cy - 16, 'ASC', {c: 'sy', sz: 25, w: 700, ls: 2, fill: GOLDB, nh: 1});
    }
    const trp = tr.planets, nat = tr.natal;
    const dT = spread(trp.map(t => t.lon), 12), dN = spread(nat.map(t => t.lon), 14);
    const trI = Object.fromEntries(trp.map((t, i) => [t.k, i])), natI = Object.fromEntries(nat.map((t, i) => [t.k, i]));
    tr.aspects.slice(0, 8).forEach(a => {  // линии транзит → натал
      const p = pp(rt - 16, dT[trI[a.tr]]), q = pp(rn + 14, dN[natI[a.nat]]);
      const st = a.type === 'conj' ? [GOLDB, 1.8, .95, ''] : ASPST[a.type];
      s += `<path d="M${pt(p)}L${pt(q)}" stroke="${st[0]}" stroke-width="9" stroke-opacity=".1"/>` + LA(p, q, st[0], st[1], st[2], st[3]);
    });
    trp.forEach((t, i) => {
      s += LA(pp(r2, t.lon), pp(r2 - 8, t.lon), CYAN, 1.4, .9);
      const q = pp(rt, dT[i]);
      s += sph(q[0], q[1], 18, t.k) + T(q[0], q[1] + .5, G(META[t.k][1]), {c: 'sym', sz: 26, fill: '#fff', nh: 1});
      if (t.retro) { const rq = pp(rt - 34, dT[i]); s += T(rq[0], rq[1], 'R', {c: 'sy', sz: 24, w: 700, fill: '#ff9a8a'}); }  // «R» — к центру от шарика: у соседних шариков глифы не задеваются
    });
    nat.forEach((p, i) => { const q = pp(rn, dN[i]); s += sph(q[0], q[1], 15, p.k) + T(q[0], q[1] + .5, G(META[p.k][1]), {c: 'sym', sz: 22, fill: '#fff', nh: 1}); });
    s += T(cx, cy - 15, 'НАТАЛ', {c: 'sy', sz: 24, w: 700, ls: 3, fill: GOLDB, nh: 1}) + T(cx, cy + 17, 'внутри', {c: 'ba', it: 1, sz: 24, op: .9, nh: 1});
    s += T(cx, cy + R + 56, 'ТРАНЗИТЫ — снаружи · НАТАЛ — внутри', {c: 'sy', sz: 24, w: 700, ls: 1, fill: CYAN, nh: 1});
    // аспекты дня
    s += T(1250, 160, 'АСПЕКТЫ ДНЯ', {a: 'start', c: 'sy', sz: 26, w: 700, ls: 4, fill: GOLDB}) + L(1250, 192, 1750, 192, GOLD, 1.2, .7);
    const top = tr.aspects.slice(0, 4);
    if (!top.length) {
      s += T(1250, 250, 'Точных аспектов к вашей карте нет —', {a: 'start', c: 'ba', it: 1, sz: 25, op: .95}) + T(1250, 288, 'спокойный фон дня.', {a: 'start', c: 'ba', it: 1, sz: 25, op: .95});
    }
    top.forEach((a, i) => {
      const y = 240 + i * 150, col = TONE_C[a.tone];
      s += T(1250, y, G(META[a.tr][1]) + ' ' + G(ASPSYM[a.type]) + ' ' + G(META[a.nat][1]) + (a.rough ? ' ≈' : ''), {a: 'start', c: 'sym', sz: 32, fill: col}) +
           T(1250, y + 42, `${META[a.tr][0]} ${ASPNAME[a.type].toLowerCase()} ${META[a.nat][0]}`, {a: 'start', sz: 27, w: 700, c: 'co'}) +
           lines(a.text, 35).slice(0, 2).map((ln, k) => T(1250, y + 78 + k * 34, ln, {a: 'start', sz: 24, c: 'ba', it: 1, op: .95})).join('');
      s += `<rect x="1600" y="${y - 6}" width="150" height="6" rx="3" fill="${col}" fill-opacity=".15"/><rect x="1600" y="${y - 6}" width="${f(150 * a.strength)}" height="6" rx="3" fill="${col}"/>` +
           T(1750, y + 20, Math.round(a.strength * 100) + '%', {a: 'end', sz: 26, c: 'co', w: 700, fill: col, nh: 1});
      s += L(1250, y + 134, 1750, y + 134, GOLD, .8, .3);
    });
    // совет дня
    s += T(1250, 880, 'СОВЕТ ДНЯ', {a: 'start', c: 'sy', sz: 26, w: 700, ls: 4, fill: CYAN, nh: 1});
    lines(d.advice.slice(0, 2).join(' '), 35).slice(0, 5).forEach((ln, i) => { s += T(1250, 924 + i * 35, ln, {a: 'start', c: 'ba', it: 1, sz: 25, op: .95}); });
    // зоны нажатия (карточки — web/explain.js): Луна и фазы, строки аспектов дня, совет, линии аспектов, затем планеты
    s += hc(mx, my, 150, 'moon') + hr(mx - 230, my + 168, 460, 224, 'moon');
    for (let i = 0; i < 8; i++) s += hc(mx - 196 + i * 56, my + 436, 24, 'mph:' + i);
    top.forEach((a, i) => { s += hr(1240, 240 + i * 150 - 34, 520, 140, `ta:${a.tr}:${a.nat}:${a.type}`); });
    s += hr(1240, 856, 520, 200, 'advice');
    tr.aspects.slice(0, 8).forEach(a => {
      s += hl(pp(rt - 16, dT[trI[a.tr]]), pp(rn + 14, dN[natI[a.nat]]), `ta:${a.tr}:${a.nat}:${a.type}`, 16);
    });
    nat.forEach((p, i) => { const q = pp(rn, dN[i]); s += hc(q[0], q[1], 19, 'pl:' + p.k); });
    trp.forEach((t, i) => { const q = pp(rt, dT[i]); s += hc(q[0], q[1], 22, 'tp:' + t.k); });
    return s;
  }

  // ---- 2. биоритмы
  const BIO_C = {phy: [RED, 'mar', 'red'], emo: [CYAN, 'cyan', 'cyan'], int: [GOLD, 'gold', 'gold']};
  function bioBody(b, other) {  // other — выбран не сегодняшний день: метка «ДЕНЬ» вместо «СЕГОДНЯ»
    const W = 1800, H = 990;
    let s = head('БИОРИТМЫ · 30 ДНЕЙ', `с ${dayText(b.start)} по ${dayText(addDays(b.start, 29), true)} · ${other ? 'выбран' : 'сегодня'} — ${dayText(b.today)} · прожито дней: ${b.lived}`);
    const x0 = 130, x1 = 1250, yc = 500, amp = 235, N = 29, X = i => x0 + (x1 - x0) * i / N, ti = b.index;
    s += `<rect x="${x0 - 22}" y="${yc - amp - 30}" width="${x1 - x0 + 44}" height="${2 * amp + 60}" fill="rgba(3,5,18,.5)" stroke="${GOLD}" stroke-opacity=".25"/>`;
    for (let i = 0; i <= N; i++) s += L(X(i), yc - amp - 20, X(i), yc + amp + 20, CYAN, .8, (i - ti) % 7 === 0 ? .2 : .06);
    [[-1, '−100'], [-.5, '−50'], [0, '0'], [.5, '+50'], [1, '+100']].forEach(([v, l]) => {
      const y = yc - v * amp;
      s += L(x0 - 22, y, x1 + 22, y, v === 0 ? GOLD : CYAN, v === 0 ? 1.3 : .8, v === 0 ? .7 : .2, v === 0 ? '' : 'stroke-dasharray="3 6"') + T(x0 - 34, y, l, {a: 'end', sz: 24, c: 'ba', op: .95, nh: 1});
    });
    const curves = [];  // линии ритмов — для зон нажатия
    b.rhythms.forEach(r => {
      const c = BIO_C[r.k][0];
      let d = '';
      for (let j = 0; j <= N * 10; j++) { const i = j / 10, v = Math.sin(TAU * (b.day0 + i) / r.period); d += (j ? 'L' : 'M') + pt([X(i), yc - v * amp]); }
      curves.push([r.k, d, r.period]);
      s += `<path d="${d}L${f(X(N))},${yc}L${f(X(0))},${yc}Z" fill="${c}" fill-opacity=".07"/><path d="${d}" fill="none" stroke="${c}" stroke-width="11" stroke-opacity=".14"/>` +
           `<path d="${d}" fill="none" stroke="${c}" stroke-width="3.2" stroke-linecap="round" stroke-linejoin="round"/>`;
      for (let k = Math.ceil(b.day0 * 2 / r.period); k <= (b.day0 + N) * 2 / r.period; k++) {  // переходы через ноль
        const i = k * r.period / 2 - b.day0;
        if (i >= 0 && i <= N) s += `<circle cx="${f(X(i))}" cy="${yc}" r="5" fill="#03040b" stroke="${c}" stroke-width="1.6"/>`;
      }
    });
    const tx = X(ti);  // сегодня
    s += `<rect x="${tx - 1.5}" y="${yc - amp - 30}" width="3" height="${2 * amp + 60}" fill="${GOLDB}" opacity=".18" filter="url(#blur6)"/>` + L(tx, yc - amp - 30, tx, yc + amp + 30, GOLDB, 1.5, .9) +
         spark(tx, yc - amp - 40, 12, GOLDB) + T(tx, yc - amp - 68, other ? 'ДЕНЬ' : 'СЕГОДНЯ', {c: 'sy', sz: 26, w: 700, ls: 3, fill: GOLDB});
    b.rhythms.forEach(r => {
      const y = yc - Math.sin(TAU * (b.day0 + ti) / r.period) * amp, c = BIO_C[r.k][0];
      s += `<circle cx="${f(tx)}" cy="${f(y)}" r="16" fill="url(#hal-${BIO_C[r.k][2]})"/><circle cx="${f(tx)}" cy="${f(y)}" r="6.5" fill="#fff" stroke="${c}" stroke-width="2.4"/>`;
    });
    for (let i = ((ti % 4) + 4) % 4; i <= N; i += 4) {  // даты: каждый четвёртый день, сегодняшний — золотом
      const iso = addDays(b.start, i), [, m, dd] = ymd(iso), cur = i === ti;
      s += T(X(i), yc + amp + 46, dd, {sz: 27, w: 700, fill: cur ? GOLDB : CREAM, op: 1, nh: 1});
      if (dd <= 4 || i === ((ti % 4) + 4) % 4) s += T(X(i), yc + amp + 82, MONTHS[m - 1], {c: 'sy', sz: 24, w: 600, ls: 0, fill: CYAN, nh: 1});
    }
    b.rhythms.forEach((r, i) => {  // справа — три карточки с сегодняшним значением
      const x = 1320, y = 150 + i * 275, w = 430, h = 268, c = BIO_C[r.k][0];
      s += `<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="6" fill="rgba(3,5,18,.55)" stroke="${GOLD}" stroke-opacity=".3"/>` + sph(x + 38, y + 42, 18, BIO_C[r.k][1]) +
           T(x + 76, y + 42, r.name.toUpperCase(), {a: 'start', c: 'sy', sz: 26, w: 700, ls: 2, fill: c, nh: 1}) + T(x + 24, y + 86, `период ${r.period} дн. · ${r.cycle.split(' из ')[0]}`, {a: 'start', c: 'ba', it: 1, sz: 24, op: .95, nh: 1}) +
           T(x + w - 24, y + 134, signed(r.today), {a: 'end', sz: 54, w: 700, fill: '#fff'}) +
           T(x + 24, y + 134, r.crit ? 'критический день' : r.up ? '↗ рост' : '↘ спад', {a: 'start', c: 'ba', it: 1, sz: 25, fill: c, nh: 1});
      lines(r.hint, 28).slice(0, 3).forEach((ln, k) => { s += T(x + 24, y + 190 + k * 34, ln, {a: 'start', c: 'ba', it: 1, sz: 24, op: .95, nh: 1}); });
    });
    s += T(x0 - 22, H - 48, '○ — переход через ноль: «критический» день', {a: 'start', c: 'ba', it: 1, sz: 25, op: .95});
    // зоны нажатия: карточки справа, линии ритмов, поверх линий — точки дней (карточка дня каждого ритма)
    b.rhythms.forEach((r, i) => { s += hr(1320, 150 + i * 275, 430, 268, 'bio:' + r.k); });
    curves.forEach(([k, d]) => { s += hpath(d, 'bio:' + k, 22); });
    curves.forEach(([k,, period]) => {
      for (let i = 0; i <= N; i++) s += hc(X(i), yc - Math.sin(TAU * (b.day0 + i) / period) * amp, 12, `bd:${k}:${i}`);
    });
    return s;
  }

  // ---- 3. Ба-Цзы
  const EL_C = ['#7fe0a8', '#ff8a6a', '#e6c680', '#e8eef8', '#6fb4ff'];
  function baziBody(z) {
    const W = 1800, H = 810;
    let s = head('БА-ЦЗЫ · ЧЕТЫРЕ СТОЛПА', 'Стволы (вверху) и ветви (внизу) · справа налево: год, месяц, день, час');
    z.pillars.forEach((p, i) => {
      const x = 60 + i * 278, y = 140, w = 250, h = 580, dayP = i === 1;
      if (!p) {  // час неизвестен
        s += `<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="8" fill="rgba(4,7,22,.4)" stroke="${GOLD}" stroke-width="1.2" stroke-opacity=".35" stroke-dasharray="4 8"/>` +
             T(x + w / 2, y + 36, 'ЧАС', {c: 'sy', sz: 26, w: 700, ls: 4, fill: GOLDB, op: .85}) + T(x + w / 2, y + 250, '—', {sz: 110, fill: CYAN, op: .3, nh: 1}) +
             T(x + w / 2, y + 340, 'время рождения', {c: 'ba', it: 1, sz: 25, op: .92}) + T(x + w / 2, y + 376, 'неизвестно', {c: 'ba', it: 1, sz: 25, op: .92});
        return;
      }
      const st = p.stem, br = p.branch, hl = dayP ? CYAN : GOLD;
      s += `<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="8" fill="rgba(4,7,22,.66)" stroke="${hl}" stroke-width="${dayP ? 1.8 : 1.3}" stroke-opacity="${dayP ? .95 : .55}"/>` +
           `<rect x="${x + 8}" y="${y + 8}" width="${w - 16}" height="${h - 16}" rx="5" fill="none" stroke="${hl}" stroke-opacity=".22"/>`;
      s += T(x + w / 2, y + 36, p.title, {c: 'sy', sz: 26, w: 700, ls: 4, fill: dayP ? CYAN : GOLDB}) + T(x + w / 2, y + 72, esc(p.sub), {c: 'ba', it: 1, sz: 25, op: .92});
      if (dayP) s += T(x + w / 2, y + 106, '✦ господин дня', {c: 'sy', sz: 24, w: 600, ls: 0, fill: CYAN, nh: 1});
      s += `<circle cx="${x + w / 2}" cy="${y + 204}" r="82" fill="${EL_C[st.el]}" opacity=".10" filter="url(#blur14)"/>` + T(x + w / 2, y + 206, st.ch, {c: 'cn', sz: 124, w: 700, fill: EL_C[st.el]});
      s += T(x + w / 2, y + 304, `${st.elName} · ${st.yang ? 'ян' : 'инь'}`, {sz: 28, w: 700, fill: EL_C[st.el]}) + T(x + w / 2, y + 340, st.name, {c: 'ba', it: 1, sz: 25, op: .92});
      s += L(x + 30, y + 368, x + w - 30, y + 368, GOLD, 1, .5) + spark(x + w / 2, y + 368, 7, GOLDB);
      s += `<circle cx="${x + w / 2}" cy="${y + 458}" r="82" fill="${EL_C[br.el]}" opacity=".10" filter="url(#blur14)"/>` + T(x + w / 2, y + 460, br.ch, {c: 'cn', sz: 124, w: 700, fill: EL_C[br.el]});
      s += T(x + w / 2, y + 548, `${br.animal} · ${br.elName}`, {sz: 28, w: 700, fill: EL_C[br.el]});
    });
    // баланс пяти стихий: звезда
    const cx = 1470, cy = 440, R = 215, cnt5 = z.counts;
    s += T(cx, 90, 'БАЛАНС ПЯТИ СТИХИЙ', {c: 'sy', sz: 26, w: 700, ls: 2, fill: GOLDB});
    s += C(cx, cy, R + 60, {w: .8, o: .35, ex: 'stroke-dasharray="1.5 8" stroke-linecap="round"'});
    const ps = [0, 1, 2, 3, 4].map(i => P(cx, cy, R, 90 - i * 72));
    s += `<polygon points="${ps.map(pt).join(' ')}" fill="rgba(230,198,128,.04)" stroke="${GOLD}" stroke-width="1.5" stroke-opacity=".8"/>`;
    [0, 2, 4, 1, 3].forEach((i, k, a) => { s += LA(ps[i], ps[a[(k + 1) % 5]], CYAN, 1, .5, 'stroke-dasharray="3 6"'); });
    for (let i = 0; i < 5; i++) {
      const m = ps[i], n = ps[(i + 1) % 5];
      s += chev((m[0] + n[0]) / 2, (m[1] + n[1]) / 2, Math.atan2(n[1] - m[1], n[0] - m[0]), 8, GOLDB, .95);
    }
    for (let i = 0; i < 5; i++) {
      const p = ps[i], r = 24 + cnt5[i] * 6, c = EL_C[i];
      s += `<circle cx="${f(p[0])}" cy="${f(p[1])}" r="${r * 2.2}" fill="${c}" opacity=".16" filter="url(#blur6)"/><circle cx="${f(p[0])}" cy="${f(p[1])}" r="${r}" fill="#050818" stroke="${c}" stroke-width="2"${cnt5[i] ? '' : ' stroke-dasharray="3 5"'}/>` +
           T(p[0], p[1] + 1, cnt5[i], {sz: r * 1.15, w: 700, fill: c, op: cnt5[i] ? 1 : .55});
      const lp = P(cx, cy, R + (i === 0 ? 66 : i === 1 || i === 4 ? 70 : 74), 90 - i * 72);
      s += T(lp[0], lp[1], z.names[i].toUpperCase(), {c: 'sy', sz: 24, w: 700, ls: 1, fill: c, nh: 1});
    }
    s += T(cx, cy - 4, z.master.ch, {c: 'cn', sz: 38, fill: EL_C[z.master.el]}) + T(cx, cy + 46, `${z.master.elName.toLowerCase()} — стихия дня`, {c: 'ba', it: 1, sz: 24, op: .95});
    s += T(cx, 772, 'линия — порождение · пунктир — подавление', {c: 'ba', it: 1, sz: 24, op: .9});
    // зоны нажатия: столп целиком, поверх — ствол (верх), ветвь (низ), «господин дня»; стихии звезды; центр
    z.pillars.forEach((p, i) => {
      if (!p) return;
      const x = 60 + i * 278, y = 140, w = 250;
      s += hr(x, y, w, 580, 'bz:' + i) + hr(x + 10, y + 116, w - 20, 246, 'bzs:' + i) + hr(x + 10, y + 380, w - 20, 190, 'bzb:' + i);
      if (i === 1) s += hr(x + 10, y + 92, w - 20, 30, 'bzm');
    });
    for (let i = 0; i < 5; i++) { const p = ps[i]; s += hc(p[0], p[1], 24 + cnt5[i] * 6 + 10, 'bze:' + i); }
    s += hc(cx, cy, 52, 'bzm');
    return s;
  }

  // ---- пояснения под схемами: что именно получилось у этого человека
  const EL_NAMES = ['Дерево', 'Огонь', 'Земля', 'Металл', 'Вода'];
  function todayFoundHtml(d) {
    const mo = d.moon, tr = d.transits;
    let h = '<h4>Луна сегодня</h4><ul>' +
      `<li><b>${esc(mo.phaseName)}</b>, освещено ${Math.round(mo.illum)}% · ${mo.lunarDay}-й лунный день · Луна в знаке «${SIGNS[mo.sign]}».<br><span class="how">${esc(mo.how)}</span></li>` +
      `<li>Ближайшие фазы (по часам этого компьютера): первая четверть — ${esc(stampText(mo.nextFirst))}, полнолуние — ${esc(stampText(mo.nextFull))}, последняя четверть — ${esc(stampText(mo.nextLast))}, новолуние — ${esc(stampText(mo.nextNew))}.</li></ul>`;
    h += '<h4>Транзиты к вашей карте</h4>';
    if (!tr.aspects.length) h += '<p>Точных аспектов планет к вашей карте сегодня нет — спокойный фон дня.</p>';
    else {
      h += '<ul class="asp tr">' + tr.aspects.map(a => {
        const cls = a.tone === 'conj' ? 'conj' : a.tone;
        return `<li class="${cls}" data-x="ta:${a.tr}:${a.nat}:${a.type}"><span class="sym">${G(META[a.tr][1])}</span><span class="sym a">${G(ASPSYM[a.type])}</span><span class="sym">${G(META[a.nat][1])}${a.rough ? ' ≈' : ''}</span>` +
          `<span class="t">${META[a.tr][0]} — ${META[a.nat][0]}</span><span class="o">${ASPNAME[a.type].toLowerCase()}, орбис ${orbText(a.orb)}, ${a.applying ? 'сходящийся' : 'расходящийся'}</span></li>`;
      }).join('') + '</ul>';
      h += '<ul>' + tr.aspects.slice(0, 5).map(a => `<li><b>${META[a.tr][0]} ${ASPNAME[a.type].toLowerCase()} ${META[a.nat][0]}</b> — ${esc(a.text)}. Затрагивает: ${esc(a.area)}.</li>`).join('') + '</ul>';
    }
    if (tr.planets[0].house) {
      h += '<p>Где планеты сегодня в ваших домах: ' + tr.planets.map(p => `${META[p.k][0]} — ${p.house}-й`).join(', ') + '.</p>';
    }
    h += `<p class="note">${esc(tr.how)}</p><h4>Разбор на сегодня</h4>` + d.advice.map(a => `<p>${esc(a)}</p>`).join('');
    d.notes.forEach(n => { h += `<p class="note">${esc(n)}</p>`; });
    return h;
  }

  function bioFoundHtml(d) {
    const b = d.bio;
    let h = `<h4>Ваши биоритмы сегодня</h4><p>С рождения прошло ${b.lived} дн. — от этого числа и считается каждая кривая.</p><ul>`;
    b.rhythms.forEach(r => {
      const nxt = r.nextCritical ? `Ближайший критический день — ${dayText(r.nextCritical)}.` : '';
      h += `<li><b>${r.name}: ${signed(r.today)}</b> — ${r.crit ? 'критический день' : r.up ? 'рост' : 'спад'}, ${r.cycle}. ${esc(r.hint)}. ${nxt}<br><span class="how">${esc(r.how)}</span></li>`;
    });
    h += '</ul>';
    if (b.critToday >= 2) h += '<p class="note">Сегодня совпали критические дни нескольких ритмов — по этой теории день лучше провести спокойно.</p>';
    return h;
  }

  function baziFoundHtml(d) {
    const z = d.bazi, ord = [3, 2, 1, 0];
    let h = '<h4>Ваши четыре столпа</h4><ul>';
    ord.forEach(i => {
      const p = z.pillars[i];
      h += p ? `<li><b>${p.title[0] + p.title.slice(1).toLowerCase()}: <span class="cn">${p.stem.ch}${p.branch.ch}</span> — ${p.stem.name} ${p.branch.animal}</b> (ствол — ${p.stem.elName.toLowerCase()} ${p.stem.yang ? 'ян' : 'инь'}, ветвь — ${p.branch.elName.toLowerCase()})<br><span class="how">${esc(p.how)}</span></li>`
        : '<li><b>Час</b> — не посчитан: нужно время рождения.</li>';
    });
    h += `</ul><h4>Господин дня</h4><p>Ваш столп дня — <span class="cn">${z.master.ch}</span> ${z.master.name}, ${z.master.elName.toLowerCase()} ${z.master.yang ? 'ян' : 'инь'}: ${esc(z.master.text)}.</p>`;
    h += `<h4>Пять стихий</h4><p>${z.names.map((n, i) => `${n} — ${z.counts[i]}`).join(', ')} (из ${z.total}). Сильнее всего: ${z.strong.join(', ').toLowerCase()}.`;
    h += z.lacking.length ? ` Не хватает: ${z.lacking.map(l => `<b>${l.name.toLowerCase()}</b> (${esc(l.hint)})`).join('; ')}.` : ' Все пять стихий присутствуют.';
    h += `</p><p class="note">${esc(z.how)}</p>`;
    z.notes.forEach(n => { h += `<p class="note">${esc(n)}</p>`; });
    return h;
  }

  return {
    today: (d, birth) => frame(todayBody(d, birth), 'Луна и транзиты', 1800, 1090, 1, 9),
    bio: d => frame(bioBody(d.bio, d.when && d.when.isToday === false), 'Биоритмы', 1800, 990, 2, 6),
    bazi: d => frame(baziBody(d.bazi), 'Ба-Цзы', 1800, 810, 3, 7),
    todayFoundHtml, bioFoundHtml, baziFoundHtml,
    ratio: {today: '1800 / 1090', bio: '1800 / 990', bazi: '1800 / 810'},
  };
})();
