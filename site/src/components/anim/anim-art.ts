/* Картинки для анимаций: общие градиенты и спрайты (один блок <defs> на страницу), маскот RTS в роли ведущего, облачко.
   Спрайты рисуются через <use href="#...">, поэтому кадры остаются лёгкими. Слов здесь нет. */
import { roundRect, type Item } from './anim-core';
import { BODY, HEAD, parts, type Pose } from '../mascot/mascot';

const N = '#040725';

const radial = (id: string, a: string, b: string, c: string) =>
  `<radialGradient id="${id}" cx=".36" cy=".28" r=".85"><stop offset="0" stop-color="${a}"/><stop offset=".55" stop-color="${b}"/><stop offset="1" stop-color="${c}"/></radialGradient>`;
const linear = (id: string, stops: string[], horiz = false) =>
  `<linearGradient id="${id}" x1="0" y1="0" x2="${horiz ? 1 : 0}" y2="${horiz ? 0 : 1}">${stops.map((s, i) => `<stop offset="${i / (stops.length - 1)}" stop-color="${s}"/>`).join('')}</linearGradient>`;

/** Фишка-конфета радиуса 13 с бликом и тенью. */
const chip = (id: string, grad: string, edge: string) =>
  `<g id="${id}"><ellipse cy="12.5" rx="11" ry="3.4" fill="${N}" opacity=".18"/><circle r="13" fill="url(#${grad})" stroke="${edge}" stroke-width="1.3"/><circle r="8.6" fill="none" stroke="#fff" stroke-opacity=".22" stroke-width="1.4"/><ellipse cx="-4.6" cy="-6" rx="4.6" ry="2.5" fill="#fff" opacity=".6" transform="rotate(-32 -4.6 -6)"/></g>`;

/** Счётная палочка: круглый бок, светлая полоска, торцы. */
const stick = (id: string, grad: string, edge: string) =>
  `<g id="${id}"><rect x="-3.6" y="-38" width="7.2" height="76" rx="3.4" fill="url(#${grad})" stroke="${edge}" stroke-width="1"/><rect x="-1.9" y="-34" width="1.5" height="68" rx=".75" fill="#fff" opacity=".45"/></g>`;

const cells = (() => {
  let s = '';
  for (let c = 0; c < 10; c++) {
    const x = (c % 5) * 36 + 3, y = Math.floor(c / 5) * 36 + 3;
    s += `<rect x="${x}" y="${y}" width="30" height="30" rx="9" fill="#e6dcfa"/><rect x="${x}" y="${y + 2.5}" width="30" height="27.5" rx="8.5" fill="#f4eeff"/>`;
  }
  return s;
})();

/** Один блок на страницу: AnimShell вставляет его в первый экземпляр. */
export const DEFS =
  // лёгкая неровность маркерной линии, как у живой руки
  '<filter id="an-wob" x="-4%" y="-4%" width="108%" height="108%"><feTurbulence type="fractalNoise" baseFrequency=".035" numOctaves="2" seed="3"/><feDisplacementMap in="SourceGraphic" scale="3"/></filter>' +
  radial('an-gi', '#5d67cc', '#1a2067', N) +
  radial('an-gv', '#d6b9ff', '#8d49ff', '#5714d4') +
  radial('an-gn', '#ffffff', '#ece2ff', '#bfa8ee') +
  linear('an-gbg', ['#fcfaff', '#eee5ff']) +
  linear('an-gsi', ['#0a0f45', '#4a54b6', '#161c5e'], true) +
  linear('an-gsv', ['#5a18d6', '#b58aff', '#6a25e6'], true) +
  linear('an-gsk', ['#ffe6cf', '#f8c39c']) +
  linear('an-gsk2', ['#f3b98f', '#e39f72']) +
  linear('an-ggo', ['#ffe89a', '#f2b73f', '#c98a1c']) +
  linear('an-gsky', ['#dff1ff', '#f6f0ff']) +
  linear('an-ggr', ['#d2ff6b', '#9be21c']) +
  linear('an-gst', ['#9668ff', '#6422e0']) +
  chip('an-ca', 'an-gi', N) +
  chip('an-cv', 'an-gv', '#4a10b8') +
  chip('an-cn', 'an-gn', '#8f77c9') +
  stick('an-sa', 'an-gsi', N) +
  stick('an-sv', 'an-gsv', '#4a10b8') +
  // лоток на 10 клеток, левый верхний угол в начале координат
  `<g id="an-tray"><rect x="-6" y="-2" width="192" height="86" rx="16" fill="${N}" opacity=".14"/><rect x="-6" y="-6" width="192" height="84" rx="16" fill="#fff" stroke="${N}" stroke-width="2"/>${cells}</g>` +
  // звёздочка-искра
  `<path id="an-star" d="M0-9 2.4-2.4 9 0 2.4 2.4 0 9-2.4 2.4-9 0-2.4-2.4Z" fill="#bbff2c" stroke="${N}" stroke-width="1.1" stroke-linejoin="round"/>` +
  `<g id="an-ms">${BODY}</g><g id="an-mh">${HEAD}</g>`;

export const use = (id: string, extra = '') => `<use href="#${id}"${extra ? ` ${extra}` : ''}/>`;

/** Маскот RTS ведёт анимацию. Сопло в точке (x, y). to: на что он показывает или что рисует (координаты сцены). */
export function guide(x: number, y: number, pose: Pose, to?: [number, number], s = 0.95, k = '_ms'): Item {
  const angle = to ? (Math.atan2(to[1] - (y - 26 * s), to[0] - x) * 180) / Math.PI : undefined;
  return { k, kind: 'g', x, y, s, to, cls: `ms-${pose}`, html: use('an-ms') + parts(pose, { angle }, use('an-mh')), fx: pose === 'cheer' ? 'jump' : pose === 'oops' ? 'shake' : 'bob' };
}

/** Облачко с хвостиком слева внизу (к маскоту). Центр в (x, y). */
export function bubble(k: string, x: number, y: number, w: number, h: number, o = 1): Item {
  const r = Math.min(16, h / 2), x0 = -w / 2, y0 = -h / 2, x1 = w / 2, y1 = h / 2;
  const d = `M${x0 + r} ${y0} H${x1 - r} Q${x1} ${y0} ${x1} ${y0 + r} V${y1 - r} Q${x1} ${y1} ${x1 - r} ${y1} H${x0 + r} Q${x0} ${y1} ${x0} ${y1 - r} L${x0 - 12} ${y1 - 3} L${x0} ${y1 - r - 9} V${y0 + r} Q${x0} ${y0} ${x0 + r} ${y0} Z`;
  return { k, kind: 'p', x, y, d, cls: 'bub', o };
}

/** Невидимая подложка на весь viewBox: рисунок живёт прямо на «бумаге» страницы, отдельной рамки-сцены нет. */
export function scene(w: number, h: number, grad = 'an-gbg'): Item {
  return { k: '_bg', kind: 'g', x: 0, y: 0, cls: '', html: `<rect x="2" y="2" width="${w - 4}" height="${h - 4}" rx="22" fill="none" data-g="${grad}"/>` };
}

/** Искры вокруг точки: появляются в кадре on, в остальных спрятаны. */
export function sparks(k: string, cx: number, cy: number, rx: number, ry: number, on: boolean, n = 6): Item[] {
  return Array.from({ length: n }, (_, i): Item => {
    const t = (i / n) * Math.PI * 2 - 1.2;
    return { k: `${k}${i}`, kind: 'g', x: cx + Math.cos(t) * rx, y: cy + Math.sin(t) * ry, s: i % 2 ? 0.8 : 1.1, cls: 'np', html: use('an-star'), o: on ? 1 : 0, fx: on ? 'spark' : '', delay: on ? i * 70 : 0 };
  });
}

/** Первый кадр маскот рисует: предмет получает эффект draw с задержкой по очереди. */
export const drawn = (on: boolean, delay = 0): Partial<Item> => (on ? { fx: 'draw', delay } : {});
export const CHIP_SK = '<circle r="13" pathLength="1"/>';

/** Ширина символов Unbounded 600 в долях кегля (замер в браузере): по ней табличка подстраивается под надпись. */
const UW: Record<string, number> = { '0': 0.92, '1': 0.51, '2': 0.82, '3': 0.83, '4': 0.85, '5': 0.8, '6': 0.85, '7': 0.74, '8': 0.88, '9': 0.85, ' ': 0.25, '+': 0.62, '−': 0.62, '-': 0.37, '=': 0.62, '?': 0.69, '≠': 0.55 };
export const textW = (s: string, px = 22) => [...s].reduce((w, ch) => w + (UW[ch] ?? 0.8) * px, 0);
/** Табличка под надписью: центр в (x, y) как у надписи, поля слева и справа по pad. */
export const plateD = (text: string, h = 38, pad = 22, px = 22) => roundRect(Math.round(textW(text, px) + 2 * pad), h, 14);
