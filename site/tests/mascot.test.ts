import { describe, expect, it } from 'vitest';
import { BODY, HEAD, POSES, VIEWBOX, inner, parts } from '../src/components/mascot/mascot';
import i18n from '../src/components/mascot/mascot.i18n.json';
import { DEFS, guide } from '../src/components/anim/anim-art';

describe('маскот RTS', () => {
  it('шесть поз, у каждой своя картинка и подпись на ru и en', () => {
    expect(POSES).toEqual(['idle', 'points', 'draws', 'cheer', 'think', 'oops']);
    expect(new Set(POSES.map((p) => inner(p))).size).toBe(6);
    for (const p of POSES) for (const l of ['ru', 'en'] as const) expect(i18n[l][p].length).toBeGreaterThan(3);
  });
  it('узнаваемый облик: лаймовая голова, фиолетовое худи, без id (можно вставлять много раз)', () => {
    expect(HEAD).toContain('#c2ff2c');
    expect(BODY).toContain('#8239ff');
    for (const p of POSES) { expect(inner(p)).not.toMatch(/\sid=|url\(#/); expect(inner(p)).not.toContain('NaN'); }
    expect(VIEWBOX.split(' ')).toHaveLength(4);
  });
  it('рисует маркером, показывает нужной рукой', () => {
    expect(parts('draws')).toContain('ms-pen');
    expect(parts('points', { angle: 180 })).toMatch(/ms-arm0[^>]*>.*M-12 -26L-25 -26/);
    expect(parts('points', { angle: 0 })).toContain('M12 -26L25 -26');
  });
  it('в анимациях: общий спрайт в DEFS, поза в классе, радость прыгает', () => {
    expect(DEFS).toContain('id="an-ms"');
    expect(DEFS).toContain('id="an-mh"');
    const g = guide(40, 200, 'cheer');
    expect(g.k).toBe('_ms');
    expect(g.cls).toBe('ms-cheer');
    expect(g.fx).toBe('jump');
    expect(guide(40, 200, 'points', [300, 50]).html).toContain('#an-mh');
  });
  it('реплики: есть на ru и en, без длинного тире', () => {
    for (const l of ['ru', 'en'] as const) {
      expect(i18n[l].intro.length).toBeGreaterThan(1);
      for (const k of ['hello', 'half', 'tasks', 'games', 'done', 'doneNoGames', 'toGames', 'faqTitle', 'faqEmpty', 'back', 'open', 'min', 'close', 'ask', 'we', 'you', 'miss'] as const) expect(i18n[l].guide[k]).toBeTruthy();
    }
    expect(JSON.stringify(i18n)).not.toContain('—');
  });
});

describe('монета из руки', () => {
  it('подлетает, падает, отскакивает 1–2 раза с затуханием и встаёт в клетку быстрее секунды', async () => {
    const { coinPath } = await import('../src/components/mascot3d/props');
    for (const y0 of [0, -20, 15]) {
      const { ys, hit } = coinPath(y0);
      expect(ys.at(-1)).toBe(0);
      expect(Math.min(...ys)).toBeLessThan(Math.min(0, y0)); // сначала вверх
      expect(ys.length / 60).toBeLessThan(1);
      const peaks: number[] = [];
      for (let i = hit, top = 0; i < ys.length; i++) { if (ys[i] === 0 && top < 0) { peaks.push(top); top = 0; } else top = Math.min(top, ys[i]); }
      expect(peaks.length).toBeGreaterThanOrEqual(1);
      expect(peaks.length).toBeLessThanOrEqual(2);
      if (peaks[1] !== undefined) expect(peaks[1]).toBeGreaterThan(peaks[0]); // второй отскок ниже
    }
  });
});
