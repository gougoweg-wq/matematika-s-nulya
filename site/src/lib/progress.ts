// Прогресс ученика в localStorage (клиент). Ничего не уходит на сервер.
export type SavedStep = { system: string; systemTitle: string; step: string; label: string; href: string };
export type TopicProgress = { done?: boolean; rating?: number; hard?: string; solved?: string[] };

const read = <T,>(k: string, d: T): T => { try { return JSON.parse(localStorage.getItem(k) || '') ?? d; } catch { return d; } };
const write = (k: string, v: unknown) => { try { localStorage.setItem(k, JSON.stringify(v)); } catch {} };

export const getStep = (): SavedStep | null => read<SavedStep | null>('rts-step', null);
export const setStep = (s: SavedStep) => write('rts-step', s);
export const systemTitle = (sys: string) => { const s = getStep(); return s && s.system === sys ? s.systemTitle : sys; };

export const getProgress = (): Record<string, TopicProgress> => read('rts-progress', {});
export function updateTopic(id: string, patch: Partial<TopicProgress>) {
  const all = getProgress();
  all[id] = { ...all[id], ...patch };
  write('rts-progress', all);
}

/** Отметить пройденные темы: элементы [data-done-for="<id>"] получают ✓ */
export function paintDone(root: ParentNode = document) {
  const p = getProgress();
  root.querySelectorAll<HTMLElement>('[data-done-for]').forEach((el) => {
    if (p[el.dataset.doneFor!]?.done) { el.textContent = '✓'; el.classList.add('done-mark'); }
  });
}
