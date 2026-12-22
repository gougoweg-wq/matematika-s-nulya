import { expect, it } from 'vitest';
import { sayMath } from '../src/lib/say';

it('формула читается словами', () => {
  expect(sayMath('9 + 7 = ?', 'ru')).toBe('9 плюс 7 равно сколько?');
  expect(sayMath('14 − 6 = 8', 'ru')).toBe('14 минус 6 равно 8');
  expect(sayMath('13 - 4 = ?', 'en')).toBe('13 minus 4 equals what?');
});
