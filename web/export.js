/* Экспорт схем: PNG (одна схема) и PDF (одна схема или весь «паспорт»). Всё делает страница, ничего не уходит на сервер.
   Схемы — SVG, которые ссылаются на градиенты, фильтры и шрифты страницы. Чтобы картинка получилась такой же, как на экране,
   перед растеризацией в копию SVG встраиваются: общие градиенты (defs), стили текста и шрифты из web/fonts (в base64). */
const EXPORT = (() => {
  const WIDTH = 2400;  // ширина картинки в пикселях
  const RULES = "svg text{font-kerning:normal}.co{font-family:'Cormorant Garamond',Georgia,serif;font-weight:600}.ba{font-family:Cambria,Georgia,'Libre Baskerville',serif}" +
    ".sy{font-family:'Segoe UI',system-ui,Syne,sans-serif}.sym{font-family:'Segoe UI Symbol','Noto Sans Symbols','Apple Symbols',sans-serif;font-style:normal}" +
    ".cn{font-family:'Noto Serif SC','Microsoft YaHei','SimSun',serif;font-style:normal}" +
    "text.h{paint-order:stroke;stroke:rgba(2,3,14,.92);stroke-width:4px;stroke-linejoin:round}";
  let fontsPromise = null;

  function b64(buf) {
    const bytes = new Uint8Array(buf);
    let s = '';
    for (let i = 0; i < bytes.length; i += 0x8000) s += String.fromCharCode.apply(null, bytes.subarray(i, i + 0x8000));
    return btoa(s);
  }

  /** fonts.css со шрифтами, вшитыми в base64 (SVG-картинка не видит шрифтов страницы). Один раз. */
  function fontCss() {
    fontsPromise ??= (async () => {
      const css = await (await fetch('/static/fonts/fonts.css')).text();
      const faces = css.match(/@font-face\s*\{[^}]*\}/g) || [];
      const out = await Promise.all(faces.map(async face => {
        const url = /url\('([^']+)'\)/.exec(face)?.[1];
        if (!url) return '';
        const data = b64(await (await fetch(url)).arrayBuffer());
        return face.replace(/url\('[^']+'\)/, `url('data:font/woff2;base64,${data}')`);
      }));
      return out.join('\n');
    })().catch(err => { fontsPromise = null; throw err; });
    return fontsPromise;
  }

  const sharedDefs = () => [...document.querySelectorAll('svg[aria-hidden="true"] defs')].map(d => d.innerHTML).join('');

  async function toCanvas(svg, widthPx = WIDTH) {
    const vb = svg.viewBox.baseVal, w = Math.round(widthPx), h = Math.round(widthPx * vb.height / vb.width);
    const clone = svg.cloneNode(true);
    clone.setAttribute('xmlns', 'http://www.w3.org/2000/svg');
    clone.setAttribute('width', w);
    clone.setAttribute('height', h);
    clone.removeAttribute('role');
    if (typeof EXPLAIN !== 'undefined') EXPLAIN.strip(clone);  // невидимые зоны нажатия в картинку не нужны
    clone.insertAdjacentHTML('afterbegin', `<defs><style>${await fontCss()}\n${RULES}</style>${sharedDefs()}</defs>`);
    const url = URL.createObjectURL(new Blob([new XMLSerializer().serializeToString(clone)], {type: 'image/svg+xml;charset=utf-8'}));
    try {
      const canvas = document.createElement('canvas');
      canvas.width = w;
      canvas.height = h;
      const ctx = canvas.getContext('2d');
      for (let pass = 0; pass < 2; pass++) {  // со второго раза шрифты из картинки уже готовы
        const img = new Image();
        img.src = url;
        await img.decode();
        ctx.fillStyle = '#02030a';
        ctx.fillRect(0, 0, w, h);
        ctx.drawImage(img, 0, 0, w, h);
      }
      return canvas;
    } finally {
      URL.revokeObjectURL(url);
    }
  }

  const toBlob = (canvas, type, q) => new Promise((res, rej) => canvas.toBlob(b => (b ? res(b) : rej(new Error('Не удалось создать картинку.'))), type, q));

  function save(blob, name) {
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = name;
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(a.href), 10000);
  }

  /** PDF: по странице на схему, на странице — одна картинка JPEG (размер страницы = размер схемы, 0,3 пункта на пиксель). */
  function buildPdf(pages) {
    const enc = new TextEncoder(), chunks = [], xref = [];
    let off = 0;
    const push = d => { const b = typeof d === 'string' ? enc.encode(d) : d; chunks.push(b); off += b.length; };
    const obj = (n, dict, stream) => {
      xref[n] = off;
      push(`${n} 0 obj\n${dict.replace('{LEN}', stream ? stream.length : 0)}\n`);
      if (stream) { push('stream\n'); push(stream); push('\nendstream\n'); }
      push('endobj\n');
    };
    push('%PDF-1.4\n');
    obj(1, '<< /Type /Catalog /Pages 2 0 R >>');
    obj(2, `<< /Type /Pages /Count ${pages.length} /Kids [${pages.map((_, i) => `${3 + 3 * i} 0 R`).join(' ')}] >>`);
    pages.forEach((p, i) => {
      const n = 3 + 3 * i, wp = (p.w * 0.3).toFixed(2), hp = (p.h * 0.3).toFixed(2);
      obj(n, `<< /Type /Page /Parent 2 0 R /MediaBox [0 0 ${wp} ${hp}] /Resources << /XObject << /Im0 ${n + 2} 0 R >> >> /Contents ${n + 1} 0 R >>`);
      obj(n + 1, '<< /Length {LEN} >>', enc.encode(`q ${wp} 0 0 ${hp} 0 0 cm /Im0 Do Q`));
      obj(n + 2, `<< /Type /XObject /Subtype /Image /Width ${p.w} /Height ${p.h} /ColorSpace /DeviceRGB /BitsPerComponent 8 /Filter /DCTDecode /Length {LEN} >>`, p.jpeg);
    });
    const size = 3 + 3 * pages.length, start = off;
    push(`xref\n0 ${size}\n0000000000 65535 f \n` + xref.slice(1).map(o => `${String(o).padStart(10, '0')} 00000 n \n`).join(''));
    push(`trailer\n<< /Size ${size} /Root 1 0 R >>\nstartxref\n${start}\n%%EOF\n`);
    return new Blob(chunks, {type: 'application/pdf'});
  }

  async function jpegPage(svg) {
    const canvas = await toCanvas(svg);
    return {jpeg: new Uint8Array(await (await toBlob(canvas, 'image/jpeg', 0.92)).arrayBuffer()), w: canvas.width, h: canvas.height};
  }

  const titleOf = fig => (fig.querySelector('.cap-h .t')?.textContent || 'схема').trim();
  const svgOf = fig => fig.querySelector('.frame[data-live="1"] > svg');
  const fileName = (fig, ext) => `Звёздный паспорт — ${titleOf(fig)}.${ext}`;

  async function png(fig) { save(await toBlob(await toCanvas(svgOf(fig)), 'image/png'), fileName(fig, 'png')); }
  async function pdf(fig) { save(buildPdf([await jpegPage(svgOf(fig))]), fileName(fig, 'pdf')); }
  async function pdfAll(progress) {
    const figs = [...document.querySelectorAll('.fig')].filter(svgOf);
    if (!figs.length) throw new Error('Пока нечего сохранять: сначала постройте карту.');
    const pages = [];
    for (const [i, fig] of figs.entries()) {
      progress?.(i + 1, figs.length);
      pages.push(await jpegPage(svgOf(fig)));
    }
    save(buildPdf(pages), 'Звёздный паспорт.pdf');
  }

  /** Кнопки «PNG» и «PDF» под схемой: показываются, когда схема нарисована по данным (а не пустая рамка). */
  function tools(fig, live) {
    let bar = fig.querySelector(':scope > .tools');
    if (!bar) {
      if (!live) return;
      bar = document.createElement('div');
      bar.className = 'tools';
      bar.innerHTML = '<button class="btn small" type="button" data-export="png"><svg class="icon"><use href="#i-download"/></svg>Сохранить PNG</button>' +
        '<button class="btn small" type="button" data-export="pdf"><svg class="icon"><use href="#i-download"/></svg>Сохранить PDF</button><span class="status"></span><p class="xhint">' + (typeof EXPLAIN !== 'undefined' ? EXPLAIN.hint : '') + '</p>';
      fig.querySelector('.frame').after(bar);
    }
    bar.hidden = !live;
    const all = document.getElementById('pdf-all');
    if (all) all.hidden = !document.querySelector('.frame[data-live="1"]');
  }

  document.addEventListener('click', async e => {
    const btn = e.target.closest('[data-export]');
    if (!btn) return;
    const kind = btn.dataset.export, fig = btn.closest('.fig'), note = (fig || btn.parentElement).querySelector('.status') || btn;
    const label = btn.innerHTML;
    btn.disabled = true;
    try {
      if (kind === 'all') {
        await pdfAll((i, n) => { btn.textContent = `Готовлю страницу ${i} из ${n}…`; });
      } else {
        btn.textContent = 'Готовлю…';
        await (kind === 'png' ? png : pdf)(fig);
      }
      if (note !== btn) { note.className = 'status'; note.textContent = ''; }
    } catch (err) {
      if (note !== btn) { note.className = 'status err'; note.textContent = err.message; } else alert(err.message);  // alert — только когда некуда писать
    } finally {
      btn.innerHTML = label;
      btn.disabled = false;
    }
  });

  return {png, pdf, pdfAll, tools, toCanvas, buildPdf, fontCss};
})();
