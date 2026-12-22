/* Объёмные предметы для интерактивов (public/props: manifest.json + WebP из Blender).
   Плоский SVG остаётся в разметке: он нужен для печати, PDF и prefers-reduced-motion (тогда этот модуль не запускается).
   Фишки, лоток и палочки рисуются через <use>, поэтому достаточно один раз добавить спрайт в общий <defs>.
   Весы, ступеньки и таблички получают спрайт прямо в своём элементе (data-m3), плоская фигура под ним прячется (CSS).
   Картинки грузятся лениво: только когда интерактив близко к экрану. На телефоне берётся @1x. */

interface Prop { file: string; file2x: string; w: number; h: number; [p: string]: any }

import { coinPhysics } from './coins';

const NS = 'http://www.w3.org/2000/svg';
/** Ладошки (спрайты hand_l_*, px 1x): рамка поднятого пальца для тыка и кончик [поднятый, загнутый]; f0 большой палец, кончик сбоку. */
const FINGER_BOX = [[137, 161, 82, 64], [140, 75, 46, 51], [112, 59, 38, 55], [77, 70, 40, 51], [46, 97, 44, 42]];
// замер спрайтов мультяшной ладошки (props.py, HANDKEY): кончик поднятого пальца и верх загнутого, у большого пальца край справа
const FINGER_TIP = [[[219, 177], [143, 175]], [[173, 75], [158, 124]], [[133, 59], [128, 115]], [[93, 70], [97, 121]], [[62, 97], [73, 135]]];
/** Где стоит элемент anim (x, y, поворот) по его style. */
const at = (el: Element | null | undefined): [number, number, number] => {
  const m = /translate\(([-\d.]+)px,\s*([-\d.]+)px\)\s*rotate\(([-\d.]+)deg\)/.exec(el?.getAttribute('style') ?? '');
  return m ? [+m[1], +m[2], +m[3]] : [0, 0, 0];
};

/** Высота монеты над клеткой по кадрам 60 fps (вниз плюс, пол 0, единицы фишки радиуса 13): бросок из руки вверх,
    падение с гравитацией, 1–2 отскока с затуханием. x0: сколько лететь вбок, издалека дуга выше. hit: кадр первого касания. */
export function coinPath(y0: number, x0 = 0): { ys: number[]; hit: number } {
  const G = 1500, dt = 1 / 60, ys: number[] = [];
  let y = y0, v = -Math.max(260, Math.abs(x0) * 1.2, Math.sqrt(2 * G * Math.max(0, y0 + 12))), hits = 0, hit = 0; // из руки ниже клетки: подбросить выше пола
  for (let i = 0; i < 120; i++) {
    v += G * dt;
    y += v * dt;
    if (v > 0 && y >= 0) {
      y = 0;
      if (!hits++) hit = ys.length;
      v *= -0.5;
      if (hits > 2 || -v < 35) { ys.push(0); break; }
    }
    ys.push(y);
  }
  return { ys, hit };
}
const COIN: Record<string, string> = { 'an-ca': 'navy', 'an-cv': 'purple', 'an-cn': 'lime' };
/** Монета из руки маскота (stage.ts): fx уже сдвинут в руку на (x, y), монета летит в клетку, крутится (coin_*_spin)
    и встаёт статичной фишкой. land: первое касание. false: это не фишка или объёмных предметов нет. */
export let tossCoin: (fx: SVGElement, x: number, y: number, land: () => void) => boolean = () => false;

export function initProps(base: string): void {
  let items: Record<string, Prop> | null = null, loading: Promise<void> | null = null, phys: ReturnType<typeof coinPhysics> | null = null;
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
      const m = items!.scale_beam, mk = 150 / (m.pivot[0] - m.left[0]);
      put('beam', img('scale_beam', m.pivot[0], m.pivot[1], 0, 0, mk));
      // чаша висит точкой hang на крючке коромысла (left/right: чуть ниже линии через ось, куда ставит чашу anim),
      // дно (plate) на 85 ниже этой линии, как в equal-scales.ts: фишки лежат на дне
      const n = items!.scale_pan, dy = (m.left[1] - m.pivot[1]) * mk, sy = (85 - dy) / (n.plate[1] - n.hang[1]);
      for (const k of ['panL', 'panR']) put(k, img('scale_pan', n.hang[0], n.hang[1], 0, dy, sy * 1.2, sy));
      put('pivot', '');
    } else if (kind === 'staircase') {
      // ступенька-кубик на каждой колонне: верх (top) на уровне площадки, ширина 20
      const s = items!.step_navy, k = 20 / 176;
      let html = '';
      for (let v = 0; v <= 20; v++) html += img(v === 10 ? 'step_lime' : v % 2 ? 'step_purple' : 'step_navy', s.top[0], s.top[1], 10 + 20 * v, 222 - 6 * v, k);
      put('stairs', html);
    } else if (kind === 'finger-pairs') {
      // ладошки: ладонь и пальцы на общем холсте 240×330, якорь (108 | 132, 165). Левая рука: f0 большой … f4 мизинец,
      // правая зеркальна. Спрайт пальца лежит в своём элементе f0..f9 (туда же тык), обратный сдвиг/поворот ставит его на место.
      const S = 0.6, X0 = 80, Y0 = 150; // мультяшная ладошка крупнее в холсте: меньше масштаб, манжета кончается у низа рисунка
      const hx = (u: number, r: boolean) => (r ? 420 - X0 - S * (u - 108) : X0 + S * (u - 108)), hy = (v: number) => Y0 + S * (v - 165);
      const hand = (r: boolean, n: string) => img(`hand_${r ? 'r' : 'l'}_${n}`, r ? 132 : 108, 165, r ? 420 - X0 : X0, Y0, S, S, ' pointer-events="none"');
      put('palmL', `<g transform="translate(-89 -144)">${hand(false, 'palm')}</g>`);
      put('palmR', `<g transform="scale(-1 1) translate(-331 -144)">${hand(true, 'palm')}</g>`);
      for (let i = 0; i < 10; i++) {
        const r = i >= 5, j = r ? i - 5 : 4 - i, el = svg.querySelector(`[data-k="f${i}"]`), [x, y, rot] = at(el);
        const [bx, by, bw, bh] = FINGER_BOX[j], L = hx(r ? bx + bw : bx, r);
        put(`f${i}`, `<g class="m3-fc"><g transform="rotate(${-rot}) translate(${-x} ${-y})"><rect x="${L.toFixed(1)}" y="${hy(by).toFixed(1)}" width="${(bw * S).toFixed(1)}" height="${(bh * S).toFixed(1)}" fill="none" pointer-events="all"/>` +
          `<g class="m3-fup">${hand(r, `f${j}_up`)}</g><g class="m3-fdn">${hand(r, `f${j}_down`)}</g></g></g>`);
        // номер пальца над кончиком объёмного пальца (поднятого или загнутого)
        const n = svg.querySelector(`[data-k="n${i}"]`), t = n?.querySelector('text');
        if (!n || !t) continue;
        const [u, v] = FINGER_TIP[j][el?.querySelector('.an-s.fold') ? 1 : 0], [nx, ny] = at(n);
        const dx = j ? 0 : r ? -9 : 9, dy = j ? -12 : -1; // центр надписи (dominant-baseline: central) над кончиком
        t.setAttribute('x', (hx(u, r) + dx - nx).toFixed(1));
        t.setAttribute('y', (hy(v) + dy - ny).toFixed(1));
      }
    } else if (kind === 'ten-bundle') {
      // пучок из Blender (вертикально, как палочки в <defs>) стоит в резинке; маскот его «завязывает» (stage.ts, data-m3-tie),
      // в этот момент 10 палочек съезжаются к центру и тают (CSS: .m3-tied)
      const b = items!.bundle, band = svg.querySelector('[data-k="band"]');
      put('band', withShadow('bundle', b.anchor[0], b.anchor[1], 0, 0, 84 / 306, 84 / 306, ' transform="rotate(90)"')); // чуть крупнее палочки: пучок заметнее
      band?.setAttribute('data-m3-tie', '');
      svg.classList.toggle('m3-tied', /opacity:1/.test(band?.getAttribute('style') ?? ''));
      const [cx] = at(band);
      for (let i = 0; i < 10; i++) {
        const s = svg.querySelector<SVGGElement>(`[data-k="s${i}"]`);
        (s?.firstElementChild as SVGElement | null)?.style.setProperty('--m3-dx', `${(cx - at(s)[0]).toFixed(1)}px`);
      }
    }
    phys?.sync(an); // монеты в физике: весы, лоток, тарелка (coins.ts)
  };

  let over: SVGSVGElement | null = null;
  const sky = () => {
    if (over) return over;
    over = document.createElementNS(NS, 'svg');
    over.setAttribute('aria-hidden', 'true');
    over.style.cssText = 'position:fixed;inset:0;width:100%;height:100%;z-index:31;pointer-events:none;overflow:visible'; // над маскотом (.m3: 30)
    document.body.appendChild(over);
    return over;
  };
  tossCoin = (fx, x0, y0, land) => {
    if (phys?.side(fx)) return phys.tossSide(fx, land); // весы: монета сразу тело в чаше
    const u = fx.querySelector<SVGUseElement>('use[href^="#an-c"]'), c = COIN[u?.getAttribute('href')?.slice(1) ?? ''], n = `coin_${c}_spin`, p = items?.[n];
    if (!u || !p) return false;
    fx.style.transition = '';
    fx.style.transform = '';
    if (matchMedia('(prefers-reduced-motion: reduce)').matches) return true; // без движения: просто встаёт на место
    const k = 26 / 90, sh = items![`chip_${c}`].shadow as string | undefined, [ax, ay] = p.anchor;
    // тень фишки: свой файл на холсте фишки (128 px), отдельного предмета в manifest у неё нет
    const shImg = sh ? `<image href="${base}${hi ? sh.replace('.webp', '@2x.webp') : sh}" x="${(-64 * k).toFixed(2)}" y="${(-64 * k).toFixed(2)}" width="${(128 * k).toFixed(2)}" height="${(128 * k).toFixed(2)}"/>` : '';
    // тень лежит в клетке (под маскотом), сама монета летит в слое над маскотом: иначе её закрывает его рука
    const layer = g(`<g>${shImg}</g>`, 'm3-coin'), fly = g(`<svg width="${(p.w * k).toFixed(2)}" height="${(p.h * k).toFixed(2)}" viewBox="0 0 ${p.w} ${p.h}" overflow="hidden">` +
      `<image href="${src(n)}" width="${p.w * p.cols}" height="${p.h * Math.ceil(p.frames / p.cols)}"/></svg>`, 'm3-coin');
    layer.setAttribute('pointer-events', 'none');
    fx.appendChild(layer);
    sky().appendChild(fly);
    u.style.visibility = 'hidden'; // статичная фишка (и её тень) ждёт остановки
    const shG = layer.firstElementChild as SVGGElement, box = fly.firstElementChild as SVGSVGElement;
    const { ys, hit } = coinPath(y0, x0), end = ys.length - 1, t0 = performance.now(), plane = !!phys?.plane(fx), fin = plane ? Math.max(1, hit) : end;
    let landed = false;
    const tick = (now: number) => {
      const i = Math.min(end, Math.floor((now - t0) * 0.06)), x = x0 * Math.max(0, 1 - i / Math.max(1, hit)), y = ys[i], up = Math.min(1, -y / 30);
      if (!landed && i >= hit) {
        landed = true;
        land();
        // лоток и тарелка: коснулась клетки, дальше отскок, сдвиг и наклон в физике (coins.ts)
        if (plane) { layer.remove(); fly.remove(); u.style.visibility = ''; phys!.landPlane(fx, Math.max(-50, Math.min(50, (-x0 / Math.max(1, hit)) * 60))); return; }
      }
      // вращение тормозит к остановке (скорость падает линейно до нуля) и кончается ровно на целом обороте: кадр 0, лицом
      const f = Math.floor(p.frames * (1 - (1 - Math.min(1, i / fin)) ** 2)) % p.frames, m = (fx as SVGGraphicsElement).getScreenCTM();
      if (m) fly.setAttribute('transform', `matrix(${m.a} ${m.b} ${m.c} ${m.d} ${m.e.toFixed(1)} ${m.f.toFixed(1)})`); // клетка на экране (прокрутка)
      box.setAttribute('x', (x - ax * k).toFixed(2));
      box.setAttribute('y', (y - ay * k).toFixed(2));
      box.setAttribute('viewBox', `${(f % p.cols) * p.w} ${Math.floor(f / p.cols) * p.h} ${p.w} ${p.h}`);
      shG.setAttribute('transform', `translate(${x.toFixed(2)} 0) scale(${(1 - 0.45 * up).toFixed(3)})`); // тень на полу: выше монета, меньше и бледнее
      shG.setAttribute('opacity', (1 - 0.6 * up).toFixed(2));
      if (i < end && fx.isConnected) requestAnimationFrame(tick);
      else { layer.remove(); fly.remove(); u.style.visibility = ''; }
    };
    tick(t0); // сразу на месте руки, без кадра в углу экрана
    return true;
  };

  // печать: в общих спрайтах снова плоский SVG
  const print = (flat: boolean) => document.querySelectorAll('.an-defs .m3-flat, .an-defs .m3-def3d').forEach((e) => e.setAttribute('display', e.classList.contains('m3-flat') === flat ? 'inline' : 'none'));
  addEventListener('beforeprint', () => print(true));
  addEventListener('afterprint', () => print(false));

  const near = new Set<HTMLElement>();
  const load = () => (loading ??= fetch(`${base}manifest.json`).then((r) => (r.ok ? r.json() : Promise.reject())).then((m: { items: Record<string, Prop> }) => {
    items = m.items;
    phys = coinPhysics({ items, src, img, sky });
    defs();
    for (const c of Object.values(COIN)) new Image().src = src(`coin_${c}_spin`); // лист вращения нужен в момент броска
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
