import { expect, type Locator, type Page } from '@playwright/test';

const openers = new WeakMap<Page, Locator>();

/** Follow visible controls: the desktop toolbar intentionally hides the mobile add action. */
export async function openBlockCatalog(page: Page) {
  const mobile = page.locator('#add-widget');
  const opener = await mobile.isVisible() ? mobile : page.locator('.outline-add');
  if (!await opener.isVisible()) await page.locator('.outline-collapse').click();
  openers.set(page, opener);
  await opener.click();
  const catalog = page.locator('#catalog');
  await expect(catalog).toBeVisible();
  await catalog.locator('#catalog-components').click();
  await expect(catalog.locator('#palette')).toBeVisible();
}

export function blockCatalogOpener(page: Page) {
  const opener = openers.get(page);
  if (!opener) throw new Error('Open the catalog before checking focus restoration');
  return page.locator('#add-widget:visible,.outline-add:visible').first();
}
