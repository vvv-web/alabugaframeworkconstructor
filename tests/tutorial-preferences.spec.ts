import { expect, test } from '@playwright/test';
import { chooseNewProject } from './new-project-helper';

test('browser tutorial stays dismissed across project creation, reloads and tabs', async ({ page, context }) => {
  await page.goto('/demo/');
  await page.getByRole('button', { name: 'Редактировать образец сайта', exact: true }).click();
  const panel = page.locator('.author-tutorial');
  await expect(panel).toBeVisible();
  await panel.locator('.tutorial-launch').click();
  await panel.getByRole('button', { name: 'Скрыть подсказки', exact: true }).click();
  await expect(panel).toBeHidden();
  for (const id of ['new-page', 'new-deck']) {
    await chooseNewProject(page, id);
    await expect(panel).toBeHidden();
    await page.reload();
    await expect(page.locator('#project-name')).toBeVisible();
    await expect(panel).toBeHidden();
  }
  const tab = await context.newPage();
  await tab.goto(page.url());
  await expect(tab.locator('#project-name')).toBeVisible();
  await expect(tab.locator('.author-tutorial')).toBeHidden();
  await tab.close();
  await page.locator('.project-menu > summary').click();
  await page.locator('.editor-help > summary').click();
  await page.locator('.editor-help').getByRole('button', { name: 'Режим знакомства', exact: true }).click();
  await expect(panel.locator('.tutorial-progress')).toHaveText('Шаг 1 из 5');
  await expect(page.locator('#builder')).toHaveClass(/is-learning/);
  await panel.getByRole('button', { name: 'Выйти из режима', exact: true }).click();
  await page.reload();
  await expect(page.locator('#project-name')).toBeVisible();
  await expect(panel).toBeHidden();
});
