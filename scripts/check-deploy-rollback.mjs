import { execFileSync } from 'node:child_process';
import { mkdir, writeFile, readFile } from 'node:fs/promises';
import { resolve } from 'node:path';
import assert from 'node:assert/strict';

const directory = resolve('artifacts', 'deployment', `rollback-${Date.now()}`);
await mkdir(directory, { recursive: true });
const project = `constructor-rollback-${process.pid}`;
const env = { ...process.env, COMPOSE_PROJECT_NAME: project, COMPOSE_FILE: resolve(directory, 'compose.yaml') };
const run = (command, args, options = {}) => execFileSync(command, args, { cwd: directory, env, encoding: 'utf8', windowsHide: true, ...options });
const digest = tag => JSON.parse(run('docker', ['image', 'inspect', tag]))[0].RepoDigests[0];
const previousImage = digest('node:24.19.0-bookworm-slim'), nextImage = digest('node:22-alpine');
const previous = `AF_WEB_IMAGE=${previousImage}\nAF_API_IMAGE=${previousImage}\n`;
await writeFile(resolve(directory, '.env'), '');
await writeFile(resolve(directory, 'release-images.env'), previous);
await writeFile(resolve(directory, 'release-images.next.env'), `AF_WEB_IMAGE=${nextImage}\nAF_API_IMAGE=${previousImage}\n`);
await writeFile(resolve(directory, 'compose.yaml'), `services:
  web:
    image: \${AF_WEB_IMAGE}
    command: [node, -e, "setInterval(()=>{},1000)"]
    healthcheck:
      test: [CMD, node, -e, 'process.exit(process.versions.node.startsWith("24.")?0:1)']
      interval: 1s
      timeout: 1s
      retries: 2
  api:
    image: \${AF_API_IMAGE}
    command: [node, -e, "setInterval(()=>{},1000)"]
    healthcheck:
      test: [CMD, node, -e, 'process.exit(0)']
      interval: 1s
      timeout: 1s
      retries: 2
`);
const report = { project, previousImage, nextImage, isolated: true, ports: [], started: new Date().toISOString() };
const compose = ['compose', '--env-file', '.env', '--env-file', 'release-images.env'];
try {
  // No application ports, user volumes or production containers belong to this project.
  run('docker', [...compose, 'up', '-d', '--no-build', '--wait', '--wait-timeout', '30']);
  const bash = process.env.AF_BASH || (process.platform === 'win32' ? 'C:/Program Files/Git/bin/bash.exe' : 'bash');
  const result = (() => { try { run(bash, [resolve('scripts/deploy-remote.sh').replaceAll('\\', '/'), directory.replaceAll('\\', '/')]); return 0; } catch (error) { report.deployLog = String(error.stdout || '') + String(error.stderr || ''); return error.status; } })();
  assert.notEqual(result, 0, 'The deliberately unhealthy release must fail');
  assert.equal(await readFile(resolve(directory, 'release-images.env'), 'utf8'), previous);
  const ids = run('docker', [...compose, 'ps', '-q']).trim().split(/\s+/);
  assert.equal(ids.length, 2);
  const containers = JSON.parse(run('docker', ['inspect', ...ids]));
  assert.ok(containers.every(container => container.State.Health.Status === 'healthy'));
  assert.ok(containers.every(container => container.Config.Image === previousImage));
  assert.match(report.deployLog, /restoring the previous image pair/);
  report.passed = true;
  report.containers = containers.map(container => ({ service: container.Config.Labels['com.docker.compose.service'], image: container.Config.Image, health: container.State.Health.Status }));
} catch (error) {
  report.passed = false;
  report.error = String(error);
  throw error;
} finally {
  try { run('docker', [...compose, 'down', '--remove-orphans']); } finally {
    report.finished = new Date().toISOString();
    await writeFile(resolve(directory, 'report.json'), JSON.stringify(report, null, 2));
    console.log(JSON.stringify(report, null, 2));
  }
}
