import { test, expect } from '@playwright/test';

test('materials read only their descriptions and preserve old embedded descriptions', async ({ page }) => {
  await page.goto('/tests/blank.html');
  const result = await page.evaluate(async () => {
    const { db, write } = await import('/apps/editor/src/storage/db.ts' as string);
    const { listAssets } = await import('/apps/editor/src/storage.ts' as string);
    await write(['assets', 'settings'], (tx: IDBTransaction) => {
      tx.objectStore('assets').put({ id: 'a', data: 'data:image/png;base64,AA==', description: 'Legacy' });
      tx.objectStore('assets').put({ id: 'b', data: 'data:image/png;base64,AA==', description: 'Fallback' });
      tx.objectStore('settings').put({ id: 'asset-description:a', value: 'Edited' });
      tx.objectStore('settings').put({ id: 'ai-draft', value: 'x'.repeat(5_000_000) });
    });
    const original = IDBObjectStore.prototype.getAll, reads: { store: string; ranged: boolean }[] = [];
    IDBObjectStore.prototype.getAll = function (query?: IDBValidKey | IDBKeyRange | null, count?: number) {
      reads.push({ store: this.name, ranged: query instanceof IDBKeyRange });
      return original.call(this, query, count);
    };
    try {
      const materials = await listAssets();
      const database = await db();
      return { materials: materials.map((a: { id: string; description: string }) => ({ id: a.id, description: a.description })), reads, version: database.version };
    } finally { IDBObjectStore.prototype.getAll = original; }
  });
  expect(result.materials).toEqual([{ id: 'a', description: 'Edited' }, { id: 'b', description: 'Fallback' }]);
  expect(result.reads).toEqual([{ store: 'assets', ranged: false }, { store: 'settings', ranged: true }]);
  expect(result.version).toBe(3);
});
