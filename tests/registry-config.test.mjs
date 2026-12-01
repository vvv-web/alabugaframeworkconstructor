import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtemp, writeFile, readFile, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

test('registry changes preserve pinned local archives and only rewrite published archives', async () => {
  const directory = await mkdtemp(join(tmpdir(), 'constructor-registry-'));
  try {
    const local = { version: '1.4.0-grid.4.inspector.1', resolved: 'file:vendor/framework.tgz', integrity: 'sha512-local' };
    const remote = { version: '1.3.1', resolved: 'https://old.test/framework.tgz', integrity: 'sha512-remote' };
    const lock = { packages: { 'node_modules/@alabuga/framework': local, 'nested/node_modules/@alabuga/framework': remote } };
    await writeFile(join(directory, 'package-lock.json'), JSON.stringify(lock));
    const script = fileURLToPath(new URL('../scripts/configure-registry.mjs', import.meta.url));
    execFileSync(process.execPath, [script, 'https://registry.test/scope/'], { cwd: directory });
    const actual = JSON.parse(await readFile(join(directory, 'package-lock.json'), 'utf8'));
    assert.deepEqual(actual.packages['node_modules/@alabuga/framework'], local);
    assert.equal(actual.packages['nested/node_modules/@alabuga/framework'].resolved, 'https://registry.test/scope/@alabuga/framework/-/framework-1.3.1.tgz');
    assert.equal(actual.packages['nested/node_modules/@alabuga/framework'].integrity, remote.integrity);
    assert.match(await readFile(join(directory, '.npmrc'), 'utf8'), /@alabuga:registry=https:\/\/registry.test\/scope\//);
  } finally { await rm(directory, { recursive: true, force: true }); }
});
