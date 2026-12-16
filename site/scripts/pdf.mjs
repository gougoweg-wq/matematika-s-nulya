// PDF готовых тем: печатает /<lang>/print/tema/<slug>/ в dist/pdf/<lang>/<slug>.pdf (ТЗ 4.1)
import fs from 'node:fs';
import path from 'node:path';
import { chromium } from '@playwright/test';
import { serve } from './serve.mjs';

const base = (process.env.BASE_PATH || '/').replace(/\/$/, '');
const port = 4398;
const pages = [];
const printRoot = path.resolve('dist');
for (const lang of fs.readdirSync(printRoot)) {
  const dir = path.join(printRoot, lang, 'print', 'tema');
  if (!fs.existsSync(dir)) continue;
  for (const slug of fs.readdirSync(dir)) pages.push({ lang, slug });
}
const srv = await serve(port);
// локально без скачанного chromium берём установленный Google Chrome
const browser = await chromium.launch().catch(() => chromium.launch({ channel: 'chrome' }));
const page = await browser.newPage();
await page.emulateMedia({ media: 'print' });
for (const { lang, slug } of pages) {
  await page.goto(`http://localhost:${port}${base}/${lang}/print/tema/${slug}/`, { waitUntil: 'networkidle' });
  await page.evaluate(() => document.fonts.ready);
  const title = (await page.locator('h1').first().textContent())?.trim() ?? slug;
  const out = path.join('dist', 'pdf', lang, `${slug}.pdf`);
  fs.mkdirSync(path.dirname(out), { recursive: true });
  const esc = (s) => s.replace(/[&<>]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;' }[c]));
  await page.pdf({
    path: out, format: 'A4', printBackground: true, displayHeaderFooter: true,
    margin: { top: '14mm', bottom: '18mm', left: '14mm', right: '14mm' },
    headerTemplate: '<span></span>',
    footerTemplate: `<div style="width:100%;font-size:8px;color:#6b6d85;padding:0 14mm;display:flex;justify-content:space-between;font-family:sans-serif"><span>${lang === 'en' ? 'Maths from Zero RTS' : 'Математика с нуля RTS'} · ${esc(title)}</span><span><span class="pageNumber"></span> / <span class="totalPages"></span></span></div>`,
  });
  console.log('pdf', out);
}
await browser.close();
srv.close();
console.log(`PDF: ${pages.length}`);
