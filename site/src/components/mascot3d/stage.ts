/* Режиссёр маскота на странице темы: влёт и приветствие, полёт рядом при прокрутке, показ и рисование маркером,
   вопросы по теме, финал. Сам маскот: клипы-спрайты из public/mascot (manifest.json + листы WebP), проигрываются
   сдвигом background-position, между клипами кроссфейд двух слоёв. В кадре анимации (rAF) нет чтений вёрстки,
   кроме scrollY: все прямоугольники и точки линий считаются заранее в координатах страницы.
   Правило сцены: рисует и кладёт он прямо на месте. Перед каждым штрихом, надписью, фишкой подлетает туда (дуга
   с пружиной, не дольше HOP_MAX), чуть уменьшается (PEN_ZOOM) и ведёт маркер обычной рукой: тело движется так, что
   кончик маркера (penTip кадра) всё время на конце линии. Рисунок готов: отлетает в сторону, и дальше тело на рисунок
   (.an-svg) не заходит. На широком экране он не залетает и на текст: в колонку входит только на высоте рисунка.
   Проверка правила: tests/e2e/mascot.spec.ts считает пересечения на каждом кадре, кроме работы (класс is-pen).
   Интерактивы: всё, что появляется на шаге, появляется от руки маскота (рисует контур, приносит фишки, пишет числа);
   он ведёт по схеме «я показываю, вместе, ты сам»: подсказывает после паузы, объясняет ошибку, хвалит.
   Его можно тыкнуть и перетащить в другой угол. Контуры, числа и стрелки он рисует клипом draw (клипы с длинной рукой
   draw_line / draw_circle / draw_scribble не используются), фишки несёт в руке (carry) и кладёт (place). Предметы объёмные: props.ts.
   Нет спрайтов: плоский маскот. prefers-reduced-motion: маскот стоит (poster.webp), клипы не грузятся. */

import { play } from '../anim/sound';
import { initProps, tossCoin } from './props';
import { sideOf, steady, steadyX } from './steady';

interface Clip { file: string; file1x?: string; frames: number; cols: number; loop: boolean; penTip: number[][] | null; penDown?: [number, number]; bodyDx?: number; release?: number; grab?: number }
interface Manifest { fps: number; frameW: number; frameH: number; clips: Record<string, Clip> }
interface Item { k: string; kind?: string; html?: string; o?: number; s?: number; sk?: string; fx?: string; delay?: number; cls: string; x: number; y: number; to?: [number, number] }
interface Pt { x: number; y: number }
interface Box { l: number; t: number; r: number; b: number }
/** Штрих: pts = точки линии в координатах страницы; with = соседние предметы, которые проявляются вместе с ним. */
interface Seg { g: Element; paths: SVGGeometryElement[]; lens: number[]; total: number; pts: number[]; dur: number; with: Seg[]; on: boolean }
/** lift: к следующему штриху далеко, летит клипом fly (близко скользит с маркером в руке). */
interface Job { root: HTMLElement; segs: Seg[]; i: number; t: number; inking: boolean; lift: boolean; after: () => void }
type Pose = 'idle' | 'wave' | 'points' | 'cheer' | 'think' | 'oops' | 'hint' | 'place' | 'explain' | 'grab' | 'land' | 'poke' | 'poke2';
interface StepInfo { step: number; items: Item[]; by?: string; task?: { keys: string[]; hint: string; need?: number } | null; tap?: (k: string) => void }
interface Drop { el: SVGElement; write: boolean; tie: boolean; at: Pt; ix: number; iy: number; s: number; w: number; t: number; dur: number; on: boolean; carry: number; held: boolean; pouch: number; pt: number; toss: boolean; wait: number }
interface Task { an: HTMLElement; keys: string[]; hint: string; tap: (k: string) => void; done: Set<string>; idleAt: number }

// поза → клип из manifest
const CLIPS: Record<Pose, string> = {
  idle: 'idle', wave: 'wave', points: 'point', cheer: 'cheer', think: 'think', oops: 'oops', hint: 'hint', place: 'place',
  explain: 'explain', grab: 'grabbed', land: 'land', poke: 'poke', poke2: 'poke2',
};
const HOLD = ['point', 'hint', 'place']; // эти клипы в конце держат позу
const NEAR = ['point', 'cheer', 'think', 'oops', 'hint', 'place', 'carry', 'explain', 'draw', 'pouch_take']; // клипы для анимаций: грузим, когда рисунок близко
const BODY = { l: 84 / 320, r: 252 / 320, t: 20 / 320, b: 314 / 320 }; // тело в кадре без руки с маркером (доли кадра)
const MAX_LEAD = 12; // столько штрихов ведёт кончик маркера, остальные проявляются рядом сами
/* темп, чтобы ребёнок успевал следить глазами: контур лотка 1,5–2 с, число 0,6–0,8 с */
const PEN_PX = 400; // штрих маркера, px экрана в секунду
const PEN_MAX = 1.8, PEN_SUM = 6; // самый длинный штрих и весь рисунок, с
const WRITE_PX = 140; // надпись, px ширины в секунду
const HOP_MAX = 0.5; // самый долгий перелёт к месту работы, с
/* мешочек (pouch_take): первая монета шага с начала клипа, следующие с кадра grab; клип быстрее обычного, чтобы монета
   укладывалась в ~1,2 с; монета вынута через POUCH_OUT кадров после grab, дальше полёт (carry) и place */
const POUCH_SPEED = 1.5, POUCH_OUT = 6;
const PEN_ZOOM = 0.75; // за работой маскот чуть меньше: меньше закрывает рисунок
const clamp = (v: number, a: number, b: number) => Math.min(b, Math.max(a, v));
const spring = (k: number) => 1 + 2.2 * (k - 1) ** 3 + 1.2 * (k - 1) ** 2; // 0 → 1 с лёгким перелётом в конце

export function initStage(root: HTMLElement): void {
  const L: Record<string, any> = JSON.parse(root.dataset.say || '{}');
  const KEY = 'rts.mascot.min', SPOT = 'rts.mascot.spot';
  const $ = <T extends HTMLElement>(s: string) => root.querySelector<T>(s)!;
  const fly = $('.m3-fly'), flipEl = $('.m3-flip'), me = $<HTMLButtonElement>('[data-m3-me]'), ask = $<HTMLButtonElement>('[data-m3-ask]'), tip = $('.m3-tip');
  const layers = Array.from(root.querySelectorAll<HTMLElement>('.m3-sp'));
  const say = $('.m3-say'), text = $('[data-m3-text]'), toGames = $<HTMLButtonElement>('[data-m3-games]'), panel = $('.m3-panel');
  const list = root.querySelector<HTMLElement>('.m3-list');
  const games = document.querySelector<HTMLElement>('.games');
  const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const said = new Set<string>(), ready = new Set<string>(), asked = new Set<string>();
  const store = (v: string | null) => { try { v ? localStorage.setItem(KEY, v) : localStorage.removeItem(KEY); } catch { /* приватный режим */ } };

  let man: Manifest | null = null;
  const W0 = 186, H0 = 186; // кадр при масштабе 1: маскот около 165 px
  let vw = innerWidth, vh = innerHeight, sy = scrollY;
  let S = 1, wide = true, mid = false, roomy = true, gap = 0; // gap: поле справа от колонки текста
  let pose: Pose = 'idle', poseUntil = 0;
  let clip = '', clipT = 0, frame = -1, layer = 0, flipped = false;
  const pos = { x: vw + 200, y: -200 }, vel = { x: 0, y: 0 };
  let zoom = 1, shown = '';
  let attach: HTMLElement | null = null, rest: Box | null = null; // rest: рисунок, у которого маскот стоит
  let svgs: Box[] = []; // все рисунки страницы: на них тело не заходит
  let job: Job | null = null, aim: Pt | null = null, pointTo = false, nearUntil = 0;
  let focus: Box | null = null;
  let min = false, sayUntil = 0, sayW = 0, sayH = 0, sayScroll = 0, intro = true;
  let last = 0, wasBusy = false;
  let drops: Drop[] = [], then: (() => void) | null = null; // очередь «принести и написать» и что сделать после
  let ctm = { a: 1, d: 1, e: 0, f: 0, sy: 0 };
  let task: Task | null = null, hotEl: Element | null = null, hotUntil = 0, praiseN = 0;
  let grab: { x: number; y: number; x0: number; y0: number; on: boolean } | null = null, dragged = false, tilt = 0, tiltShown = 0, pokeN = 0;
  let spot: { s: 'l' | 'r'; y: number } | null = null; // куда его перетащил ученик
  const seenKeys = new WeakMap<HTMLElement, Set<string>>(), lastStep = new WeakMap<HTMLElement, StepInfo>(), taskNo = new WeakMap<HTMLElement, number>();
  const clipOf = (p: Pose) => (man?.clips[CLIPS[p]] ? CLIPS[p] : 'idle');
  let drive: { name: string; f: number } | null = null; // клип и кадр задаёт работа (штрих, фишка в руке), а не время
  // работа на месте: reach = клип и кадр, у которого кончик руки должен лечь ровно на aim (по нему ставится тело)
  let reach: { name: string; f: number } | null = null, penFlip = false, wasPin = false, wasPen = false, drawT = 0;
  let hop: { x: number; y: number; t: number; dur: number } | null = null, hopFor: object | null = null; // перелёт: откуда (окно)
  let toSide = false; const sx = steady(); // решение «у рисунка» прошлого кадра и цель по x без дрожи (steady.ts)
  const applyFlip = () => { tiltShown = tilt; flipEl.style.transform = `${Math.abs(tilt) > 0.3 ? `rotate(${tilt.toFixed(1)}deg) ` : ''}${flipped ? 'scaleX(-1)' : ''}`; };

  const boxOf = (el: Element): Box => { const r = el.getBoundingClientRect(); return { l: r.left, t: r.top + scrollY, r: r.right, b: r.bottom + scrollY }; };
  const measure = () => {
    svgs = Array.from(document.querySelectorAll('.an-live .an-svg'), boxOf);
    if (attach) rest = boxOf(attach.querySelector('.an-svg')!);
  };
  /** Кнопка-маскот лежит ровно на теле (её же меряет тест пересечений). */
  const placeMe = () => {
    me.style.left = `${(flipped ? 1 - BODY.r : BODY.l) * 100}%`;
    me.style.width = `${(BODY.r - BODY.l) * 100}%`;
    me.style.top = `${BODY.t * 100}%`;
    me.style.height = `${(BODY.b - BODY.t) * 100}%`;
  };
  const layout = () => {
    vw = innerWidth; vh = innerHeight;
    gap = (vw - 880) / 2;
    wide = gap >= 150; mid = !wide && gap >= 70; roomy = vw >= 700;
    S = wide ? 1 : mid ? 0.7 : roomy ? 0.5 : 0.42; // на телефоне маскот около 70 px
    fly.style.width = `${Math.round(W0 * S)}px`;
    fly.style.height = `${Math.round(H0 * S)}px`;
    measure();
    placeMe();
    shown = '';
  };
  /** Тело в координатах окна, если центр кадра в точке (x, y). */
  const bodyAt = (x: number, y: number): Box => {
    const w = W0 * S * zoom, h = H0 * S * zoom, l = flipped ? 1 - BODY.r : BODY.l, r = flipped ? 1 - BODY.l : BODY.r;
    return { l: x - w / 2 + l * w, r: x - w / 2 + r * w, t: y - h / 2 + BODY.t * h, b: y - h / 2 + BODY.b * h };
  };
  /** Сдвигает точку так, чтобы тело не касалось ни одного рисунка. Возвращает сторону, куда вытолкнуло. */
  const clear = (p: Pt): string => {
    let axis = '';
    for (const q of svgs) {
      const t = q.t - sy, b = q.b - sy, g = 3;
      if (b < -200 || t > vh + 200) continue;
      const o = bodyAt(p.x, p.y);
      if (o.r <= q.l - g || o.l >= q.r + g || o.b <= t - g || o.t >= b + g) continue;
      const bw = o.r - o.l;
      const opts: [number, string][] = [[b + g - o.t, 'd']]; // вниз можно всегда, хоть за край экрана
      if (q.r + g + bw <= vw + bw * 0.45) opts.push([q.r + g - o.l, 'r']);
      if (q.l - g - bw >= -bw * 0.45) opts.push([o.r - (q.l - g), 'l']);
      if (t - g - (o.b - o.t) >= 50) opts.push([o.b - (t - g), 'u']);
      const [d, a] = opts.sort((m, n) => m[0] - n[0])[0];
      if (a === 'r') p.x += d; else if (a === 'l') p.x -= d; else if (a === 'u') p.y -= d; else p.y += d;
      axis = a;
    }
    return axis;
  };

  /* спрайты */
  const fileOf = (c: Clip) => (c.file1x && W0 * S <= 100 ? c.file1x : c.file); // телефон: @1x
  /** Клип уже в кэше? Если нет, начинает грузить. */
  const need = (name: string): boolean => {
    if (ready.has(name)) return true;
    const c = man?.clips[name];
    if (c && !asked.has(name)) {
      asked.add(name);
      const im = new Image();
      im.onload = () => ready.add(name);
      if (name === 'idle') im.onerror = () => { man = null; root.classList.replace('is-3d', 'is-2d'); }; // спрайтов нет: плоский маскот
      im.src = `${root.dataset.src}${fileOf(c)}`;
    }
    return false;
  };
  const setFrame = (f: number) => {
    if (!man || f === frame) return;
    frame = f;
    const c = man.clips[clip], rows = Math.ceil(c.frames / c.cols);
    layers[layer].style.backgroundPosition = `${c.cols > 1 ? ((f % c.cols) / (c.cols - 1)) * 100 : 0}% ${rows > 1 ? (Math.floor(f / c.cols) / (rows - 1)) * 100 : 0}%`;
  };
  const setClip = (name: string) => {
    if (!man || name === clip || !man.clips[name] || !need(name)) return;
    const c = man.clips[name];
    layers[layer].classList.remove('on'); // старый слой гаснет, новый проявляется: кроссфейд
    layer = 1 - layer;
    const el = layers[layer];
    el.style.backgroundImage = `url("${root.dataset.src}${fileOf(c)}")`;
    el.style.backgroundSize = `${c.cols * 100}% ${Math.ceil(c.frames / c.cols) * 100}%`;
    el.style.transform = c.bodyDx ? `translateX(${((-c.bodyDx / man.frameW) * 100).toFixed(2)}%)` : ''; // длинная рука: тело на месте, рука дальше
    el.classList.add('on');
    if (!clip) root.classList.remove('is-poster'); // первый клип загрузился: постер больше не нужен
    clip = name; clipT = 0; frame = -1;
    setFrame(0);
  };
  /** На сколько кончик маркера (палец, фишка в руке) ниже центра кадра (px экрана): у клипа работы, иначе у позы «показывает». */
  const tipDrop = () => {
    const c = man?.clips[drive?.name ?? (pose === 'hint' ? 'hint' : 'point')], p = c?.penTip;
    const f = p ? (c!.penDown ? Math.round((c!.penDown[0] + c!.penDown[1]) / 2) : p.length - 1) : 0;
    return ((p ? p[f][1] / man!.frameH : 0.69) - 0.5) * H0 * S * zoom;
  };
  /** Где сейчас на экране кончик маркера / пальца / фишки в руке (penTip текущего кадра). */
  const handAt = (): Pt | null => {
    const c = man?.clips[clip], p = c?.penTip?.[Math.max(0, frame)];
    if (!c || !p) return null;
    const w = W0 * S * zoom, h = H0 * S * zoom, fx = (p[0] - (c.bodyDx ?? 0)) / man!.frameW;
    const x = pos.x - w / 2 + (flipped ? 1 - fx : fx) * w, y = pos.y - h / 2 + (p[1] / man!.frameH) * h;
    if (Math.abs(tiltShown) <= 0.3) return { x, y };
    const a = (tiltShown * Math.PI) / 180, ox = pos.x, oy = pos.y - h * 0.38; // наклон в полёте: поворот вокруг .m3-flip (50% 12%)
    return { x: ox + (x - ox) * Math.cos(a) - (y - oy) * Math.sin(a), y: oy + (x - ox) * Math.sin(a) + (y - oy) * Math.cos(a) };
  };
  /** Кадр клипа draw: рука с маркером ходит по кругу своего клипа, тело следует за ней. */
  const penF = () => Math.floor(drawT * man!.fps) % (man!.clips.draw?.frames ?? 1);
  /** Центр кадра (окно), при котором кончик руки кадра reach ложится ровно на aim. */
  const reachAt = (): Pt => {
    const c = man!.clips[reach!.name], p = c.penTip![Math.min(reach!.f, c.penTip!.length - 1)];
    const w = W0 * S * zoom, h = H0 * S * zoom, fx = p[0] / man!.frameW - 0.5;
    return { x: aim!.x - (penFlip ? -fx : fx) * w, y: aim!.y - sy - (p[1] / man!.frameH - 0.5) * h };
  };
  /** Перелёт к новому месту работы (штрих, надпись, клетка): true, пока летит. mid: по нему выбирается, с какой
      стороны встанет тело (снаружи рисунка); null: сторона прежняя. */
  const flying = (to: object, mid: Pt | null): boolean => {
    if (hopFor !== to) {
      hopFor = to;
      hop = { x: pos.x, y: pos.y, t: 0, dur: 0 };
      if (mid) penFlip = mid.x > (rest ? (rest.l + rest.r) / 2 : vw / 2);
    }
    return !!hop;
  };

  /* куда лететь (всё в координатах окна) */
  const home = (): Pt => {
    if (min) return { x: vw - 30 * S, y: vh + 34 * S };
    if (spot) { // живёт там, куда его перетащили
      const m = wide || mid ? gap / 2 : 28 * S;
      return { x: spot.s === 'l' ? m : vw - m, y: clamp(spot.y * vh, 70 * S + 40, vh - 60 * S) };
    }
    if (!wide) return mid ? { x: vw - gap / 2, y: vh * 0.5 + Math.sin(sy / 260) * vh * 0.08 } : { x: vw - 28 * S, y: vh - 96 }; // узкий экран: выглядывает из-за края
    const x = vw - gap / 2;
    if (intro) return { x, y: Math.min(300, vh * 0.4) };
    return { x: x + Math.cos(sy / 340) * 16, y: vh * 0.46 + Math.sin(sy / 260) * vh * 0.1 };
  };
  /** Место справа от рисунка: тело вплотную к краю, по высоте напротив точки y, но целиком в пределах рисунка. */
  const side = (y: number | null) => {
    const w = W0 * S * zoom, h = H0 * S * zoom;
    const top = rest!.t - sy + h * (0.5 - BODY.t) + 5, bot = Math.max(top, rest!.b - sy - h * (BODY.b - 0.5) - 5); // границы для центра кадра
    const x = spot?.s === 'l' ? rest!.l - 6 - w * (BODY.r - 0.5) : rest!.r + 6 + w * (BODY.r - 0.5); // с той стороны, где он живёт
    return { x, y: clamp(y ?? (top + bot) / 2, top, bot), top, bot };
  };
  /** Сдвигает точку по x так, чтобы тело целиком было в окне (не обрезалось краем экрана). */
  const inView = (p: Pt): Pt => { const o = bodyAt(p.x, p.y); return { x: p.x + Math.max(0, 6 - o.l) - Math.max(0, o.r - (vw - 6)), y: p.y }; };
  const inColumn = () => { const o = bodyAt(pos.x, pos.y); return o.l < vw - gap && o.r > gap; };
  const target = (): Pt => {
    const h = home();
    if (min || !panel.hidden || !rest || !roomy) return (toSide = false), h;
    const hh = H0 * S * zoom, sp = side(aim ? aim.y - sy - tipDrop() : null);
    // широкий экран: в колонку текста входим и выходим только на высоте рисунка; решение с гистерезисом
    const { onScreen, side: at } = sideOf(toSide, sp.y, hh, vh, wide ? { py: pos.y, top: sp.top, bot: sp.bot } : undefined);
    toSide = at;
    if (!wide) return onScreen ? sp : h;
    if (onScreen) return { x: at ? sp.x : h.x, y: sp.y };
    return inColumn() ? { x: h.x, y: clamp(pos.y, sp.top, sp.bot) } : h;
  };

  /* облачко у головы */
  const placeSay = () => {
    const top = pos.y - H0 * S * zoom * 0.42;
    const colRight = vw - gap;
    const left = pos.x > vw / 2;
    let x = clamp(left ? pos.x - 46 * S - sayW : pos.x + 46 * S, 8, vw - sayW - 8);
    let y = clamp(top - sayH + 18, 62, vh - sayH - 8);
    if (wide && (pos.x > colRight || pos.x < gap)) { // маскот на поле сбоку от текста: облачко над головой, на текст не заходит
      x = pos.x > colRight ? clamp(pos.x - sayW / 2, colRight + 8, vw - sayW - 8) : clamp(pos.x - sayW / 2, 8, Math.max(8, gap - sayW - 8));
      y = top - sayH - 6 >= 62 ? top - sayH - 6 : pos.y + H0 * S * zoom * 0.5;
    }
    say.style.transform = `translate3d(${Math.round(x)}px,${Math.round(y)}px,0)`;
  };
  const hush = () => { say.hidden = true; sayUntil = 0; };
  /** Реплика в облачке. once: только один раз за страницу. */
  const speak = (str: string, stay = 3600, btn = false, once = '') => {
    if (!str || !panel.hidden || (once && said.has(once))) return;
    if (once) said.add(once);
    if (min && !btn) return;
    text.textContent = str;
    toGames.hidden = !btn;
    say.style.maxWidth = wide && (pos.x > vw - gap || pos.x < gap) ? `${Math.round(gap - 16)}px` : '';
    say.hidden = false;
    sayW = say.offsetWidth; sayH = say.offsetHeight;
    sayUntil = performance.now() + stay;
    sayScroll = 0;
    placeSay();
  };
  const setPose = (p: Pose, ms = 0) => { pose = p; poseUntil = ms ? performance.now() + ms : 0; root.dataset.pose = ['wave', 'points', 'hint', 'place'].includes(p) ? 'points' : p === 'cheer' ? 'cheer' : p === 'think' || p === 'explain' ? 'think' : 'idle'; };
  const cheer = (big = false) => {
    setPose('cheer', 1500);
    if (clip === 'cheer') clip = '';
    if (!calm && !rest) vel.y -= big ? 420 : 300;
  };

  /* рисование: маскот подлетает к началу штриха, линия появляется под светящимся кончиком его маркера */
  const svgPt = (el: SVGGraphicsElement, x: number, y: number): Pt => { const m = el.getScreenCTM()!; return { x: m.a * x + m.c * y + m.e, y: m.b * x + m.d * y + m.f + scrollY }; };
  const at = (s: Seg, k: number): Pt => {
    const n = s.pts.length / 2 - 1, f = clamp(k, 0, 1) * n, i = Math.min(n - 1, Math.floor(f)), u = f - i;
    if (n < 1) return { x: s.pts[0], y: s.pts[1] };
    return { x: s.pts[i * 2] + (s.pts[i * 2 + 2] - s.pts[i * 2]) * u, y: s.pts[i * 2 + 1] + (s.pts[i * 2 + 3] - s.pts[i * 2 + 1]) * u };
  };
  const ink = (s: Seg, k: number) => {
    if (!s.on) { s.on = true; s.g.classList.add('inking'); }
    let d = k * s.total; // множитель 1.03: у непочатой линии не видно точки от круглого конца
    for (let i = 0; i < s.paths.length; i++) { s.paths[i].style.strokeDashoffset = String(1.03 * clamp(1 - d / s.lens[i], 0, 1)); d -= s.lens[i]; }
    for (const w of s.with) ink(w, k);
  };
  const inked = (s: Seg) => { ink(s, 1); s.g.classList.remove('inking'); s.g.classList.add('inked'); for (const w of s.with) inked(w); };
  const endJob = () => { tip.hidden = true; aim = null; drive = null; reach = null; };
  const letGo = (d: Drop) => { const fx = d.el.firstElementChild as SVGElement | null; if (fx) { fx.style.transform = ''; fx.style.transition = ''; } };
  const flushDrops = () => { for (const d of drops) { d.el.classList.remove('an-wait'); letGo(d); } drops = []; then = null; if (!job) drive = reach = null; };
  const finishJob = () => {
    flushDrops();
    if (!job) return;
    const j = job;
    job = null;
    for (const s of j.segs) inked(s);
    endJob();
    j.after();
  };
  const startPen = (an: HTMLElement, items: Item[], after: () => void) => {
    const svg = an.querySelector<SVGSVGElement>('.an-live .an-svg')!;
    const scale = svg.getBoundingClientRect().width / svg.viewBox.baseVal.width;
    const all: Seg[] = [];
    for (const it of items.filter(penned).sort((a, b) => (a.delay ?? 0) - (b.delay ?? 0))) { // без контура (надписи) пишет stepDrops
      const g = svg.querySelector(`[data-k="${it.k}"]`);
      if (!g) continue;
      g.classList.remove('inked', 'inking');
      const paths = Array.from(g.querySelectorAll<SVGGeometryElement>('.an-sk > *'));
      const lens = paths.map((p) => p.getTotalLength());
      const total = lens.reduce((a, b) => a + b, 0);
      const pts: number[] = [];
      paths.forEach((p, i) => {
        p.style.strokeDashoffset = '1.03';
        const n = clamp(Math.ceil((lens[i] * scale) / 6), 2, 48);
        for (let q = 0; q <= n; q++) { const pt = p.getPointAtLength((lens[i] * q) / n), w = svgPt(p, pt.x, pt.y); pts.push(w.x, w.y); }
      });
      if (!pts.length) { const r = g.getBoundingClientRect(); pts.push(r.left + r.width / 2, r.top + r.height / 2 + scrollY); }
      all.push({ g, paths, lens, total, pts, dur: 0, with: [], on: false });
    }
    if (!all.length) { after(); return; }
    // кончик ведёт не больше MAX_LEAD штрихов: остальные проявляются рядом вместе с ведущим
    const step = Math.max(1, Math.ceil(all.length / MAX_LEAD));
    const segs: Seg[] = [];
    all.forEach((s, i) => (i % step ? segs[segs.length - 1].with.push(s) : segs.push(s)));
    let sum = 0;
    for (const s of segs) {
      s.dur = s.paths.length ? clamp((s.total * scale) / PEN_PX, 0.25, PEN_MAX) : 0.2;
      sum += s.dur;
    }
    if (sum > PEN_SUM) for (const s of segs) s.dur *= PEN_SUM / sum; // перелёты сверх этого времени
    an.classList.add('an-pen');
    job = { root: an, segs, i: 0, t: 0, inking: false, lift: true, after };
    aim = at(segs[0], 0);
    setPose('points');
  };
  const stepJob = (dt: number) => {
    const j = job!;
    const s = j.segs[j.i];
    if (!j.inking) { // перелёт к началу штриха
      aim = at(s, 0);
      reach = { name: 'draw', f: penF() };
      drive = j.lift ? null : reach;
      if (flying(s, j.lift ? at(s, 0.5) : null)) return;
      j.inking = true;
    }
    j.t += dt;
    drawT += dt;
    const k = clamp(j.t / s.dur, 0, 1);
    ink(s, k);
    aim = at(s, k);
    reach = drive = { name: 'draw', f: penF() };
    if (k >= 1) {
      inked(s);
      j.t = 0;
      j.inking = false;
      if (++j.i >= j.segs.length) { job = null; endJob(); j.after(); return; }
      const b = at(j.segs[j.i], 0);
      j.lift = Math.hypot(b.x - aim.x, b.y - aim.y) > 60 * S;
    }
  };

  /* события анимаций (anim-core) */
  const busy = () => !man || calm || min || !panel.hidden;
  const hold = (an: HTMLElement) => { attach = an; measure(); intro = false; NEAR.forEach(need); };
  const clearHot = () => { hotEl?.classList.remove('an-hot'); hotEl = null; };
  const drop = () => { attach = null; rest = null; pointTo = false; task = null; clearHot(); flushDrops(); endJob(); };

  /* маскот приносит и пишет: ничего не возникает само */
  const visible = (i: Item) => (i.o ?? 1) > 0 && !i.k.startsWith('_') && i.k !== 'man' && i.fx !== 'spark';
  const coin = (i: Item) => !!i.html?.includes('"#an-c'); // фишка: её не рисует, а достаёт из мешочка и бросает в клетку
  const penned = (i: Item) => i.fx === 'draw' && !!i.sk && !coin(i);
  /** Прячет новые предметы и ставит их в очередь: мелкие он приносит рукой, надписи и крупные контуры выводит маркером. */
  const queueDrops = (an: HTMLElement, fresh: Item[]) => {
    const svg = an.querySelector<SVGSVGElement>('.an-live .an-svg')!;
    const m = svg.getScreenCTM()!;
    ctm = { a: m.a, d: m.d, e: m.e, f: m.f, sy: scrollY };
    const pk = man?.clips.pouch_take;
    let first = true;
    for (const it of fresh) {
      const el = svg.querySelector<SVGElement>(`[data-k="${it.k}"]`);
      if (!el) continue;
      const w = el.getBoundingClientRect().width;
      el.classList.add('an-wait');
      const tie = el.hasAttribute('data-m3-tie'); // пучок: рука подходит и завязывает, предмет появляется в момент отпускания (props.ts)
      const d: Drop = { el, write: !tie && (it.kind === 't' || it.kind === 'p' || w > 90), tie, at: svgPt(svg, it.x, it.y), ix: it.x, iy: it.y, s: it.s ?? 1, w, t: 0, dur: 0, on: false, carry: 0, held: false, pouch: -1, pt: 0, toss: false, wait: 0 };
      if (d.write) d.w = lineOf(d).w;
      if (coin(it)) el.classList.add('inked'); // контур фишки не рисуется: она видна, как только снят an-wait
      if (coin(it) && pk) { d.pouch = first ? 0 : pk.grab ?? 0; first = false; d.toss = an.dataset.an !== 'equal-scales'; } // монету достаёт из мешочка
      drops.push(d);
    }
    for (const d of drops) d.dur = d.write ? clamp(d.w / WRITE_PX, 0.65, 1.3) : clamp(4 / drops.length, 0.28, 0.65);
  };
  /** Строка надписи на странице: от левого края до правого по средней линии. getBBox не видит эффектов pop и hop,
   *  поэтому кончик идёт ровно там, где надпись встанет в конце (и где её поставил props.ts). */
  const lineOf = (d: Drop) => {
    const sh = d.el.querySelector<SVGGraphicsElement>('.an-s')!, b = sh.getBBox(), svg = sh.ownerSVGElement!, y = d.iy + (b.y + b.height / 2) * d.s;
    const l = svgPt(svg, d.ix + b.x * d.s, y), r = svgPt(svg, d.ix + (b.x + b.width) * d.s, y);
    return { l, w: r.x - l.x };
  };
  /** Фишка в руке: её внутренняя группа сдвинута так, что центр лежит на penTip (координаты сцены). */
  const inHand = (d: Drop) => {
    const h = handAt() ?? { x: pos.x + (flipped ? -1 : 1) * 0.32 * W0 * S * zoom, y: pos.y + tipDrop() };
    const x = (h.x - ctm.e) / ctm.a, y = (h.y - (ctm.f - (sy - ctm.sy))) / ctm.d;
    (d.el.firstElementChild as SVGElement).style.transform = `translate(${((x - d.ix) / d.s).toFixed(1)}px,${((y - d.iy) / d.s).toFixed(1)}px)`;
  };
  const stepDrops = (dt: number) => {
    const d = drops[0];
    const line = () => { const n = lineOf(d); return { x: n.l.x + n.w * clamp(d.t / d.dur, 0, 1), y: n.l.y }; };
    if (d.write) { // надпись: подлетает к началу строки и пишет слева направо, кончик маркера на конце надписи
      if (!d.on) {
        aim = line();
        reach = { name: 'draw', f: penF() };
        drive = null;
        if (flying(d, d.at)) return;
        d.on = true;
        d.el.classList.remove('an-wait');
        setPose('points');
        d.el.firstElementChild!.animate([{ clipPath: 'inset(-40% 100% -40% -10%)' }, { clipPath: 'inset(-40% -10% -40% -10%)' }], { duration: d.dur * 1000, easing: 'linear' });
      }
      d.t += dt;
      drawT += dt;
      aim = line();
      reach = drive = { name: 'draw', f: penF() };
      tip.hidden = false;
      tip.style.transform = `translate3d(${aim.x.toFixed(1)}px,${(aim.y - sy).toFixed(1)}px,0)`;
      if (d.t >= d.dur) next();
      return;
    }
    // монета в рамку: маскот стоит сбоку от рисунка и бросает её оттуда, фишки и полную рамку он не закрывает.
    // Остальное (палочка, пучок, монета на весы): появляется в руке, маскот летит с ней (carry) к клетке и кладёт (place). Тело встаёт так,
    // что в кадре отпускания рука ровно над клеткой
    aim = d.at;
    tip.hidden = true;
    if (!d.on) { d.on = true; if (!d.tie && d.pouch < 0) d.el.classList.remove('an-wait'); setPose('place'); play('whoosh'); }
    const carry = man!.clips.carry, place = man!.clips.place, rel = place?.release ?? 12, pk = man!.clips.pouch_take;
    reach = place && !d.toss ? { name: 'place', f: rel } : null;
    d.held = !d.tie; // фишку за рукой ведёт кадр (loop), после того как встало тело
    // мешочек: по дороге к клетке достаёт монету, она появляется в пальцах на кадре grab
    let pf = -1;
    if (pk && d.pouch >= 0) {
      d.pt += dt;
      pf = d.pouch + Math.floor(d.pt * man!.fps * POUCH_SPEED);
      if (pf >= (pk.grab ?? 0)) d.el.classList.remove('an-wait');
      if (pf >= (pk.grab ?? 0) + POUCH_OUT) pf = d.pouch = -1;
    }
    const tg = d.toss ? target() : pos; // сбоку: ждём, пока подойдёт к своему месту (не дольше секунды)
    d.wait += dt;
    if (d.toss ? Math.hypot(tg.x - pos.x, tg.y - pos.y) > 60 && d.wait < 1 : place && flying(d, d.at)) {
      d.carry += dt;
      drive = d.tie ? { name: 'place', f: 0 } : pf >= 0 ? { name: 'pouch_take', f: pf } : carry ? { name: 'carry', f: Math.floor(d.carry * man!.fps) % carry.frames } : null;
      return;
    }
    if (pf >= 0) { drive = { name: 'pouch_take', f: pf }; return; } // долетел раньше, чем вынул монету
    d.t += dt;
    const k = d.t / d.dur;
    drive = place ? { name: 'place', f: Math.min(rel, Math.floor(k * rel)) } : null;
    if (k < 1) return;
    d.held = false;
    if (d.tie) d.el.classList.remove('an-wait');
    // отпустил: монета вылетает из руки, падает в клетку, отскакивает и крутится (props.ts); остальное просто долетает
    const fx = d.el.firstElementChild as SVGElement;
    const m = /translate\(([-\d.]+)px,\s*([-\d.]+)px\)/.exec(fx.style.transform);
    if (!d.tie && m && tossCoin(fx, +m[1], +m[2], () => play('pop'))) { next(); return; }
    fx.style.transition = 'transform .36s cubic-bezier(.3,.6,.4,1)';
    fx.style.transform = '';
    window.setTimeout(() => { fx.style.transition = ''; if (fx.getAttribute('class') === 'an-fx') fx.classList.add('an-land'); play('pop'); }, 360);
    next();
  };
  const next = () => {
    drops.shift();
    if (!drops.length) { tip.hidden = true; aim = null; drive = null; reach = null; }
  };

  /* помощь: я показываю, вместе, ты сам */
  const pointAt = (key: string, ms: number, hot: boolean) => {
    const el = task?.an.querySelector(`.an-live [data-k="${key}"]`);
    if (!el) return;
    const r = el.getBoundingClientRect();
    aim = { x: r.left + r.width / 2, y: r.top + r.height / 2 + scrollY };
    pointTo = true;
    nearUntil = performance.now() + ms;
    setPose('hint', ms);
    clearHot();
    if (hot) { el.classList.add('an-hot'); hotEl = el; hotUntil = nearUntil; }
  };
  const pendingKey = () => task?.keys.find((k) => !task!.done.has(k)) ?? '';
  const hint = () => {
    if (!task || !pendingKey()) return;
    pointAt(pendingKey(), 2400, true);
    speak(task.hint, 2800);
    task.idleAt = performance.now() + 7500;
  };
  const beginTask = (an: HTMLElement, d: StepInfo) => {
    if (!d.task || !d.tap) return;
    const n = taskNo.get(an) ?? 0;
    taskNo.set(an, n + 1);
    const t = (task = { an, keys: d.task.keys, hint: d.task.hint, tap: d.tap, done: new Set(), idleAt: performance.now() + 7000 });
    if (n === 0 && (d.task.need ?? t.keys.length) >= 2) { // вместе: первый предмет кладёт маскот
      speak(L.we, 2800);
      pointAt(t.keys[0], 1500, false);
      window.setTimeout(() => { if (task === t && !t.done.size) t.tap(t.keys[0]); }, 900);
    } else if (n === 0) hint();
    else if (n === 1) speak(L.you, 2400);
  };
  document.addEventListener('an:tap', (e) => {
    if (!task || e.target !== task.an) return;
    task.done.add((e as CustomEvent).detail.key);
    task.idleAt = performance.now() + 7000;
    clearHot();
  });
  document.addEventListener('an:miss', (e) => {
    const t = task;
    if (!t || e.target !== t.an || busy()) return;
    setPose('oops', 1000);
    speak(`${L.miss} ${t.hint}`, 3400);
    t.idleAt = performance.now() + 8000;
    window.setTimeout(() => { if (task === t && pendingKey()) pointAt(pendingKey(), 2200, true); }, 1000);
  });

  /* задачи и вопросы с выбором: неверно, маскот подлетает и подбадривает; верно, хвалит */
  let wrongN = 0;
  window.addEventListener('rts:answer', (e) => {
    const { ok, el } = (e as CustomEvent).detail as { ok: boolean; el: Element };
    if (busy() || !el) return;
    const r = el.getBoundingClientRect();
    aim = { x: r.left + r.width / 2, y: r.top + r.height / 2 + scrollY };
    pointTo = true;
    nearUntil = performance.now() + 2500;
    if (ok) { cheer(); speak(L.praise[praiseN++ % L.praise.length], 2200); }
    else { setPose('oops', 1100); speak(L.wrong[wrongN++ % L.wrong.length], 3000); }
  });

  const poseOf = (an: HTMLElement, items: Item[]) => {
    const svg = an.querySelector<SVGSVGElement>('.an-live .an-svg')!;
    const ms = items.find((i) => i.k === '_ms' || i.k === 'man');
    const p = ms?.cls.replace('ms-', '') ?? 'idle';
    pointTo = false;
    aim = null;
    const to = ms?.k === 'man' ? ([ms.x, ms.y - 30] as [number, number]) : ms?.to;
    if (p === 'cheer') cheer();
    else if (p === 'oops') setPose('oops', 1100);
    else if (p === 'think') setPose('think', 2200);
    else if ((p === 'points' || ms?.k === 'man') && to) {
      // показывает маркером с края рисунка, на высоте цели
      aim = svgPt(svg, to[0], to[1]);
      pointTo = true;
      nearUntil = performance.now() + 2000;
      setPose('points', 2000);
    } else setPose('idle');
  };
  document.addEventListener('an:seen', (e) => {
    if (busy()) return;
    const an = e.target as HTMLElement, d = (e as CustomEvent).detail as { go: () => void; items: () => Item[]; intro: string; info: () => StepInfo };
    e.preventDefault();
    finishJob();
    hold(an);
    speak(d.intro, 1600);
    window.setTimeout(() => {
      d.go();
      if (attach !== an || busy()) return;
      hush();
      lastStep.set(an, d.info());
      firstFrame(an, d.items());
    }, 700);
  });
  /** Первый кадр: контуры рисует, остальное приносит и пишет, потом одной фразой говорит «почему». */
  const firstFrame = (an: HTMLElement, items: Item[]) => {
    seenKeys.set(an, new Set(items.filter(visible).map((i) => i.k)));
    queueDrops(an, items.filter((i) => visible(i) && !penned(i)));
    startPen(an, items, () => {});
    then = () => {
      setPose('explain', 3000);
      speak(L.why?.[an.dataset.an ?? ''] ?? '', 3400);
      const st = lastStep.get(an);
      if (st && st.step === 0) window.setTimeout(() => { if (attach === an && !task) beginTask(an, st); }, 3200);
    };
  };
  document.addEventListener('an:step', (e) => {
    const an = e.target as HTMLElement, d = (e as CustomEvent).detail as StepInfo;
    const before = seenKeys.get(an);
    seenKeys.set(an, new Set(d.items.filter(visible).map((i) => i.k)));
    lastStep.set(an, d);
    if (!an.classList.contains('an-go')) return;
    const mine = job?.root === an;
    finishJob();
    task = null;
    clearHot();
    if (busy()) return;
    const r = an.getBoundingClientRect();
    if (r.bottom < 80 || r.top > vh - 80) return;
    hold(an);
    if (d.by === 'again' && d.step === 0) { firstFrame(an, d.items); return; }
    queueDrops(an, d.items.filter((i) => visible(i) && !penned(i) && !before?.has(i.k)));
    if (!mine && d.items.some(penned) && d.step > 0) startPen(an, d.items, () => {});
    then = () => {
      poseOf(an, d.items);
      if (d.by === 'tap') { cheer(); speak(L.praise[praiseN++ % L.praise.length], 2000); } // сам сделал шаг: похвала, каждый раз другая
      beginTask(an, d);
    };
  });

  /* вопросы по теме */
  const showList = () => {
    if (list) list.hidden = false;
    panel.querySelectorAll<HTMLElement>('[data-m3-a]').forEach((a) => (a.hidden = true));
    need('think');
    setPose('think');
  };
  const placePanel = () => {
    if (!wide) { panel.style.transform = ''; return; }
    const h = home(), w = panel.offsetWidth, ph = panel.offsetHeight;
    panel.style.transform = `translate3d(${Math.round(clamp(h.x < vw / 2 ? h.x + 86 : h.x - 86 - w, 8, vw - w - 8))}px,${Math.round(clamp(h.y - ph / 2, 66, vh - ph - 12))}px,0)`;
  };
  const openPanel = (open: boolean) => {
    if (open) { finishJob(); drop(); hush(); intro = false; }
    panel.hidden = !open;
    ask.setAttribute('aria-expanded', String(open));
    if (open) { showList(); placePanel(); panel.querySelector<HTMLElement>('button')?.focus({ preventScroll: true }); }
    else setPose('idle');
  };
  const setMin = (v: boolean) => { min = v; root.classList.toggle('is-min', v); store(v ? '1' : null); if (v) { finishJob(); drop(); hush(); } };
  /** Финал: только когда ученик сам нажал «Тема пройдена». */
  const finish = () => {
    if (!panel.hidden) return;
    finishJob();
    drop();
    need('cheer');
    cheer(true);
    speak(games ? L.done : L.doneNoGames, 9000, !!games);
  };

  root.addEventListener('click', (e) => {
    const el = (e.target as Element).closest<HTMLElement>('button');
    if (!el) { if ((e.target as Element).closest('.m3-say')) hush(); return; }
    if (el === me) { // тык: весёлая реакция (перетаскивание обрабатывается ниже)
      if (dragged) { dragged = false; return; }
      if (min) { setMin(false); return; }
      const p: Pose = pokeN % 2 ? 'poke2' : 'poke';
      if (clip === clipOf(p)) clip = '';
      setPose(p, 1400);
      speak(L.poke[pokeN++ % L.poke.length], 2200);
      if (!calm && !rest) vel.y -= 180;
    } else if (el === ask) openPanel(panel.hidden);
    else if (el.matches('[data-m3-hush]')) hush();
    else if (el.matches('[data-m3-min]')) { openPanel(false); setMin(true); }
    else if (el.matches('[data-m3-close]')) { openPanel(false); ask.focus({ preventScroll: true }); }
    else if (el.matches('[data-m3-back]')) showList();
    else if (el.dataset.m3Q !== undefined) {
      if (list) list.hidden = true;
      panel.querySelector<HTMLElement>(`[data-m3-a="${el.dataset.m3Q}"]`)!.hidden = false;
      need('point');
      setPose('points');
      placePanel();
    } else if (el === toGames) { hush(); setPose('idle'); games?.scrollIntoView({ behavior: calm ? 'auto' : 'smooth', block: 'start' }); }
  });
  document.addEventListener('keydown', (e) => { if (e.key === 'Escape' && !panel.hidden) { openPanel(false); ask.focus({ preventScroll: true }); } });
  // схватил и перенёс: маскот тянется за пальцем, после отпускания садится у ближайшего края или в угол
  me.addEventListener('pointerdown', (e) => {
    if (min || calm) return;
    grab = { x: e.clientX, y: e.clientY, x0: e.clientX, y0: e.clientY, on: false };
    me.setPointerCapture(e.pointerId);
    ['grabbed', 'land', 'poke', 'poke2'].forEach(need);
  });
  me.addEventListener('pointermove', (e) => {
    if (!grab) return;
    grab.x = e.clientX; grab.y = e.clientY;
    if (grab.on || Math.hypot(grab.x - grab.x0, grab.y - grab.y0) < 6) return;
    grab.on = true;
    finishJob(); drop(); hush();
    if (!panel.hidden) openPanel(false);
    setPose('grab');
    root.classList.add('is-grab');
  });
  const release = () => {
    const g = grab;
    grab = null;
    if (!g?.on) return;
    dragged = true;
    window.setTimeout(() => (dragged = false), 80);
    root.classList.remove('is-grab');
    const y = g.y / vh;
    spot = { s: g.x < vw / 2 ? 'l' : 'r', y: y < 0.3 ? 0.18 : y > 0.7 ? 0.82 : y }; // близко к углу: в угол, иначе к краю на этой высоте
    try { localStorage.setItem(SPOT, JSON.stringify(spot)); } catch { /* приватный режим */ }
    intro = false;
    setPose('land', 900);
  };
  me.addEventListener('pointerup', release);
  me.addEventListener('pointercancel', release);
  me.addEventListener('lostpointercapture', release);
  document.addEventListener('click', (e) => { if ((e.target as Element).closest?.('[data-selfcheck] [data-done]')) finish(); });
  // поле или кнопка в фокусе: маскот и облачко с них уходят
  document.addEventListener('focusin', (e) => {
    const el = e.target as Element;
    if (root.contains(el) || !el.matches?.('input, textarea, select, button, a, summary, [tabindex]')) { focus = null; return; }
    focus = boxOf(el);
    if (!say.hidden && toGames.hidden) hush();
  });
  document.addEventListener('focusout', () => { focus = null; });
  addEventListener('resize', () => { layout(); if (!panel.hidden) placePanel(); });
  // вёрстка могла сдвинуться (шрифты, раскрытые блоки, шаги анимаций): обновляем запомненные места рисунков
  new ResizeObserver(() => { if (!job) measure(); }).observe(document.body);
  // клипы для анимаций подгружаем заранее, когда рисунок уже близко
  const near = new IntersectionObserver((es) => { if (man && es.some((x) => x.isIntersecting)) { near.disconnect(); NEAR.forEach(need); } }, { rootMargin: '400px 0px' });
  document.querySelectorAll('.an').forEach((el) => near.observe(el));

  // реакции на разделы при прокрутке
  const watch = (el: Element | null | undefined, fn: () => void, threshold = 0.2) => {
    if (!el) return;
    new IntersectionObserver((es, io) => { if (es.some((x) => x.isIntersecting)) { io.disconnect(); fn(); } }, { threshold }).observe(el);
  };
  const h2 = document.querySelectorAll('.mdx h2');
  watch(h2[Math.floor(h2.length / 2)], () => { if (!attach) { cheer(); speak(L.half, 3600, false, 'half'); } }, 1);
  watch(document.querySelector('.rts-tasks'), () => { if (!attach) speak(L.tasks, 3600, false, 'tasks'); }, 0.05);
  watch(games, () => { if (!attach && say.hidden) { cheer(); speak(L.games, 3600, false, 'games'); } });

  /* кадр */
  const place = () => {
    const w = W0 * S * zoom, h = H0 * S * zoom;
    const tr = `translate3d(${(pos.x - w / 2).toFixed(1)}px,${(pos.y - h / 2).toFixed(1)}px,0) scale(${zoom.toFixed(3)})`;
    if (tr === shown) return;
    fly.style.transform = shown = tr;
    if (!say.hidden) placeSay();
  };
  const loop = (now: number) => {
    requestAnimationFrame(loop);
    const dt = clamp((now - last) / 1000, 0, 0.05);
    last = now;
    const y = scrollY, dy = y - sy;
    sy = y;
    if (poseUntil && now > poseUntil) setPose('idle');
    if (sayUntil && now > sayUntil) hush();
    if (dy && !say.hidden && (sayScroll += Math.abs(dy)) > (toGames.hidden ? 60 : 240)) hush(); // реплика не едет за прокруткой
    if (dy) intro = false;
    if (hotEl && now > hotUntil) clearHot();
    if (task && now > task.idleAt && !job && !drops.length && !grab) hint(); // ребёнок задумался: показываем, куда нажать
    if (rest && (rest.b - sy < 40 || rest.t - sy > vh - 40) && (!!reach || !(wide && inColumn()))) { finishJob(); drop(); if (pose !== 'cheer') setPose('idle'); }
    let tg = target();
    if (job) { stepJob(dt); tg = target(); }
    else if (drops.length) { stepDrops(dt); tg = target(); }
    else if (then) { const f = then; then = null; f(); }
    else if (pointTo && now >= nearUntil) { pointTo = false; aim = null; }
    const working = !!job || pointTo || drops.length > 0;
    const held = !!grab?.on;
    if (held) { tg = { x: grab!.x, y: grab!.y + H0 * S * zoom * 0.3 }; hop = null; } // висит под пальцем
    const pin = !held && !calm && !!aim && !!reach && !!man?.clips[reach.name]?.penTip; // работа на месте: тело держит руку на aim
    if (!pin && wasPin && !held) hop = { x: pos.x, y: pos.y, t: 0, dur: 0 }; // работа кончилась: отлетает в сторону
    wasPin = pin;
    const pen = pin || !!hop; // за работой и в перелётах тело может быть на рисунке
    if (pen !== wasPen) root.classList.toggle('is-pen', (wasPen = pen));
    const inCol = wide && !!rest && inColumn(); // тело в колонке текста, рядом с рисунком
    if (!inCol && !min) {
      tg.x = clamp(tg.x, 24 * S, vw - 24 * S);
      if (!rest) tg.y = clamp(tg.y, 70 * S + 40, vh - 60 * S);
      if (focus) { // не закрываем то, с чем ученик работает
        const o = bodyAt(tg.x, tg.y), t = focus.t - sy, b = focus.b - sy;
        if (o.r > focus.l - 8 && o.l < focus.r + 8 && o.b > t - 8 && o.t < b + 8) tg.y += o.t - (o.b - (t - 16)) >= 60 ? t - 16 - o.b : b + 16 - o.t;
      }
    }
    if (!held) clear(tg);
    if (!held && !min) tg = inView(tg);
    if (!held) tg.x = steadyX(sx, tg.x, now);
    if (working !== wasBusy) root.classList.toggle('is-busy', (wasBusy = working));
    const zt = min ? 0.8 : pin ? PEN_ZOOM : 1;
    if (calm) { pos.x = tg.x; pos.y = tg.y; zoom = zt; place(); return; }
    zoom += (zt - zoom) * (1 - Math.exp(-8 * dt));
    if (pen) {
      const to = pin ? inView(reachAt()) : tg;
      if (hop) { // дуга вверх с пружиной в конце, наклон по направлению полёта; к концу наклон уходит в ноль
        hop.y -= dy;
        hop.t += dt;
        const dx = to.x - hop.x, d = Math.hypot(dx, to.y - hop.y);
        if (!hop.dur) hop.dur = clamp(0.1 + d / 1600, 0.12, HOP_MAX);
        const k = clamp(hop.t / hop.dur, 0, 1), e = spring(k), arc = Math.sin(Math.PI * k);
        const y = hop.y + (to.y - hop.y) * e - arc * Math.min(d * 0.25, 60 * S), x = inView({ x: hop.x + dx * e, y }).x; // пружина не выносит тело за край
        vel.x = (x - pos.x) / Math.max(dt, 0.004); vel.y = (y - pos.y) / Math.max(dt, 0.004);
        pos.x = x; pos.y = y;
        tilt = clamp(dx * 0.04, -14, 14) * arc;
        if (k >= 1) hop = null;
      } else { pos.x = to.x; pos.y = to.y; vel.x = vel.y = 0; }
    } else {
      if (dy && !held) pos.y -= inCol ? dy : clamp(dy, -60, 60) * 0.5; // у рисунка едет вместе со страницей, на поле мягко догоняет
      const k = held ? 110 : rest ? 120 : 42, c = held ? 12 : rest ? 22 : 12; // без рисунка почти критическое демпфирование: не раскачивается
      vel.x += ((tg.x - pos.x) * k - vel.x * c) * dt;
      vel.y += ((tg.y - pos.y) * k - vel.y * c) * dt;
      pos.x += vel.x * dt;
      pos.y += vel.y * dt;
      if (inCol) { const sp = side(null); pos.y = clamp(pos.y, sp.top, sp.bot); } // в колонке держимся строго на высоте рисунка
      const hit = held ? '' : clear(pos); // жёсткое правило: тело не на рисунке (пока его не несёт ученик)
      if (hit === 'r' || hit === 'l') vel.x = 0; else if (hit) vel.y = 0;
    }
    // клип и кадр
    const speed = Math.hypot(vel.x, vel.y);
    const calmHere = !!rest && (inCol || !wide); // у рисунка не летаем: поза полёта шире тела
    const driven = !!drive && !held && !!man?.clips[drive.name] && need(drive.name);
    const name = driven ? drive!.name : hop ? 'fly' : pose === 'idle' && !calmHere && (speed > 240 || (clip === 'fly' && speed > 90)) ? 'fly' : clipOf(pose);
    if (man) setClip(name);
    if (man && clip) {
      // клипы смотрят вправо: у рисунка (он слева) и в полёте влево отражаем; за работой сторона руки задана заранее
      const flip = pin && clip !== 'fly' ? penFlip : clip === 'fly' ? vel.x < -40 || (flipped && vel.x < 40) : HOLD.includes(clip) || driven ? (rest ? pos.x > (rest.l + rest.r) / 2 : pos.x > vw / 2) : false;
      if (flip !== flipped) { flipped = flip; applyFlip(); placeMe(); if (!held && !pen) clear(pos); }
      if (!hop) tilt += ((held ? clamp(vel.x * 0.035, -24, 24) : 0) - tilt) * (1 - Math.exp(-10 * dt)); // покачивается, пока его несут
      if (Math.abs(tilt - tiltShown) > 0.3) applyFlip();
      const c = man.clips[clip];
      clipT += dt;
      const f = Math.floor(clipT * man.fps);
      setFrame(driven && clip === drive!.name ? clamp(drive!.f, 0, c.frames - 1) : c.loop ? f % c.frames : Math.min(c.frames - 1, f));
      if (!driven && !c.loop && f >= c.frames && !HOLD.includes(clip) && pose !== 'idle' && clip === clipOf(pose)) setPose('idle'); // wave, cheer, oops кончаются позой idle
    }
    place();
    if (drops[0]?.held) inHand(drops[0]); // фишка в руке: по кадру, который уже на экране
    if (job && aim) { tip.hidden = !job.inking; if (job.inking) tip.style.transform = `translate3d(${aim.x.toFixed(1)}px,${(aim.y - sy).toFixed(1)}px,0)`; }
  };

  /* запуск */
  try { min = localStorage.getItem(KEY) === '1'; spot = JSON.parse(localStorage.getItem(SPOT) || 'null'); } catch { /* приватный режим */ }
  root.classList.toggle('is-min', min);
  const begin = () => {
    layout();
    root.hidden = false;
    document.documentElement.classList.add('m3-on');
    const h = home();
    if (calm || !man) { pos.x = h.x; pos.y = h.y; }
    else { pos.x = vw + 140; pos.y = Math.min(h.y, 120) - 200; vel.x = -420; }
    last = performance.now();
    requestAnimationFrame(loop);
    window.setTimeout(() => { if (intro && !attach) { setPose('wave', 1600); speak(L.hello, 4000, false, 'hello'); } }, calm || !man ? 300 : 1100);
  };
  root.classList.add('is-3d', 'is-poster'); // до загрузки клипов и без движения: poster.webp
  if (calm) { begin(); return; } // клипы не грузим
  fetch(`${root.dataset.src}manifest.json`).then((r) => (r.ok ? r.json() : Promise.reject())).then((m: Manifest) => {
    man = m;
    layout();
    need('idle'); need('fly'); need('wave'); // остальные клипы подгружаются рядом с анимациями
    initProps(root.dataset.src!.replace(/mascot\/$/, 'props/')); // объёмные предметы, лениво
    begin();
  }).catch(() => { root.classList.replace('is-3d', 'is-2d'); begin(); });
}
