// Смоук: тестовая тема открывается на 3 ширинах, без ошибок в консоли, PDF есть (ТЗ этап 1)
import { test, expect } from '@playwright/test';
const TOPIC = 'ru/tema/perehod-cherez-desyatok/';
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
  await page.goto('ru/');
  await expect(page.locator('h1')).toBeVisible();
  await page.locator('summary', { hasText: 'Англия' }).click();
  await page.getByRole('link', { name: 'Year 1 (KS1)' }).click();
  await expect(page.locator('h1')).toContainText('Year 1');
});
test('без 3D показываем только игры, которые откроются', async ({ page }) => {
  await page.addInitScript(() => { HTMLCanvasElement.prototype.getContext = () => null; });
  await page.goto(TOPIC);
  await expect(page.locator('[data-no3d]')).toBeVisible();
  await expect(page.locator('.game:visible')).toHaveCount(1);
});
test('ответы видны только после входа со страницы педагога', async ({ page }) => {
  await page.goto(TOPIC);
  await expect(page.locator('.teacher-only').first()).toBeHidden();
  await page.goto('ru/pedagogu/');
  await page.locator('#teacher-on').click();
  await page.waitForURL(/\/ru\/$/);
  await page.goto(TOPIC);
  await expect(page.locator('.rts-task .teacher-only').first()).toBeVisible();
  await page.locator('#teacher-off').click();
  await expect(page.locator('.rts-task .teacher-only').first()).toBeHidden();
});
test('PDF темы создан', async ({ request }) => {
  const r = await request.get('/pdf/ru/perehod-cherez-desyatok.pdf');
  expect(r.status()).toBe(200);
  expect((await r.body()).subarray(0, 4).toString()).toBe('%PDF');
});
