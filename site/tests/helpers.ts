import type { Frame, Item } from '../src/components/anim/anim-core';

export const LANGS = ['ru', 'en'] as const;

/** Все ключи элементов одинаковы во всех кадрах (иначе переходы между кадрами сломаются). */
export function sameKeys(frames: Frame[]): boolean {
  const k0 = frames[0].items.map((i) => i.k).join('|');
  return frames.every((f) => f.items.map((i) => i.k).join('|') === k0 && new Set(f.items.map((i) => i.k)).size === f.items.length);
}

export const visible = (f: Frame, prefix: string): Item[] => f.items.filter((i) => i.k.startsWith(prefix) && (i.o ?? 1) > 0);

export const text = (f: Frame, k: string): string => f.items.find((i) => i.k === k)?.text ?? '';

/** Расстояние между центрами не меньше min (фишки не налезают друг на друга). */
export function noOverlap(items: Item[], min: number): boolean {
  for (let i = 0; i < items.length; i++) for (let j = i + 1; j < items.length; j++) {
    if (Math.hypot(items[i].x - items[j].x, items[i].y - items[j].y) < min) return false;
  }
  return true;
}

export const noBraces = (s: string) => !/[{}]/.test(s);
