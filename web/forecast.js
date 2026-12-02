/* Вкладка «Прогноз»: схемы «Карта на день» (натал внутри, небо дня снаружи, связи дня), «Прогноз дня» (общий балл, пять сфер,
   часы, «хорошо для / лучше не») и «Неделя вперёд». Рисуют SVG по ответу /api/forecast (расчёт — forecast.py); кирпичики — из chart.js.
   Подписи — не мельче ~30 единиц при ширине 1800 (порог web/legible.js). */
const FORECAST = (() => {
  const {GOLD, GOLDB, CYAN, CREAM, RED, f, spark, backdrop} = SKY;
  const {P, pt, L, LA, C, T, sph, ann, spread, ELT, ZG, G, ASPST, ASPSYM, hc, hr, hl} = CHART.kit;
  const {META, SIGNS, dm} = CHART;
  const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({'&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'}[c]));
  const SIGN_IN = ['Овне', 'Тельце', 'Близнецах', 'Раке', 'Льве', 'Деве', 'Весах', 'Скорпионе', 'Стрельце', 'Козероге', 'Водолее', 'Рыбах'];
  const SHORT = ['ПН', 'ВТ', 'СР', 'ЧТ', 'ПТ', 'СБ', 'ВС'];
  const WD = ['понедельник', 'вторник', 'среда', 'четверг', 'пятница', 'суббота', 'воскресенье'];
  const MON3 = ['янв', 'фев', 'мар', 'апр', 'мая', 'июн', 'июл', 'авг', 'сен', 'окт', 'ноя', 'дек'];
  const VC = {good: CYAN, mid: GOLDB, bad: '#ff8a7a'};  // цвет оценки
  const NAT_NAME = {...Object.fromEntries(Object.entries(META).map(([k, v]) => [k, v[0]])), asc: 'Асцендент', mc: 'Середина неба'};
  const NAT_GLYPH = k => k === 'asc' ? 'ASC' : k === 'mc' ? 'MC' : G(META[k][1]);

  (function installDefs() {  // штриховка часов «Луны без курса»
    const d = `<pattern id="hatch" width="12" height="12" patternUnits="userSpaceOnUse" patternTransform="rotate(45)"><rect width="12" height="12" fill="rgba(255,138,122,.06)"/><line x1="0" y1="0" x2="0" y2="12" stroke="#ff8a7a" stroke-width="3" stroke-opacity=".55"/></pattern>`;
    document.body.insertAdjacentHTML('beforeend', `<svg width="0" height="0" style="position:absolute" aria-hidden="true"><defs>${d}</defs></svg>`);
  })();

  const frame = (body, label, W, H, neb, seed) =>
    `<svg viewBox="0 0 ${W} ${H}" xmlns="http://www.w3.org/2000/svg" role="img" aria-label="${esc(label)}">${backdrop(W, H, neb, seed, Math.round(W * H / 3700))}${body}</svg>`;
  const head = (t, sub) => T(60, 62, t, {sz: 36, w: 600, ls: 6, fill: GOLDB, a: 'start'}) + T(60, 104, sub, {sz: 30, fill: CREAM, op: .92, a: 'start', c: 'ba', it: 1});
  const lines = (s, n) => {
    const out = [];
    let cur = '';
    for (const w of String(s).split(' ')) {
      if (cur && (cur + ' ' + w).length > n) { out.push(cur); cur = w; } else cur = cur ? cur + ' ' + w : w;
    }
    if (cur) out.push(cur);
    return out;
  };
  const dayTitle = fc => `${fc.when.weekday}, ${fc.when.label}`;
  const linkKey = l => `fa:${l.tr}:${l.nat}:${l.type}`;
  const linkStyle = l => l.type === 'conj' ? [GOLDB, 2, .95, ''] : ASPST[l.type];
  const peakText = l => l.peak === 'утро' ? 'с утра' : l.peak === 'вечер' ? 'к вечеру' : l.peak ? 'около ' + l.peak : l.slow ? 'фон недель' : 'весь день';

  // ---- 1. карта на день: двойное колесо
  function dayBody(fc) {
    const ch = fc.chart, W = 1800;
    let s = head('КАРТА НА ДЕНЬ · ' + dayTitle(fc).toUpperCase(), `внутри — ваша карта рождения, снаружи — небо ${fc.when.isToday ? 'сейчас, в ' + fc.when.time : 'в 12:00'} · линии — связи дня`);
    const cx = 610, cy = 690, R = 500, r2 = 440, rt = 392, sep = 350, rH = 322, rn = 262, rIn = 226;
    const ASC = ch.asc ?? 0, ang = l => 180 + (l - ASC), pp = (r, l) => P(cx, cy, r, ang(l));
    s += `<circle cx="${cx}" cy="${cy}" r="${R + 16}" fill="rgba(3,5,16,.64)"/>`;
    for (let i = 0; i < 12; i++) s += `<path d="${ann(cx, cy, r2, R, ang(i * 30), ang(i * 30 + 30))}" fill="${ELT[i % 4]}" fill-opacity=".13"/>`;
    s += C(cx, cy, R, {w: 1.6, o: .9}) + C(cx, cy, R + 7, {w: .6, o: .4}) + C(cx, cy, r2, {w: 1, o: .8}) +
         C(cx, cy, sep, {w: 1.2, o: .7, fill: 'rgba(3,5,18,.45)'}) + C(cx, cy, rIn, {w: .8, o: .4, ex: 'stroke-dasharray="2 6"'});
    let dg = '';
    for (let g = 0; g < 360; g++) { const len = g % 10 === 0 ? 13 : g % 5 === 0 ? 8 : 4; dg += `M${pt(pp(r2, g))}L${pt(pp(r2 - len, g))}`; }
    s += `<path d="${dg}" stroke="${GOLD}" stroke-opacity=".55" stroke-width=".7" fill="none"/>`;
    for (let i = 0; i < 12; i++) {
      s += LA(pp(r2, i * 30), pp(R, i * 30), GOLD, 1, .5);
      const g = pp((R + r2) / 2, i * 30 + 15);
      s += T(g[0], g[1], ZG[i], {c: 'sym', sz: 34, fill: i % 4 === 2 ? CYAN : GOLDB});
    }
    // дома карты рождения (если известно время)
    const cusps = ch.cusps;
    if (cusps) {
      cusps.forEach((c, i) => {
        s += LA(pp(rIn, c), pp(sep, c), GOLD, i % 3 === 0 ? 1.3 : .8, i % 3 === 0 ? .6 : .35, i % 3 === 0 ? '' : 'stroke-dasharray="4 6"');
        const mid = c + (((cusps[(i + 1) % 12] - c) % 360) + 360) % 360 / 2, q = pp(rH, mid);
        s += T(q[0], q[1], i + 1, {sz: 30, w: 700, fill: CYAN, op: .9});
      });
      const a = pp(rIn, ASC), b = pp(R + 30, ASC), m1 = pp(rIn, ch.mc), m2 = pp(R + 30, ch.mc);
      s += LA(a, b, GOLDB, 2, .9) + LA(m1, m2, GOLDB, 1.5, .75);
      s += T(cx - R - 56, cy - 18, 'ASC', {c: 'sy', sz: 30, w: 700, ls: 1, fill: GOLDB});
      const mq = pp(R + 52, ch.mc);
      s += T(mq[0], mq[1], 'MC', {c: 'sy', sz: 30, w: 700, ls: 1, fill: GOLDB});
    }
    // планеты: натал внутри, небо дня снаружи
    const trp = ch.planets, nat = ch.natal;
    const dT = spread(trp.map(t => t.lon), 11), dN = spread(nat.map(t => t.lon), 13);
    const trI = Object.fromEntries(trp.map((t, i) => [t.k, i])), natI = Object.fromEntries(nat.map((t, i) => [t.k, i]));
    const natPos = k => k === 'asc' ? pp(rn, ch.asc) : k === 'mc' ? pp(rn, ch.mc) : pp(rn + 20, dN[natI[k]]);
    const links = fc.links.slice(0, 14);
    links.forEach(l => {
      const p = pp(rt - 24, dT[trI[l.tr]]), q = natPos(l.nat), st = linkStyle(l);
      s += `<path d="M${pt(p)}L${pt(q)}" stroke="${st[0]}" stroke-width="9" stroke-opacity=".1"/>` + LA(p, q, st[0], st[1], st[2] * (.55 + .45 * l.strength), st[3]);
    });
    nat.forEach((p, i) => {
      s += LA(pp(sep, p.lon), pp(sep - 10, p.lon), CREAM, 1.3, .8);
      const q = pp(rn, dN[i]);
      s += sph(q[0], q[1], 18, p.k) + T(q[0], q[1] + .5, G(META[p.k][1]), {c: 'sym', sz: 24, fill: '#fff', nh: 1});
    });
    trp.forEach((t, i) => {
      s += LA(pp(r2, t.lon), pp(r2 - 10, t.lon), CYAN, 1.6, .95);
      const q = pp(rt, dT[i]);
      s += sph(q[0], q[1], 21, t.k) + T(q[0], q[1] + .5, G(META[t.k][1]), {c: 'sym', sz: 28, fill: '#fff', nh: 1});
      if (t.retro) { const rq = pp(rt - 38, dT[i]); s += T(rq[0], rq[1], 'R', {c: 'sy', sz: 30, w: 700, fill: '#ff9a8a'}); }
    });
    s += T(cx, cy - 78, 'ВНУТРИ', {c: 'sy', sz: 30, w: 700, ls: 4, fill: GOLDB}) + T(cx, cy - 38, 'ваша карта', {c: 'ba', it: 1, sz: 30}) + spark(cx, cy, 10, GOLDB) +
         T(cx, cy + 50, 'СНАРУЖИ', {c: 'sy', sz: 30, w: 700, ls: 4, fill: CYAN}) + T(cx, cy + 90, 'небо дня', {c: 'ba', it: 1, sz: 30});
    // справа: небо дня таблицей
    const x0 = 1230, x1 = 1750;
    s += T(x0, 176, 'НЕБО ДНЯ', {a: 'start', c: 'sy', sz: 30, w: 700, ls: 4, fill: GOLDB}) + L(x0, 196, x1, 196, GOLD, 1.2, .7);
    trp.forEach((t, i) => {
      const y = 238 + i * 42;
      s += sph(x0 + 16, y - 9, 13, t.k) + T(x0 + 16, y - 8.5, G(META[t.k][1]), {c: 'sym', sz: 18, fill: '#fff', nh: 1}) +
           T(x0 + 44, y, META[t.k][0], {a: 'start', sz: 30, w: 600}) + T(x0 + 236, y, `${ZG[t.sign]} ${dm(t.lon)}`, {a: 'start', c: 'sym', sz: 30, fill: CYAN}) +
           (t.retro ? T(x0 + 410, y, 'R', {a: 'start', c: 'sy', sz: 30, w: 700, fill: '#ff9a8a'}) : '') +
           (t.house ? T(x1, y, `${t.house} дом`, {a: 'end', c: 'ba', it: 1, sz: 30, op: .95}) : '');
    });
    // справа: главные связи дня
    s += T(x0, 690, 'СВЯЗИ ДНЯ', {a: 'start', c: 'sy', sz: 30, w: 700, ls: 4, fill: GOLDB}) + L(x0, 710, x1, 710, GOLD, 1.2, .7);
    const top = fc.links.slice(0, 4);
    if (!top.length) s += T(x0, 760, 'Заметных связей с вашей', {a: 'start', c: 'ba', it: 1, sz: 30}) + T(x0, 800, 'картой в этот день нет.', {a: 'start', c: 'ba', it: 1, sz: 30});
    top.forEach((l, i) => {
      const y = 756 + i * 112, col = linkStyle(l)[0];
      s += T(x0, y, `${G(META[l.tr][1])} ${G(ASPSYM[l.type])} ${NAT_GLYPH(l.nat)}${l.rough ? ' ≈' : ''}`, {a: 'start', c: 'sym', sz: 32, fill: col}) +
           T(x1, y, peakText(l), {a: 'end', c: 'ba', it: 1, sz: 30, fill: col});
      lines(l.label, 33).slice(0, 2).forEach((ln, k) => { s += T(x0, y + 38 + k * 34, ln, {a: 'start', sz: 30, w: 600}); });
    });
    // легенда
    const ly = 1238;
    [[CYAN, 'поддерживает'], ['#ff8a7a', 'давит'], [GOLDB, 'усиливает']].forEach(([c, t], i) => {
      const x = 90 + i * 330;
      s += L(x, ly - 10, x + 60, ly - 10, c, 2.4, .95) + T(x + 76, ly, t, {a: 'start', c: 'ba', it: 1, sz: 30});
    });
    // зоны нажатия: знаки, дома, линии связей, строки справа; сверху — планеты
    for (let i = 0; i < 12; i++) { const g = pp((R + r2) / 2, i * 30 + 15); s += hc(g[0], g[1], 30, 'sg:' + i); }
    if (cusps) {
      cusps.forEach((c, i) => { const mid = c + (((cusps[(i + 1) % 12] - c) % 360) + 360) % 360 / 2, q = pp(rH, mid); s += hc(q[0], q[1], 22, 'hs:' + (i + 1)); });
      s += hr(cx - R - 100, cy - 50, 90, 50, 'ax:asc');
      const mq = pp(R + 52, ch.mc);
      s += hc(mq[0], mq[1], 30, 'ax:mc');
    }
    links.forEach(l => { s += hl(pp(rt - 24, dT[trI[l.tr]]), natPos(l.nat), linkKey(l), 16); });
    trp.forEach((t, i) => { s += hr(x0 - 6, 238 + i * 42 - 32, x1 - x0 + 12, 42, 'fp:' + t.k); });
    top.forEach((l, i) => { s += hr(x0 - 6, 756 + i * 112 - 34, x1 - x0 + 12, 108, linkKey(l)); });
    nat.forEach((p, i) => { const q = pp(rn, dN[i]); s += hc(q[0], q[1], 21, 'pl:' + p.k); });
    trp.forEach((t, i) => { const q = pp(rt, dT[i]); s += hc(q[0], q[1], 24, 'fp:' + t.k); });
    return s;
  }

  // ---- 2. прогноз дня: общий балл, сферы, часы, «хорошо для / лучше не»
  function scoreBody(fc) {
    const W = 1800;
    let s = head('ПРОГНОЗ ДНЯ · ' + dayTitle(fc).toUpperCase(), 'общая оценка · пять сфер · удачные часы · что делать и чего не делать');
    // общий балл
    const gx = 300, gy = 360, gr = 160, col = VC[fc.verdict], k = fc.score / 100;
    const arc = (a0, a1, r) => { const p = P(gx, gy, r, 90 - a0 * 360), q = P(gx, gy, r, 90 - a1 * 360); return `M${pt(p)}A${r} ${r} 0 ${a1 - a0 > .5 ? 1 : 0} 1 ${pt(q)}`; };
    s += `<circle cx="${gx}" cy="${gy}" r="${gr + 30}" fill="rgba(3,5,18,.55)"/>` + C(gx, gy, gr, {w: 18, o: .14, s: GOLD}) +
         `<path d="${arc(0, Math.max(.005, Math.min(.999, k)), gr)}" fill="none" stroke="${col}" stroke-width="18" stroke-linecap="round"/>` +
         `<path d="${arc(0, Math.max(.005, Math.min(.999, k)), gr)}" fill="none" stroke="${col}" stroke-width="40" stroke-opacity=".12"/>`;
    s += T(gx, gy + 6, fc.score, {sz: 128, w: 700, fill: '#fff'}) + T(gx, gy + 100, 'из 100', {c: 'ba', it: 1, sz: 30});
    s += T(gx, gy + gr + 64, fc.verdictName.toUpperCase(), {c: 'sy', sz: 34, w: 700, ls: 4, fill: col}) +
         T(gx, gy + gr + 114, '★'.repeat(fc.stars) + '☆'.repeat(5 - fc.stars), {c: 'sym', sz: 40, fill: GOLDB}) +
         T(gx, gy + gr + 164, `Луна в ${SIGN_IN[fc.moon.sign]} · ${fc.moon.phaseName.toLowerCase()}`, {c: 'ba', it: 1, sz: 30, fill: CYAN});
    // пять сфер
    const sx = 640, sw = 1110;
    fc.spheres.forEach((p, i) => {
      const y = 196 + i * 100, c = VC[p.verdict];
      s += T(sx, y, p.name.toUpperCase(), {a: 'start', c: 'sy', sz: 30, w: 700, ls: 2, fill: c}) +
           T(sx + sw - 90, y, p.verdictName, {a: 'end', c: 'ba', it: 1, sz: 30, fill: c}) + T(sx + sw, y + 2, p.score, {a: 'end', sz: 46, w: 700, fill: '#fff'});
      s += `<rect x="${sx}" y="${y + 22}" width="${sw}" height="16" rx="8" fill="rgba(255,255,255,.07)" stroke="${GOLD}" stroke-opacity=".25"/>` +
           `<rect x="${sx}" y="${y + 22}" width="${f(sw * p.score / 100)}" height="16" rx="8" fill="${c}" fill-opacity=".85"/>` +
           L(sx + sw / 2, y + 16, sx + sw / 2, y + 44, CREAM, 1.2, .5);
    });
    // часы дня
    const hx0 = 100, hx1 = 1750, hw = (hx1 - hx0) / 24, hy = 800, hh = 72;
    s += T(hx0, 766, 'ЧАСЫ ДНЯ', {a: 'start', c: 'sy', sz: 30, w: 700, ls: 4, fill: GOLDB});
    s += `<rect x="${hx1 - 640}" y="742" width="28" height="28" fill="${CYAN}" fill-opacity=".7"/>` + T(hx1 - 600, 766, 'удачно', {a: 'start', c: 'ba', it: 1, sz: 30}) +
         `<rect x="${hx1 - 450}" y="742" width="28" height="28" fill="#ff8a7a" fill-opacity=".7"/>` + T(hx1 - 410, 766, 'осторожно', {a: 'start', c: 'ba', it: 1, sz: 30}) +
         `<rect x="${hx1 - 228}" y="742" width="28" height="28" fill="url(#hatch)" stroke="#ff8a7a" stroke-opacity=".5"/>` + T(hx1, 766, 'без курса', {a: 'end', c: 'ba', it: 1, sz: 30});
    fc.hours.forEach(h => {
      const x = hx0 + h.h * hw, a = Math.min(1, Math.abs(h.score) / 1.2);
      const fill = h.tone === 'good' ? `fill="${CYAN}" fill-opacity="${f(.25 + .55 * a)}"` : h.tone === 'bad' ? `fill="#ff8a7a" fill-opacity="${f(.25 + .55 * a)}"` : 'fill="rgba(255,255,255,.06)"';
      s += `<rect x="${f(x + 1.5)}" y="${hy}" width="${f(hw - 3)}" height="${hh}" rx="4" ${fill}/>`;
    });
    fc.voc.forEach(v => { s += `<rect x="${f(hx0 + v.h0 * hw)}" y="${hy - 6}" width="${f(Math.max(4, (v.h1 - v.h0) * hw))}" height="${hh + 12}" fill="url(#hatch)" stroke="#ff8a7a" stroke-opacity=".5"/>`; });
    s += `<rect x="${hx0}" y="${hy}" width="${hx1 - hx0}" height="${hh}" rx="4" fill="none" stroke="${GOLD}" stroke-opacity=".4"/>`;
    for (let h = 0; h <= 24; h += 3) s += L(hx0 + h * hw, hy + hh, hx0 + h * hw, hy + hh + 10, GOLD, 1, .6) + T(hx0 + h * hw, hy + hh + 46, String(h).padStart(2, '0'), {sz: 30, w: 600, fill: CREAM});
    if (fc.when.isToday) {
      const [H, M] = fc.when.time.split(':').map(Number), x = hx0 + (H + M / 60) * hw;
      s += L(x, hy - 16, x, hy + hh + 6, GOLDB, 2.4, .95) + spark(x, hy - 20, 9, GOLDB);
    }
    const win = (arr, word, c, y) => arr.length ? T(hx0, y, `${word}: ${arr.map(w => `${w.from}–${w.to}`).join(', ')}`, {a: 'start', c: 'ba', it: 1, sz: 30, fill: c}) : '';
    s += fc.lucky.length ? win(fc.lucky, 'Удачные часы', CYAN, 965) : T(hx0, 965, 'Явно удачных часов нет — день ровный', {a: 'start', c: 'ba', it: 1, sz: 30});
    s += win(fc.carefulHours, 'Осторожнее', '#ff8a7a', 1007);
    // «хорошо для» и «лучше не»
    const cols = [[100, 'ХОРОШИЙ ДЕНЬ ДЛЯ…', CYAN, fc.texts.good.slice(0, 4), 'fgood'], [950, 'ЛУЧШЕ НЕ…', '#ff8a7a', fc.texts.bad.slice(0, 4), 'fbad']];
    let bottom = 1110;
    cols.forEach(([x, t, c, items]) => {
      s += T(x, 1085, t, {a: 'start', c: 'sy', sz: 30, w: 700, ls: 3, fill: c}) + L(x, 1103, x + 700, 1103, c, 1, .45);
      let y = 1145;
      items.forEach(it => {
        lines(it, 44).forEach((ln, k) => { s += (k ? '' : spark(x + 8, y - 10, 6, c)) + T(x + 28, y, ln, {a: 'start', c: 'ba', it: 1, sz: 30}); y += 38; });
        y += 6;
      });
      bottom = Math.max(bottom, y);
    });
    const H = bottom + 20;
    // зоны нажатия
    s += hc(gx, gy, gr + 30, 'fscore') + hr(gx - 260, gy + gr + 132, 520, 46, 'fmoon');
    fc.spheres.forEach((p, i) => { s += hr(sx - 10, 196 + i * 100 - 36, sw + 20, 90, 'fs:' + p.k); });
    fc.hours.forEach(h => { s += hr(hx0 + h.h * hw, hy, hw, hh, 'fh:' + h.h); });
    if (fc.voc.length) s += hr(hx1 - 236, 734, 236, 44, 'fv');
    cols.forEach(([x,,,, key]) => { s += hr(x - 10, 1052, 760, bottom - 1052, key); });
    return {s, H};
  }

  // ---- 3. неделя вперёд
  function weekBody(fc) {
    const W = 1800, H = 980, wk = fc.week, d0 = wk[0], d6 = wk[wk.length - 1];
    const span = d0.label.split(' ')[1] === d6.label.split(' ')[1] ? `${d0.label.split(' ')[0]}–${d6.label}` : `${d0.label} – ${d6.label}`;
    let s = head('НЕДЕЛЯ ВПЕРЁД · ' + span.toUpperCase(), 'общая оценка каждого дня, пять сфер и знак Луны');
    const x0 = 290, cw = 210, cxOf = i => x0 + cw / 2 + i * cw, yOf = sc => 420 - (sc - 50) * 2.4;
    s += `<rect x="${x0 + 4}" y="140" width="${cw - 8}" height="${H - 170}" rx="10" fill="rgba(230,198,128,.06)" stroke="${GOLDB}" stroke-opacity=".45"/>`;
    for (let i = 1; i < 7; i++) s += L(x0 + i * cw, 150, x0 + i * cw, H - 40, GOLD, .8, .18);
    // пороги
    [[60, CYAN, 'благоприятно'], [42, '#ff8a7a', 'осторожно']].forEach(([v, c, t]) => {
      const y = yOf(v);
      s += L(x0, y, x0 + 7 * cw, y, c, 1, .5, 'stroke-dasharray="4 7"') + T(60, y + 10, t, {a: 'start', c: 'ba', it: 1, sz: 30, fill: c});
    });
    // кривая недели
    s += `<path d="${wk.map((d, i) => (i ? 'L' : 'M') + pt([cxOf(i), yOf(d.score)])).join('')}" fill="none" stroke="${GOLDB}" stroke-width="2.4" stroke-opacity=".7"/>`;
    wk.forEach((d, i) => {
      const x = cxOf(i), [, m, dd] = d.date.split('-').map(Number), wd = WD.indexOf(d.weekday), c = VC[d.verdict], y = yOf(d.score);
      s += T(x, 190, SHORT[wd], {c: 'sy', sz: 32, w: 700, ls: 2, fill: i === 0 ? GOLDB : CREAM}) + T(x, 232, `${dd} ${MON3[m - 1]}`, {c: 'ba', it: 1, sz: 30});
      s += `<circle cx="${f(x)}" cy="${f(y)}" r="46" fill="#050818" stroke="${c}" stroke-width="3"/><circle cx="${f(x)}" cy="${f(y)}" r="60" fill="${c}" fill-opacity=".08"/>` +
           T(x, y + 2, d.score, {sz: 44, w: 700, fill: '#fff'});
      s += T(x, 620, d.verdictName, {c: 'ba', it: 1, sz: 30, fill: c});
      d.spheres.forEach((p, j) => {
        const yy = 680 + j * 48, bw = 150;
        s += `<rect x="${f(x - bw / 2)}" y="${yy - 7}" width="${bw}" height="14" rx="7" fill="rgba(255,255,255,.07)"/>` +
             `<rect x="${f(x - bw / 2)}" y="${yy - 7}" width="${f(bw * p.score / 100)}" height="14" rx="7" fill="${VC[p.verdict]}" fill-opacity=".85"/>`;
      });
      s += T(x, 942, ZG[d.moonSign], {c: 'sym', sz: 36, fill: CYAN});
    });
    ['Любовь', 'Работа', 'Деньги', 'Здоровье', 'Настроение'].forEach((n, j) => { s += T(60, 680 + j * 48 + 10, n, {a: 'start', c: 'ba', it: 1, sz: 30}); });
    s += T(60, 952, 'Луна в знаке', {a: 'start', c: 'ba', it: 1, sz: 30, fill: CYAN});
    wk.forEach((d, i) => { s += hr(x0 + i * cw, 140, cw, H - 170, 'fw:' + i); });
    return s;
  }

  // ---- пояснения под схемами
  const signed = l => (l.val > 0 ? 'помогает' : 'мешает');
  function dayFoundHtml(fc) {
    let h = `<h4>Связи дня с вашей картой — ${esc(dayTitle(fc))}</h4>`;
    if (!fc.links.length) h += '<p>Заметных связей планет с вашей картой в этот день нет — спокойный фон: день пройдёт в своём ритме.</p>';
    else {
      h += '<ul class="asp tr">' + fc.links.map(l => {
        const cls = l.type === 'conj' ? 'conj' : l.val > 0 ? 'soft' : 'hard';
        return `<li class="${cls}" data-x="${linkKey(l)}"><span class="sym">${G(META[l.tr][1])}</span><span class="sym a">${G(ASPSYM[l.type])}</span><span class="sym">${NAT_GLYPH(l.nat)}${l.rough ? ' ≈' : ''}</span>` +
          `<span class="t">${esc(l.label)}</span><span class="o">${peakText(l)}, сила ${Math.round(l.strength * 100)}%, ${signed(l)}</span></li>`;
      }).join('') + '</ul>';
      h += '<ul>' + fc.links.slice(0, 6).map(l => `<li><b>${esc(l.label)}</b> (${peakText(l)}) — ${esc(l.text)}.</li>`).join('') + '</ul>';
    }
    const inH = fc.chart.planets.filter(p => p.house);
    if (inH.length) h += '<p>Где планеты дня проходят по вашей карте: ' + inH.map(p => `${META[p.k][0]} — ${p.house}-й дом`).join(', ') + '.</p>';
    h += `<p class="note">${esc(fc.how)}</p>`;
    fc.notes.forEach(n => { h += `<p class="note">${esc(n)}</p>`; });
    return h;
  }

  function scoreFoundHtml(fc) {
    const t = fc.texts;
    let h = `<h4>${esc(dayTitle(fc))}: ${fc.score} из 100 — ${esc(fc.verdictName)}</h4><p class="lead">${esc(t.headline)}</p><p>${esc(t.moon)}</p>`;
    h += '<h4>Что вас ждёт</h4><ul>' + t.events.map(e => `<li>${esc(e)}</li>`).join('') + '</ul>';
    h += '<h4>По сферам</h4>' + t.spheres.map(x => {
      const p = fc.spheres.find(q => q.k === x.k);
      return `<p data-x="fs:${x.k}"><b>${esc(x.name)} — ${p.score}, ${esc(p.verdictName)}.</b> ${esc(x.text)}</p>`;
    }).join('');
    h += '<h4>Хороший день для…</h4><ul>' + t.good.map(x => `<li>${esc(x)}</li>`).join('') + '</ul>';
    h += '<h4>Лучше не…</h4><ul>' + t.bad.map(x => `<li>${esc(x)}</li>`).join('') + '</ul>';
    if (t.careful.length) h += `<h4>Будьте осторожнее</h4><p>Будьте осторожнее с ${esc(t.careful.length > 1 ? t.careful.slice(0, -1).join(', ') + ' и ' + t.careful[t.careful.length - 1] : t.careful[0])}.</p>`;
    h += `<h4>Часы дня</h4><p>${esc(t.hours)}</p>`;
    t.notes.forEach(n => { h += `<p>${esc(n)}</p>`; });
    if (t.background.length) h += '<h4>Фон последних недель</h4>' + t.background.map(b => `<p>${esc(b)}</p>`).join('');
    return h;
  }

  function weekFoundHtml(fc) {
    return '<h4>Неделя по дням</h4><ul>' + fc.week.map((d, i) => `<li data-x="fw:${i}"><b>${esc(d.weekday[0].toUpperCase() + d.weekday.slice(1))}, ${esc(d.label)} — ${d.score}, ${esc(d.verdictName)}.</b> ${esc(d.text)}</li>`).join('') + '</ul>';
  }

  return {
    day: fc => frame(dayBody(fc), 'Карта на день', 1800, 1280, 1, 13),
    score: fc => { const r = scoreBody(fc); return {svg: frame(r.s, 'Прогноз дня', 1800, r.H, 2, 17), ratio: `1800 / ${r.H}`}; },
    week: fc => frame(weekBody(fc), 'Неделя вперёд', 1800, 980, 3, 19),
    dayFoundHtml, scoreFoundHtml, weekFoundHtml, dayTitle,
    ratio: {day: '1800 / 1280', week: '1800 / 980'},
  };
})();
