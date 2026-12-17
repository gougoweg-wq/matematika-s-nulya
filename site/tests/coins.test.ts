import { describe, expect, it } from 'vitest';
import { pose, rng, tiltOf, TILTS } from '../src/components/mascot3d/coins';
import { TILT } from '../src/components/anim/equal-scales';

describe('coins: физика монет', () => {
  it('спрайт лежащей монеты по углу тела: ближайший наклон, остаток, зеркало; монета симметрична на 180°', () => {
    expect(pose(0)).toEqual({ k: 0, rest: 0, mirror: false });
    expect(pose(180).k).toBe(0);
    expect(pose(47)).toMatchObject({ k: 2, mirror: false });
    expect(pose(47).rest).toBeCloseTo(2);
    expect(pose(-25)).toMatchObject({ k: 1, mirror: true });
    for (let a = -360; a <= 360; a += 7) { const q = pose(a); expect(Math.abs(q.rest)).toBeLessThanOrEqual(22); expect(TILTS[q.k]).toBeDefined(); }
  });
  it('коромысло: ровно при равном весе, одна монета разницы даёт прежний наклон, больше не заваливается', () => {
    expect(tiltOf(0)).toBe(0);
    expect(tiltOf(1)).toBeCloseTo(TILT);
    expect(tiltOf(-1)).toBeCloseTo(-TILT);
    expect(Math.abs(tiltOf(-13))).toBeLessThanOrEqual(1.4 * TILT);
  });
  it('разброс повторяется для той же монеты и отличается у разных', () => {
    const a = rng('x|l0'), b = rng('x|l0'), c = rng('x|l1');
    const s = [a(), a(), a()];
    expect([b(), b(), b()]).toEqual(s);
    expect(c()).not.toBe(s[0]);
    expect(s.every((v) => v >= 0 && v < 1)).toBe(true);
  });
});
