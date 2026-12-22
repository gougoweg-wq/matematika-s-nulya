import { checkAnswer } from './check';
import type { Answer, Mistake } from './types';

function initCard(card: HTMLElement, root: HTMLElement) {
  const rows = [...card.querySelectorAll<HTMLElement>('.t-row')];
  const hints = [...card.querySelectorAll<HTMLElement>('.t-hint')].map((e) => e.innerHTML);
  const mistakeText = new Map(
    [...card.querySelectorAll<HTMLElement>('.t-mistake')].map((e) => [e.dataset.tag ?? '', e.innerHTML]),
  );
  const mistakes: Mistake[] = JSON.parse(card.dataset.mistakes || '[]');
  const solBtn = card.querySelector<HTMLButtonElement>('.t-solbtn');
  const sol = card.querySelector<HTMLElement>('.t-solution');
  const { ok, bad, nohint, topic } = root.dataset;

  solBtn?.addEventListener('click', () => {
    if (sol) sol.hidden = false;
    solBtn.hidden = true;
  });

  rows.forEach((row, i) => {
    const input = row.querySelector<HTMLInputElement>('.t-input')!;
    const btn = row.querySelector<HTMLButtonElement>('.t-check')!;
    const fb = row.querySelector<HTMLElement>('.t-fb')!;
    const final = row.dataset.final === '1';
    const answer: Answer = JSON.parse(row.dataset.answer ?? '{}');
    const stepHint = row.querySelector('.t-step-hint')?.innerHTML;
    const stepText = new Map([...row.querySelectorAll<HTMLElement>('.t-step-mistake')].map((e) => [`step:${e.dataset.v}`, e.innerHTML]));
    const known: Mistake[] = [...stepText.keys()].map((tag) => ({ answer: tag.slice(5), tag }));
    let tries = 0;

    const run = () => {
      if (input.readOnly || !input.value.trim()) return;
      const res = checkAnswer(input.value, answer, final ? [...known, ...mistakes] : known);
      if (res.ok) {
        window.dispatchEvent(new CustomEvent('rts:answer', { detail: { ok: true, el: input } }));
        input.readOnly = true;
        btn.disabled = true;
        row.classList.add('ok');
        fb.className = 't-fb good';
        fb.textContent = `✓ ${ok}`;
        if (final) {
          card.classList.add('solved');
          if (solBtn) solBtn.hidden = true;
          window.dispatchEvent(new CustomEvent('rts:task-solved', { detail: { topic, id: card.dataset.id } }));
        } else {
          const next = rows[i + 1];
          next.hidden = false;
          next.querySelector<HTMLInputElement>('.t-input')?.focus();
        }
        return;
      }
      tries++;
      window.dispatchEvent(new CustomEvent('rts:answer', { detail: { ok: false, el: input } }));
      let html = nohint ?? '';
      const tag = res.mistakeTag;
      if (tag && (stepText.has(tag) || mistakeText.has(tag))) html = stepText.get(tag) ?? mistakeText.get(tag)!;
      else if (stepHint && (!final || tries === 1)) html = `${bad} ${stepHint}`;
      else if (final && hints.length) html = `${bad} ${hints[Math.min(tries - 1, hints.length - 1)]}`;
      fb.className = 't-fb bad';
      fb.innerHTML = html;
      if (final && tries >= 2 && solBtn && sol?.hidden !== false) solBtn.hidden = false;
    };

    btn.addEventListener('click', run);
    input.addEventListener('keydown', (e) => {
      if (e.key === 'Enter') {
        e.preventDefault();
        run();
      }
    });
  });
}

for (const root of document.querySelectorAll<HTMLElement>('.rts-tasks')) {
  for (const card of root.querySelectorAll<HTMLElement>('.rts-task')) initCard(card, root);
}
