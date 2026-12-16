// Смоук: тестовая тема открывается на 3 ширинах, без ошибок в консоли, PDF есть (ТЗ этап 1)
import { test, expect } from '@playwright/test';
const TOPIC = '/ru/tema/perehod-cherez-desyatok/';
for (const width of [360, 768, 1280]) {
  test(`тема на ширине ${width}`, async ({ page }) => {
    const errors: string[] = [];
    page.on('pageerror', (e) => errors.push(e.message));
    page.on('console', (m) => { if (m.type() === 'error') errors.push(m.text()); });
    await page.setViewportSize({ width, height: 900 });
    await page.goto(TOPIC);
    await expect(page.locator('h1')).toContainText('переходом через десяток');
    await expect(page.locator('.mdx-section').first()).toBeVisible();
    const overflow = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
    expect(overflow).toBeLessThanOrEqual(1);
    expect(errors).toEqual([]);
  });
}
test('главная → программа → тема', async ({ page }) => {
  await page.goto('/ru/');
  await expect(page.locator('h1')).toBeVisible();
  await page.locator('summary', { hasText: 'Англия' }).click();
  await page.getByRole('link', { name: 'Year 1 (KS1)' }).click();
  await expect(page.locator('h1')).toContainText('Year 1');
});
test('PDF темы создан', async ({ request }) => {
  const r = await request.get('/pdf/ru/perehod-cherez-desyatok.pdf');
  expect(r.status()).toBe(200);
  expect((await r.body()).subarray(0, 4).toString()).toBe('%PDF');
});
