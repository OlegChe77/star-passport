/* Схемы 1 «Натальная карта» и 2 «Таблица планет и домов». Рисуют SVG по результату /api/chart.
   Приёмы, палитра, шарики-планеты — из утверждённого превью docs/preview-schemes.html (natalBody, tableBody). */
const CHART = (() => {
  const {GOLD, GOLDB, CYAN, CREAM, RED, f, rng, spark, backdrop} = SKY;
  const rad = d => d * Math.PI / 180;
  const G = s => s + '︎';  // знак вариации: значок рисуется текстом, а не цветной картинкой-эмодзи
  const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({'&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'}[c]));

  const P = (cx, cy, r, deg) => [cx + r * Math.cos(rad(deg)), cy - r * Math.sin(rad(deg))];
  const pt = a => f(a[0]) + ',' + f(a[1]);
  const L = (x1, y1, x2, y2, c = GOLD, w = 1, o = 1, ex = '') =>
    `<line x1="${f(x1)}" y1="${f(y1)}" x2="${f(x2)}" y2="${f(y2)}" stroke="${c}" stroke-width="${w}" stroke-opacity="${o}" ${ex}/>`;
  const LA = (a, b, ...r) => L(a[0], a[1], b[0], b[1], ...r);
  const C = (cx, cy, r, o = {}) =>
    `<circle cx="${f(cx)}" cy="${f(cy)}" r="${f(r)}" fill="${o.fill || 'none'}" stroke="${o.s || GOLD}" stroke-width="${o.w || 1}" stroke-opacity="${o.o == null ? 1 : o.o}" ${o.ex || ''}/>`;
  const T = (x, y, s, o = {}) =>
    `<text x="${f(x)}" y="${f(y)}" class="${o.c || 'co'}${o.nh ? '' : ' h'}" font-size="${o.sz || 22}" fill="${o.fill || CREAM}"${o.op != null ? ` fill-opacity="${o.op}"` : ''} text-anchor="${o.a || 'middle'}"${o.w ? ` font-weight="${o.w}"` : ''}${o.ls ? ` letter-spacing="${o.ls}"` : ''}${o.it ? ' font-style="italic"' : ''} dominant-baseline="central">${s}</text>`;
  const ann = (cx, cy, r1, r2, a1, a2) => {  // кольцевой сектор
    const A = P(cx, cy, r2, a1), B = P(cx, cy, r2, a2), Cc = P(cx, cy, r1, a2), D = P(cx, cy, r1, a1);
    return `M${pt(A)}A${r2} ${r2} 0 0 0 ${pt(B)}L${pt(Cc)}A${r1} ${r1} 0 0 1 ${pt(D)}Z`;
  };
  const chev = (x, y, a, sz, c = GOLD, o = .9) => {
    const p = da => [x + Math.cos(a + da) * sz, y + Math.sin(a + da) * sz];
    return `<path d="M${pt(p(2.6))}L${f(x)},${f(y)}L${pt(p(-2.6))}" fill="none" stroke="${c}" stroke-opacity="${o}" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"/>`;
  };

  // ---- зоны нажатия: невидимые слои поверх схемы. data-x — ключ карточки-объяснения (explain.py), саму карточку рисует web/explain.js.
  // Ставятся последними в схеме (сверху) и не видны; в экспорт PNG/PDF и «Сохранить HTML» не попадают (EXPLAIN.strip).
  const hit = (tag, at, key, ex = '') => `<${tag} class="hit${ex}" data-x="${esc(key)}" ${at} fill="#ffd98a" fill-opacity="0" stroke="none"/>`;
  const hc = (x, y, r, key) => hit('circle', `cx="${f(x)}" cy="${f(y)}" r="${f(r)}"`, key);
  const hr = (x, y, w, h, key) => hit('rect', `x="${f(x)}" y="${f(y)}" width="${f(w)}" height="${f(h)}"`, key);
  const hp = (d, key) => hit('path', `d="${d}"`, key);
  const hline = (tag, at, key, w) => `<${tag} class="hit ln" data-x="${esc(key)}" ${at} fill="none" stroke="#ffd98a" stroke-opacity="0" stroke-width="${w}" stroke-linecap="round" pointer-events="stroke"/>`;
  const hl = (a, b, key, w = 16) => hline('line', `x1="${f(a[0])}" y1="${f(a[1])}" x2="${f(b[0])}" y2="${f(b[1])}"`, key, w);  // линия между двумя точками [x, y]
  const hpath = (d, key, w = 20) => hline('path', `d="${d}"`, key, w);  // кривая

  // ---- планеты: цвет шарика, имя, значок
  const COL = {sun: '#ffcf6a', moon: '#dfe8f4', mer: '#b9c4d2', ven: '#f2b3c6', mar: '#ff6a58', jup: '#e9b97a', sat: '#cfa86a', ura: '#7ee0e6', nep: '#6e9cff', plu: '#b78cff',
               gold: GOLD, cyan: CYAN, vio: '#9a6cff'};  // последние три — для схем чисел (web/numbers.js); их свечения (hal-*) уже есть в sky.js
  const HAS_HAL = ['gold', 'cyan', 'vio'];
  const META = {
    sun: ['Солнце', '☉'], moon: ['Луна', '☽'], mer: ['Меркурий', '☿'], ven: ['Венера', '♀'], mar: ['Марс', '♂'],
    jup: ['Юпитер', '♃'], sat: ['Сатурн', '♄'], ura: ['Уран', '♅'], nep: ['Нептун', '♆'], plu: ['Плутон', '♇'],
  };
  const SIGNS = ['Овен', 'Телец', 'Близнецы', 'Рак', 'Лев', 'Дева', 'Весы', 'Скорпион', 'Стрелец', 'Козерог', 'Водолей', 'Рыбы'];
  const ZG = ['♈', '♉', '♊', '♋', '♌', '♍', '♎', '♏', '♐', '♑', '♒', '♓'].map(G);
  const ELT = ['#ff9a5a', '#d8c48a', '#a0e2ec', '#8a96ff'];  // огонь, земля, воздух, вода
  const MONTHS = ['января', 'февраля', 'марта', 'апреля', 'мая', 'июня', 'июля', 'августа', 'сентября', 'октября', 'ноября', 'декабря'];

  function mixc(h, k) {
    const n = parseInt(h.slice(1), 16), r = n >> 16, g = n >> 8 & 255, b = n & 255, t = k > 0 ? 255 : 0, a = Math.abs(k);
    return `rgb(${Math.round(r + (t - r) * a)},${Math.round(g + (t - g) * a)},${Math.round(b + (t - b) * a)})`;
  }

  /** Свечения и шарики планет (id sph-sun, hal-sun…). Вызывается один раз при загрузке страницы. */
  function installDefs() {
    let d = '<radialGradient id="shade" cx=".5" cy=".5" r=".5" fx=".68" fy=".26"><stop offset="0" stop-color="#02030e" stop-opacity="0"/><stop offset=".5" stop-color="#02030e" stop-opacity=".12"/><stop offset=".85" stop-color="#02030e" stop-opacity=".62"/><stop offset="1" stop-color="#02030e" stop-opacity=".82"/></radialGradient>';
    for (const k in COL) {
      const c = COL[k];
      d += `<radialGradient id="sph-${k}" cx=".5" cy=".5" r=".5" fx=".68" fy=".26"><stop offset="0" stop-color="${mixc(c, .72)}"/><stop offset=".38" stop-color="${c}"/><stop offset=".85" stop-color="${mixc(c, -.72)}"/><stop offset="1" stop-color="${mixc(c, -.86)}"/></radialGradient>`;
      if (!HAS_HAL.includes(k)) d += `<radialGradient id="hal-${k}"><stop offset="0" stop-color="${c}" stop-opacity=".55"/><stop offset=".4" stop-color="${c}" stop-opacity=".15"/><stop offset="1" stop-color="${c}" stop-opacity="0"/></radialGradient>`;
    }
    d += '<filter id="blur2" x="-20%" y="-20%" width="140%" height="140%"><feGaussianBlur stdDeviation="2.2"/></filter>' +  // размытие полос на планетах
         '<radialGradient id="spk"><stop offset="0" stop-color="#fff" stop-opacity=".95"/><stop offset=".25" stop-color="#ffeccf" stop-opacity=".5"/><stop offset=".7" stop-color="#aac8ff" stop-opacity=".12"/><stop offset="1" stop-color="#aac8ff" stop-opacity="0"/></radialGradient>';  // лучи звезды
    document.body.insertAdjacentHTML('beforeend', `<svg width="0" height="0" style="position:absolute" aria-hidden="true"><defs>${d}</defs></svg>`);
  }

  const sph = (x, y, r, k) =>
    `<circle cx="${f(x)}" cy="${f(y)}" r="${f(r * 2.7)}" fill="url(#hal-${k})"/><circle cx="${f(x)}" cy="${f(y)}" r="${f(r)}" fill="url(#sph-${k})"/>` +
    `<circle cx="${f(x)}" cy="${f(y)}" r="${f(r)}" fill="none" stroke="${CYAN}" stroke-opacity=".38" stroke-width="1"/>`;

  // ---- астрономия для рисования
  const signOf = l => Math.floor((((l % 360) + 360) % 360) / 30);
  const dm = l => {  // 23°41′ внутри знака
    const d = ((l % 30) + 30) % 30 + 1e-6, g = Math.floor(d), m = Math.floor((d - g) * 60);
    return g + '°' + String(m).padStart(2, '0') + '′';
  };
  const dateRu = iso => { const [y, m, d] = iso.split('-').map(Number); return `${d} ${MONTHS[m - 1]} ${y}`; };

  function spread(ls, min) {  // раздвигает значки планет, которые стоят слишком близко
    const idx = ls.map((_, i) => i).sort((a, b) => ls[a] - ls[b]);
    const d = idx.map(i => ls[i]), n = d.length;
    for (let it = 0; it < 80; it++) {
      let mv = false;
      for (let a = 0; a < n; a++) {
        const b = (a + 1) % n;
        let gap = d[b] - d[a];
        if (b === 0) gap += 360;
        if (gap < min) { const e = (min - gap) / 2 + .01; d[a] -= e; d[b] += e; mv = true; }
      }
      if (!mv) break;
    }
    const out = [];
    idx.forEach((i, k) => out[i] = d[k]);
    return out;
  }

  const ASPST = {  // цвет, толщина, прозрачность, штрих; соединение (conj) линией не рисуется
    tri: [CYAN, 1.4, .85, ''], sext: [CYAN, 1.2, .65, 'stroke-dasharray="3 5"'],
    sq: [RED, 1.4, .8, ''], opp: [RED, 1.9, .9, ''],
  };
  const ASPNAME = {conj: 'Соединение', sext: 'Секстиль', sq: 'Квадрат', tri: 'Трин', opp: 'Оппозиция'};
  const ASPSYM = {conj: '☌', sext: '⚹', sq: '□', tri: '△', opp: '☍'};

  const planetsOf = ch => ch.planets.map(p => ({...p, n: META[p.k][0], g: G(META[p.k][1]), l: p.lon, r: p.retro}));
  const houseNote = ch => ch.houseSystem === 'placidus' ? 'дома: Плацидус' : ch.houseSystem === 'equal' ? 'дома: равные' : 'без домов: время неизвестно';
  const whenWheel = (birth, ch) => {  // подпись колеса: короче, чтобы не наезжать на метку MC (длинное место обрезаем)
    const head = `${dateRu(birth.date)} · ${ch.timeKnown ? birth.time : 'без времени'} · `, room = 38 - head.length;
    let place = [birth.place.name, birth.place.country].filter(Boolean).join(', ');
    if (place.length > room) place = birth.place.name || place;
    if (place.length > room) place = place.slice(0, Math.max(room - 1, 3)) + '…';
    return head + esc(place);
  };
  const when = (birth, ch) => `${dateRu(birth.date)} · ${ch.timeKnown ? birth.time : 'время неизвестно'} · ${esc([birth.place.name, birth.place.country].filter(Boolean).join(', '))}`;

  function title(birth) {  // имя крупно слева сверху; длинное — мельче
    const nm = (birth.name || 'Ваша карта').toUpperCase(), n = [...nm].length;
    const shown = n > 24 ? [...nm].slice(0, 23).join('') + '…' : nm;
    const sz = n <= 15 ? 34 : n <= 20 ? 28 : 24;
    return T(48, 46, esc(shown), {a: 'start', sz, w: 600, ls: n <= 15 ? 7 : 4, fill: GOLDB});
  }

  // ---- 1. натальная карта
  function natalBody(ch, birth) {
    const cx = 550, cy = 525, R1 = 430, R2 = 378, R3 = 364, RP = 326, RH = 284, RA = 246;
    const hasH = !!ch.cusps, ASC = hasH ? ch.asc : 0, MC = ch.mc;  // без времени колесо начинается с 0° Овна
    const ang = l => 180 + (l - ASC), pp = (r, l) => P(cx, cy, r, ang(l));
    const PL = planetsOf(ch);
    let s = `<circle cx="${cx}" cy="${cy}" r="${R1 + 16}" fill="rgba(3,5,16,.62)"/>`;
    for (let i = 0; i < 12; i++) s += `<path d="${ann(cx, cy, R2, R1, ang(i * 30), ang(i * 30 + 30))}" fill="${ELT[i % 4]}" fill-opacity=".13"/>`;
    s += C(cx, cy, RA, {fill: 'rgba(3,5,18,.5)', w: 1.3, o: .9}) + C(cx, cy, R1, {w: 1.6, o: .9}) + C(cx, cy, R1 + 7, {w: .7, o: .45}) +
         C(cx, cy, R2, {w: 1, o: .8}) + C(cx, cy, R3, {w: .8, o: .55}) + C(cx, cy, RH, {w: .8, o: .4});
    for (let i = 0; i < 12; i++) {
      s += LA(pp(R2, i * 30), pp(R1, i * 30), GOLD, 1, .55);
      const g = pp((R1 + R2) / 2, i * 30 + 15);
      s += T(g[0], g[1], ZG[i], {c: 'sym', sz: 36, fill: i % 4 === 2 ? CYAN : GOLDB, op: .95});
    }
    let d = '';  // шкала градусов
    for (let g = 0; g < 360; g++) { const len = g % 10 === 0 ? 14 : g % 5 === 0 ? 9 : 5; d += `M${pt(pp(R2, g))}L${pt(pp(R2 - len, g))}`; }
    s += `<path d="${d}" stroke="${GOLD}" stroke-opacity=".6" stroke-width=".8" fill="none"/>`;
    if (hasH) {
      ch.cusps.forEach((c, i) => { const ax = i % 3 === 0; s += LA(pp(R3, c), pp(RA, c), ax ? GOLD : CYAN, ax ? 1.7 : .9, ax ? .95 : .55); });
      for (let i = 0; i < 12; i++) {  // номер дома — в середине сектора
        const a = ch.cusps[i], b = ch.cusps[(i + 1) % 12], m = a + ((b - a + 360) % 360) / 2, q = pp((RH + RA) / 2, m);
        s += T(q[0], q[1], i + 1, {sz: 22, fill: GOLD, op: .9, it: 1, c: 'co', w: 500});
      }
    }
    // аспекты (линия между планетами; соединения без линии)
    const byK = Object.fromEntries(PL.map(p => [p.k, p]));
    ch.aspects.forEach(a => {
      const st = ASPST[a.type];
      if (st) s += LA(pp(RA - 2, byK[a.a].l), pp(RA - 2, byK[a.b].l), st[0], st[1], st[2], st[3]);
    });
    PL.forEach(p => { const q = pp(RA, p.l); s += `<circle cx="${f(q[0])}" cy="${f(q[1])}" r="3" fill="${GOLDB}"/>`; });
    s += C(cx, cy, 64, {w: .8, o: .35, ex: 'stroke-dasharray="1 6" stroke-linecap="round"'}) + spark(cx, cy, 16, GOLDB, .85);
    if (hasH) {  // оси ASC · DSC · MC · IC снаружи колеса
      const ax = [[ASC, 'ASC'], [ASC + 180, 'DSC'], [MC, 'MC'], [MC + 180, 'IC']];
      ax.forEach(([l, n], i) => {
        s += LA(pp(RA, l), pp(R1 + 34, l), GOLD, 1.9, 1);
        const a = ang(l), tip = pp(R1 + 36, l);
        s += chev(tip[0], tip[1], -rad(a), 9, GOLDB, 1);
        const q = pp(R1 + (i < 2 ? 44 : 48), l);
        const al = i === 0 ? 'end' : i === 1 ? 'start' : 'middle';
        const lx = i === 0 ? cx - R1 - 18 : i === 1 ? cx + R1 + 18 : q[0];
        s += T(lx, q[1] - 12, n, {c: 'sy', sz: 20, fill: GOLDB, w: 700, ls: 3, a: al}) +
             T(lx, q[1] + 10, dm(l) + ZG[signOf(l)], {c: 'sym', sz: 19, fill: CREAM, op: .9, a: al});
      });
    }
    // планеты: чёрточка на кольце градусов, линия к шарику (значки при тесноте раздвигаются)
    const dsp = spread(PL.map(p => p.l), 9.5);
    PL.forEach((p, i) => {
      s += LA(pp(R3, p.l), pp(R3 - 12, p.l), GOLDB, 1.6, .95) + LA(pp(R3 - 12, p.l), pp(RP + 17, dsp[i]), GOLD, .8, .55);
      const q = pp(RP, dsp[i]);
      s += sph(q[0], q[1], 17, p.k) + T(q[0], q[1] + .5, p.g, {c: 'sym', sz: 23, fill: '#fff', nh: 1});
      const lb = pp(RP - 33, dsp[i]);
      s += T(lb[0], lb[1], `${Math.floor(p.l % 30)}°` + (p.r ? '<tspan fill="#ff9a8a" font-size="14">R</tspan>' : ''), {sz: 16, fill: CREAM, op: .85, c: 'co', w: 600});
    });
    s += title(birth) + T(48, 80, whenWheel(birth, ch), {a: 'start', sz: 17, c: 'ba', it: 1, op: .8}) +
         T(1052, 46, 'НАТАЛЬНАЯ КАРТА', {a: 'end', sz: 16, c: 'sy', w: 600, ls: 5, fill: CYAN}) +
         T(1052, 72, houseNote(ch), {a: 'end', sz: 16, c: 'ba', it: 1, op: .7});
    [['Трин', 'tri'], ['Секстиль', 'sext'], ['Квадрат', 'sq'], ['Оппозиция', 'opp']].forEach(([n, k], i) => {
      const x = 70 + i * 190, st = ASPST[k];
      s += L(x, 1052, x + 44, 1052, st[0], st[1], st[2], st[3]) + T(x + 54, 1052, n, {a: 'start', sz: 20, c: 'co', w: 500, op: .9});
    });
    s += T(1040, 1052, 'R — ретроград', {a: 'end', sz: 18, c: 'ba', it: 1, op: .65});
    // зоны нажатия: дома → знаки → аспекты → оси → планеты (что выше, то перекрывает нижнее)
    if (hasH) for (let i = 0; i < 12; i++) {
      const a = ch.cusps[i], span = (ch.cusps[(i + 1) % 12] - a + 360) % 360;
      s += hp(ann(cx, cy, RA, R3, ang(a), ang(a + span)), 'hs:' + (i + 1));
    }
    for (let i = 0; i < 12; i++) s += hp(ann(cx, cy, R2, R1, ang(i * 30), ang(i * 30 + 30)), 'sg:' + i);
    ch.aspects.forEach(a => { if (ASPST[a.type]) s += hl(pp(RA - 2, byK[a.a].l), pp(RA - 2, byK[a.b].l), `asp:${a.a}:${a.b}:${a.type}`, 14); });
    if (hasH) [[ASC, 'asc'], [ASC + 180, 'dsc'], [MC, 'mc'], [MC + 180, 'ic']].forEach(([l, key], i) => {
      const q = pp(R1 + (i < 2 ? 44 : 48), l), lx = i === 0 ? cx - R1 - 18 : i === 1 ? cx + R1 + 18 : q[0];
      s += hl(pp(RA, l), pp(R1 + 34, l), 'ax:' + key, 18) + hr(i === 0 ? lx - 150 : i === 1 ? lx : lx - 75, q[1] - 28, 150, 56, 'ax:' + key);
    });
    PL.forEach((p, i) => { if (p.r) { const lb = pp(RP - 33, dsp[i]); s += hc(lb[0], lb[1], 16, 'retro'); } });
    if (PL.some(p => p.r)) s += hr(880, 1034, 165, 36, 'retro');  // «R — ретроград» в легенде
    PL.forEach((p, i) => { const q = pp(RP, dsp[i]); s += hc(q[0], q[1], 22, 'pl:' + p.k); });
    return s;
  }

  // ---- 2. таблица планет и домов
  function tableBody(ch, birth) {
    const PL = planetsOf(ch), hasH = !!ch.cusps;
    const sub = ch.houseSystem === 'placidus' ? 'Положение на эклиптике; дом — по системе Плацидуса'
      : ch.houseSystem === 'equal' ? 'Положение на эклиптике; дома равные (за полярным кругом)'
      : 'Положение на эклиптике; время рождения неизвестно — карта на полдень';
    let s = T(60, 60, esc((birth.name || 'ПЛАНЕТЫ И ДОМА').toUpperCase().slice(0, 28)), {a: 'start', sz: 34, w: 600, ls: 7, fill: GOLDB}) +
            T(60, 94, sub, {a: 'start', sz: 17, c: 'ba', it: 1, op: .8});
    const cols = [['ПЛАНЕТА', 90], ['ЗНАК', 450], ['ГРАДУС', 790], ['ДОМ', 905], ['ДВИЖ.', 1000]], hy = 150;
    cols.forEach(([t, x], i) => s += T(x, hy, t, {c: 'sy', sz: 15, w: 600, ls: 4, fill: CYAN, op: .85, a: i < 2 ? 'start' : 'middle', nh: 1}));
    s += L(60, hy + 22, 1040, hy + 22, GOLD, 1.2, .7);
    const rows = PL.map(p => ({k: p.k, g: p.g, n: p.n, l: p.l, r: p.r, h: p.house}));
    if (hasH) rows.push({k: null, g: '', n: 'Асцендент', l: ch.asc, asc: 'ASC', h: 1}, {k: null, g: '', n: 'Середина неба', l: ch.mc, asc: 'MC', h: 10});
    const rh = 37, y0 = hy + 48;
    rows.forEach((r, i) => {
      const y = y0 + i * rh;
      if (i % 2 === 0) s += `<rect x="60" y="${y - rh / 2 + 1}" width="980" height="${rh - 2}" fill="${CYAN}" fill-opacity=".045"/>`;
      if (r.k) s += sph(86, y, 13, r.k) + T(86, y + .5, r.g, {c: 'sym', sz: 17, fill: '#fff', nh: 1});
      else s += spark(86, y, 11, GOLDB, .95);
      s += T(116, y, r.n, {a: 'start', sz: 25, w: 600, c: 'co'});
      if (r.asc) s += T(372, y, r.asc, {a: 'start', sz: 15, c: 'sy', w: 600, ls: 3, fill: GOLD});
      const si = signOf(r.l);
      s += T(450, y, ZG[si], {a: 'start', c: 'sym', sz: 26, fill: si % 4 === 2 ? CYAN : GOLDB}) + T(492, y, SIGNS[si], {a: 'start', sz: 25, c: 'co', w: 500});
      s += T(840, y, dm(r.l), {a: 'end', sz: 25, c: 'co', w: 500, fill: GOLDB});
      s += T(905, y, r.h || '—', {sz: 26, c: 'co', w: 600, it: 1, fill: r.h ? GOLD : CREAM, op: r.h ? 1 : .4});
      s += r.r ? T(1000, y, G('℞'), {c: 'sym', sz: 25, fill: RED}) : T(1000, y, '→', {c: 'co', sz: 22, fill: CREAM, op: .35});
      s += L(60, y + rh / 2, 1040, y + rh / 2, GOLD, .6, .22);
    });
    const hy2 = y0 + rows.length * rh + 54;
    s += T(60, hy2, 'ДОМА · КУСПИДЫ', {a: 'start', sz: 26, w: 600, ls: 6, fill: GOLDB}) + L(60, hy2 + 26, 1040, hy2 + 26, GOLD, 1.2, .7);
    if (hasH) {
      for (let i = 0; i < 12; i++) {
        const col = i < 6 ? 0 : 1, row = i % 6, x0 = 60 + col * 510, y = hy2 + 60 + row * 37, c = ch.cusps[i];
        if (row % 2 === 0) s += `<rect x="${x0}" y="${y - 18}" width="470" height="35" fill="${CYAN}" fill-opacity=".045"/>`;
        s += T(x0 + 22, y, i + 1, {sz: 27, c: 'co', it: 1, w: 600, fill: GOLD}) + T(x0 + 82, y, ZG[signOf(c)], {c: 'sym', sz: 25, fill: GOLDB}) +
             T(x0 + 122, y, SIGNS[signOf(c)], {a: 'start', sz: 24, w: 500}) + T(x0 + 450, y, dm(c), {a: 'end', sz: 24, w: 500, fill: GOLDB});
        if (i === 0 || i === 9) s += T(x0 + 300, y, i === 0 ? 'ASC' : 'MC', {c: 'sy', sz: 14, w: 700, ls: 3, fill: CYAN, a: 'start'});
        s += L(x0, y + 18, x0 + 470, y + 18, GOLD, .6, .22);
      }
      if (ch.houseSystem === 'equal') s += T(60, 1040, 'Равные дома: широта места выше полярного круга, Плацидус там не строится.', {a: 'start', sz: 16, c: 'ba', it: 1, op: .7});
    } else {
      s += T(550, hy2 + 90, 'Время рождения неизвестно —', {sz: 26, c: 'ba', it: 1, op: .8}) +
           T(550, hy2 + 130, 'дома и оси (ASC, MC) не считаются.', {sz: 26, c: 'ba', it: 1, op: .8}) +
           T(550, hy2 + 190, 'Укажите время в форме, чтобы увидеть и куспиды.', {sz: 20, c: 'ba', it: 1, op: .55});
    }
    // зоны нажатия: строка целиком — планета (или ось), поверх неё — знак и дом; куспиды — дома
    rows.forEach((r, i) => {
      const y = y0 + i * rh, key = r.k ? 'pl:' + r.k : 'ax:' + r.asc.toLowerCase();
      s += hr(60, y - rh / 2 + 1, 980, rh - 2, key) + hr(440, y - rh / 2 + 1, 340, rh - 2, 'sg:' + signOf(r.l));
      if (r.h) s += hr(865, y - rh / 2 + 1, 80, rh - 2, 'hs:' + r.h);
      if (r.r) s += hr(965, y - rh / 2 + 1, 70, rh - 2, 'retro');
    });
    if (hasH) for (let i = 0; i < 12; i++) {
      const col = i < 6 ? 0 : 1, row = i % 6, x0 = 60 + col * 510, y = hy2 + 60 + row * 37;
      s += hr(x0, y - 18, 470, 35, 'hs:' + (i + 1)) + hr(x0 + 60, y - 18, 250, 35, 'sg:' + signOf(ch.cusps[i]));
    }
    return s;
  }

  const W = 1100, H = 1080;
  const wrap = (body, label, neb, seed) =>
    `<svg viewBox="0 0 ${W} ${H}" xmlns="http://www.w3.org/2000/svg" role="img" aria-label="${esc(label)}">${backdrop(W, H, neb, seed, 380)}${body}</svg>`;

  /** Список аспектов с орбисами — HTML под схемами. */
  function aspectsHtml(ch) {
    const orbText = o => { const m = Math.round(o * 60); return Math.floor(m / 60) + '°' + String(m % 60).padStart(2, '0') + '′'; };
    const order = {conj: 0, opp: 1, tri: 2, sq: 3, sext: 4};
    const list = [...ch.aspects].sort((a, b) => order[a.type] - order[b.type] || a.orb - b.orb);
    if (!list.length) return '<p>Ни одного аспекта в пределах допустимых отклонений.</p>';
    return '<ul class="asp">' + list.map(a => {
      const cls = a.type === 'tri' || a.type === 'sext' ? 'soft' : a.type === 'conj' ? 'conj' : 'hard';
      return `<li class="${cls}" data-x="${esc(`asp:${a.a}:${a.b}:${a.type}`)}"><span class="sym">${G(META[a.a][1])}</span><span class="sym a">${G(ASPSYM[a.type])}</span><span class="sym">${G(META[a.b][1])}</span>` +
             `<span class="t">${META[a.a][0]} — ${META[a.b][0]}</span><span class="o">${ASPNAME[a.type]}, орбис ${orbText(a.orb)}</span></li>`;
    }).join('') + '</ul>';
  }

  installDefs();
  return {
    natal: (ch, birth) => wrap(natalBody(ch, birth), 'Натальная карта', 0, 1),
    table: (ch, birth) => wrap(tableBody(ch, birth), 'Таблица планет и домов', 1, 2),
    aspectsHtml, esc, dateRu, META, SIGNS, signOf, dm,
    kit: {P, pt, L, LA, C, T, chev, sph, wrap, ann, spread, ELT, ZG, G, ASPST, ASPNAME, ASPSYM, MONTHS, hc, hr, hp, hl, hpath},  // кирпичики рисования для web/numbers.js, today.js, compat.js (hc… — зоны нажатия)
  };
})();
