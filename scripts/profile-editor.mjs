import { chromium } from '@playwright/test';
import { createServer } from 'vite';
import { mkdir, writeFile, readFile } from 'node:fs/promises';
import { execFileSync } from 'node:child_process';
import { createHash } from 'node:crypto';

// A fresh browser context keeps fixtures out of the author's projects.
const out = process.env.AF_PROFILE_DIR || 'artifacts/performance';
await mkdir(out, { recursive: true });
const sourceHashes = Object.fromEntries(await Promise.all([
  'scripts/profile-editor.mjs', 'apps/editor/src/inline.ts', 'apps/editor/src/outline.ts',
  'apps/editor/src/canvas-affordances.ts', 'apps/editor/src/storage/assets.ts', 'apps/editor/src/model.ts',
].map(async file => [file, createHash('sha256').update(await readFile(file)).digest('hex')])));
const server = await createServer({ cacheDir: '.local/vite-profile', server: { host: '127.0.0.1', port: 4295, strictPort: true, hmr: false } });
let browser;
try {
  await server.listen();
  browser = await chromium.launch();
  const page = await browser.newPage();
  await page.goto('http://127.0.0.1:4295/tests/blank.html');
  const cases = await page.evaluate(async () => {
    const { EditorModel } = await import('/apps/editor/src/model.ts');
    const { saveProject, listAssets, listProjectSummaries } = await import('/apps/editor/src/storage.ts');
    const percentile = (samples, fraction) => [...samples].sort((a, b) => a - b)[Math.ceil(samples.length * fraction) - 1];
    const summarize = samples => ({ samples: samples.length, medianMs: percentile(samples, .5), p95Ms: percentile(samples, .95), maxMs: Math.max(...samples) });
    const results = [];
    for (const count of [10, 100, 500]) {
      const document = { schemaVersion: 3, kind: 'page', title: `Profile ${count}`, pages: Array.from({ length: Math.ceil(count / 10) }, (_, p) => ({ id: `p${p}`, title: '', grid: { columns: 12, rowHeight: 64, gap: 16 }, widgets: Array.from({ length: Math.min(10, count - p * 10) }, (_, i) => ({ id: `w${p}-${i}`, type: 'text', title: '', position: { col: 1, row: i * 4 + 1, width: 12, height: 3 }, content: [{ type: 'paragraph', text: 'Содержательный текст для измерения. '.repeat(20), dropCap: false }] })) })) };
      const model = new EditorModel(document), edits = [], snapshots = [], saves = [], clones = [];
      for (let i = 0; i < 35; i++) {
        let start = performance.now();
        model.change(doc => { doc.pages[0].widgets[0].content[0].text += 'а'; }, 'typing');
        const edit = performance.now() - start;
        start = performance.now();
        const snapshot = model.document;
        const snapshotTime = performance.now() - start;
        start = performance.now();
        await saveProject(`profile-${count}`, snapshot);
        const save = performance.now() - start;
        start = performance.now();
        structuredClone(snapshot);
        const clone = performance.now() - start;
        if (i >= 5) { edits.push(edit); snapshots.push(snapshotTime); saves.push(save); clones.push(clone); }
      }
      results.push({ widgets: count, sections: document.pages.length, documentBytes: new TextEncoder().encode(JSON.stringify(document)).length, edit: summarize(edits), snapshot: summarize(snapshots), save: summarize(saves), clone: summarize(clones) });
    }
    // Include a large unrelated draft: material reads must not deserialize it.
    const db = await new Promise((resolve, reject) => { const r = indexedDB.open('alabuga-workspace'); r.onsuccess = () => resolve(r.result); r.onerror = () => reject(r.error); });
    await new Promise((resolve, reject) => { const tx = db.transaction('settings', 'readwrite'); tx.objectStore('settings').put({ id: 'ai-draft', value: { text: 'x'.repeat(5_000_000) } }); tx.oncomplete = resolve; tx.onerror = () => reject(tx.error); });
    db.close();
    const stores = [], original = IDBObjectStore.prototype.getAll;
    IDBObjectStore.prototype.getAll = function (...args) { stores.push(this.name); return original.apply(this, args); };
    const materialTimes = [];
    try {
      for (let i = 0; i < 30; i++) { const start = performance.now(); await listAssets(); materialTimes.push(performance.now() - start); }
    } finally { IDBObjectStore.prototype.getAll = original; }
    const summaryStart = performance.now();
    await listProjectSummaries();
    return { documents: results, materials: { ...summarize(materialTimes), stores: [...new Set(stores)], unrelatedDraftBytes: 5_000_000 }, gallery: { milliseconds: performance.now() - summaryStart } };
  });
  const ui = {};
  console.log('Model/storage measurements complete; opening the 500-block document');
  const large = { schemaVersion: 3, kind: 'presentation', title: '500 blocks', templateInfo: { documentGrid: { columns: 12, rowHeight: 64, gap: 16 } }, pages: Array.from({ length: 50 }, (_, i) => ({ id: 'large-' + i, title: '', grid: { columns: 12, rowHeight: 64, gap: 16 }, widgets: Array.from({ length: 10 }, (_, j) => ({ id: `large-${i}-${j}`, title: '', type: 'text', position: { col: 1 + (j % 5) * 2, row: 1 + Math.floor(j / 5) * 3, width: 2, height: 2 }, content: [{ type: 'paragraph', text: 'Текст', dropCap: false }] })) })) };
  await page.goto('http://127.0.0.1:4295/builder/');
  page.setDefaultTimeout(120000);
  let start = performance.now();
  const client = await page.context().newCDPSession(page);
  await client.send('Performance.enable');
  await client.send('Profiler.enable');
  await client.send('Profiler.start');
  await page.locator('.product-header input[type=file]').setInputFiles({ name: 'profile.json', mimeType: 'application/json', buffer: Buffer.from(JSON.stringify(large)) });
  await page.locator('#canvas [data-widget-id=large-0-0]').waitFor();
  ui.open500Ms = performance.now() - start;
  const profile = await client.send('Profiler.stop');
  await writeFile(`${out}/opening.cpuprofile`, JSON.stringify(profile.profile));
  ui.metrics = (await client.send('Performance.getMetrics')).metrics.filter(m => ['LayoutDuration', 'RecalcStyleDuration', 'ScriptDuration', 'TaskDuration', 'LayoutCount'].includes(m.name));
  console.log('Document opened in '+ui.open500Ms+' ms');
  ui.renderedWidgets = await page.locator('#canvas [data-widget-id]').count();
  const field = page.locator('#canvas [data-widget-id=large-0-0] [contenteditable]').first();
  await field.dblclick();
  console.log('Typing into the selected field');
  start = performance.now();
  await field.pressSequentially(' продолжается', { delay: 15 });
  ui.typingMs = performance.now() - start;
  ui.typingDelayPerCharacterMs = 15;
  const report = { started: new Date().toISOString(), revision: execFileSync('git', ['rev-parse', 'HEAD'], { encoding: 'utf8' }).trim(), sourceHashes, browser: await browser.version(), note: 'Browser model edits, immutable snapshots and awaited IndexedDB commits; 5 warmups + 30 samples. Separate clone timing is a reference, not total allocation. Fresh isolated context; no user projects.', ui, ...cases };
  await writeFile(`${out}/editor.json`, JSON.stringify(report, null, 2));
  console.log(JSON.stringify(report, null, 2));
} finally {
  await browser?.close();
  await server.close();
}
