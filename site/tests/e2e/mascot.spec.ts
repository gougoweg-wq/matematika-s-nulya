// Маскот не закрывает рисунки, когда не рисует: тело маскота (кнопка [data-m3-me] лежит ровно на теле, без руки
// с маркером) не пересекает ни один рисунок анимации, а на широком экране ещё и текст страницы. Пока он рисует,
// кладёт фишки и отлетает после работы (класс .m3.is-pen), тело на рисунке разрешено.
import { test, expect } from '@playwright/test';
const TOPIC = 'ru/tema/perehod-cherez-desyatok/';

for (const width of [1280]) {
  test(`маскот не заходит на рисунки после рисования, ширина ${width}`, async ({ page }) => {
    test.setTimeout(300_000);
    const errors: string[] = [];
    page.on('pageerror', (e) => errors.push(e.message));
    await page.setViewportSize({ width, height: width < 700 ? 760 : 860 });
    await page.goto(TOPIC);
    await page.waitForSelector('.m3:not([hidden])');
    await page.evaluate(() => document.querySelectorAll<HTMLDetailsElement>('details.more').forEach((d) => { d.open = true; }));
    await page.evaluate((text) => {
      const w = window as unknown as { __m3: { frames: number; worst: number; where: string } };
      const out = (w.__m3 = { frames: 0, worst: 0, where: '' });
      const me = document.querySelector('[data-m3-me]')!;
      const svgs = Array.from(document.querySelectorAll('.an-live .an-svg'));
      const words = text ? Array.from(document.querySelectorAll('main :is(p, li, h1, h2, h3, td, th, input, button, summary)')).filter((e) => !e.closest('.m3')) : [];
      const tick = () => {
        requestAnimationFrame(tick);
        if (document.querySelector('.m3.is-min, .m3.is-pen')) return;
        const b = me.getBoundingClientRect();
        out.frames++;
        for (const el of [...svgs, ...words]) {
          const r = el.getBoundingClientRect();
          if (r.bottom < 0 || r.top > innerHeight || !r.width) continue;
          const area = Math.max(0, Math.min(b.right, r.right) - Math.max(b.left, r.left)) * Math.max(0, Math.min(b.bottom, r.bottom) - Math.max(b.top, r.top));
          if (area > out.worst) { out.worst = area; out.where = `${el.tagName}.${el.getAttribute('class') ?? ''} «${(el.textContent ?? '').trim().slice(0, 30)}» scrollY=${Math.round(scrollY)}`; }
        }
      };
      requestAnimationFrame(tick);
    }, width >= 1180);
    await page.waitForTimeout(2500); // влёт и приветствие
    const anims = page.locator('.an');
    const n = await anims.count();
    expect(n).toBeGreaterThanOrEqual(8);
    for (let i = 0; i < n; i++) {
      const an = anims.nth(i);
      await an.evaluate((e) => e.scrollIntoView({ block: 'center', behavior: 'smooth' }));
      await page.waitForTimeout(3600); // подлёт, реплика, рисование
      const next = an.locator('[data-act="next"]');
      for (let s = 0; s < 10 && (await next.isEnabled()); s++) { await next.click(); await page.waitForTimeout(900); }
    }
    // быстрая прокрутка всей страницы туда и обратно
    await page.evaluate(() => scrollTo({ top: document.documentElement.scrollHeight, behavior: 'smooth' }));
    await page.waitForTimeout(2500);
    await page.evaluate(() => scrollTo({ top: 0, behavior: 'smooth' }));
    await page.waitForTimeout(2500);
    const got = await page.evaluate(() => (window as unknown as { __m3: { frames: number; worst: number; where: string } }).__m3);
    expect(got.frames).toBeGreaterThan(300);
    expect(got.where).toBe('');
    expect(got.worst).toBe(0);
    expect(errors).toEqual([]);
  });
}
