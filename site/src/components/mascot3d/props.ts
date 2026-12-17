/* Объёмные предметы для интерактивов (public/props: manifest.json + WebP из Blender).
   Плоский SVG остаётся в разметке: он нужен для печати, PDF и prefers-reduced-motion (тогда этот модуль не запускается).
   Фишки, лоток и палочки рисуются через <use>, поэтому достаточно один раз добавить спрайт в общий <defs>.
   Весы, ступеньки и таблички получают спрайт прямо в своём элементе (data-m3), плоская фигура под ним прячется (CSS).
   Картинки грузятся лениво: только когда интерактив близко к экрану. На телефоне берётся @1x. */

interface Prop { file: string; file2x: string; w: number; h: number; [p: string]: any }

const NS = 'http://www.w3.org/2000/svg';

export function initProps(base: string): void {
  let items: Record<string, Prop> | null = null, loading: Promise<void> | null = null;
  const hi = innerWidth >= 700 && devicePixelRatio > 1;
  const src = (n: string) => `${base}${hi ? items![n].file2x : items![n].file}`;
  /** Картинка предмета n: точка (ax, ay) спрайта (в px 1x) встаёт в (x, y), масштаб sx, sy. */
  const img = (n: string, ax: number, ay: number, x: number, y: number, sx: number, sy = sx, extra = '') => {
    const p = items![n];
    return `<image href="${src(n)}" x="${(x - ax * sx).toFixed(2)}" y="${(y - ay * sy).toFixed(2)}" width="${(p.w * sx).toFixed(2)}" height="${(p.h * sy).toFixed(2)}" preserveAspectRatio="none"${extra}/>`;
  };
  const shadow = (n: string) => items![n].shadow?.replace('.webp', '') as string | undefined;
  /** Предмет с тенью (у тени тот же холст). */
  const withShadow = (n: string, ax: number, ay: number, x: number, y: number, sx: number, sy = sx, extra = '') => {
    const sh = shadow(n);
    return (sh && items![sh] ? img(sh, ax, ay, x, y, sx, sy, extra) : '') + img(n, ax, ay, x, y, sx, sy, extra);
  };
  const g = (html: string, cls = 'm3-3d') => { const el = document.createElementNS(NS, 'g'); el.setAttribute('class', cls); el.innerHTML = html; return el; };

  /* общие спрайты в <defs>: фишка радиуса 13, лоток (клетки 36 px), палочка 76 px */
  const defs = () => {
    const swap = (id: string, html: string) => {
      const el = document.getElementById(id);
      if (!el || el.querySelector('.m3-def3d')) return;
      const flat = g('', 'm3-flat');
      while (el.firstChild) flat.appendChild(el.firstChild);
      flat.setAttribute('display', 'none'); // в копиях <use> CSS-классы страницы не работают: переключаем атрибутом
      el.append(flat, g(html, 'm3-def3d'));
    };
    const chip = (n: string) => withShadow(n, 64, 64, 0, 0, 26 / 90); // 90 px: диаметр фишки на холсте
    swap('an-ca', chip('chip_navy'));
    swap('an-cv', chip('chip_purple'));
    swap('an-cn', chip('chip_lime'));
    // лоток: клетки спрайта (cells) ложатся на клетки сетки 36 px, по которым anim раскладывает фишки
    const c = items!.tray.cells as number[][], sx = 144 / (c[9][0] - c[0][0]), sy = 36 / (c[9][1] - c[0][1]);
    // у спрайта лотка белая подложка вокруг рамки: обрезаем по рамке (px 26..593 × 43..266)
    const X = (v: number) => 18 + (v - c[0][0]) * sx, Y = (v: number) => 18 + (v - c[0][1]) * sy;
    const clip = `<clipPath id="m3-trc"><rect x="${X(26).toFixed(1)}" y="${Y(43).toFixed(1)}" width="${(X(593) - X(26)).toFixed(1)}" height="${(Y(266) - Y(43)).toFixed(1)}" rx="${(34 * sx).toFixed(1)}"/></clipPath>`;
    swap('an-tray', `${clip}<g clip-path="url(#m3-trc)">${withShadow('tray', c[0][0], c[0][1], 18, 18, sx, sy)}</g>`);
    const stick = withShadow('stick', items!.stick.anchor[0], items!.stick.anchor[1], 0, 0, 76 / 306, 76 / 306, ' transform="rotate(90)"');
    swap('an-sa', stick);
    swap('an-sv', stick);
  };

  /* табличка: три куска (края без растяжения, середина тянется), чтобы рамка не искажалась */
  const plate = (w: number, h: number) => {
    const L = 17, T = 19, R = 513, B = 231, E = 70, k = h / (B - T), e = E * k, href = src('plate');
    const part = (vx: number, vw: number, x: number, ww: number) =>
      `<svg x="${(x - w / 2).toFixed(2)}" y="${(-h / 2).toFixed(2)}" width="${ww.toFixed(2)}" height="${h}" viewBox="${vx} ${T} ${vw} ${B - T}" preserveAspectRatio="none"><image href="${href}" width="530" height="250"/></svg>`;
    return part(L, E, 0, e) + part(L + E, R - L - 2 * E, e - 0.3, w - 2 * e + 0.6) + part(R - E, E, w - e, e);
  };

  /** Спрайты в элементах одного интерактива (вызывается на каждом шаге: anim-core мог перерисовать SVG). */
  const dress = (an: HTMLElement) => {
    const svg = an.querySelector('.an-live .an-svg');
    if (!svg || !items) return;
    const put = (k: string, html: string, key = '1') => {
      const el = svg.querySelector<SVGGElement>(`[data-k="${k}"]`), fx = el?.firstElementChild;
      if (!el || !fx || el.dataset.m3 === key) return;
      fx.querySelector(':scope > .m3-3d')?.remove();
      fx.appendChild(g(html));
      el.dataset.m3 = key;
    };
    // таблички под числами
    svg.querySelectorAll<SVGPathElement>('path.an-s.card').forEach((p) => {
      const b = p.getBBox(), k = p.closest('[data-k]')!.getAttribute('data-k')!;
      put(k, plate(Math.round(b.width), Math.round(b.height)), `${Math.round(b.width)}x${Math.round(b.height)}`);
    });
    const kind = an.dataset.an;
    if (kind === 'equal-scales') {
      // стойка: точка подвеса коромысла в (210, 70), низ около y = 222
      const b = items!.scale_base;
      put('post', withShadow('scale_base', b.pivot[0], b.pivot[1], 210, 70, 0.5, 152 / (457 - b.pivot[1])));
      // коромысло вращается вокруг pivot, концы на расстоянии 150 от центра (как в equal-scales.ts)
      const m = items!.scale_beam;
      put('beam', img('scale_beam', m.pivot[0], m.pivot[1], 0, 0, 150 / (m.pivot[0] - m.left[0])));
      // чаша висит точкой hang на конце коромысла, дно (plate) на 85 ниже
      const n = items!.scale_pan, sy = 85 / (n.plate[1] - n.hang[1]);
      for (const k of ['panL', 'panR']) put(k, img('scale_pan', n.hang[0], n.hang[1], 0, 0, sy * 1.2, sy));
      put('pivot', '');
    } else if (kind === 'staircase') {
      // ступенька-кубик на каждой колонне: верх (top) на уровне площадки, ширина 20
      const s = items!.step_navy, k = 20 / 176;
      let html = '';
      for (let v = 0; v <= 20; v++) html += img(v === 10 ? 'step_lime' : v % 2 ? 'step_purple' : 'step_navy', s.top[0], s.top[1], 10 + 20 * v, 222 - 6 * v, k);
      put('stairs', html);
    }
  };

  // печать: в общих спрайтах снова плоский SVG
  const print = (flat: boolean) => document.querySelectorAll('.an-defs .m3-flat, .an-defs .m3-def3d').forEach((e) => e.setAttribute('display', e.classList.contains('m3-flat') === flat ? 'inline' : 'none'));
  addEventListener('beforeprint', () => print(true));
  addEventListener('afterprint', () => print(false));

  const near = new Set<HTMLElement>();
  const load = () => (loading ??= fetch(`${base}manifest.json`).then((r) => (r.ok ? r.json() : Promise.reject())).then((m: { items: Record<string, Prop> }) => {
    items = m.items;
    defs();
    document.documentElement.classList.add('m3-props');
  }));
  const io = new IntersectionObserver((es) => {
    for (const e of es) {
      if (!e.isIntersecting) continue;
      const an = e.target as HTMLElement;
      io.unobserve(an);
      near.add(an);
      load().then(() => dress(an), () => {});
    }
  }, { rootMargin: '600px 0px' });
  document.querySelectorAll<HTMLElement>('.an').forEach((an) => io.observe(an));
  document.addEventListener('an:step', (e) => { const an = e.target as HTMLElement; if (items && near.has(an)) dress(an); });
}
