/* Общее ядро новых анимаций (SplitNumber, Staircase, TenBundle, FingerPairs, EqualScales).
   Кадр = список элементов с одинаковыми ключами во всех кадрах: так CSS-переходы плавно двигают их от кадра к кадру.
   Всё чистое и тестируемое; DOM нужен только в mount(). Слова берутся из i18n, в коде их нет. */

import { play, setSound, soundOn } from './sound';

export type Kind = 'c' | 't' | 'p' | 'g'; // круг, текст, контур, готовая картинка (html)

export interface Item {
  k: string; // ключ (латиница, цифры, дефис)
  kind: Kind;
  x: number;
  y: number;
  cls: string; // классы заливки, обводки, шрифта из anim-base.css
  o?: number; // прозрачность 0..1
  rot?: number; // градусы
  sy?: number; // масштаб по вертикали
  sx?: number; // масштаб по горизонтали
  s?: number; // общий масштаб
  delay?: number; // задержка движения в мс (элементы двигаются по очереди)
  fx?: string; // разовый эффект из anim-base.css: hop, pop, jump, shake, flash, spark, bob, wig
  html?: string; // для kind 'g': SVG-разметка картинки (спрайты из anim-art)
  sk?: string; // контур-набросок (элементы с pathLength="1"): при fx 'draw' сначала рисуется он, потом проявляется предмет
  r?: number; // радиус круга
  d?: string; // контур
  text?: string;
  to?: [number, number]; // куда показывает маскот (координаты сцены): для объёмного маскота на странице
}

export interface Frame {
  items: Item[];
}

export interface Anim<P> {
  viewBox: string;
  isValid(p: P): boolean;
  clamp(p: P): P;
  build(p: P, S: any): Frame[];
  labels(p: P, S: any): string[];
  vars(p: P, S: any): Record<string, number | string>;
  /** Что ребёнок может нажать на шаге step, чтобы сам сделать переход к следующему кадру. */
  taps?(p: P, S: any, step: number): { keys: string[]; hint: string; need?: number } | null;
  /** Кадр, когда нажата только часть элементов (done). Без него: нажатые берутся из следующего кадра. */
  tapFrame?(p: P, S: any, step: number, done: string[]): Item[];
  /** Допустимые границы ползунков при текущих параметрах. */
  ranges?(p: P): Record<string, [number, number]>;
}

export function fill(tpl: string, vars: Record<string, number | string>): string {
  return tpl.replace(/\{(\w+)\}/g, (m, k) => (k in vars ? String(vars[k]) : m));
}

export const esc = (s: string) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');

export function clampInt(v: number, lo: number, hi: number): number {
  const n = Number.isFinite(v) ? Math.round(v) : lo;
  return Math.min(hi, Math.max(lo, n));
}

/** Форма слова по числу: ru три формы (1, 2, 5), en две (1, остальные). */
export function plural(n: number, forms: string[], lang: string): string {
  if (lang === 'ru') {
    const m10 = n % 10, m100 = n % 100;
    if (m10 === 1 && m100 !== 11) return forms[0];
    if (m10 >= 2 && m10 <= 4 && !(m100 >= 12 && m100 <= 14)) return forms[1];
    return forms[2];
  }
  return n === 1 ? forms[0] : forms[1];
}

/** Скруглённый прямоугольник с центром в начале координат. */
export function roundRect(w: number, h: number, r: number): string {
  const x = -w / 2, y = -h / 2;
  return `M${x + r} ${y} H${x + w - r} Q${x + w} ${y} ${x + w} ${y + r} V${y + h - r} Q${x + w} ${y + h} ${x + w - r} ${y + h} H${x + r} Q${x} ${y + h} ${x} ${y + h - r} V${y + r} Q${x} ${y} ${x + r} ${y} Z`;
}

/** Сетка из m элементов, по строкам, каждая строка по центру. */
export function grid(m: number, cols: number, cx: number, cy: number, pitch: number): [number, number][] {
  const rows = Math.ceil(m / cols);
  const out: [number, number][] = [];
  for (let i = 0; i < m; i++) {
    const row = Math.floor(i / cols);
    const inRow = row === rows - 1 ? m - row * cols : cols;
    out.push([cx + ((i % cols) - (inRow - 1) / 2) * pitch, cy + (row - (rows - 1) / 2) * pitch]);
  }
  return out;
}

export function itemStyle(i: Item): string {
  const s = i.s ?? 1;
  return `transform:translate(${round(i.x)}px,${round(i.y)}px) rotate(${round(i.rot ?? 0)}deg) scale(${round(s * (i.sx ?? 1))},${round(s * (i.sy ?? 1))});opacity:${i.o ?? 1}${i.delay ? `;--d:${i.delay}ms` : ''}`;
}
const round = (v: number) => Math.round(v * 100) / 100;

const shapeCls = (i: Item) => (i.kind === 't' ? `an-s an-t ${i.cls}` : `an-s ${i.cls}`);
const fxCls = (i: Item) => (i.fx ? `an-fx fx-${i.fx}` : 'an-fx');

function shape(i: Item): string {
  if (i.kind === 'c') return `<circle class="${shapeCls(i)}" r="${i.r ?? 10}"/>`;
  if (i.kind === 't') return `<text class="${shapeCls(i)}" dir="ltr">${esc(i.text ?? '')}</text>`;
  if (i.kind === 'g') return `<g class="${shapeCls(i)}">${i.html ?? ''}</g>`;
  return `<path class="${shapeCls(i)}" d="${i.d ?? ''}"/>`;
}

export function renderItems(items: Item[]): string {
  return items.map((i) => `<g class="an-i" data-k="${i.k}" style="${itemStyle(i)}"><g class="${fxCls(i)}">${shape(i)}${i.sk ? `<g class="an-sk">${i.sk}</g>` : ''}</g></g>`).join('');
}

/** Обновляет уже отрисованный SVG до кадра (CSS-переходы дают плавность, смена класса fx запускает эффект). */
export function applyItems(svg: Element, items: Item[]): void {
  for (const i of items) {
    const g = svg.querySelector<SVGElement>(`[data-k="${i.k}"]`);
    if (!g) continue;
    g.setAttribute('style', itemStyle(i));
    const wrap = g.firstElementChild;
    const s = wrap?.firstElementChild as (Element & { _h?: string }) | null;
    if (!wrap || !s) continue;
    if (wrap.getAttribute('class') !== fxCls(i)) wrap.setAttribute('class', fxCls(i));
    if (s.getAttribute('class') !== shapeCls(i)) s.setAttribute('class', shapeCls(i));
    if (i.kind === 't' && s.textContent !== (i.text ?? '')) s.textContent = i.text ?? '';
    if (i.kind === 'p' && s.getAttribute('d') !== i.d) s.setAttribute('d', i.d ?? '');
    if (i.kind === 'g' && s._h !== i.html) { s.innerHTML = i.html ?? ''; s._h = i.html; }
  }
}

/** Статичные кадры для печати и PDF: все шаги подряд. */
export function printHtml(frames: Frame[], labels: string[], svgLabel: string, viewBox: string): string {
  return frames
    .map(
      (f, i) =>
        `<figure class="an-print-frame"><svg viewBox="${viewBox}" class="an-svg" dir="ltr" role="img" aria-label="${esc(svgLabel)}">${renderItems(f.items)}</svg><figcaption>${i + 1}. ${esc(labels[i] ?? '')}</figcaption></figure>`,
    )
    .join('');
}

/** Оживляет один экземпляр: кнопки, стрелки, подпись шага, ползунки data-in. Состояние только внутри root. */
export function mount<P extends Record<string, any>>(root: HTMLElement, anim: Anim<P>): void {
  if (root.dataset.ready) return;
  root.dataset.ready = '1';
  root.classList.add('an-js');
  const S = JSON.parse(root.dataset.strings || '{}');
  let p = anim.clamp(JSON.parse(root.dataset.params || '{}'));

  const svg = root.querySelector<SVGSVGElement>('.an-live .an-svg')!;
  const caption = root.querySelector<HTMLElement>('.an-caption')!;
  const stepNo = root.querySelector<HTMLElement>('.an-stepno')!;
  const prev = root.querySelector<HTMLButtonElement>('[data-act="prev"]')!;
  const next = root.querySelector<HTMLButtonElement>('[data-act="next"]')!;
  const reset = root.querySelector<HTMLButtonElement>('[data-act="reset"]')!;
  const print = root.querySelector<HTMLElement>('.anim-print');
  const doEl = root.querySelector<HTMLElement>('.an-do');
  const inputs = Array.from(root.querySelectorAll<HTMLInputElement>('[data-in]'));
  // картинки-образцы (градиенты, спрайты) одни на страницу; держим их в body, чтобы скрытый блок их не выключил
  const defs = document.querySelector('.an-defs');
  if (defs && defs.parentElement !== document.body) document.body.appendChild(defs);

  let frames: Frame[] = [];
  let labels: string[] = [];
  let step = 0;
  let done: string[] = [];

  const task = () => (step < frames.length - 1 ? anim.taps?.(p, S, step) ?? null : null);
  const markTaps = () => {
    const t = task();
    const pend = t ? t.keys.filter((k) => !done.includes(k)) : [];
    svg.querySelectorAll('.an-tap').forEach((el) => el.classList.remove('an-tap'));
    for (const k of pend) svg.querySelector(`[data-k="${k}"]`)?.classList.add('an-tap');
    if (doEl) doEl.textContent = pend.length ? t!.hint : '';
  };
  const pending = () => { const t = task(); return t ? t.keys.filter((k) => !done.includes(k)) : []; };
  /** Что ребёнок задел: сам предмет или ближайший из тех, что можно нажать (маленьким пальцам). */
  const pick = (e: MouseEvent): string => {
    const pend = pending();
    let key = (e.target as Element).closest?.('[data-k]')?.getAttribute('data-k') ?? '';
    if (pend.includes(key)) return key;
    let best = 44;
    key = '';
    for (const k of pend) {
      const r = svg.querySelector(`[data-k="${k}"]`)!.getBoundingClientRect();
      const d = Math.hypot(r.left + r.width / 2 - e.clientX, r.top + r.height / 2 - e.clientY);
      if (d < best) { best = d; key = k; }
    }
    return key;
  };
  /** Кадр, когда нажата часть предметов. */
  const partial = (dn: string[]): Item[] => {
    if (!dn.length) return frames[step].items;
    if (anim.tapFrame) return anim.tapFrame(p, S, step, dn);
    const nextItems = frames[step + 1].items;
    return frames[step].items.map((i) => (dn.includes(i.k) ? nextItems.find((n) => n.k === i.k) ?? i : i));
  };
  const say = (name: string, detail: Record<string, unknown> = {}) => root.dispatchEvent(new CustomEvent(name, { bubbles: true, detail }));
  /** Предмет нажат или донесён до места (ребёнком или маскотом). */
  const doTap = (key: string) => {
    const t = task();
    if (!t || !pending().includes(key)) return;
    done.push(key);
    play('pop');
    say('an:tap', { key });
    if (done.length >= (t.need ?? t.keys.length)) { show(step + 1, 'tap'); play('ding'); }
    else { applyItems(svg, partial(done)); markTaps(); }
    // приземление: предмет сплющивается и распрямляется
    const fx = svg.querySelector(`[data-k="${key}"] > .an-fx`);
    if (fx && fx.getAttribute('class') === 'an-fx') fx.classList.add('an-land');
  };
  let skipClick = false;
  const tap = (e: MouseEvent) => {
    if (skipClick) { skipClick = false; return; }
    if (!pending().length) return;
    const key = pick(e);
    if (key) doTap(key);
    else say('an:miss');
  };
  // перетаскивание пальцем или мышью: донёс ближе к месту, чем было, значит положил
  let drag: { key: string; el: SVGElement; x0: number; y0: number; moved: boolean; x: number; y: number } | null = null;
  const down = (e: PointerEvent) => {
    const key = pending().length ? pick(e) : '';
    if (key) drag = { key, el: svg.querySelector<SVGElement>(`[data-k="${key}"]`)!, x0: e.clientX, y0: e.clientY, moved: false, x: 0, y: 0 };
  };
  const move = (e: PointerEvent) => {
    if (!drag) return;
    if (!drag.moved) {
      if (Math.hypot(e.clientX - drag.x0, e.clientY - drag.y0) < 8) return;
      drag.moved = true;
      svg.setPointerCapture(e.pointerId);
      drag.el.classList.add('an-drag');
    }
    const m = svg.getScreenCTM()!;
    drag.x = (e.clientX - m.e) / m.a;
    drag.y = (e.clientY - m.f) / m.d;
    drag.el.style.transform = `translate(${drag.x}px,${drag.y}px) scale(1.15)`;
  };
  const up = (e: PointerEvent) => {
    const d = drag;
    drag = null;
    if (!d || !d.moved) return;
    skipClick = true;
    setTimeout(() => (skipClick = false), 60);
    d.el.classList.remove('an-drag');
    const from = partial(done).find((i) => i.k === d.key), to = partial([...done, d.key]).find((i) => i.k === d.key) ?? (step < frames.length - 1 ? frames[step + 1].items.find((i) => i.k === d.key) : undefined);
    const same = !from || !to || Math.hypot(to.x - from.x, to.y - from.y) < 12;
    if (e.type === 'pointerup' && (same || Math.hypot(d.x - to!.x, d.y - to!.y) < Math.hypot(d.x - from!.x, d.y - from!.y))) doTap(d.key);
    else { applyItems(svg, partial(done)); if (e.type === 'pointerup') say('an:miss'); } // не донёс: предмет пружинит обратно
  };

  const rebuild = () => {
    frames = anim.build(p, S);
    labels = anim.labels(p, S);
    const svgLabel = fill(S.svgLabel, anim.vars(p, S));
    svg.setAttribute('aria-label', svgLabel);
    if (print) print.innerHTML = printHtml(frames, labels, svgLabel, anim.viewBox);
  };
  const show = (n: number, by: 'nav' | 'tap' | 'again' = 'nav') => {
    step = Math.min(frames.length - 1, Math.max(0, n));
    if (step > 0) root.classList.add('an-seen', 'an-go');
    done = [];
    applyItems(svg, frames[step].items);
    markTaps();
    caption.textContent = labels[step];
    // хвостик облачка смотрит на маскота
    const who = frames[step].items.find((i) => i.k === '_ms' || i.k === 'man');
    if (who) caption.style.setProperty('--an-tail', `${Math.min(92, Math.max(8, (who.x / Number(anim.viewBox.split(' ')[2])) * 100))}%`);
    stepNo.textContent = fill(S.stepOf, { n: step + 1, total: frames.length });
    prev.disabled = step === 0;
    reset.disabled = step === 0;
    next.disabled = step === frames.length - 1;
    // объёмный маскот (mascot3d/stage.ts) слушает шаги: показывает, радуется, дорисовывает
    say('an:step', { step, items: frames[step].items, by, task: task(), tap: doTap });
  };
  const syncInputs = () => {
    const rg = anim.ranges?.(p) ?? {};
    for (const el of inputs) {
      const name = el.dataset.in!;
      if (rg[name]) { el.min = String(rg[name][0]); el.max = String(rg[name][1]); }
      el.value = String((p as any)[name]);
      const out = root.querySelector(`[data-out="${name}"]`);
      if (out) out.textContent = String((p as any)[name]);
    }
  };
  const setParams = (np: P) => {
    p = anim.clamp(np);
    rebuild();
    svg.innerHTML = renderItems(frames[0].items);
    syncInputs();
    show(0);
  };

  rebuild();
  syncInputs();
  show(0);

  // блок появился на экране: маскот выглядывает с репликой и начинает рисовать первый кадр
  const go = () => { root.classList.add('an-go'); if (step === 0) caption.textContent = labels[0]; };
  new IntersectionObserver((es, io) => {
    if (!es.some((e) => e.isIntersecting)) return;
    io.disconnect();
    if (root.classList.contains('an-go')) return;
    root.classList.add('an-seen');
    const intro = root.dataset.intro;
    // если на странице есть объёмный маскот, он сам подлетит, скажет реплику и нарисует кадр (вызовет go)
    if (!root.dispatchEvent(new CustomEvent('an:seen', { bubbles: true, cancelable: true, detail: { go, intro: intro ?? '', items: () => frames[step].items, info: () => ({ step, items: frames[step].items, task: task(), tap: doTap }) } }))) return;
    if (!intro || matchMedia('(prefers-reduced-motion: reduce)').matches) { go(); return; }
    caption.textContent = intro;
    setTimeout(go, 1400);
  }, { threshold: 0.35 }).observe(root);

  prev.addEventListener('click', () => show(step - 1));
  next.addEventListener('click', () => show(step + 1));
  reset.addEventListener('click', () => show(0));
  svg.addEventListener('click', tap);
  svg.addEventListener('pointerdown', down);
  svg.addEventListener('pointermove', move);
  svg.addEventListener('pointerup', up);
  svg.addEventListener('pointercancel', up);
  // «Покажи ещё раз»: шаг проигрывается заново (маскот снова рисует и приносит)
  root.querySelector('[data-act="again"]')?.addEventListener('click', () => {
    if (step === 0) { show(0, 'again'); return; }
    const n = step;
    show(n - 1, 'again');
    setTimeout(() => { if (step === n - 1) show(n, 'again'); }, 450);
  });
  const snd = root.querySelector<HTMLButtonElement>('[data-act="sound"]');
  const syncSound = () => snd?.setAttribute('aria-pressed', String(soundOn()));
  snd?.addEventListener('click', () => setSound(!soundOn()));
  document.addEventListener('an:sound', syncSound);
  syncSound();
  for (const el of inputs) el.addEventListener('input', () => setParams({ ...p, [el.dataset.in!]: Number(el.value) }));
  root.addEventListener('keydown', (e) => {
    if (e.target instanceof HTMLInputElement) return;
    if (e.key === 'ArrowRight') { e.preventDefault(); show(step + 1); }
    else if (e.key === 'ArrowLeft') { e.preventDefault(); show(step - 1); }
  });
}

export function mountAll<P extends Record<string, any>>(name: string, anim: Anim<P>): void {
  document.querySelectorAll<HTMLElement>(`[data-an="${name}"]`).forEach((el) => mount(el, anim));
}
