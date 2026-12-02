/* Космос для страниц программы: туманности (feTurbulence), звёзды, рамки «звёздного атласа»,
   а пока нет расчётов — пустые рамки будущих схем с их контуром.
   Палитра и приёмы — из утверждённого превью docs/preview-schemes.html. Только внешний вид, без анимаций. */
const SKY = (() => {
  const GOLD = '#e6c680', GOLDB = '#ffe2a8', CYAN = '#a0e2ec', CREAM = '#f8f0e0', RED = '#ff7a6a', VOID = '#03040b';
  const TINTS = ['#fff6e8', '#d4e4ff', '#ffe2ba', '#c8f0f6', '#ffd4de'];
  const f = n => +(+n).toFixed(2);
  const rad = d => d * Math.PI / 180;
  function rng(seed) {
    let a = seed >>> 0;
    return () => {
      a = a + 0x6D2B79F5 | 0;
      let t = Math.imul(a ^ a >>> 15, 1 | a);
      t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t;
      return ((t ^ t >>> 14) >>> 0) / 4294967296;
    };
  }

  // ---- общие заготовки: туманности, свечения, затенение сфер
  const NEB = [
    {fq: '0.0026 0.0040', s: [11, 23, 5], c: [[.40, .20, .72], [.08, .59, .65], [.87, .27, .49]], k: [1.9, 2.0, 1.5], b: [.62, .78, .70]},
    {fq: '0.0030 0.0036', s: [31, 8, 40], c: [[.08, .59, .65], [.40, .20, .72], [.95, .71, .38]], k: [2.0, 1.8, 1.4], b: [.78, .62, .74]},
    {fq: '0.0022 0.0034', s: [3, 17, 29], c: [[.87, .27, .49], [.40, .20, .72], [.10, .55, .70]], k: [1.7, 2.0, 1.6], b: [.66, .70, .80]},
    {fq: '0.0034 0.0026', s: [9, 44, 14], c: [[.25, .35, .85], [.55, .25, .80], [.08, .59, .65]], k: [1.9, 1.9, 1.5], b: [.64, .70, .76]}];
  const HALO = {gold: GOLD, cyan: CYAN, red: RED, vio: '#9a6cff'};

  function defs() {
    let d = '';
    NEB.forEach((v, i) => {
      d += `<filter id="neb${i}" x="0" y="0" width="100%" height="100%" color-interpolation-filters="sRGB">`;
      v.c.forEach((c, j) => {
        const row = [0, 0, 0];
        row[j] = v.k[j];
        d += `<feTurbulence type="fractalNoise" baseFrequency="${v.fq}" numOctaves="4" seed="${v.s[j]}" result="n${j}"/>` +
             `<feColorMatrix in="n${j}" type="matrix" result="c${j}" values="0 0 0 0 ${c[0]} 0 0 0 0 ${c[1]} 0 0 0 0 ${c[2]} ${row.join(' ')} ${-v.b[j]}"/>`;
      });
      d += '<feMerge><feMergeNode in="c0"/><feMergeNode in="c1"/><feMergeNode in="c2"/></feMerge></filter>';
    });
    d += '<linearGradient id="riverG" x1="0" y1="1" x2="1" y2="0"><stop offset="0" stop-color="#2a2a2a"/><stop offset=".5" stop-color="#fff"/><stop offset="1" stop-color="#2a2a2a"/></linearGradient>' +
         '<mask id="river" maskContentUnits="objectBoundingBox"><rect width="1" height="1" fill="url(#riverG)"/></mask>';
    d += '<radialGradient id="vig" cx=".5" cy=".5" r=".75"><stop offset=".5" stop-color="#02030a" stop-opacity="0"/><stop offset="1" stop-color="#02030a" stop-opacity=".82"/></radialGradient>';
    d += '<radialGradient id="sg"><stop offset="0" stop-color="#fff" stop-opacity="1"/><stop offset=".07" stop-color="#fff" stop-opacity=".85"/><stop offset=".25" stop-color="#fff0d8" stop-opacity=".26"/><stop offset=".5" stop-color="#bcd4ff" stop-opacity=".07"/><stop offset="1" stop-color="#bcd4ff" stop-opacity="0"/></radialGradient>';
    for (const k in HALO) {
      d += `<radialGradient id="hal-${k}"><stop offset="0" stop-color="${HALO[k]}" stop-opacity=".5"/><stop offset=".4" stop-color="${HALO[k]}" stop-opacity=".14"/><stop offset="1" stop-color="${HALO[k]}" stop-opacity="0"/></radialGradient>`;
    }
    return '<defs>' + d + '</defs>';
  }

  // ---- мелочи для рисования
  const P = (cx, cy, r, deg) => [cx + r * Math.cos(rad(deg)), cy - r * Math.sin(rad(deg))];
  const pts = a => a.map(p => f(p[0]) + ',' + f(p[1])).join(' ');
  const ln = (x1, y1, x2, y2, c = GOLD, w = 1, o = .5, ex = '') =>
    `<line x1="${f(x1)}" y1="${f(y1)}" x2="${f(x2)}" y2="${f(y2)}" stroke="${c}" stroke-width="${w}" stroke-opacity="${o}" ${ex}/>`;
  const lp = (a, b, ...r) => ln(a[0], a[1], b[0], b[1], ...r);
  const ci = (cx, cy, r, c = GOLD, w = 1, o = .5, ex = '') =>
    `<circle cx="${f(cx)}" cy="${f(cy)}" r="${f(r)}" fill="none" stroke="${c}" stroke-width="${w}" stroke-opacity="${o}" ${ex}/>`;
  const glow = (cx, cy, r, k = 'gold', o = .8) => `<circle cx="${f(cx)}" cy="${f(cy)}" r="${f(r)}" fill="url(#hal-${k})" opacity="${o}"/>`;
  const bar = (x, y, w, h = 9, c = GOLD, o = .13) => `<rect x="${f(x)}" y="${f(y)}" width="${f(w)}" height="${h}" rx="${h / 2}" fill="${c}" fill-opacity="${o}"/>`;
  const DASH = 'stroke-dasharray="2 7" stroke-linecap="round"';
  const DOTS = 'stroke-dasharray="1.5 8" stroke-linecap="round"';
  const spark = (x, y, r, c = GOLDB, o = 1) =>
    `<path d="M${f(x)},${f(y - r)}L${f(x + r * .16)},${f(y - r * .16)}L${f(x + r)},${f(y)}L${f(x + r * .16)},${f(y + r * .16)}L${f(x)},${f(y + r)}L${f(x - r * .16)},${f(y + r * .16)}L${f(x - r)},${f(y)}L${f(x - r * .16)},${f(y - r * .16)}Z" fill="${c}" fill-opacity="${o}"/>`;
  const text = (x, y, s, o = {}) =>
    `<text x="${f(x)}" y="${f(y)}" font-family="${o.ff || 'Cormorant Garamond, Georgia, serif'}" font-size="${o.sz || 30}" font-weight="${o.w || 600}" letter-spacing="${o.ls || 6}" fill="${o.fill || GOLDB}" fill-opacity="${o.op == null ? 1 : o.op}" text-anchor="${o.a || 'start'}" dominant-baseline="central">${s}</text>`;

  // ---- фон: туманность, звёзды, виньетка и двойная золотая рамка
  function backdrop(w, h, v, seed, n, framed = true) {
    const R = rng(seed * 7919 + 13);
    let s = `<rect width="${w}" height="${h}" fill="${VOID}"/><rect width="${w}" height="${h}" filter="url(#neb${v % NEB.length})" mask="url(#river)" opacity=".8"/>`;
    for (let i = 0; i < n; i++) {
      const x = R() * w, y = R() * h, m = Math.pow(R(), 3), c = TINTS[(R() * 5) | 0];
      s += `<circle cx="${f(x)}" cy="${f(y)}" r="${f(.45 + m * 1.15)}" fill="${c}" fill-opacity="${f(.22 + m * .7)}"/>`;
    }
    for (let i = 0; i < Math.round(n / 40); i++) {
      const x = R() * w, y = R() * h;
      s += `<circle cx="${f(x)}" cy="${f(y)}" r="${f(7 + R() * 7)}" fill="url(#sg)" opacity=".75"/><circle cx="${f(x)}" cy="${f(y)}" r="1.3" fill="#fff"/>`;
    }
    s += `<rect width="${w}" height="${h}" fill="url(#vig)"/>`;
    if (framed) {
      s += `<rect x="12" y="12" width="${w - 24}" height="${h - 24}" fill="none" stroke="${GOLD}" stroke-opacity=".3"/>` +
           `<rect x="18" y="18" width="${w - 36}" height="${h - 36}" fill="none" stroke="${GOLD}" stroke-opacity=".13"/>`;
      [[12, 12], [w - 12, 12], [12, h - 12], [w - 12, h - 12]].forEach(([x, y]) => s += spark(x, y, 9, GOLDB, .9));
    }
    return s;
  }

  // ---- контуры будущих схем (бледные: схема ещё не посчитана). Поле 1000×720.
  const SHAPES = {
    wheel() {  // натальное колесо
      const cx = 500, cy = 372, R = 272;
      let s = glow(cx, cy, R * 1.25, 'vio', .35) + ci(cx, cy, R, GOLD, 1.4, .55) + ci(cx, cy, R * .86, GOLD, 1, .42) +
              ci(cx, cy, R * .82, GOLD, .8, .28) + ci(cx, cy, R * .52, CYAN, 1, .3, DASH) + ci(cx, cy, R * .44, GOLD, .8, .25);
      for (let i = 0; i < 12; i++) {
        const a = i * 30 + 8;
        s += lp(P(cx, cy, R * .86, a), P(cx, cy, R, a), GOLD, 1, .45);
        s += lp(P(cx, cy, R * .82, a + 19), P(cx, cy, R * .44, a + 19), CYAN, .8, .22, DASH);
        const g = P(cx, cy, R * .93, a + 15);
        s += spark(g[0], g[1], 5, GOLDB, .4);
      }
      s += ln(cx - R - 44, cy, cx + R + 44, cy, GOLD, 1.6, .5) + ln(cx, cy - R - 44, cx, cy + R + 44, GOLD, 1.1, .35);
      s += `<polygon points="${pts([40, 160, 280].map(a => P(cx, cy, R * .44, a)))}" fill="none" stroke="${CYAN}" stroke-opacity=".3"/>`;
      s += lp(P(cx, cy, R * .44, 100), P(cx, cy, R * .44, 280), RED, 1.2, .3);
      [20, 75, 130, 200, 245, 320].forEach((a, i) => { const p = P(cx, cy, R * .66, a); s += glow(p[0], p[1], 22, i % 2 ? 'cyan' : 'gold', .6) + ci(p[0], p[1], 9, CYAN, 1, .4); });
      return s + spark(cx, cy, 12, GOLDB, .6);
    },
    table() {  // таблица планет и домов
      let s = '';
      const x0 = 70, x1 = 930, y0 = 120;
      s += ln(x0, y0, x1, y0, GOLD, 1.2, .5);
      for (let i = 0; i < 9; i++) {
        const y = y0 + 22 + i * 42;
        if (i % 2 === 0) s += `<rect x="${x0}" y="${y - 20}" width="${x1 - x0}" height="40" fill="${CYAN}" fill-opacity=".035"/>`;
        s += glow(x0 + 24, y, 22, i % 2 ? 'cyan' : 'gold', .45) + ci(x0 + 24, y, 11, CYAN, 1, .35);
        s += bar(x0 + 60, y - 4, 120 + (i * 37) % 60) + bar(x0 + 320, y - 4, 150 + (i * 53) % 70) + bar(x0 + 620, y - 4, 80, 9, GOLDB, .16) + bar(x0 + 760, y - 4, 26, 9, CYAN, .16);
        s += ln(x0, y + 21, x1, y + 21, GOLD, .6, .16);
      }
      const y2 = 540;
      s += ln(x0, y2, x1, y2, GOLD, 1.2, .5);
      for (let i = 0; i < 6; i++) for (let k = 0; k < 2; k++) {
        const x = k ? 520 : x0, y = y2 + 20 + i * 18 * 1.6;
        s += bar(x, y, 30, 8, GOLD, .2) + bar(x + 50, y, 140, 8) + bar(x + 290, y, 90, 8, GOLDB, .15);
      }
      return s;
    },
    orbits() {  // нумерология: числа-планеты на орбитах и цикл из 9 лет
      const cx = 500, cy = 330;
      let s = glow(cx, cy, 120, 'gold', .7) + ci(cx, cy, 46, GOLDB, 1.4, .5);
      [[300, 110, -12], [230, 80, 18], [160, 56, -30]].forEach(([rx, ry, r], i) => {
        s += `<ellipse cx="${cx}" cy="${cy}" rx="${rx}" ry="${ry}" transform="rotate(${r} ${cx} ${cy})" fill="none" stroke="${i % 2 ? CYAN : GOLD}" stroke-opacity=".4" stroke-width="2" ${DOTS}/>`;
        const th = rad(40 + i * 110), x = cx + rx * Math.cos(th), y = cy + ry * Math.sin(th), q = rad(r);
        const X = cx + (x - cx) * Math.cos(q) - (y - cy) * Math.sin(q), Y = cy + (x - cx) * Math.sin(q) + (y - cy) * Math.cos(q);
        s += glow(X, Y, 40, i % 2 ? 'cyan' : 'gold', .7) + ci(X, Y, 18, CYAN, 1, .45);
      });
      for (let i = 0; i < 9; i++) {
        const x = 180 + i * 80, y = 610;
        s += ci(x, y, i === 3 ? 18 : 12, i === 3 ? GOLDB : GOLD, i === 3 ? 1.6 : 1, i === 3 ? .7 : .35);
        if (i < 8) s += ln(x + 16, y, x + 64, y, GOLD, 1, .25, DASH);
      }
      return s;
    },
    grid3() {  // квадрат Пифагора
      const cs = 128, x0 = 500 - cs * 1.5, y0 = 190;
      let s = `<rect x="${x0 - 14}" y="${y0 - 14}" width="${cs * 3 + 28}" height="${cs * 3 + 28}" fill="rgba(3,5,18,.5)" stroke="${GOLD}" stroke-opacity=".25"/>` +
              `<rect x="${x0}" y="${y0}" width="${cs * 3}" height="${cs * 3}" fill="none" stroke="${GOLD}" stroke-width="1.6" stroke-opacity=".55"/>`;
      for (let i = 1; i < 3; i++) s += ln(x0 + i * cs, y0, x0 + i * cs, y0 + 3 * cs, GOLD, 1.1, .4) + ln(x0, y0 + i * cs, x0 + 3 * cs, y0 + i * cs, GOLD, 1.1, .4);
      s += ln(x0, y0, x0 + 3 * cs, y0 + 3 * cs, CYAN, 1, .25, DASH) + ln(x0 + 3 * cs, y0, x0, y0 + 3 * cs, CYAN, 1, .25, DASH);
      for (let i = 0; i <= 3; i++) for (let j = 0; j <= 3; j++) s += spark(x0 + i * cs, y0 + j * cs, i % 3 && j % 3 ? 7 : 5, GOLDB, .55);
      for (let c = 0; c < 3; c++) for (let r = 0; r < 3; r++) s += text(x0 + c * cs + 14, y0 + r * cs + 20, c * 3 + r + 1, {sz: 18, ls: 0, fill: GOLD, op: .5});
      for (let i = 0; i < 4; i++) { const x = 680 + i * 76; s += glow(x, 92, 44, i % 2 ? 'cyan' : 'gold', .55) + ci(x, 92, 26, CYAN, 1, .35); }
      for (let i = 0; i < 3; i++) s += bar(x0 + i * cs + 40, y0 + 3 * cs + 34, 48, 10, GOLDB, .18) + bar(x0 + 3 * cs + 30, y0 + i * cs + 58, 48, 10, GOLDB, .18);
      return s;
    },
    octagram() {  // матрица судьбы: два квадрата
      const cx = 500, cy = 372, S = 200, D = S * Math.SQRT2;  // все 8 вершин — на расстоянии D от центра
      let s = glow(cx, cy, D * 1.2, 'vio', .3) + ci(cx, cy, D * 1.12, GOLD, 1.3, .45, DOTS);
      // родовой квадрат (углы по диагоналям) и личный (точки слева, сверху, справа, снизу)
      s += `<rect x="${cx - S}" y="${cy - S}" width="${2 * S}" height="${2 * S}" fill="none" stroke="${GOLD}" stroke-width="1.6" stroke-opacity=".5"/>`;
      s += `<polygon points="${pts([0, 90, 180, 270].map(a => P(cx, cy, D, a)))}" fill="none" stroke="${GOLD}" stroke-width="1.6" stroke-opacity=".5"/>`;
      for (let i = 0; i < 8; i++) {
        const pt = P(cx, cy, D, i * 45);
        s += ln(cx, cy, pt[0], pt[1], CYAN, 1, .3, DASH);
        s += glow(pt[0], pt[1], 46, 'gold', .5) + `<circle cx="${f(pt[0])}" cy="${f(pt[1])}" r="24" fill="#050818" stroke="${GOLDB}" stroke-opacity=".55" stroke-width="1.4"/>`;
        const m = P(cx, cy, S * .62, i * 45);
        s += ci(m[0], m[1], 12, GOLD, 1, .35);
      }
      s += glow(cx, cy, 70, 'gold', .7) + `<circle cx="${cx}" cy="${cy}" r="34" fill="#050818" stroke="${GOLDB}" stroke-opacity=".7" stroke-width="1.6"/>`;
      return s;
    },
    compat() {  // две карты и связи между ними
      const A = [270, 372], B = [730, 372], R = 150;
      let s = '';
      [A, B].forEach(([x, y], k) => {
        s += glow(x, y, R * 1.2, k ? 'cyan' : 'gold', .35) + ci(x, y, R, GOLD, 1.3, .5) + ci(x, y, R * .84, GOLD, .8, .3) + ci(x, y, R * .5, CYAN, .8, .25, DASH);
        for (let i = 0; i < 12; i++) s += lp(P(x, y, R * .84, i * 30), P(x, y, R, i * 30), GOLD, .9, .38);
      });
      [[60, 120, CYAN, 1.6], [20, 160, RED, 1.2], [-30, 200, CYAN, 1], [-70, -150, GOLD, 1.3]].forEach(([a, b, c, w]) => {
        const p = P(A[0], A[1], R * .7, a), q = P(B[0], B[1], R * .7, b);
        s += `<path d="M${f(p[0])},${f(p[1])} Q500,${f((p[1] + q[1]) / 2 + (a > 0 ? -90 : 90))} ${f(q[0])},${f(q[1])}" fill="none" stroke="${c}" stroke-opacity=".38" stroke-width="${w}"/>`;
        s += ci(p[0], p[1], 6, c, 1, .55) + ci(q[0], q[1], 6, c, 1, .55);
      });
      s += glow(500, 640, 60, 'gold', .6) + ci(500, 640, 30, GOLDB, 1.4, .55);
      [0, 1, 2, 3].forEach(i => s += bar(180 + i * 170, 690, 120, 8, i % 2 ? CYAN : GOLD, .16));
      return s;
    },
    today() {  // фаза Луны и транзитное колесо
      const mx = 230, my = 352, mr = 96;
      let s = glow(mx, my, mr * 1.8, 'gold', .4) + ci(mx, my, mr, GOLDB, 1.3, .5);
      s += `<path d="M${mx},${my - mr} A${mr},${mr} 0 0 1 ${mx},${my + mr} A${mr * .45},${mr} 0 0 0 ${mx},${my - mr}Z" fill="${GOLDB}" fill-opacity=".16"/>`;
      for (let i = 0; i < 8; i++) s += ci(111 + i * 34, 560, 9, GOLD, 1, i === 3 ? .7 : .3);  // восемь фаз, сегодняшняя ярче
      const cx = 660, cy = 360, R = 250;
      s += ci(cx, cy, R, GOLD, 1.3, .5) + ci(cx, cy, R * .82, CYAN, 1, .35, DASH) + ci(cx, cy, R * .74, GOLD, 1, .4) + ci(cx, cy, R * .45, GOLD, .8, .22);
      for (let i = 0; i < 12; i++) s += lp(P(cx, cy, R * .74, i * 30 + 5), P(cx, cy, R * .45, i * 30 + 5), GOLD, .8, .22);
      for (let i = 0; i < 72; i++) s += lp(P(cx, cy, R, i * 5), P(cx, cy, R - (i % 6 ? 6 : 12), i * 5), GOLD, .8, .35);
      [15, 70, 140, 210, 300].forEach((a, i) => { const p = P(cx, cy, R * .91, a); s += glow(p[0], p[1], 20, 'cyan', .6) + ci(p[0], p[1], 8, CYAN, 1, .5); if (i < 3) s += lp(p, P(cx, cy, R * .45, a + 100), i === 1 ? RED : CYAN, 1, .3); });
      return s + spark(cx, cy, 10, GOLDB, .5);
    },
    waves() {  // биоритмы: три синусоиды
      const x0 = 80, x1 = 920, y0 = 360, A = 190, days = 31;
      let s = ln(x0, y0, x1, y0, GOLD, 1.2, .45) + ln(x0, y0 - A - 20, x0, y0 + A + 20, GOLD, 1, .3);
      for (let d = 0; d <= days; d++) s += ln(x0 + d * (x1 - x0) / days, y0 - 5, x0 + d * (x1 - x0) / days, y0 + 5, GOLD, .8, .3);
      [[23, RED, 2], [28, CYAN, 9], [33, GOLDB, 17]].forEach(([T, c, ph]) => {
        let d = '';
        for (let i = 0; i <= 200; i++) { const t = i / 200 * days, x = x0 + t / days * (x1 - x0), y = y0 - A * Math.sin(2 * Math.PI * (t + ph) / T); d += (i ? 'L' : 'M') + f(x) + ',' + f(y); }
        s += `<path d="${d}" fill="none" stroke="${c}" stroke-opacity=".42" stroke-width="2.2"/>`;
      });
      const tx = x0 + 15 * (x1 - x0) / days;
      return s + ln(tx, y0 - A - 30, tx, y0 + A + 30, GOLDB, 1.4, .55, DASH) + spark(tx, y0 - A - 34, 9, GOLDB, .7);
    },
    pillars() {  // Ба-Цзы: четыре столпа и пять стихий
      let s = '';
      for (let i = 0; i < 4; i++) {
        const x = 150 + i * 190, y = 100;
        s += `<rect x="${x}" y="${y}" width="130" height="300" rx="10" fill="rgba(3,5,18,.45)" stroke="${GOLD}" stroke-opacity=".45"/>`;
        s += ln(x + 10, y + 150, x + 120, y + 150, GOLD, .8, .3);
        s += glow(x + 65, y + 75, 56, i === 1 ? 'gold' : 'cyan', .45) + ci(x + 65, y + 75, 38, GOLDB, 1.2, .4) + ci(x + 65, y + 225, 38, CYAN, 1.2, .35);
        s += bar(x + 35, y + 320, 60, 8, GOLD, .18);
      }
      const cols = ['#7fd88f', RED, '#e6c680', '#dfe8f4', '#6e9cff'];
      [120, 70, 150, 40, 95].forEach((h, i) => {
        const x = 240 + i * 110;
        s += `<rect x="${x}" y="${f(660 - h * .9)}" width="56" height="${f(h * .9)}" rx="6" fill="${cols[i]}" fill-opacity=".16" stroke="${cols[i]}" stroke-opacity=".4"/>`;
      });
      return s + ln(200, 662, 800, 662, GOLD, 1, .35);
    },
    ai() {  // разбор: свиток текста
      let s = `<rect x="180" y="110" width="640" height="520" rx="18" fill="rgba(3,5,18,.5)" stroke="${GOLD}" stroke-opacity=".4"/>` +
              `<rect x="192" y="122" width="616" height="496" rx="12" fill="none" stroke="${GOLD}" stroke-opacity=".15"/>`;
      s += glow(500, 170, 70, 'gold', .5) + spark(500, 170, 18, GOLDB, .7);
      s += bar(380, 228, 240, 12, GOLDB, .2);
      const R = rng(77);
      for (let i = 0; i < 9; i++) s += bar(240, 280 + i * 34, i % 4 === 3 ? 300 : 440 + R() * 80, 9, CREAM, .1);
      return s;
    },
  };

  SHAPES.daywheel = SHAPES.today;  // «Прогноз»: карта на день — как двойное колесо; прогноз дня и неделя — как волны
  SHAPES.dayscore = SHAPES.waves;
  SHAPES.week = SHAPES.waves;

  function placeholder(kind, title, seed = 1, neb = 0) {
    const W = 1000, H = 720;
    return `<svg viewBox="0 0 ${W} ${H}" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">${backdrop(W, H, neb, seed, 260)}` +
      `${(SHAPES[kind] || (() => ''))()}${title ? text(48, 56, title, {sz: 26, ls: 6, op: .85}) : ''}</svg>`;
  }

  function init() {
    const holder = document.getElementById('svg-defs');
    if (holder) holder.innerHTML = defs();
    const sky = document.getElementById('sky');
    if (sky) sky.innerHTML = backdrop(1600, 1000, 0, 7, 520, false);
  }

  return {GOLD, GOLDB, CYAN, CREAM, RED, f, rng, spark, backdrop, placeholder, init};
})();
SKY.init();
