/* Читаемость текста в схемах-SVG. Схемы нарисованы в своих «единицах» (viewBox 1000–1800 шириной), а на экране
   сжимаются до 600–900 px, поэтому мелкий кегль превращался в 6–8 px. Здесь после рисования:
   — кегль не меньше K × ширина схемы (K = 0,0165: ≈ 16,5 px при ширине рамки 1000 px, ≈ 14 px при 850);
   — тусклый текст (прозрачность < 0,88) делается ярче;
   — цвет, плохо видный на тёмном фоне (контраст < 5), подмешивается к белому.
   Работает над готовым DOM, поэтому экспорт PNG/PDF (копия этого SVG) получает то же самое. */
const LEGIBLE = (() => {
  const K = 0.0165;
  const BG = [6, 8, 24];
  const OPACITY_MIN = 0.88;

  const lum = ([r, g, b]) => {
    const f = v => { v /= 255; return v <= 0.03928 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4); };
    return 0.2126 * f(r) + 0.7152 * f(g) + 0.0722 * f(b);
  };
  const contrast = c => { const a = lum(c), b = lum(BG); return (Math.max(a, b) + 0.05) / (Math.min(a, b) + 0.05); };
  const parse = s => {
    s = String(s || '').trim();
    let m = s.match(/^#([0-9a-f]{3})$/i);
    if (m) return m[1].split('').map(h => parseInt(h + h, 16));
    m = s.match(/^#([0-9a-f]{6})$/i);
    if (m) return [0, 2, 4].map(i => parseInt(m[1].substr(i, 2), 16));
    m = s.match(/^rgb\(\s*(\d+)[ ,]+(\d+)[ ,]+(\d+)\s*\)$/i);
    return m ? [+m[1], +m[2], +m[3]] : null;
  };
  const hex = c => '#' + c.map(v => Math.round(v).toString(16).padStart(2, '0')).join('');

  /** цвет, подтянутый к белому, пока контраст с фоном не станет ≥ 5 */
  function brighten(color) {
    const c = parse(color);
    if (!c || contrast(c) >= 5) return null;
    for (let t = 0.08; t <= 1; t += 0.08) {
      const m = c.map(v => v + (255 - v) * t);
      if (contrast(m) >= 5) return hex(m);
    }
    return '#ffffff';
  }

  function fix(svg) {
    if (!svg || !svg.viewBox || !svg.viewBox.baseVal || !svg.viewBox.baseVal.width) return;
    const floor = +(K * svg.viewBox.baseVal.width).toFixed(1);
    svg.querySelectorAll('text').forEach(t => {
      if (t.getAttribute('fill') === '#fff' && /(^| )sym( |$)/.test(t.getAttribute('class') || '')) return;  // значок планеты внутри шарика: размер задан шариком
      const fs = parseFloat(t.getAttribute('font-size'));
      if (fs && fs < floor) t.setAttribute('font-size', floor);
      const op = t.getAttribute('fill-opacity');
      if (op != null && parseFloat(op) < OPACITY_MIN) t.setAttribute('fill-opacity', OPACITY_MIN);
      const b = brighten(t.getAttribute('fill'));
      if (b) t.setAttribute('fill', b);
      t.querySelectorAll('tspan').forEach(s => {
        const sf = parseFloat(s.getAttribute('font-size'));
        if (sf && sf < floor * 0.85) s.setAttribute('font-size', +(floor * 0.85).toFixed(1));
        const sb = brighten(s.getAttribute('fill'));
        if (sb) s.setAttribute('fill', sb);
      });
    });
  }

  /** пересечения подписей — для проверки (в программе не вызывается): пары текстов, чьи рамки пересекаются заметно */
  function overlaps(svg, pad = 0) {
    const items = [...svg.querySelectorAll('text')].filter(t => t.textContent.trim()).map(t => {
      let b; try { b = t.getBBox(); } catch (e) { return null; }
      return {t, b, s: t.textContent.trim().slice(0, 30)};
    }).filter(Boolean);
    const out = [];
    for (let i = 0; i < items.length; i++) {
      for (let j = i + 1; j < items.length; j++) {
        const a = items[i].b, b = items[j].b;
        const w = Math.min(a.x + a.width, b.x + b.width) - Math.max(a.x, b.x) - pad;
        const h = Math.min(a.y + a.height, b.y + b.height) - Math.max(a.y, b.y) - pad;
        if (w > 2 && h > 0.4 * Math.min(a.height, b.height)) out.push([items[i].s, items[j].s, Math.round(w), Math.round(h)]);
      }
    }
    return out;
  }
  return {fix, overlaps, K};
})();
