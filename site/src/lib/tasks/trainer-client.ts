import * as addSub from '../../../../generators/add-sub-bridge-10';
import addSubTpl from '../../../../generators/add-sub-bridge-10.i18n.json';
import { checkAnswer } from './check';
import { renderMsg } from './render';
import type { Generated, Templates } from './types';

type Gen = { generate: (seed: number, level: 1 | 2 | 3) => Generated };

// Реестр генераторов: новый генератор = два import и одна строка здесь.
const GENS: Record<string, { mod: Gen; tpl: Record<string, Templates> }> = {
  'add-sub-bridge-10': { mod: addSub, tpl: addSubTpl as Record<string, Templates> },
};

const TIME_LIMIT_MS = 60_000; // 1 класс: 60 с на задачу, это щедро

function initTrainer(root: HTMLElement) {
  const lang = root.dataset.lang ?? 'ru';
  const gen = GENS[root.dataset.gen ?? ''];
  if (!gen) return;
  const tpl = gen.tpl[lang] ?? gen.tpl.ru;
  const s: Record<string, string> = JSON.parse(root.dataset.i18n ?? '{}');
  const $ = <T extends HTMLElement>(sel: string) => root.querySelector<T>(sel)!;

  const q = $('.tr-q'), input = $<HTMLInputElement>('.tr-input'), fb = $('.tr-fb');
  const checkBtn = $<HTMLButtonElement>('.tr-check'), newBtn = $<HTMLButtonElement>('.tr-new');
  const solBtn = $<HTMLButtonElement>('.tr-solbtn'), sol = $('.tr-solution');
  const scoreEl = $('.tr-score'), timeEl = $('.tr-time');
  const timerOn = $<HTMLInputElement>('.tr-timer-on'), pauseBtn = $<HTMLButtonElement>('.tr-pause');
  const levelBtns = [...root.querySelectorAll<HTMLButtonElement>('.tr-level')];

  let level: 1 | 2 | 3 = 1;
  let cur: Generated;
  let tries = 0, solved = false, score = 0;
  let prevKey = '';
  let remaining = TIME_LIMIT_MS, last = 0, timerId = 0, paused = false;

  const show = (el: HTMLElement, on: boolean) => { el.hidden = !on; };

  function showTime() {
    const sec = Math.ceil(remaining / 1000);
    timeEl.textContent = `${Math.floor(sec / 60)}:${String(sec % 60).padStart(2, '0')}`;
    timeEl.classList.toggle('over', remaining === 0);
  }
  function tick() {
    const now = Date.now();
    remaining = Math.max(0, remaining - (now - last));
    last = now;
    showTime();
    if (remaining === 0) {
      clearInterval(timerId);
      pauseBtn.hidden = true;
      if (!solved) { fb.className = 'tr-fb'; fb.textContent = s.timeup; }
    }
  }
  function stopTimer() { clearInterval(timerId); }
  function startTimer() {
    stopTimer();
    paused = false;
    pauseBtn.textContent = s.pause;
    pauseBtn.hidden = false;
    input.disabled = false;
    remaining = TIME_LIMIT_MS;
    last = Date.now();
    showTime();
    timerId = window.setInterval(tick, 250);
  }

  /** byUser: задачу попросил сам ученик (кнопка), тогда ставим курсор в поле. При загрузке страницы фокус не трогаем. */
  function newTask(byUser = true) {
    let seed = 0, g: Generated;
    for (let i = 0; i < 50; i++) {
      seed = Math.floor(Math.random() * 2 ** 31);
      g = gen.mod.generate(seed, level);
      if (JSON.stringify(g.params) !== prevKey) break;
    }
    cur = g!;
    prevKey = JSON.stringify(cur.params);
    tries = 0;
    solved = false;
    q.textContent = renderMsg(tpl, cur.text);
    input.value = '';
    input.readOnly = false;
    input.disabled = false;
    checkBtn.disabled = false;
    fb.textContent = '';
    fb.className = 'tr-fb';
    show(solBtn, false);
    show(sol, false);
    sol.replaceChildren(...cur.steps.map((m) => Object.assign(document.createElement('li'), { textContent: renderMsg(tpl, m) })));
    if (timerOn.checked) startTimer();
    if (byUser) input.focus({ preventScroll: true });
  }

  function check() {
    if (solved) return newTask();
    if (paused || !input.value.trim()) return;
    const res = checkAnswer(input.value, cur.answer);
    if (res.ok) {
      solved = true;
      score++;
      scoreEl.textContent = s.score.replace('{n}', String(score));
      input.readOnly = true;
      checkBtn.disabled = true;
      fb.className = 'tr-fb good';
      fb.textContent = `✓ ${s.ok}`;
      show(solBtn, false);
      stopTimer();
      pauseBtn.hidden = true;
      return;
    }
    tries++;
    fb.className = 'tr-fb bad';
    if (cur.hints.length) {
      const h = cur.hints[Math.min(tries - 1, cur.hints.length - 1)];
      fb.textContent = `${s.bad} ${renderMsg(tpl, h)}`;
    } else fb.textContent = s.bad_nohint;
    if (tries >= 2 && sol.hidden) show(solBtn, true);
  }

  levelBtns.forEach((b) =>
    b.addEventListener('click', () => {
      level = Number(b.dataset.level) as 1 | 2 | 3;
      levelBtns.forEach((x) => x.setAttribute('aria-pressed', String(x === b)));
      newTask();
    }),
  );
  checkBtn.addEventListener('click', check);
  newBtn.addEventListener('click', () => newTask());
  input.addEventListener('keydown', (e) => {
    if (e.key === 'Enter') { e.preventDefault(); check(); }
  });
  solBtn.addEventListener('click', () => { show(sol, true); show(solBtn, false); });
  timerOn.addEventListener('change', () => {
    show(timeEl, timerOn.checked);
    show(pauseBtn, timerOn.checked && !solved);
    if (timerOn.checked) { if (!solved) startTimer(); }
    else { stopTimer(); paused = false; input.disabled = false; }
  });
  pauseBtn.addEventListener('click', () => {
    if (solved) return;
    if (paused) {
      paused = false;
      last = Date.now();
      timerId = window.setInterval(tick, 250);
      pauseBtn.textContent = s.pause;
      input.disabled = solved;
    } else {
      paused = true;
      stopTimer();
      pauseBtn.textContent = s.resume;
      input.disabled = true;
    }
  });

  scoreEl.textContent = s.score.replace('{n}', '0');
  newTask(false);
}

for (const root of document.querySelectorAll<HTMLElement>('.rts-trainer')) initTrainer(root);
