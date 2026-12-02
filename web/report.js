/* Страница «Полный разбор» (/report): всё на одной странице — данные, карта, числа, матрица, совместимость, «Сегодня», текст.
   Данные берёт с сервера (/api/report — по сохранённым в settings.json), схемы рисуют те же модули, что и вкладки программы
   (CHART, NUMS, TODAY, COMPAT, ANALYSIS), объяснения под схемами берутся из index.html — один источник текста.
   Кнопки: «Печать» (в окне печати можно «Сохранить как PDF») и «Сохранить HTML» (один файл со шрифтами и схемами). */
(() => {
  const root = document.getElementById('report');
  const esc = CHART.esc;
  const store = {get(k) { try { return localStorage.getItem('sp.' + k); } catch { return null; } }};
  const ON = (new URLSearchParams(location.search).get('on') || '').match(/^\d{4}-\d{2}-\d{2}$/)?.[0] || '';  // день, выбранный на вкладках «Прогноз» и «Сегодня»
  const SYS = {placidus: 'Плацидус', equal: 'равные дома'};
  const utcText = min => { const a = Math.abs(min); return `UTC${min < 0 ? '−' : '+'}${Math.floor(a / 60)}${a % 60 ? ':' + String(a % 60).padStart(2, '0') : ''}`; };
  const placeTitle = p => [p.name, p.admin1 && p.admin1 !== p.name ? p.admin1 : '', p.country].filter(Boolean).join(', ');

  async function getJson(url, body) {
    const opt = body === undefined ? {} : {method: 'POST', headers: {'Content-Type': 'application/json'}, body: JSON.stringify(body)};
    const r = await fetch(url, opt);
    const d = await r.json().catch(() => ({}));
    if (!r.ok) throw new Error(d.error || `ошибка ${r.status}`);
    return d;
  }

  /** Объяснения под схемами — из главной страницы (figcaption по data-kind рамки). Нет доступа — схемы остаются без них. */
  async function loadCaps() {
    const caps = {};
    try {
      const html = await (await fetch('/', {cache: 'no-cache'})).text();
      const doc = new DOMParser().parseFromString(html, 'text/html');
      doc.querySelectorAll('.frame[data-kind]').forEach(fr => {
        const cap = fr.closest('.fig')?.querySelector('figcaption.cap');
        if (cap) caps[fr.dataset.kind] = cap;
      });
    } catch { /* без объяснений */ }
    return caps;
  }

  /** Готовый блок «схема + объяснение». found: {селектор-id: html} — «ваши числа/арканы» под схемой. */
  function figure(caps, kind, svg, ratio, found = {}) {
    const fig = document.createElement('figure');
    fig.className = 'fig';
    fig.innerHTML = `<div class="frame drawn ${ratio ? '' : 'tall'}" ${ratio ? `style="aspect-ratio:${ratio}"` : ''}>${svg}</div><p class="xhint live-only">${EXPLAIN.hint}</p>`;
    const src = caps[kind];
    if (src) {
      const cap = src.cloneNode(true);
      cap.querySelectorAll('.found').forEach(el => {
        const html = found[el.id];
        if (html) { el.removeAttribute('hidden'); el.innerHTML = html; } else el.remove();
      });
      const box = cap.querySelector('.asp-box');
      if (box) {
        if (found['asp-box']) { box.removeAttribute('hidden'); box.setAttribute('open', ''); box.querySelector('#asp-body').innerHTML = found['asp-box']; } else box.remove();
      }
      cap.querySelectorAll('[id]').forEach(el => el.removeAttribute('id'));
      fig.appendChild(cap);
    } else if (found['asp-box']) {
      fig.insertAdjacentHTML('beforeend', `<div class="cap"><div class="asp-box">${found['asp-box']}</div></div>`);
    }
    return fig;
  }

  const section = (id, n, title, ...parts) => {
    const s = document.createElement('section');
    s.className = 'rsec';
    s.id = id;
    s.innerHTML = `<h2><span class="rn">${n}</span>${esc(title)}</h2>`;
    parts.forEach(p => { if (p) s.append(p); });
    return s;
  };
  const html = h => { const d = document.createElement('div'); d.innerHTML = h; return d; };

  function birthSection(d) {
    const b = d.birth, c = d.chart, tz = c.tz;
    const rows = [
      ['Имя', esc(b.name || 'не указано')],
      ['Дата рождения', esc(CHART.dateRu(b.date))],
      ['Время рождения', b.time ? esc(b.time) : 'не указано — карта построена на полдень, дома и оси не считаются'],
      ['Место', esc(placeTitle(b.place))],
      ['Координаты', `${esc(b.place.lat)}°, ${esc(b.place.lon)}°`],
      ['Часовой пояс на тот момент', `${esc(utcText(tz.offset))}${tz.dst ? ' (летнее время)' : ''}, ${esc(tz.zone)}`],
      ['По Гринвичу', esc(c.utc)],
      ['Система домов', c.houseSystem ? esc(SYS[c.houseSystem] || c.houseSystem) : 'не используется (время неизвестно)'],
    ];
    const sun = c.planets.find(p => p.k === 'sun'), moon = c.planets.find(p => p.k === 'moon');
    const brief = (cap, big, sub) => `<div class="brief"><small>${cap}</small><b>${big}</b><span>${sub}</span></div>`;
    const sg = l => CHART.SIGNS[CHART.signOf(l)];
    const n = d.numbers.numerology;
    let br = brief('Солнце', esc(sg(sun.lon)), esc(CHART.dm(sun.lon)));
    br += brief('Луна', esc(sg(moon.lon)), esc(CHART.dm(moon.lon)));
    if (c.asc != null) br += brief('Асцендент', esc(sg(c.asc)), esc(CHART.dm(c.asc)));
    br += brief('Число судьбы', esc(n.destiny.v), esc(n.destiny.hint || ''));
    br += brief('Личный год', esc(n.year.v), esc(String(n.yearOf || '')));
    const notes = c.notes.map(x => `<p class="note">${esc(x)}</p>`).join('');
    return section('s-birth', 1, 'Данные рождения',
      html(`<table class="kv">${rows.map(([k, v]) => `<tr><th>${k}</th><td>${v}</td></tr>`).join('')}</table><div class="briefs">${br}</div>${notes ? `<div class="explain">${notes}</div>` : ''}`));
  }

  /** Текст из reading.py: строки с «•» — список, остальное — абзацы. */
  function itemBody(text) {
    let out = '', list = [];
    const flush = () => { if (list.length) { out += `<ul>${list.map(x => `<li>${esc(x)}</li>`).join('')}</ul>`; list = []; } };
    String(text).split(/\r?\n/).map(x => x.trim()).filter(Boolean).forEach(line => {
      if (line.startsWith('•')) list.push(line.replace(/^•\s*/, '')); else { flush(); out += `<p>${esc(line)}</p>`; }
    });
    flush();
    return out;
  }

  /** «Полный разбор простыми словами»: по разделу на тему (характер, любовь, работа, предназначение, время, сегодня…). */
  function readingSections(d) {
    const r = d.reading;
    if (!r) return [];
    return r.sections.map((sec, i) => {
      const el = section(sec.id, 0, sec.title,
        html(`<p class="lead rlead">${esc(i === 0 ? r.intro : sec.lead)}</p>${i === 0 ? `<p class="rlead2">${esc(sec.lead)}</p>` : ''}`),
        html(`<div class="ritems">${sec.items.map(it => `<article class="ritem"><h3>${esc(it.h)}</h3>${itemBody(it.p)}</article>`).join('')}</div>` +
          (i === r.sections.length - 1 ? `<div class="explain"><p class="note">${esc(r.outro)}</p></div>` : '')));
      el.classList.add('rread');
      return [el, sec.title, i === 0 ? 'простыми словами: главное о вас' : sec.lead.split('.')[0]];
    });
  }

  function textSection(d, status) {
    const a = d.analysis;
    return section('s-text', 0, 'Краткий разбор дня: характер, сильные стороны, сегодня',
      html(`<div class="explain found rtext" id="rtext">${ANALYSIS.textHtml(a)}</div><p class="status noprint" id="rtext-st" aria-live="polite">${esc(status)}</p>`));
  }

  function build(d, caps) {
    const t = d.today, n = d.numbers, c = d.chart, b = d.birth;
    const secs = readingSections(d);
    secs.push([birthSection(d), 'Данные рождения', 'кто, когда и где родился, главное коротко']);
    secs.push([section('s-chart', 2, 'Натальная карта',
      figure(caps, 'wheel', CHART.natal(c, b), null),
      figure(caps, 'table', CHART.table(c, b), null, {'asp-box': CHART.aspectsHtml(c)})), 'Натальная карта', 'колесо, планеты и дома, аспекты']);
    if (d.forecast) {
      const fc = d.forecast, sc = FORECAST.score(fc);
      secs.push([section('s-forecast', 0, 'Прогноз — ' + FORECAST.dayTitle(fc),
        figure(caps, 'daywheel', FORECAST.day(fc), FORECAST.ratio.day, {'fd-found': FORECAST.dayFoundHtml(fc)}),
        figure(caps, 'dayscore', sc.svg, sc.ratio, {'fs-found': FORECAST.scoreFoundHtml(fc)}),
        figure(caps, 'week', FORECAST.week(fc), FORECAST.ratio.week, {'fw-found': FORECAST.weekFoundHtml(fc)})), 'Прогноз на день', 'карта на день, сферы, часы, неделя вперёд']);
    }
    secs.push([section('s-nums', 3, 'Числа и квадрат Пифагора',
      figure(caps, 'orbits', NUMS.numerology(n, b), null, {'num-found': NUMS.numFoundHtml(n)}),
      figure(caps, 'grid3', NUMS.pyth(n, b), null, {'py-found': NUMS.pythFoundHtml(n)})), 'Числа и квадрат Пифагора', 'судьбы, души, личности, личный год']);
    secs.push([section('s-matrix', 4, 'Матрица судьбы',
      figure(caps, 'octagram', NUMS.matrix(n, b), null, {'mx-found': NUMS.matrixFoundHtml(n)})), 'Матрица судьбы', 'арканы по дате рождения']);
    if (d.synastry) {
      secs.push([section('s-compat', secs.length + 1, 'Совместимость',
        figure(caps, 'compat', COMPAT.draw(d.synastry), COMPAT.ratio, {'cp-found': COMPAT.foundHtml(d.synastry)})), 'Совместимость', 'со вторым человеком: связи, балл, четыре сферы']);
    }
    secs.push([section('s-today', secs.length + 1, 'Сегодня — схемы',
      figure(caps, 'today', TODAY.today(t, b), TODAY.ratio.today, {'td-found': TODAY.todayFoundHtml(t)}),
      figure(caps, 'waves', TODAY.bio(t), TODAY.ratio.bio, {'bio-found': TODAY.bioFoundHtml(t)}),
      figure(caps, 'pillars', TODAY.bazi(t), TODAY.ratio.bazi, {'bz-found': TODAY.baziFoundHtml(t)})), 'Сегодня', 'Луна и транзиты, биоритмы, Ба-Цзы, совет дня']);
    const src = d.analysis.source === 'ai' ? 'Текст дополнен через интернет.' : 'Показаны готовые тексты программы.';
    secs.push([textSection(d, src), 'Краткий разбор дня', 'три коротких текста; дополняются через интернет']);
    secs.forEach(([el], i) => { el.querySelector(':scope > h2 .rn').textContent = i + 1; });
    return secs;
  }

  function header(d) {
    const now = new Date();
    const when = now.toLocaleDateString('ru-RU', {day: 'numeric', month: 'long', year: 'numeric'}).replace(/\.$/, '');
    const h = document.createElement('header');
    h.className = 'rhead';
    h.innerHTML = `<div class="kicker">Звёздный паспорт</div><h1>Полный разбор</h1>` +
      `<p class="who">${esc(d.birth.name || 'Без имени')} · родился(ась) ${esc(CHART.dateRu(d.birth.date))}${d.birth.time ? ', ' + esc(d.birth.time) : ''} · ${esc(placeTitle(d.birth.place))}</p>` +
      `<p class="when">Составлено ${esc(when)}. ${d.on ? `Разделы «Прогноз» и «Сегодня» посчитаны на ${esc(CHART.dateRu(d.on))}.` : 'Разделы «Прогноз» и «Сегодня» посчитаны на этот день.'}</p>` +
      `<div class="rbar noprint"><button class="btn primary" type="button" onclick="window.print()">Печать</button>` +
      `<button class="btn live-only" id="save-html" type="button">Сохранить HTML</button>` +
      `<a class="btn live-only" href="/" onclick="if(window.opener){window.close();return false}">К программе</a>` +
      `<span class="status live-only" id="save-st" aria-live="polite"></span></div>`;
    return h;
  }

  function toc(secs) {
    const n = document.createElement('nav');
    n.className = 'toc glass';
    n.setAttribute('aria-label', 'Содержание');
    n.innerHTML = `<h2>Содержание</h2><ol>${secs.map(([el, t, sub]) => `<li><a href="#${el.id}">${esc(t)}</a><small>${esc(sub)}</small></li>`).join('')}</ol>`;
    return n;
  }

  function nodata() {
    root.innerHTML = `<header class="rhead"><div class="kicker">Звёздный паспорт</div><h1>Полный разбор</h1></header>` +
      `<div class="nodata glass"><b>Сначала введите данные</b><p>Разбор строится по сохранённым данным рождения. Откройте программу, введите имя, дату, время и город на вкладке «Карта» и нажмите «Построить карту» — потом вернитесь сюда. <a href="/">Открыть программу</a></p></div>`;
  }

  async function saveHtml(btn) {
    const st = document.getElementById('save-st');
    btn.disabled = true;
    st.className = 'status';
    st.textContent = 'Готовлю файл…';
    try {
      const [c1, c2, fonts] = await Promise.all([fetch('/static/style.css').then(r => r.text()), fetch('/static/report.css').then(r => r.text()), EXPORT.fontCss()]);
      const clone = root.cloneNode(true);
      clone.querySelectorAll('.live-only').forEach(el => el.remove());
      EXPLAIN.strip(clone);  // зоны нажатия и ключи карточек в файл не нужны: там нет скриптов
      clone.removeAttribute('id');
      clone.querySelectorAll('details.asp-box').forEach(el => el.setAttribute('open', ''));
      const defs = document.getElementById('svg-defs').innerHTML;
      const doc = `<!doctype html>\n<html lang="ru"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1">` +
        `<title>Полный разбор — Звёздный паспорт</title><style>${fonts}\n${c1}\n${c2}</style></head><body>` +
        `<svg width="0" height="0" style="position:absolute" aria-hidden="true"><defs>${defs}</defs></svg>${clone.outerHTML}</body></html>`;
      const name = `Звёздный паспорт — полный разбор${ROOT_NAME ? ' — ' + ROOT_NAME : ''}.html`;
      const a = document.createElement('a');
      a.href = URL.createObjectURL(new Blob([doc], {type: 'text/html;charset=utf-8'}));
      a.download = name;
      document.body.appendChild(a);
      a.click();
      a.remove();
      setTimeout(() => URL.revokeObjectURL(a.href), 10000);
      st.textContent = 'Файл сохранён (папка загрузок).';
    } catch (err) {
      st.className = 'status err';
      st.textContent = 'Не удалось сохранить: ' + err.message;
    } finally {
      btn.disabled = false;
    }
  }
  let ROOT_NAME = '';

  /** Если не отключено галочкой на вкладке «Сегодня» — дополняем текст разбора через интернет (как на вкладке). */
  async function enrich(d) {
    const st = document.getElementById('rtext-st');
    if (store.get('ai') === '0') { st.textContent = 'Дополнение через интернет выключено — показаны готовые тексты программы.'; return; }
    st.textContent = 'Дополняю разбор через интернет… пока показаны готовые тексты.';
    try {
      const a = await getJson('/api/analysis', {...d.birth, net: true, ...(ON ? {on: ON} : {})});
      if (a.source === 'ai') {
        document.getElementById('rtext').innerHTML = ANALYSIS.textHtml(a);
        st.textContent = 'Текст дополнен через интернет.';
      } else {
        st.textContent = `Дополнить не удалось (${a.error || 'нет связи'}) — показаны готовые тексты программы.`;
      }
    } catch (err) {
      st.textContent = 'Дополнить не удалось: ' + err.message;
    }
  }

  async function main() {
    let d;
    try {
      d = await getJson('/api/report' + (ON ? '?on=' + ON : ''));
    } catch (err) {
      root.innerHTML = `<div class="nodata glass"><b>Не удалось собрать разбор</b><p>${esc(err.message)}</p></div>`;
      return;
    }
    if (!d.birth) { nodata(); return; }
    ROOT_NAME = (d.birth.name || '').replace(/[\\/:*?"<>|]/g, '').trim();
    document.title = `Полный разбор — ${d.birth.name || 'Звёздный паспорт'}`;
    const caps = await loadCaps();
    const secs = build(d, caps);
    root.innerHTML = '';
    root.append(header(d), toc(secs), ...secs.map(s => s[0]));
    (d.notes || []).forEach(x => root.querySelector('.rhead').insertAdjacentHTML('beforeend', `<p class="status err">${esc(x)}</p>`));
    root.insertAdjacentHTML('beforeend', '<p class="rfoot">Звёздный паспорт · расчёты сделаны на вашем компьютере.</p>');
    EXPLAIN.set(d.explain);  // карточки-объяснения по нажатию на элементы схем
    root.querySelectorAll('.frame svg').forEach(svg => LEGIBLE.fix(svg));  // кегль и яркость подписей — как на вкладках
    document.getElementById('save-html').addEventListener('click', e => saveHtml(e.currentTarget));
    enrich(d);
    if (location.hash) document.getElementById(location.hash.slice(1))?.scrollIntoView();
  }
  main();
})();
