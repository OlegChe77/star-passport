/* Карточки-объяснения для схем: наведите мышь или нажмите на элемент — появится «что это и что значит для вас».
   Зоны нажатия (невидимые .hit в SVG и строки списков) несут атрибут data-x с ключом; тексты карточек считает сервер (explain.py,
   GET /api/explain; на странице /report они приходят вместе с разбором). Мышь: наведение показывает карточку, щелчок закрепляет её
   (закрыть — ×, Esc, щелчок мимо). Касание: карточка закрепляется внизу экрана. В печать, PNG/PDF и «Сохранить HTML» карточки не попадают. */
const EXPLAIN = (() => {
  const HINT = 'Наведите мышь или нажмите на любой элемент схемы — появится объяснение простыми словами.';
  const NARROW = 760;  // уже этого — карточка внизу экрана, а не рядом с курсором
  let on = null;  // выбранный день вкладок «Прогноз» и «Сегодня» ('ГГГГ-ММ-ДД'; null — сегодня)
  let cards = {}, pinned = null, shown = null, lastType = 'mouse', loadSeq = 0, timer = 0, lx = 0, ly = 0;
  const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({'&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'}[c]));

  const el = document.createElement('div');
  el.className = 'xcard';
  el.hidden = true;
  el.setAttribute('role', 'dialog');
  el.setAttribute('aria-label', 'Объяснение');
  el.tabIndex = -1;
  el.innerHTML = '<button class="xclose" type="button" aria-label="Закрыть">×</button><div class="xt"></div><div class="xs"></div><div class="xb"></div>';
  document.body.appendChild(el);
  const [elT, elS, elB] = ['.xt', '.xs', '.xb'].map(q => el.querySelector(q));

  /** Абзацы карточки: «• » — пункт списка, «## » — малый заголовок, остальное — абзац. */
  function bodyHtml(ps) {
    let out = '', list = false;
    const end = () => { if (list) { out += '</ul>'; list = false; } };
    for (const p of ps) {
      if (p.startsWith('• ')) { if (!list) { out += '<ul>'; list = true; } out += `<li>${esc(p.slice(2))}</li>`; }
      else if (p.startsWith('## ')) { end(); out += `<h5>${esc(p.slice(3))}</h5>`; }
      else { end(); out += `<p>${esc(p)}</p>`; }
    }
    end();
    return out;
  }

  const sheetMode = () => lastType === 'touch' || window.innerWidth <= NARROW;

  function render(key) {
    const c = cards[key];
    shown = key;
    el.className = 'xcard' + (c.tone ? ' tone-' + c.tone : '') + (pinned ? ' pin' : '');
    elT.textContent = c.t || '';
    elS.textContent = c.s || '';
    elS.hidden = !c.s;
    elB.innerHTML = bodyHtml(c.p || []);
    el.scrollTop = 0;
    el.hidden = false;
  }

  function place(x, y) {
    lx = x; ly = y;
    if (sheetMode()) { el.classList.add('sheet'); el.style.left = el.style.top = ''; return; }
    el.classList.remove('sheet');
    const w = el.offsetWidth, h = el.offsetHeight, vw = window.innerWidth, vh = window.innerHeight;
    let left = x + 18, top = y + 18;
    if (left + w > vw - 8) left = x - 18 - w;
    if (top + h > vh - 8) top = y - 18 - h;
    el.style.left = Math.max(8, left) + 'px';
    el.style.top = Math.max(8, top) + 'px';
  }

  function hide() {
    if (pinned) return;
    shown = null;
    el.hidden = true;
  }
  function close() {
    pinned = null;
    shown = null;
    el.hidden = true;
    el.classList.remove('pin');
  }

  const keyOf = t => { const n = t && t.closest ? t.closest('[data-x]') : null; return n && cards[n.dataset.x] ? n.dataset.x : null; };

  /** Касание пальцем попадает мимо мелких зон (на телефоне схема сжата): берём ближайшую зону в радиусе ~16 px, мелкие — вперёд. */
  function nearTouch(x, y) {
    let best = null, area = Infinity;
    const pts = [[0, 0]];
    for (let a = 0; a < 8; a++) pts.push([Math.cos(a * Math.PI / 4) * 16, Math.sin(a * Math.PI / 4) * 16]);
    for (const [dx, dy] of pts) {
      for (const n of document.elementsFromPoint(x + dx, y + dy)) {
        const k = keyOf(n);
        if (!k) continue;
        const r = n.closest('[data-x]').getBoundingClientRect(), s = Math.max(r.width, 14) * Math.max(r.height, 14);  // у линий рамка «плоская» — считаем не меньше толщины пальца-штриха
        if (s < area) { area = s; best = k; }
      }
    }
    return best;
  }

  document.addEventListener('pointerdown', e => { lastType = e.pointerType || 'mouse'; }, true);
  document.addEventListener('pointermove', e => {
    if (e.pointerType !== 'mouse' || pinned) return;
    lastType = 'mouse';
    if (sheetMode()) return;
    const k = keyOf(e.target);
    if (!k) { hide(); return; }
    if (k !== shown) render(k);
    place(e.clientX, e.clientY);
  });
  document.addEventListener('pointerout', e => { if (!e.relatedTarget && !pinned) hide(); });
  window.addEventListener('scroll', () => { if (!pinned) hide(); }, true);
  window.addEventListener('resize', () => { if (pinned) place(lx, ly); });
  document.addEventListener('keydown', e => { if (e.key === 'Escape') close(); });

  document.addEventListener('click', e => {
    if (e.target.closest('.xcard')) { if (e.target.closest('.xclose')) close(); return; }
    const k = lastType === 'touch' ? nearTouch(e.clientX, e.clientY) : keyOf(e.target);
    if (!k) { close(); return; }
    pinned = k;
    render(k);
    place(e.clientX, e.clientY);
  });

  /** Новые карточки (после пересчёта): закреплённая обновляется, а если её больше нет — закрывается. */
  function set(next) {
    cards = next || {};
    document.documentElement.classList.toggle('has-x', Object.keys(cards).length > 0);
    if (pinned) { if (cards[pinned]) { render(pinned); } else close(); } else if (shown && !cards[shown]) hide();
  }

  async function reload() {
    const mine = ++loadSeq;
    try {
      const r = await fetch('/api/explain' + (on ? '?on=' + encodeURIComponent(on) : ''));
      const d = await r.json();
      if (mine === loadSeq && d.cards) set(d.cards);
    } catch { /* карточек не будет — схемы работают как раньше */ }
  }
  /** Карточки считаются по сохранённым на сервере данным: перезапрашиваем, когда данные могли измениться (с небольшой задержкой — пачкой). */
  function schedule(ms = 300) { clearTimeout(timer); timer = setTimeout(reload, ms); }

  /** Копия разметки без зон нажатия и ключей — для PNG/PDF и «Сохранить HTML». */
  function strip(root) {
    root.querySelectorAll('.hit').forEach(n => n.remove());
    root.querySelectorAll('[data-x]').forEach(n => n.removeAttribute('data-x'));
    return root;
  }

  return {set, reload, schedule, strip, close, hint: HINT, get cards() { return cards; },
    get on() { return on; }, set on(v) { if (v !== on) { on = v || null; schedule(); } }};
})();
