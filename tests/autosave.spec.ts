import { openBlockCatalog } from './block-catalog-helper';
import {chooseNewProject} from './new-project-helper';
import {chooseOption} from './choose-option';
import {settledProperties,openGeometry} from './property-helper';
import {openEditor} from './open-editor';
import {savedDocument} from './project-helper';
import {test,expect} from '@playwright/test';
const doc=savedDocument;
test.beforeEach(async({page})=>{await openEditor(page);await page.locator('.project-menu summary').click();await chooseNewProject(page, 'new-page');await openBlockCatalog(page);await page.locator('[data-add=text]').click();await page.locator('#canvas .af-widget').hover();await page.getByRole('button',{name:'Настройки блока',exact:true}).click()});
test('autosave finishes after blur, unchanged events and apply',async({page})=>{
 const title=page.getByLabel('Название блока',{exact:true});await title.fill('Автосохранение');await expect.poll(async()=>(await doc(page)).pages[0].widgets[0].title).toBe('Автосохранение');await title.blur();await expect(page.locator('#save-state')).toHaveText('Сохранено');
 await chooseOption(page.getByLabel('Новый фрагмент',{exact:true}),'heading');await expect(page.locator('#save-state')).toHaveText('Сохранено');await settledProperties(page);await expect(page.locator('#save-state')).toHaveText('Сохранено');await page.locator('#close-inspector').click();await expect(page.locator('#inspector')).not.toBeVisible();
});
test('invalid native input ends pending and can be corrected or discarded',async({page})=>{
 await openGeometry(page);const initialWidth=(await doc(page)).pages[0].widgets[0].position.width;const width=page.getByLabel('Ширина',{exact:true});await width.fill('0');await expect(page.locator('#save-state')).toContainText('Есть несохранённые изменения');await expect(page.locator('#status')).toContainText('Ширина');expect((await doc(page)).pages[0].widgets[0].position.width).toBe(initialWidth);
 await settledProperties(page);await expect(page.locator('#save-state')).not.toContainText('Проверяем');await width.fill('3');await expect.poll(async()=>(await doc(page)).pages[0].widgets[0].position.width).toBe(3);await expect(page.locator('#save-state')).toHaveText('Сохранено');
 await width.fill('');await expect(page.locator('#save-state')).toContainText('Есть несохранённые изменения');await page.getByRole('button',{name:'Сбросить неприменённые изменения',exact:true}).click();await expect(width).toHaveValue('3');await expect(page.locator('#save-state')).toHaveText('Сохранено');await page.locator('#close-inspector').click();await expect(page.locator('#inspector')).not.toBeVisible();
});
test('schema rejection ends pending and reverting to saved value clears error',async({page})=>{
 await openGeometry(page);const initial=await doc(page),initialWidth=initial.pages[0].widgets[0].position.width;const width=page.getByLabel('Ширина',{exact:true});await width.fill(String(initial.pages[0].grid.columns+1));await expect(page.locator('#save-state')).toContainText('Есть несохранённые изменения');await expect(page.locator('#status')).toHaveClass(/status-error/);await expect(page.locator('#status')).not.toHaveText('');expect((await doc(page)).pages[0].widgets[0].position.width).toBe(initialWidth);
 await width.fill(String(initialWidth));await width.blur();await expect(page.locator('#save-state')).toHaveText('Сохранено');await expect(page.locator('#status')).toHaveText('Сохранено.');
});
