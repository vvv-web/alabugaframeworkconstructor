import { chromium, expect } from '@playwright/test';
import { createServer } from 'vite';
import { mkdir, readFile, writeFile } from 'node:fs/promises';
import axe from 'axe-core';

const out = process.env.AF_AUDIT_DIR || 'artifacts/interface-audit';
await mkdir(out, { recursive: true });
const server = await createServer({ cacheDir: '.local/vite-audit', server: { host: '127.0.0.1', port: 4294, strictPort: true, hmr: false } });
const report = { started: new Date().toISOString(), steps: [], errors: [] };
let browser;
try {
  await server.listen();
  browser = await chromium.launch();
  for (const width of [1440, 390, 320]) {
    const context = await browser.newContext({ viewport: { width, height: width === 320 ? 568 : 1000 }, reducedMotion: 'reduce' });
    const page = await context.newPage();
    page.setDefaultTimeout(15000);
    page.setDefaultNavigationTimeout(60000);
    page.on('pageerror', error => report.errors.push({ width, error: String(error) }));
    const capture = async (name, scope) => {
      await page.evaluate(async () => {
        await document.fonts.ready;
        await Promise.all([...document.images].filter(img => {
          const rect = img.getBoundingClientRect();
          return rect.width && rect.height && rect.bottom > 0 && rect.top < innerHeight;
        }).map(img => img.decode().catch(() => {})));
      });
      const file = `${String(report.steps.length + 1).padStart(2, '0')}-${name}-${width}.png`;
      await page.screenshot({ path: `${out}/${file}` });
      await page.evaluate(axe.source);
      const violations = await (scope || page.locator('body')).evaluate(async node => (await window.axe.run(node)).violations.map(v => ({ id: v.id, impact: v.impact, targets: v.nodes.map(n => n.target) })));
      const overflow = await page.evaluate(() => document.documentElement.scrollWidth - innerWidth);
      report.steps.push({ step: report.steps.length + 1, name, width, file, overflow, violations });
      console.log(`${file}: ${violations.length} accessibility findings; overflow ${overflow}px`);
    };
    await page.goto('http://127.0.0.1:4294/builder/');
    await expect(page.locator('.library-tools')).toBeVisible();
    await capture('empty-gallery');
    await page.locator('.product-header input[type=file]').setInputFiles({ name: 'audit.json', mimeType: 'application/json', buffer: await readFile(new URL('../tests/fixtures/audit-links.json', import.meta.url)) });
    await expect(page.locator('#project-name')).toBeVisible();
    await capture('editor');
    const mobileAdd = page.locator('#add-widget');
    await (await mobileAdd.isVisible() ? mobileAdd : page.locator('#end-add .insert-button')).click();
    const catalog = page.locator('#catalog');
    await expect(catalog).toBeVisible();
    await catalog.locator('#catalog-components').click();
    await capture('block-catalog', catalog);
    if (process.env.AF_AUDIT_CATALOG_ONLY) { await context.close(); continue; }
    await catalog.getByRole('button', { name: 'Материалы', exact: true }).click();
    await expect(catalog.locator('.asset-picker [role=status]')).toHaveText('Материалы загружены.');
    await capture('materials', catalog);
    await catalog.locator('#close-catalog').click();
    const block = page.locator('#canvas [data-widget-id=audit-text-a]');
    await block.focus();
    await block.press('Enter');
    await expect(page.locator('#inspector')).toHaveAttribute('data-inspector-view', 'block');
    await capture('block-settings', page.locator('#inspector'));
    await page.locator('#close-inspector').click();
    await page.keyboard.press('Escape');
    await page.locator('#page-settings-open').click();
    await expect(page.locator('#inspector')).toHaveAttribute('data-inspector-view', 'section');
    await capture('section-settings', page.locator('#inspector'));
    await page.locator('#close-inspector').click();
    const menu = page.locator('.project-menu');
    if (!await menu.evaluate(n => n.open)) await menu.locator(':scope > summary').click();
    await capture('project-menu');
    const quality = page.locator('.quality-open');
    if (await quality.isVisible()) await quality.click();
    else await menu.getByRole('button', { name: 'Качество', exact: true }).click();
    await expect(page.locator('dialog[open]')).toBeVisible();
    await expect(page.locator('dialog[open]')).not.toContainText('Проверяем документ на компьютере');
    await capture('quality', page.locator('dialog[open]'));
    await page.locator('dialog[open]').getByRole('button', { name: 'Закрыть', exact: true }).click();
    await context.close();
  }
  if (report.errors.length || report.steps.some(step => step.violations.length || step.overflow > 1))
    throw new Error('Interface checks found runtime, accessibility or page overflow issues; see report.json');
} catch (error) {
  report.error = String(error);
  throw error;
} finally {
  report.finished = new Date().toISOString();
  await writeFile(`${out}/report.json`, JSON.stringify(report, null, 2));
  await browser?.close();
  await server.close();
}
