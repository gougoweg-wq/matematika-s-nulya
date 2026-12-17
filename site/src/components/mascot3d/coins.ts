/* Физика монет (matter-js, грузится лениво: только когда весы, лоток или тарелка рядом с экраном).
   Весы (вид сбоку): у каждой чаши свой мир в её координатах. Дно (неглубокая чаша по дуге переднего обода) и стенки неподвижны
   относительно чаши, поэтому монеты едут вместе с ней. Монета: тонкая плашка, лёжа рисуется спрайтом coin_*_flat или *_tilt1..3
   по углу тела. Передний обод (спрайт чаши под clip-path) лежит поверх монет. Коромысло наклоняется по разнице веса пружиной.
   Лоток и тарелка (вид сверху): мир в плоскости стола без тяжести, стенки клеток и тарелок; высота над столом считается отдельно.
   Мир шагает, только пока что-то движется. Разброс детерминированный (seed по ключу монеты), поэтому шаг каждый раз одинаковый.
   prefers-reduced-motion: монеты сразу встают туда, где успокоились бы. */
import type * as MatterNS from 'matter-js';
import { ends, TILT } from '../anim/equal-scales';
import { cellXY } from '../anim/make-ten';

type M = typeof MatterNS;
type Body = MatterNS.Body;
type Engine = MatterNS.Engine;
interface Prop { file: string; file2x: string; w: number; h: number; [p: string]: any }
export interface Ctx {
  items: Record<string, Prop>;
  src: (n: string) => string;
  img: (n: string, ax: number, ay: number, x: number, y: number, sx: number, sy?: number, extra?: string) => string;
  sky: () => SVGSVGElement;
}

const NS = 'http://www.w3.org/2000/svg';
const COIN: Record<string, string> = { 'an-ca': 'navy', 'an-cv': 'purple', 'an-cn': 'lime' };
export const TILTS = [0, 22, 45, 68]; // углы спрайтов flat, tilt1..3 (props.py)
const D = 20, H = 5; // монета на весах: диаметр и толщина тела (единицы сцены); спрайт 90 px = D
const R = 13; // фишка на столе: радиус
const SUB = 1000 / 180; // шаг мира, мс: тонкие монеты не проскакивают друг сквозь друга
const G_UP = 1500; // тяжесть для высоты над столом, ед/с²

/** Повторяемый разброс: одна и та же монета на одном и том же шаге летит одинаково. */
export function rng(seed: string): () => number {
  let h = 2166136261;
  for (let i = 0; i < seed.length; i++) h = Math.imul(h ^ seed.charCodeAt(i), 16777619);
  return () => {
    h = (h + 0x6d2b79f5) | 0;
    let t = Math.imul(h ^ (h >>> 15), 1 | h);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** Спрайт лежащей монеты по углу тела (градусы): номер в TILTS, остаток поворота, зеркально ли. Монета симметрична на 180°. */
export function pose(deg: number): { k: number; rest: number; mirror: boolean } {
  const a = ((((deg + 90) % 180) + 180) % 180) - 90, m = Math.abs(a);
  let k = 0;
  for (let i = 1; i < TILTS.length; i++) if (Math.abs(m - TILTS[i]) < Math.abs(m - TILTS[k])) k = i;
  return { k, rest: m - TILTS[k], mirror: a < 0 };
}

/** Наклон коромысла по разнице веса d = справа минус слева (плюс: правая чаша ниже). */
export const tiltOf = (d: number) => (d ? Math.sign(d) * TILT * Math.min(1.4, 0.8 + 0.2 * Math.abs(d)) : 0);

/** Стиль элемента anim: где стоит, масштаб, прозрачность, задержка. */
const parse = (el: Element) => {
  const s = el.getAttribute('style') ?? '';
  const t = /translate\(([-\d.]+)px,\s*([-\d.]+)px\)\s*rotate\(([-\d.]+)deg\)\s*scale\(([-\d.]+),\s*([-\d.]+)\)/.exec(s);
  return { x: t ? +t[1] : 0, y: t ? +t[2] : 0, rot: t ? +t[3] : 0, s: t ? +t[4] : 1, o: +(/opacity:\s*([\d.]+)/.exec(s)?.[1] ?? 1), d: +(/--d:\s*([\d.]+)ms/.exec(s)?.[1] ?? 0) };
};

interface Coin {
  key: string; el: SVGGElement; use: SVGUseElement; col: string; href: string;
  body: Body; bin: Bin; landed: boolean; t0: number; land?: () => void;
  fly: SVGGElement | null; // весы: монета в полёте над маскотом (лист вращения)
  ox: number; oy: number; h: number; vh: number; tilt: number; // стол: место клетки, высота, наклон
}
interface Bin { eng: Engine; pan?: SVGGElement; front?: SVGGElement; k?: 'panL' | 'panR'; walls: Body[]; geo?: Geo; wkey?: string }
interface Geo { cy: number; rx: number; ry: number; inX: number; t: number } // дуга обода (центр по y, полуоси), стенка, толщина обода
interface World {
  an: HTMLElement; svg: SVGSVGElement; kind: string; bins: Bin[]; coins: Map<string, Coin>;
  th: number; tv: number; beam?: SVGGElement; pans?: SVGGElement[]; // коромысло: угол и скорость
  mo: MutationObserver; queued: boolean; seed: string;
}

export function coinPhysics(ctx: Ctx) {
  let Mx: M | null = null, loading: Promise<M> | null = null;
  const worlds = new Map<HTMLElement, World>();
  const calm = () => matchMedia('(prefers-reduced-motion: reduce)').matches, now = () => performance.now();
  const load = () => (loading ??= import('matter-js').then((m) => (Mx = ((m as any).default ?? m) as M)));
  const has = () => TILTS.every((_, k) => ctx.items[`coin_navy_${k ? `tilt${k}` : 'flat'}`]) && !!ctx.items.scale_pan?.rimF;

  /* спрайты лежащих монет (вид спереди) в общий <defs>: как фишка, диаметр 26 при масштабе 1 */
  const defs = () => {
    const ca = document.getElementById('an-ca');
    if (!ca || document.getElementById('m3-cs-navy-0')) return;
    for (const col of ['navy', 'purple', 'lime']) TILTS.forEach((_, k) => {
      const n = `coin_${col}_${k ? `tilt${k}` : 'flat'}`, g = document.createElementNS(NS, 'g');
      g.id = `m3-cs-${col}-${k}`;
      g.innerHTML = ctx.img(n, ctx.items[n].anchor[0], ctx.items[n].anchor[1], 0, 0, 26 / 90);
      ca.parentNode!.appendChild(g);
      new Image().src = ctx.src(n);
    });
  };

  /* весы: геометрия чаши в её координатах (как в props.ts: точка подвеса hang в (0, dy), sx = 1.2 sy) */
  const panGeo = () => {
    const m = ctx.items.scale_beam, n = ctx.items.scale_pan, mk = 150 / (m.pivot[0] - m.left[0]), dy = (m.left[1] - m.pivot[1]) * mk;
    const sy = (85 - dy) / (n.plate[1] - n.hang[1]), sx = sy * 1.2;
    const X = (p: number[]) => (p[0] - n.hang[0]) * sx, Y = (p: number[]) => dy + (p[1] - n.hang[1]) * sy;
    const geo: Geo = { cy: (Y(n.rimF) + Y(n.rimB)) / 2, rx: (X(n.rimR) - X(n.rimL)) / 2, ry: (Y(n.rimF) - Y(n.rimB)) / 2, inX: X(n.inR), t: 1.6 };
    return { geo, dy, sx, sy, n };
  };
  /** Дно чаши: неглубокая миска вдоль переднего обода (монета наполовину видна над ним), к стенкам поднимается. */
  const bowlY = (g: Geo, x: number) => g.cy + g.ry * Math.sqrt(Math.max(0, 1 - (x / g.rx) ** 2)) + H * 0.3;
  const sideWalls = (M: M, g: Geo): Body[] => {
    const o = { isStatic: true, friction: 0.5, restitution: 0.2 }, out: Body[] = [], N = 12, T = 24;
    for (let i = 0; i < N; i++) {
      const x0 = -g.inX + (2 * g.inX * i) / N, x1 = -g.inX + (2 * g.inX * (i + 1)) / N, y0 = bowlY(g, x0), y1 = bowlY(g, x1);
      const a = Math.atan2(y1 - y0, x1 - x0), len = Math.hypot(x1 - x0, y1 - y0) + 1;
      out.push(M.Bodies.rectangle((x0 + x1) / 2 - Math.sin(a) * (T / 2), (y0 + y1) / 2 + Math.cos(a) * (T / 2), len, T, { ...o, angle: a }));
    }
    const top = g.cy - g.ry - 34, bot = g.cy + g.ry + 20; // стенки выше обода невидимы: горка не вываливается
    for (const sgn of [-1, 1]) out.push(M.Bodies.rectangle(sgn * (g.inX + 10), (top + bot) / 2, 20, bot - top, o));
    return out;
  };
  const frontOf = (w: World, k: 'panL' | 'panR', p: ReturnType<typeof panGeo>) => {
    const { geo: g, dy, sx, sy, n } = p, id = `m3-pf-${Math.random().toString(36).slice(2, 8)}`, t = g.t + 0.6;
    const el = document.createElementNS(NS, 'g');
    el.setAttribute('class', 'm3-front');
    el.setAttribute('pointer-events', 'none');
    el.setAttribute('display', 'none');
    el.dataset.pan = k;
    // всё ниже передней дуги обода (с самим ободом): стенка чаши перед монетами
    const d = `M${(-g.rx - 2).toFixed(1)} ${(g.cy - t).toFixed(1)}A${(g.rx + 2).toFixed(1)} ${(g.ry + 0.5).toFixed(1)} 0 0 0 ${(g.rx + 2).toFixed(1)} ${(g.cy - t).toFixed(1)}V${(dy + (n.h - n.hang[1]) * sy + 4).toFixed(1)}H${(-g.rx - 2).toFixed(1)}Z`;
    el.innerHTML = `<clipPath id="${id}"><path d="${d}"/></clipPath><g clip-path="url(#${id})">${ctx.img('scale_pan', n.hang[0], n.hang[1], 0, dy, sx, sy)}</g>`;
    w.svg.insertBefore(el, w.svg.querySelector('[data-k="pivot"]'));
    return el;
  };

  const engine = (M: M, side: boolean) => {
    const e = M.Engine.create({ enableSleeping: true, positionIterations: 10, velocityIterations: 8 });
    e.gravity.y = side ? 1 : 0; // 1000 ед/с²
    return e;
  };

  const make = (an: HTMLElement, M: M): World | null => {
    const svg = an.querySelector<SVGSVGElement>('.an-live .an-svg'), kind = an.dataset.an ?? '';
    if (!svg) return null;
    const w: World = { an, svg, kind, bins: [], coins: new Map(), th: 0, tv: 0, mo: new MutationObserver(() => queue(w)), queued: false, seed: an.dataset.params ?? '' };
    if (kind === 'equal-scales') {
      const p = panGeo();
      for (const k of ['panL', 'panR'] as const) {
        const pan = svg.querySelector<SVGGElement>(`[data-k="${k}"]`)!, eng = engine(M, true);
        const walls = sideWalls(M, p.geo);
        M.Composite.add(eng.world, walls);
        w.bins.push({ eng, pan, k, walls, geo: p.geo, front: frontOf(w, k, p) });
        hook(eng, w);
      }
      w.beam = svg.querySelector<SVGGElement>('[data-k="beam"]')!;
      w.pans = w.bins.map((b) => b.pan!);
      w.th = parse(w.beam).rot;
      [w.beam, ...w.pans].forEach((e) => e.classList.add('m3-js'));
    } else {
      const eng = engine(M, false);
      w.bins.push({ eng, walls: [] });
      hook(eng, w);
    }
    w.mo.observe(an, { subtree: true, attributes: true, attributeFilter: kind === 'equal-scales' ? ['class'] : ['class', 'style'] });
    return w;
  };
  /** Первое касание: монета легла (звук, на весах вместо листа вращения спрайт лежащей монеты). */
  const hook = (eng: Engine, w: World) => Mx!.Events.on(eng, 'collisionStart', (e) => {
    for (const p of e.pairs) for (const b of [p.bodyA, p.bodyB]) {
      const c = [...w.coins.values()].find((c) => c.body === b.parent);
      if (c && !c.landed && w.kind === 'equal-scales') touch(c);
    }
  });
  const touch = (c: Coin) => {
    c.landed = true;
    c.fly?.remove();
    c.fly = null;
    c.use.style.visibility = '';
    c.land?.();
  };

  /* стенки клеток (лоток) и тарелок: кольцо из плашек вокруг каждой */
  const ring = (M: M, cx: number, cy: number, rx: number, ry: number, n = 14): Body[] => {
    const out: Body[] = [];
    for (let i = 0; i < n; i++) {
      const a0 = (2 * Math.PI * i) / n, a1 = (2 * Math.PI * (i + 1)) / n, T = 8;
      const x0 = cx + rx * Math.cos(a0), y0 = cy + ry * Math.sin(a0), x1 = cx + rx * Math.cos(a1), y1 = cy + ry * Math.sin(a1);
      const a = Math.atan2(y1 - y0, x1 - x0), nx = Math.sin(a), ny = -Math.cos(a); // наружу (обход по часовой при y вниз)
      out.push(M.Bodies.rectangle((x0 + x1) / 2 + nx * (T / 2), (y0 + y1) / 2 + ny * (T / 2), Math.hypot(x1 - x0, y1 - y0) + 2, T, { isStatic: true, angle: a, restitution: 0.35 }));
    }
    return out;
  };
  /** Лоток: стенки клеток. Тарелки без стенок: фишки лежат в середине и толкают только друг друга (при раскладке тарелки
   *  меняются, и стенка старой тарелки зажала бы фишки новой). */
  const planeWalls = (w: World) => {
    const M = Mx!, b = w.bins[0];
    if (w.kind !== 'make-ten' || b.wkey) return;
    for (const f of [1, 2] as const) for (let c = 0; c < 10; c++) { const [x, y] = cellXY(f, c); b.walls.push(...ring(M, x, y, R + 3, R + 3, 10)); }
    M.Composite.add(b.eng.world, b.walls);
    b.wkey = 'tray';
  };

  /* монеты */
  const coinEls = (w: World) => [...w.svg.querySelectorAll<SVGUseElement>('.an-i > .an-fx > .an-s use[href^="#an-c"], .an-i > .an-fx > .an-s use[href^="#m3-cs-"]')];
  const colOf = (u: SVGUseElement) => u.dataset.m3h ?? u.getAttribute('href')!;
  const binOf = (w: World, key: string) => (w.kind === 'equal-scales' ? w.bins[key.startsWith('l') ? 0 : 1] : w.bins[0]);
  const add = (w: World, el: SVGGElement, use: SVGUseElement, at?: { x: number; y: number; vx: number; vy: number }, land?: () => void): Coin => {
    const M = Mx!, key = el.dataset.k!, bin = binOf(w, key), r = rng(`${w.seed}|${key}`), p = parse(el), href = colOf(use);
    use.dataset.m3h = href;
    let body: Body, c: Coin;
    if (bin.geo) {
      const g = bin.geo, lim = g.inX - D / 2 - 1;
      // куда метит: место фишки в кадре относительно чаши (центр чаши x = 210 ∓ 150) и разброс
      const aim = Math.max(-lim, Math.min(lim, p.x - (210 + (bin.k === 'panL' ? -150 : 150)) + (r() - 0.5) * 6));
      const st = at ?? { x: aim, y: g.cy - g.ry - 46 - r() * 10, vx: 0, vy: 0 };
      if (at) { // из руки: дуга через верх, чтобы перелететь обод и упасть в aim
        const top = Math.min(st.y, g.cy - g.ry - 40) - 8, vy = -Math.sqrt(2 * 1000 * Math.max(0, st.y - top));
        const tl = (-vy + Math.sqrt(vy * vy + 2 * 1000 * Math.max(1, bowlY(g, aim) - st.y))) / 1000;
        st.vy = vy;
        st.vx = (aim - st.x) / tl;
      }
      body = M.Bodies.rectangle(st.x, st.y, D, H, { chamfer: { radius: H * 0.45 }, friction: 0.55, frictionStatic: 0.9, frictionAir: 0.004, restitution: 0.22, density: 0.002, angle: (r() - 0.5) * 0.5 });
      M.Body.setVelocity(body, { x: st.vx / 60, y: st.vy / 60 });
      M.Body.setAngularVelocity(body, (r() - 0.5) * 0.12);
      c = { key, el, use, col: COIN[href.slice(1)] ?? 'navy', href, body, bin, landed: false, t0: performance.now(), land, fly: null, ox: 0, oy: 0, h: 0, vh: 0, tilt: 0 };
      if (!calm()) {
        c.fly = flyEl(c);
        use.style.visibility = 'hidden';
      }
    } else {
      const ang = r() * Math.PI * 2, rad = 1 + r() * 2.5, v = at ? at.vx : 0;
      body = M.Bodies.circle(p.x + Math.cos(ang) * rad, p.y + Math.sin(ang) * rad, R, { friction: 0.1, frictionAir: 0.09, restitution: 0.4 });
      M.Body.setVelocity(body, { x: (v * 0.35 + (r() - 0.5) * 60) / 60, y: (r() - 0.5) * 40 / 60 });
      c = { key, el, use, col: '', href, body, bin, landed: true, t0: performance.now(), fly: null, ox: p.x, oy: p.y, h: at ? 0 : 30 + r() * 10, vh: at ? 150 + r() * 40 : 0, tilt: (r() - 0.5) * 14 };
    }
    M.Composite.add(bin.eng.world, body);
    w.coins.set(key, c);
    if (bin.geo) { el.classList.add('m3-js'); bin.front?.removeAttribute('display'); }
    if (calm()) settle(w);
    kick();
    return c;
  };
  const remove = (w: World, c: Coin) => {
    const M = Mx!;
    M.Composite.remove(c.bin.eng.world, c.body);
    for (const b of M.Composite.allBodies(c.bin.eng.world)) M.Sleeping.set(b, false); // кто лежал сверху, осядет
    c.fly?.remove();
    c.use.style.visibility = '';
    w.coins.delete(c.key);
    if (c.bin.geo) {
      c.el.style.transform = ''; // дальше CSS: монета улетает вверх и тает с того места, где лежала
      c.el.classList.remove('m3-js');
      if (![...w.coins.values()].some((o) => o.bin === c.bin)) c.bin.front?.setAttribute('display', 'none');
    } else c.el.querySelector('.an-s')?.removeAttribute('transform');
    kick();
  };
  const reset = (w: World) => {
    for (const c of [...w.coins.values()]) remove(w, c);
    w.mo.disconnect();
    w.bins.forEach((b) => b.front?.remove());
    worlds.delete(w.an);
  };

  /** Лист вращения над маскотом: монета летит из руки, пока не коснулась чаши. */
  const flyEl = (c: Coin) => {
    const p = ctx.items[`coin_${c.col}_spin`], k = D / 90, g = document.createElementNS(NS, 'g');
    g.setAttribute('class', 'm3-coin');
    g.innerHTML = `<svg width="${(p.w * k).toFixed(2)}" height="${(p.h * k).toFixed(2)}" viewBox="0 0 ${p.w} ${p.h}" overflow="hidden"><image href="${ctx.src(`coin_${c.col}_spin`)}" width="${p.w * p.cols}" height="${p.h * Math.ceil(p.frames / p.cols)}"/></svg>`;
    ctx.sky().appendChild(g);
    return g;
  };

  /* что видно на шаге: новые монеты падают (если их не несёт маскот), ушедшие улетают, переехавшие едут со своим сдвигом */
  const sync = (w: World) => {
    const go = w.an.classList.contains('an-go');
    if (w.kind !== 'equal-scales') planeWalls(w);
    const seen = new Set<string>();
    for (const u of coinEls(w)) {
      const el = u.closest<SVGGElement>('.an-i')!, key = el.dataset.k!, p = parse(el), fx = el.firstElementChild as SVGElement;
      let c = w.coins.get(key);
      seen.add(key);
      if (c && c.el !== el) { reset(w); return; } // SVG перерисован (новые числа)
      const on = go && p.o > 0.5, wait = el.classList.contains('an-wait') || !!fx.style.transform;
      if (!on || (c && wait)) { if (c) remove(w, c); if (!c && u.dataset.m3h && wait) restore(u); continue; }
      if (c) {
        if (!c.bin.geo && (Math.abs(p.x - c.ox) > 0.5 || Math.abs(p.y - c.oy) > 0.5)) { // переехала в другую клетку или тарелку
          Mx!.Body.setPosition(c.body, { x: c.body.position.x - c.ox + p.x, y: c.body.position.y - c.oy + p.y });
          c.ox = p.x; c.oy = p.y;
          Mx!.Sleeping.set(c.body, false);
          kick();
        }
        continue;
      }
      if (wait || el.dataset.m3t) continue;
      // появилась без маскота: падает сверху, по очереди, как в кадре (задержка --d)
      const dl = calm() ? 0 : p.d;
      el.dataset.m3t = '1';
      u.style.visibility = 'hidden'; // пока ждёт своей очереди, не стоит на месте из кадра
      setTimeout(() => { delete el.dataset.m3t; u.style.visibility = ''; if (worlds.get(w.an) === w && !w.coins.has(key) && el.isConnected) { const q = parse(el); if (q.o > 0.5 && !el.classList.contains('an-wait')) add(w, el, u); } }, dl);
    }
    for (const c of [...w.coins.values()]) if (!seen.has(c.key)) remove(w, c);
    draw(w);
  };
  const restore = (u: SVGUseElement) => { u.setAttribute('href', u.dataset.m3h!); delete u.dataset.m3h; };
  const queue = (w: World) => {
    if (w.queued) return;
    w.queued = true;
    requestAnimationFrame(() => { w.queued = false; if (worlds.get(w.an) === w) sync(w); });
  };

  /* кадр */
  const weights = (w: World) => {
    let d = 0;
    for (const c of w.coins.values()) if (c.landed) d += c.key.startsWith('r') ? 1 : -1;
    return d;
  };
  const draw = (w: World) => {
    if (w.kind === 'equal-scales') {
      const e = ends(w.th);
      w.beam!.style.transform = `translate(210px, 70px) rotate(${w.th.toFixed(2)}deg) scale(1, 1)`;
      w.bins.forEach((b, i) => {
        const [x, y] = i ? e.r : e.l;
        b.pan!.style.transform = `translate(${x.toFixed(2)}px, ${y.toFixed(2)}px) rotate(0deg) scale(1, 1)`;
        b.front!.setAttribute('transform', `translate(${x.toFixed(2)} ${y.toFixed(2)})`);
      });
      const order: Coin[] = [];
      for (const c of w.coins.values()) {
        const [px, py] = c.key.startsWith('l') ? e.l : e.r, b = c.body;
        if (c.fly) {
          const m = c.bin.pan!.getScreenCTM(), p = ctx.items[`coin_${c.col}_spin`], k = D / 90, f = Math.floor((performance.now() - c.t0) / 33) % p.frames;
          if (m) c.fly.setAttribute('transform', `matrix(${m.a} ${m.b} ${m.c} ${m.d} ${m.e.toFixed(1)} ${m.f.toFixed(1)})`);
          const box = c.fly.firstElementChild!;
          box.setAttribute('x', (b.position.x - p.anchor[0] * k).toFixed(2));
          box.setAttribute('y', (b.position.y - p.anchor[1] * k).toFixed(2));
          box.setAttribute('viewBox', `${(f % p.cols) * p.w} ${Math.floor(f / p.cols) * p.h} ${p.w} ${p.h}`);
          continue;
        }
        order.push(c);
        if (c.el.classList.contains('an-drag')) continue; // ребёнок тащит монету
        const q = pose((b.angle * 180) / Math.PI), s = D / 26, href = `#m3-cs-${c.col}-${q.k}`;
        if (c.use.getAttribute('href') !== href) c.use.setAttribute('href', href);
        c.el.style.transform = `translate(${(px + b.position.x).toFixed(2)}px, ${(py + b.position.y).toFixed(2)}px) rotate(0deg) scale(${(q.mirror ? -s : s).toFixed(3)}, ${s.toFixed(3)}) rotate(${q.rest.toFixed(1)}deg)`;
      }
      // кто выше в горке, тот рисуется позже (перед передним ободом)
      order.sort((a, b) => b.body.position.y - a.body.position.y);
      const ref = w.bins[0].front!;
      let prev: Element | null = null, sorted = true;
      for (const c of order) { if (prev && prev.compareDocumentPosition(c.el) & Node.DOCUMENT_POSITION_PRECEDING) { sorted = false; break; } prev = c.el; }
      if (!sorted) for (const c of order) w.svg.insertBefore(c.el, ref);
    } else {
      for (const c of w.coins.values()) {
        const b = c.body, ang = c.tilt + (b.angle * 180) / Math.PI * 0.15;
        c.el.querySelector('.an-s')?.setAttribute('transform', `translate(${(b.position.x - c.ox).toFixed(2)} ${(b.position.y - c.oy - c.h).toFixed(2)}) rotate(${ang.toFixed(1)})`);
      }
    }
  };

  /* шаги мира: только пока что-то движется */
  let raf = 0, last = 0, acc = 0;
  const kick = () => { if (!raf) { last = performance.now(); acc = 0; raf = requestAnimationFrame(tick); } };
  const busy = (w: World) => {
    if (w.kind === 'equal-scales' && (Math.abs(w.th - tiltOf(weights(w))) > 0.02 || Math.abs(w.tv) > 0.02)) return true;
    for (const c of w.coins.values()) if (c.fly || !c.body.isSleeping || c.h > 0 || c.vh) return true;
    return false;
  };
  const step = (w: World, dt: number) => {
    for (const b of w.bins) Mx!.Engine.update(b.eng, dt * 1000);
    for (const c of w.coins.values()) {
      if (c.bin.geo) {
        if (c.fly && c.body.position.y > c.bin.geo.cy + c.bin.geo.ry + 30) touch(c); // на всякий случай: не висеть в полёте вечно
        // в объёме монета на ребре не устоит (упадёт вглубь): первые 2 с после броска её мягко клонит плашмя
        const a = (((((c.body.angle * 180) / Math.PI + 90) % 180) + 180) % 180) - 90;
        if (c.landed && Math.abs(a) > 25 && now() - c.t0 < 2000) Mx!.Body.setAngularVelocity(c.body, Mx!.Body.getAngularVelocity(c.body) - Math.sign(a) * 0.004);
        continue;
      }
      if (!c.h && !c.vh) continue;
      c.vh -= G_UP * dt; c.h += c.vh * dt;
      if (c.h <= 0) { c.h = 0; c.vh = -c.vh * 0.42; if (c.vh < 45) c.vh = 0; }
    }
    if (w.kind === 'equal-scales') { // пружина с лёгким перелётом: ω ≈ 7,7 рад/с, затухание 0,4
      const k = 60, cd = 6.2;
      w.tv += (-k * (w.th - tiltOf(weights(w))) - cd * w.tv) * dt;
      w.th += w.tv * dt;
    }
  };
  const tick = (now: number) => {
    acc = Math.min(acc + (now - last), 100);
    last = now;
    let any = false;
    for (const w of worlds.values()) {
      if (!w.an.isConnected) { reset(w); continue; }
      let n = 0;
      for (let a = acc; a >= SUB; a -= SUB) { step(w, SUB / 1000); n++; }
      if (n || busy(w)) draw(w);
      if (busy(w)) any = true;
    }
    acc %= SUB;
    if (!any) {
      for (const w of worlds.values()) if (w.kind === 'equal-scales') { w.th = tiltOf(weights(w)); w.tv = 0; draw(w); }
      raf = 0;
      return;
    }
    raf = requestAnimationFrame(tick);
  };
  /** Без движения: сразу туда, где монеты успокоились бы. */
  const settle = (w: World) => {
    for (let i = 0; i < 900 && busy(w); i++) step(w, SUB / 1000);
    for (const c of w.coins.values()) { if (c.fly) touch(c); c.h = 0; c.vh = 0; }
    if (w.kind === 'equal-scales') { w.th = tiltOf(weights(w)); w.tv = 0; }
    draw(w);
  };

  const world = (an: HTMLElement) => {
    const w = worlds.get(an);
    if (w && w.svg.isConnected && w.svg === an.querySelector('.an-live .an-svg')) return w;
    if (w) reset(w);
    const nw = make(an, Mx!);
    if (nw) worlds.set(an, nw);
    return nw;
  };
  const coinOf = (fx: SVGElement) => {
    const el = fx.parentElement as SVGGElement | null, an = el?.closest<HTMLElement>('.an'), u = fx.querySelector<SVGUseElement>('use[href^="#an-c"], use[href^="#m3-cs-"]');
    const w = an && worlds.get(an);
    return w && el && u ? { w, el, u } : null;
  };

  return {
    /** Мир для интерактива: весы, лоток, тарелка. Вызывается на каждом шаге (после кадра anim-core). */
    sync(an: HTMLElement) {
      if (!['equal-scales', 'make-ten', 'split-number'].includes(an.dataset.an ?? '') || !has()) return;
      if (!Mx) { load().then(() => { defs(); const w = world(an); if (w) sync(w); }, () => {}); return; }
      defs();
      const w = world(an);
      if (w) sync(w);
    },
    /** Весы: монета из руки маскота сразу становится телом. true: взяла на себя. */
    tossSide(fx: SVGElement, land: () => void): boolean {
      const o = coinOf(fx);
      if (!o || o.w.kind !== 'equal-scales') return false;
      const m = fx.getScreenCTM(), bin = binOf(o.w, o.el.dataset.k!), pm = bin.pan!.getScreenCTM();
      if (!m || !pm) return false;
      const p = new DOMPoint(m.e, m.f).matrixTransform(pm.inverse());
      fx.style.transition = '';
      fx.style.transform = '';
      o.w.coins.get(o.el.dataset.k!) && remove(o.w, o.w.coins.get(o.el.dataset.k!)!);
      add(o.w, o.el, o.u, { x: p.x, y: p.y, vx: 0, vy: 0 }, land);
      return true;
    },
    /** Лоток и тарелка: монета долетела до клетки (лист вращения кончился), дальше отскок и сдвиг в физике. vx: ед/с. */
    landPlane(fx: SVGElement, vx: number): boolean {
      const o = coinOf(fx);
      if (!o || o.w.kind === 'equal-scales' || o.w.coins.has(o.el.dataset.k!)) return false;
      add(o.w, o.el, o.u, { x: 0, y: 0, vx, vy: 0 });
      return true;
    },
    plane: (fx: SVGElement) => { const o = coinOf(fx); return !!o && o.w.kind !== 'equal-scales'; },
    side: (fx: SVGElement) => { const o = coinOf(fx); return !!o && o.w.kind === 'equal-scales'; },
  };
}
