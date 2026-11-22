/* Схемы 3 «Нумерология», 4 «Квадрат Пифагора», 5 «Матрица судьбы». Рисуют SVG по ответу /api/numbers (расчёт — numerology.py).
   Приёмы и палитра — из утверждённого превью docs/preview-schemes.html (numBody, pythBody, matrixBody); кирпичики — из chart.js. */
const NUMS = (() => {
  const {GOLD, GOLDB, CYAN, CREAM, f, rng, spark} = SKY;
  const {P, pt, L, LA, C, T, chev, sph, wrap, hc, hr} = CHART.kit;  // hc/hr — невидимые зоны нажатия (карточки: web/explain.js)
  const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({'&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'}[c]));
  const TAU = Math.PI * 2;
  const MASTER_C = '#c9b0ff';  // подпись мастер-числа
  let cnt = 0;

  const head = (t, sub) => T(60, 60, t, {sz: 34, w: 600, ls: 7, fill: GOLDB, a: 'start'}) + T(60, 94, sub, {sz: 17, fill: CREAM, op: .8, a: 'start', c: 'ba', it: 1});
  const ddmmyyyy = iso => iso.split('-').reverse().join('.');

  // ---- шарики-планеты с полосами, орбита, звезда с лучами (как в превью)
  const BANDS = ['#f0e0c2', '#deb270', '#b86e48', '#ecd2a4', '#a0748e', '#d09862', '#f4e8ce', '#96a0aa'];
  function planet(cx, cy, r, key, o = {}) {
    const id = 'np' + (++cnt), R = rng(o.seed || cnt * 31), n = o.n || 8;
    let b = '';
    const h = r * 2.8 / n;
    for (let i = 0; i < n; i++) b += `<rect x="${f(cx - r * 1.5)}" y="${f(cy - r * 1.4 + i * h)}" width="${f(r * 3)}" height="${f(h + 1)}" fill="${BANDS[i % BANDS.length]}" fill-opacity="${f(.3 + R() * .4)}"/>`;
    return `<circle cx="${f(cx)}" cy="${f(cy)}" r="${f(r * 1.9)}" fill="url(#hal-${key})" opacity=".8"/><circle cx="${f(cx)}" cy="${f(cy)}" r="${f(r)}" fill="url(#sph-${key})"/>` +
      `<clipPath id="${id}"><circle cx="${f(cx)}" cy="${f(cy)}" r="${f(r)}"/></clipPath><g clip-path="url(#${id})"><g filter="url(#blur2)" transform="rotate(${o.tilt ?? -9} ${f(cx)} ${f(cy)})" opacity=".75">${b}</g>` +
      `<circle cx="${f(cx)}" cy="${f(cy)}" r="${f(r)}" fill="url(#shade)"/></g><circle cx="${f(cx)}" cy="${f(cy)}" r="${f(r)}" fill="none" stroke="${CYAN}" stroke-opacity=".45" stroke-width="1.2"/>`;
  }
  function orbit(cx, cy, rx, ry, c = GOLD, o = .65, arrows = 4) {
    let s = `<ellipse cx="${cx}" cy="${cy}" rx="${rx}" ry="${ry}" fill="none" stroke="${c}" stroke-opacity="${o}" stroke-width="2.4" stroke-dasharray="1.5 9" stroke-linecap="round"/>`;
    for (let k = 0; k < arrows; k++) {
      const th = (k + .5) / arrows * TAU + .4, x = cx + rx * Math.cos(th), y = cy + ry * Math.sin(th), a = Math.atan2(ry * Math.cos(th), -rx * Math.sin(th));
      s += chev(x, y, a, 8, c, o);
    }
    return s;
  }
  function sparkleStar(x, y, s) {
    const d = (len, w) => `<path d="M${f(x - len)},${f(y)}L${f(x)},${f(y - w)}L${f(x + len)},${f(y)}L${f(x)},${f(y + w)}Z" fill="url(#spk)"/>`;
    return `<g><circle cx="${f(x)}" cy="${f(y)}" r="${f(s * 4)}" fill="url(#sg)" opacity=".55"/><circle cx="${f(x)}" cy="${f(y)}" r="${f(s * 1.6)}" fill="url(#sg)"/>` +
      `${d(s * 9, s * .16)}<g transform="rotate(90 ${f(x)} ${f(y)})">${d(s * 9, s * .16)}</g><g transform="rotate(45 ${f(x)} ${f(y)})">${d(s * 3.6, s * .1)}</g><g transform="rotate(-45 ${f(x)} ${f(y)})">${d(s * 3.6, s * .1)}</g>` +
      `<circle cx="${f(x)}" cy="${f(y)}" r="${f(s * .45)}" fill="#fff"/></g>`;
  }

  // ---- 3. нумерология
  function numBody(num, birth) {
    const dstr = ddmmyyyy(birth.date);
    let s = head('НУМЕРОЛОГИЯ', `Четыре главных числа · дата ${dstr} · ` + (birth.name ? 'имя ' + esc([...birth.name].slice(0, 40).join('')) : 'имя не указано'));
    const cx = 550, cy = 520;
    const items = [
      {x: 290, y: 330, k: 'sat', e: num.destiny, t: 'ЧИСЛО СУДЬБЫ', tilt: -6},
      {x: 810, y: 330, k: 'nep', e: num.soul, t: 'ЧИСЛО ДУШИ', tilt: 8},
      {x: 290, y: 700, k: 'ven', e: num.personality, t: 'ЧИСЛО ЛИЧНОСТИ', tilt: -12},
      {x: 810, y: 700, k: 'ura', e: num.year, t: 'ЛИЧНЫЙ ГОД · ' + num.yearOf, tilt: 5},
    ];
    s += orbit(cx, 515, 370, 255) + C(cx, 515, 150, {w: .8, o: .3, ex: 'stroke-dasharray="1 7" stroke-linecap="round"'}) + sparkleStar(cx, 515, 12);
    s += T(cx, 590, dstr.replace(/\./g, ' · '), {c: 'sy', sz: 16, w: 600, ls: 5, fill: CYAN, op: .85, nh: 1});
    items.forEach((it, i) => {
      const {x, y, e} = it;
      if (!e) {  // числа имени без имени не считаются
        s += C(x, y, 82, {w: 1.4, o: .5, ex: 'stroke-dasharray="3 8" stroke-linecap="round"'}) + T(x, y + 2, '—', {sz: 70, fill: CYAN, op: .4, nh: 1});
        s += T(x, y + 134, it.t, {c: 'sy', sz: 18, w: 700, ls: 4, fill: GOLDB, op: .6}) + T(x, y + 166, 'Нужно имя', {c: 'ba', it: 1, sz: 16, op: .8}) +
             T(x, y + 190, 'Введите его на вкладке «Карта»', {c: 'ba', it: 1, sz: 16, op: .6});
        return;
      }
      s += planet(x, y, 82, e.master ? 'vio' : it.k, {seed: i * 13 + 3, tilt: it.tilt});
      s += T(x, y + 2, e.v, {sz: 92, w: 700, fill: '#fff'});
      if (e.master) s += T(x, y - 108, 'МАСТЕР-ЧИСЛО', {c: 'sy', sz: 14, w: 700, ls: 4, fill: MASTER_C, nh: 1});
      s += T(x, y + 134, it.t, {c: 'sy', sz: 18, w: 700, ls: 4, fill: GOLDB}) + T(x, y + 166, e.kw, {c: 'ba', it: 1, sz: 16, op: .9}) + T(x, y + 190, e.hint, {c: 'ba', it: 1, sz: 16, op: .7});
    });
    // девятилетний цикл: личные годы подряд, текущий подсвечен
    const y = 990, cy0 = num.cycle[0].year, cy9 = num.cycle[8].year;
    s += T(60, y - 50, `ДЕВЯТИЛЕТНИЙ ЦИКЛ · ${cy0}–${cy9}`, {a: 'start', c: 'sy', sz: 15, w: 600, ls: 5, fill: CYAN, op: .85, nh: 1});
    s += L(110, y, 990, y, GOLD, 1, .4, 'stroke-dasharray="2 8" stroke-linecap="round"');
    num.cycle.forEach((c, i) => {
      const x = 110 + i * 110, cur = i === num.cur;
      if (cur) s += `<circle cx="${x}" cy="${y}" r="30" fill="url(#hal-gold)"/>`;
      s += `<circle cx="${x}" cy="${y}" r="${cur ? 13 : 7}" fill="${cur ? GOLDB : '#050818'}" stroke="${GOLD}" stroke-width="1.4"/>` +
        T(x, y + (cur ? 0 : 26), c.v, {sz: cur ? 18 : 20, w: 700, fill: cur ? '#2a1d05' : CREAM, op: cur ? 1 : .75, nh: cur ? 1 : 0}) +
        T(x, y + 48, c.year, {c: 'sy', sz: 13, w: cur ? 700 : 500, ls: 1, fill: cur ? GOLDB : CREAM, op: cur ? 1 : .55});
      s += hr(x - 50, y - 26, 100, 90, 'cyc:' + i);
    });
    const NK = ['destiny', 'soul', 'personality', 'year'];
    items.forEach((it, i) => { s += hr(it.x - 130, it.y - 108, 260, 310, 'num:' + NK[i]); });  // планета + подпись под ней
    return s;
  }

  /** «Ваши числа» под схемой 3: что значит каждое число и как оно получено. */
  function numFoundHtml(num) {
    const rows = [['Число судьбы', num.destiny], ['Число души', num.soul], ['Число личности', num.personality], ['Личный год ' + num.yearOf, num.year]];
    let h = '<h4>Ваши числа</h4><ul>';
    rows.forEach(([t, e]) => {
      h += e
        ? `<li><b>${t}: ${e.v}</b>${e.master ? ' <span class="mst">мастер-число</span>' : ''} — ${esc(e.kw)}. ${esc(e.hint)}<br><span class="how">${esc(e.how)}</span></li>`
        : `<li><b>${t}</b> — не посчитано: нужно имя (введите его на вкладке «Карта»).</li>`;
    });
    return h + '</ul>';
  }

  // ---- 4. квадрат Пифагора
  const CELL = {1: 'Характер', 2: 'Энергия', 3: 'Познание', 4: 'Здоровье', 5: 'Логика', 6: 'Труд', 7: 'Удача', 8: 'Долг', 9: 'Память'};
  function pythBody(p, birth) {
    const n = d => p.cells[d - 1];
    let s = head('КВАДРАТ ПИФАГОРА', ddmmyyyy(birth.date) + ' · рабочие числа и подсчёт цифр');
    p.work.forEach((v, i) => {
      const x = 640 + i * 110, y = 84;
      s += sph(x, y, 34, i % 2 ? 'cyan' : 'gold') + T(x, y, v, {sz: v > 99 ? 28 : 34, w: 700, fill: '#fff'}) + T(x, y + 52, `${i + 1}-е`, {c: 'sy', sz: 13, ls: 2, fill: CYAN, op: .85, nh: 1});
    });
    const x0 = 270, y0 = 250, cs = 190;
    s += `<rect x="${x0 - 14}" y="${y0 - 14}" width="${cs * 3 + 28}" height="${cs * 3 + 28}" fill="rgba(3,5,18,.55)" stroke="${GOLD}" stroke-opacity=".35"/>` +
         `<rect x="${x0}" y="${y0}" width="${cs * 3}" height="${cs * 3}" fill="none" stroke="${GOLD}" stroke-width="1.6"/>`;
    for (let i = 1; i < 3; i++) s += L(x0 + i * cs, y0, x0 + i * cs, y0 + 3 * cs, GOLD, 1.1, .7) + L(x0, y0 + i * cs, x0 + 3 * cs, y0 + i * cs, GOLD, 1.1, .7);
    s += L(x0, y0, x0 + 3 * cs, y0 + 3 * cs, CYAN, 1, .35, 'stroke-dasharray="3 7"') + L(x0 + 3 * cs, y0, x0, y0 + 3 * cs, CYAN, 1, .35, 'stroke-dasharray="3 7"');
    for (let i = 0; i <= 3; i++) for (let j = 0; j <= 3; j++) s += spark(x0 + i * cs, y0 + j * cs, i % 3 && j % 3 ? 8 : 6, GOLDB, .9);
    for (let r = 0; r < 3; r++) for (let c = 0; c < 3; c++) {  // столбец 1-2-3, 4-5-6, 7-8-9 — как в классической таблице
      const dgt = c * 3 + r + 1, k = n(dgt), cx = x0 + c * cs + cs / 2, cy = y0 + r * cs + cs / 2;
      s += T(x0 + c * cs + 16, y0 + r * cs + 22, dgt, {a: 'start', sz: 20, c: 'co', it: 1, w: 600, fill: GOLD, op: .9}) +
           T(x0 + (c + 1) * cs - 14, y0 + r * cs + 22, CELL[dgt].toUpperCase(), {a: 'end', sz: 12, c: 'sy', w: 600, ls: 1.5, fill: CYAN, op: .9, nh: 1});
      if (k) {
        const sz = k >= 5 ? 40 : k >= 4 ? 50 : k >= 2 ? 64 : 80;
        if (k >= 4) s += `<circle cx="${cx}" cy="${cy + 8}" r="70" fill="url(#hal-gold)" opacity=".5"/>`;
        s += T(cx, cy + 10, String(dgt).repeat(k), {sz, w: 600, fill: k >= 4 ? '#fff2cc' : GOLDB, ls: k >= 4 ? 2 : 3});
      } else s += T(cx, cy + 10, '·', {sz: 60, fill: CYAN, op: .35, nh: 1});
    }
    const cl = ['Самооценка', 'Быт', 'Талант'], rl = ['Цель', 'Семья', 'Стабильность'];
    p.cols.forEach((v, i) => { const x = x0 + i * cs + cs / 2; s += T(x, y0 + 3 * cs + 44, v, {sz: 34, w: 700, fill: GOLDB}) + T(x, y0 + 3 * cs + 78, cl[i].toUpperCase(), {c: 'sy', sz: 13, w: 600, ls: 3, fill: CYAN, nh: 1}); });
    p.rows.forEach((v, i) => { const y = y0 + i * cs + cs / 2; s += T(x0 + 3 * cs + 34, y - 8, v, {sz: 34, w: 700, fill: GOLDB, a: 'start'}) + T(x0 + 3 * cs + 34, y + 26, rl[i].toUpperCase(), {c: 'sy', sz: 13, w: 600, ls: 3, fill: CYAN, nh: 1, a: 'start'}); });
    s += T(x0 - 6, y0 - 40, p.temper, {sz: 30, w: 700, fill: GOLDB, a: 'end'}) + T(x0 - 6, y0 - 66, 'ТЕМПЕРАМЕНТ', {c: 'sy', sz: 13, w: 600, ls: 3, fill: CYAN, a: 'end', nh: 1});
    s += T(x0 + 3 * cs + 6, y0 - 40, p.spirit, {sz: 30, w: 700, fill: GOLDB, a: 'start'}) + T(x0 + 3 * cs + 6, y0 - 66, 'ДУХОВНОСТЬ', {c: 'sy', sz: 13, w: 600, ls: 3, fill: CYAN, a: 'start', nh: 1});
    // зоны нажатия: клетки, суммы линий, температура/духовность, рабочие числа
    for (let r = 0; r < 3; r++) for (let c = 0; c < 3; c++) s += hr(x0 + c * cs, y0 + r * cs, cs, cs, 'pyc:' + (c * 3 + r + 1));
    for (let i = 0; i < 3; i++) {
      s += hr(x0 + i * cs, y0 + 3 * cs + 8, cs, 84, 'pyl:col' + i) + hr(x0 + 3 * cs + 20, y0 + i * cs + cs / 2 - 46, 170, 84, 'pyl:row' + i);
    }
    s += hr(x0 - 190, y0 - 82, 190, 70, 'pyl:temp') + hr(x0 + 3 * cs, y0 - 82, 190, 70, 'pyl:spirit');
    p.work.forEach((v, i) => { s += hc(640 + i * 110, 84, 42, 'pyw:' + i); });
    s += T(550, 985, missingText(p), {c: 'ba', it: 1, sz: 17, op: .8});
    s += T(550, 1030, p.late ? 'Вариант расчёта: рождённые в 2000 году и позже — 3-е число = 1-е + 19' : 'Вариант расчёта: рождённые до 2000 года — 3-е число = 1-е − 2 × первая цифра дня', {c: 'ba', it: 1, sz: 15, op: .6});
    return s;
  }
  function missingText(p) {
    if (!p.missing.length) return 'Все цифры от 1 до 9 есть — ни одна клетка не пуста';
    const names = p.missing.map(d => CELL[d].toLowerCase());
    return `${p.missing.length === 1 ? 'Нет цифры' : 'Нет цифр'} ${p.missing.join(', ')} — ${p.missing.length === 1 ? 'зона роста' : 'зоны роста'}: ${names.join(', ')}`;
  }
  function pythFoundHtml(p) {
    return '<h4>Рабочие числа — как получены</h4><ul>' + p.how.map(t => `<li>${esc(t)}</li>`).join('') + `</ul><p class="note">${esc(p.variant)}</p>` +
      `<p>${esc(missingText(p))}. Нули в подсчёт не входят.</p>`;
  }

  // ---- 5. матрица судьбы
  const ANG = {А: 180, Д: 135, Б: 90, Е: 45, В: 0, Ж: -45, Г: -90, З: -135};
  const CORNER = new Set(['Д', 'Е', 'Ж', 'З']);
  function matrixBody(mx, birth) {
    const cx = 550, cy = 560, S = 300, nm = v => mx.names[v];
    const pos = (a, k) => [cx + Math.cos(a * Math.PI / 180) * S * k, cy - Math.sin(a * Math.PI / 180) * S * k];
    let s = head('МАТРИЦА СУДЬБЫ', ddmmyyyy(birth.date) + ' · день А · месяц Б · год В · сумма Г');
    s += `<rect x="${cx - S - 60}" y="${cy - S - 60}" width="${2 * S + 120}" height="${2 * S + 120}" fill="rgba(3,5,18,.45)" stroke="${GOLD}" stroke-opacity=".18"/>` +
         `<rect x="${cx - S}" y="${cy - S}" width="${2 * S}" height="${2 * S}" fill="none" stroke="${GOLD}" stroke-width="1.8"/>` +
         `<polygon points="${cx - S},${cy} ${cx},${cy - S} ${cx + S},${cy} ${cx},${cy + S}" fill="none" stroke="${GOLD}" stroke-width="1.8"/>`;
    mx.outer.forEach(o => { const p = pos(ANG[o.k], 1); s += L(cx, cy, p[0], p[1], CYAN, 1, .55, 'stroke-dasharray="2 5"'); });
    s += `<polygon points="${mx.mids.map(m => pt(pos(ANG[m.k], .5))).join(' ')}" fill="rgba(230,198,128,.04)" stroke="${GOLD}" stroke-opacity=".55" stroke-width="1.2"/>`;
    s += C(cx, cy, S * 1.52, {w: 1.4, o: .7, ex: 'stroke-dasharray="1.5 7" stroke-linecap="round"'});
    const med = (p, r, v, c = 'gold', sz) =>
      `<circle cx="${f(p[0])}" cy="${f(p[1])}" r="${r * 2.2}" fill="url(#hal-${c})" opacity=".7"/><circle cx="${f(p[0])}" cy="${f(p[1])}" r="${r}" fill="#050818" stroke="${GOLDB}" stroke-width="1.6"/>` +
      `<circle cx="${f(p[0])}" cy="${f(p[1])}" r="${r - 5}" fill="none" stroke="${GOLD}" stroke-opacity=".5"/>` + T(p[0], p[1] + 1, v, {sz: sz || r * 1.05, w: 700, fill: '#fff6df'});
    mx.inner.forEach(o => s += med(pos(ANG[o.k], .25), 19, o.v, 'cyan', 24));
    mx.mids.forEach(m => s += med(pos(ANG[m.k], .5), 26, m.v, CORNER.has(m.k) ? 'vio' : 'cyan', 32));
    s += med([cx, cy], 46, mx.center.v, 'gold', 52);
    mx.outer.forEach(o => {
      const a = ANG[o.k], p = pos(a, 1), cor = CORNER.has(o.k);
      s += med(p, 36, o.v, cor ? 'vio' : 'gold', 40);
      const mid = a === 180 || a === 0, top = a > 0 && a < 180;
      const lt = mid ? p[1] - 58 : top ? p[1] - 80 : p[1] + 80, nl = mid ? p[1] + 58 : top ? p[1] - 58 : p[1] + 58;
      s += T(p[0], lt, o.k, {c: 'sy', sz: 20, w: 700, fill: CYAN, ls: 2}) + T(p[0], nl, nm(o.v), {c: 'ba', it: 1, sz: 14, op: .85});
    });
    // небо, земля, предназначение
    [['sky', 'НЕБО', 120], ['earth', 'ЗЕМЛЯ', 430], ['purpose', 'ПРЕДНАЗНАЧЕНИЕ', 740]].forEach(([k, t, x]) => {
      s += med([x, 990], 24, mx.axes[k].v, 'gold', 26) + T(x + 38, 982, t, {a: 'start', c: 'sy', sz: 15, w: 700, ls: 3, fill: GOLDB, nh: 1}) + T(x + 38, 1004, nm(mx.axes[k].v), {a: 'start', c: 'ba', it: 1, sz: 14, op: .8});
    });
    s += T(550, 1046, 'Значения узлов — Старшие арканы 1–22', {c: 'ba', it: 1, sz: 15, op: .65});
    // зоны нажатия: мелкие узлы — снизу, крупные точки и центр — сверху
    mx.inner.forEach(o => { const p = pos(ANG[o.k], .25); s += hc(p[0], p[1], 24, 'mxi:' + o.k); });
    mx.mids.forEach(m => { const p = pos(ANG[m.k], .5); s += hc(p[0], p[1], 31, 'mxm:' + m.k); });
    ['sky', 'earth', 'purpose'].forEach((k, i) => { s += hr([120, 430, 740][i] - 30, 962, k === 'purpose' ? 290 : 250, 56, 'mxa:' + k); });
    mx.outer.forEach(o => {
      const a = ANG[o.k], p = pos(a, 1), mid = a === 180 || a === 0, top = a > 0 && a < 180;
      s += mid ? hr(p[0] - 60, p[1] - 76, 120, 152, 'mx:' + o.k) : hr(p[0] - 60, top ? p[1] - 96 : p[1] - 42, 120, 138, 'mx:' + o.k);  // точка и подписи при ней
    });
    s += hc(cx, cy, 52, 'mx:Ц');
    return s;
  }

  /** Под схемой 5: расшифровка арканов, которые встретились, и как получено каждое число. */
  function matrixFoundHtml(mx) {
    let h = '<h4>Ваши арканы</h4><ul>';
    Object.entries(mx.arcana).forEach(([v, a]) => { h += `<li><b>${v} · ${esc(a.name)}</b> <span class="where">(${esc(a.at.join(', '))})</span> — ${esc(a.text)}</li>`; });
    h += '</ul><h4>Как получено каждое число</h4><ul class="how-list">';
    mx.outer.concat([{k: 'Ц', ...mx.center}]).forEach(o => { h += `<li><b>${o.k} = ${o.v}</b> — ${esc(o.how)}<br><span class="how">${esc(o.role)}</span></li>`; });
    ['sky', 'earth', 'purpose'].forEach(k => { const a = mx.axes[k]; h += `<li><b>${{sky: 'Небо', earth: 'Земля', purpose: 'Предназначение'}[k]} = ${a.v}</b> — ${esc(a.how)}</li>`; });
    h += `</ul><p class="note">Узлы между точкой и центром: «точка + центр» (середина луча), а ближе к центру на сторонах А, Б, В, Г — ещё раз «+ центр». ${esc(mx.rule)}</p>`;
    return h;
  }

  return {
    numerology: (d, birth) => wrap(numBody(d.numerology, birth), 'Нумерология', 1, 5),
    pyth: (d, birth) => wrap(pythBody(d.pythagoras, birth), 'Квадрат Пифагора', 2, 3),
    matrix: (d, birth) => wrap(matrixBody(d.matrix, birth), 'Матрица судьбы', 3, 4),
    numFoundHtml: d => numFoundHtml(d.numerology), pythFoundHtml: d => pythFoundHtml(d.pythagoras), matrixFoundHtml: d => matrixFoundHtml(d.matrix),
  };
})();
