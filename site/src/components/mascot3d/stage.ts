/* Режиссёр маскота на странице темы: влёт и приветствие, полёт рядом при прокрутке, показ и рисование маркером,
   вопросы по теме, финал. Сам маскот: клипы-спрайты из public/mascot (manifest.json + листы WebP), проигрываются
   сдвигом background-position, между клипами кроссфейд двух слоёв. В кадре анимации (rAF) нет чтений вёрстки,
   кроме scrollY: все прямоугольники и точки линий считаются заранее в координатах страницы.
   Правило сцены: тело маскота никогда не заходит на рисунок (.an-svg). Он встаёт сбоку от рисунка и показывает
   маркером, а линия бежит под светящимся кончиком. На широком экране он не залетает и на текст: в колонку входит
   только на высоте рисунка. Проверка правила: tests/e2e/mascot.spec.ts считает пересечения на каждом кадре.
   Нет спрайтов: плоский маскот. prefers-reduced-motion: маскот стоит (poster.webp), клипы не грузятся. */

interface Clip { file: string; file1x?: string; frames: number; cols: number; loop: boolean; penTip: number[][] | null }
interface Manifest { fps: number; frameW: number; frameH: number; clips: Record<string, Clip> }
interface Item { k: string; fx?: string; delay?: number; cls: string; x: number; y: number; to?: [number, number] }
interface Pt { x: number; y: number }
interface Box { l: number; t: number; r: number; b: number }
/** Штрих: pts = точки линии в координатах страницы; with = соседние предметы, которые проявляются вместе с ним. */
interface Seg { g: Element; paths: SVGGeometryElement[]; lens: number[]; total: number; pts: number[]; dur: number; hop: number; with: Seg[]; on: boolean }
interface Job { root: HTMLElement; segs: Seg[]; i: number; t: number; move: number; from: Pt | null; wait: number; inking: boolean; after: () => void }
type Pose = 'idle' | 'wave' | 'points' | 'cheer' | 'think' | 'oops';

const CLIP: Record<Pose, string> = { idle: 'idle', wave: 'wave', points: 'point', cheer: 'cheer', think: 'think', oops: 'oops' };
const NEAR = ['point', 'cheer', 'think', 'oops']; // клипы, которые нужны у анимаций: грузим, когда рисунок близко
const BODY = { l: 84 / 320, r: 252 / 320, t: 20 / 320, b: 314 / 320 }; // тело в кадре без руки с маркером (доли кадра)
const MAX_LEAD = 12; // столько штрихов ведёт кончик маркера, остальные проявляются рядом сами
const clamp = (v: number, a: number, b: number) => Math.min(b, Math.max(a, v));
const ease = (k: number) => (k < 0.5 ? 2 * k * k : 1 - Math.pow(-2 * k + 2, 2) / 2);

export function initStage(root: HTMLElement): void {
  const L: Record<string, string> = JSON.parse(root.dataset.say || '{}');
  const KEY = 'rts.mascot.min';
  const $ = <T extends HTMLElement>(s: string) => root.querySelector<T>(s)!;
  const fly = $('.m3-fly'), flipEl = $('.m3-flip'), me = $<HTMLButtonElement>('[data-m3-me]'), tip = $('.m3-tip');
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
  const fileOf = (c: Clip) => (c.file1x && W0 * S <= 100 && devicePixelRatio <= 1.5 ? c.file1x : c.file);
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
    el.classList.add('on');
    if (!clip) root.classList.remove('is-poster'); // первый клип загрузился: постер больше не нужен
    clip = name; clipT = 0; frame = -1;
    setFrame(0);
  };
  /** На сколько кончик маркера в позе «показывает» ниже центра кадра (px экрана). */
  const tipDrop = () => { const p = man?.clips.point?.penTip; return ((p ? p[p.length - 1][1] / man!.frameH : 0.69) - 0.5) * H0 * S * zoom; };

  /* куда лететь (всё в координатах окна) */
  const home = (): Pt => {
    if (min) return { x: vw - 30 * S, y: vh + 34 * S };
    if (!wide) return mid ? { x: vw - gap / 2, y: vh * 0.5 + Math.sin(sy / 260) * vh * 0.08 } : { x: vw - 28 * S, y: vh - 96 }; // узкий экран: выглядывает из-за края
    const x = vw - gap / 2;
    if (intro) return { x, y: Math.min(300, vh * 0.4) };
    return { x: x + Math.cos(sy / 340) * 16, y: vh * 0.46 + Math.sin(sy / 260) * vh * 0.1 };
  };
  /** Место справа от рисунка: тело вплотную к краю, по высоте напротив точки y, но целиком в пределах рисунка. */
  const side = (y: number | null) => {
    const w = W0 * S * zoom, h = H0 * S * zoom;
    const top = rest!.t - sy + h * (0.5 - BODY.t) + 5, bot = Math.max(top, rest!.b - sy - h * (BODY.b - 0.5) - 5); // границы для центра кадра
    return { x: rest!.r + 6 + w * (BODY.r - 0.5), y: clamp(y ?? (top + bot) / 2, top, bot), top, bot };
  };
  const target = (): Pt => {
    const h = home();
    if (min || !panel.hidden || !rest || !roomy) return h;
    const hh = H0 * S * zoom, sp = side(aim ? aim.y - sy - tipDrop() : null);
    const onScreen = sp.y - hh / 2 >= 56 && sp.y + hh / 2 <= vh - 4;
    if (!wide) return onScreen ? sp : h;
    // широкий экран: в колонку текста входим и выходим только на высоте рисунка
    const level = pos.y >= sp.top - 3 && pos.y <= sp.bot + 3;
    if (onScreen) return { x: level ? sp.x : h.x, y: sp.y };
    return bodyAt(pos.x, pos.y).l < vw - gap ? { x: h.x, y: clamp(pos.y, sp.top, sp.bot) } : h;
  };

  /* облачко у головы */
  const placeSay = () => {
    const top = pos.y - H0 * S * zoom * 0.42;
    const colRight = vw - gap;
    const left = pos.x > vw / 2;
    let x = clamp(left ? pos.x - 46 * S - sayW : pos.x + 46 * S, 8, vw - sayW - 8);
    let y = clamp(top - sayH + 18, 62, vh - sayH - 8);
    if (wide && pos.x > colRight) { // маскот на поле справа от текста: облачко над головой, на текст не заходит
      x = clamp(pos.x - sayW / 2, colRight + 8, vw - sayW - 8);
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
    say.style.maxWidth = wide && pos.x > vw - gap ? `${Math.round(gap - 16)}px` : '';
    say.hidden = false;
    sayW = say.offsetWidth; sayH = say.offsetHeight;
    sayUntil = performance.now() + stay;
    sayScroll = 0;
    placeSay();
  };
  const setPose = (p: Pose, ms = 0) => { pose = p; poseUntil = ms ? performance.now() + ms : 0; root.dataset.pose = p === 'wave' ? 'points' : p === 'oops' ? 'idle' : p; };
  const cheer = (big = false) => {
    setPose('cheer', 1500);
    if (clip === 'cheer') clip = '';
    if (!calm && !rest) vel.y -= big ? 420 : 300;
  };

  /* рисование: линия появляется под светящимся кончиком, маскот с края рисунка ведёт за ним маркером */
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
  const endJob = () => { tip.hidden = true; aim = null; };
  const finishJob = () => {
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
    for (const it of items.filter((i) => i.fx === 'draw').sort((a, b) => (a.delay ?? 0) - (b.delay ?? 0))) {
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
      all.push({ g, paths, lens, total, pts, dur: 0, hop: 0, with: [], on: false });
    }
    if (!all.length) { after(); return; }
    // кончик ведёт не больше MAX_LEAD штрихов: остальные проявляются рядом вместе с ведущим
    const step = Math.max(1, Math.ceil(all.length / MAX_LEAD));
    const segs: Seg[] = [];
    all.forEach((s, i) => (i % step ? segs[segs.length - 1].with.push(s) : segs.push(s)));
    let sum = 0;
    segs.forEach((s, i) => {
      s.dur = s.paths.length ? clamp((s.total * scale) / 900, 0.09, 0.42) : 0.1;
      const a = i ? at(segs[i - 1], 1) : null, b = at(s, 0);
      s.hop = a ? clamp(Math.hypot(b.x - a.x, b.y - a.y) / 1500, 0.05, 0.2) : 0;
      sum += s.dur + s.hop;
    });
    if (sum > 2.4) for (const s of segs) { s.dur *= 2.4 / sum; s.hop *= 2.4 / sum; }
    an.classList.add('an-pen');
    job = { root: an, segs, i: 0, t: 0, move: 0.2, from: null, wait: 0, inking: false, after };
    aim = at(segs[0], 0);
    setPose('points');
  };
  const stepJob = (dt: number, far: number) => {
    const j = job!;
    const s = j.segs[j.i];
    if (j.move > 0 || (!j.from && roomy && far > 40 && j.wait < 1.2)) { // первый штрих ждёт, пока маскот встанет у рисунка
      j.move -= dt;
      j.wait += dt;
      const to = at(s, 0);
      const k = j.from && s.hop ? ease(clamp(1 - j.move / s.hop, 0, 1)) : 1;
      aim = j.from ? { x: j.from.x + (to.x - j.from.x) * k, y: j.from.y + (to.y - j.from.y) * k } : to;
      return;
    }
    j.inking = true;
    j.t += dt;
    const k = clamp(j.t / s.dur, 0, 1);
    ink(s, k);
    aim = at(s, k);
    if (k >= 1) {
      inked(s);
      j.from = aim;
      j.t = 0;
      if (++j.i >= j.segs.length) { job = null; endJob(); j.after(); return; }
      j.move = j.segs[j.i].hop;
    }
  };

  /* события анимаций (anim-core) */
  const busy = () => !man || calm || min || !panel.hidden;
  const hold = (an: HTMLElement) => { attach = an; measure(); intro = false; NEAR.forEach(need); };
  const drop = () => { attach = null; rest = null; pointTo = false; endJob(); };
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
    const an = e.target as HTMLElement, d = (e as CustomEvent).detail as { go: () => void; items: () => Item[]; intro: string };
    e.preventDefault();
    finishJob();
    hold(an);
    speak(d.intro, 1600);
    window.setTimeout(() => {
      d.go();
      if (attach !== an || busy()) return;
      hush();
      startPen(an, d.items(), () => setPose('idle'));
    }, 700);
  });
  document.addEventListener('an:step', (e) => {
    const an = e.target as HTMLElement, d = (e as CustomEvent).detail as { items: Item[]; step: number };
    if (!an.classList.contains('an-go')) return;
    const mine = job?.root === an;
    finishJob();
    if (busy()) return;
    const r = an.getBoundingClientRect();
    if (r.bottom < 80 || r.top > vh - 80) return;
    hold(an);
    if (!mine && d.items.some((i) => i.fx === 'draw') && d.step > 0) startPen(an, d.items, () => poseOf(an, d.items));
    else poseOf(an, d.items);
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
    panel.style.transform = `translate3d(${Math.round(h.x - 86 - w)}px,${Math.round(clamp(h.y - ph / 2, 66, vh - ph - 12))}px,0)`;
  };
  const openPanel = (open: boolean) => {
    if (open) { finishJob(); drop(); hush(); intro = false; }
    panel.hidden = !open;
    me.setAttribute('aria-expanded', String(open));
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
    if (el === me) { if (min) { setMin(false); return; } openPanel(panel.hidden); }
    else if (el.matches('[data-m3-hush]')) hush();
    else if (el.matches('[data-m3-min]')) { openPanel(false); setMin(true); }
    else if (el.matches('[data-m3-close]')) { openPanel(false); me.focus({ preventScroll: true }); }
    else if (el.matches('[data-m3-back]')) showList();
    else if (el.dataset.m3Q !== undefined) {
      if (list) list.hidden = true;
      panel.querySelector<HTMLElement>(`[data-m3-a="${el.dataset.m3Q}"]`)!.hidden = false;
      need('point');
      setPose('points');
      placePanel();
    } else if (el === toGames) { hush(); setPose('idle'); games?.scrollIntoView({ behavior: calm ? 'auto' : 'smooth', block: 'start' }); }
  });
  document.addEventListener('keydown', (e) => { if (e.key === 'Escape' && !panel.hidden) { openPanel(false); me.focus({ preventScroll: true }); } });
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
    if (rest && (rest.b - sy < 40 || rest.t - sy > vh - 40) && bodyAt(pos.x, pos.y).l >= (wide ? vw - gap : 0)) { finishJob(); drop(); if (pose !== 'cheer') setPose('idle'); }
    let tg = target();
    if (job) { stepJob(dt, Math.hypot(pos.x - tg.x, pos.y - tg.y)); tg = target(); }
    else if (pointTo && now >= nearUntil) { pointTo = false; aim = null; }
    const working = !!job || pointTo;
    const inCol = wide && !!rest && bodyAt(pos.x, pos.y).l < vw - gap; // тело в колонке текста, рядом с рисунком
    if (!inCol && !min) {
      tg.x = clamp(tg.x, 24 * S, vw - 24 * S);
      if (!rest) tg.y = clamp(tg.y, 70 * S + 40, vh - 60 * S);
      if (focus) { // не закрываем то, с чем ученик работает
        const o = bodyAt(tg.x, tg.y), t = focus.t - sy, b = focus.b - sy;
        if (o.r > focus.l - 8 && o.l < focus.r + 8 && o.b > t - 8 && o.t < b + 8) tg.y += o.t - (o.b - (t - 16)) >= 60 ? t - 16 - o.b : b + 16 - o.t;
      }
    }
    clear(tg);
    if (working !== wasBusy) root.classList.toggle('is-busy', (wasBusy = working));
    const zt = min ? 0.8 : 1;
    if (calm) { pos.x = tg.x; pos.y = tg.y; zoom = zt; place(); return; }
    if (dy) pos.y -= inCol ? dy : clamp(dy, -60, 60) * 0.5; // у рисунка едет вместе со страницей, на поле мягко догоняет
    const k = rest ? 120 : 42, c = rest ? 22 : 8.4;
    vel.x += ((tg.x - pos.x) * k - vel.x * c) * dt;
    vel.y += ((tg.y - pos.y) * k - vel.y * c) * dt;
    pos.x += vel.x * dt;
    pos.y += vel.y * dt;
    if (inCol) { const sp = side(null); pos.y = clamp(pos.y, sp.top, sp.bot); } // в колонке держимся строго на высоте рисунка
    const hit = clear(pos); // жёсткое правило: тело не на рисунке
    if (hit === 'r' || hit === 'l') vel.x = 0; else if (hit) vel.y = 0;
    zoom += (zt - zoom) * (1 - Math.exp(-8 * dt));
    // клип и кадр
    const speed = Math.hypot(vel.x, vel.y);
    const calmHere = !!rest && (inCol || !wide); // у рисунка не летаем: поза полёта шире тела
    const name = pose === 'idle' && !calmHere && (speed > 240 || (clip === 'fly' && speed > 90)) ? 'fly' : CLIP[pose];
    if (man) setClip(name);
    if (man && clip) {
      // клипы смотрят вправо: у рисунка (он слева) и в полёте влево отражаем
      const flip = clip === 'fly' ? vel.x < -40 || (flipped && vel.x < 40) : clip === 'point' ? !!rest || pos.x > vw / 2 : false;
      if (flip !== flipped) { flipped = flip; flipEl.style.transform = flip ? 'scaleX(-1)' : ''; placeMe(); clear(pos); }
      const c = man.clips[clip];
      clipT += dt;
      const f = Math.floor(clipT * man.fps);
      setFrame(c.loop ? f % c.frames : Math.min(c.frames - 1, f));
      if (!c.loop && f >= c.frames && clip !== 'point' && pose === (clip as Pose)) setPose('idle'); // wave, cheer, oops кончаются позой idle
    }
    place();
    if (job && job.inking && aim) { tip.hidden = false; tip.style.transform = `translate3d(${aim.x.toFixed(1)}px,${(aim.y - sy).toFixed(1)}px,0)`; }
  };

  /* запуск */
  try { min = localStorage.getItem(KEY) === '1'; } catch { /* приватный режим */ }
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
    begin();
  }).catch(() => { root.classList.replace('is-3d', 'is-2d'); begin(); });
}
