import { execFileSync, spawn } from 'node:child_process';
import { mkdir, copyFile, writeFile } from 'node:fs/promises';
import { dirname, resolve } from 'node:path';
import { createWriteStream } from 'node:fs';
import { readFile } from 'node:fs/promises';
import { createHash } from 'node:crypto';

const root = process.cwd(), directory = resolve('artifacts/clean-install', String(Date.now()));
await mkdir(directory, { recursive: true });
const files = execFileSync('git', ['ls-files', '--cached', '--others', '--exclude-standard', '-z'], { encoding: 'utf8' }).split('\0').filter(Boolean).filter(file => !/(^|\/)(\.env|\.npmrc)$/.test(file));
for (const file of files) {
  const destination = resolve(directory, file);
  await mkdir(dirname(destination), { recursive: true });
  await copyFile(resolve(root, file), destination);
}
const manifest = Object.fromEntries(await Promise.all(files.map(async file => [file, createHash('sha256').update(await readFile(resolve(directory, file))).digest('hex')])));
await writeFile(resolve(directory, 'source-manifest.json'), JSON.stringify(manifest, null, 2));
const report = { directory, node: process.version, started: new Date().toISOString(), sourceFiles: files.length, manifest: 'source-manifest.json', commands: [] };
try {
  for (const args of [['ci'], ['test'], ['run', 'test:ai'], ['run', 'test:bootstrap'], ['run', 'test:compatibility'], ['run', 'build'], ['run', 'check:docs']]) {
    const logName = `clean-${args.join('-').replaceAll(':', '-')}.log`, log = createWriteStream(resolve(directory, logName));
    console.log(`npm ${args.join(' ')}`);
    const started = Date.now();
    const code = await new Promise((resolve, reject) => {
      const child = spawn('npm', args, { cwd: directory, shell: process.platform === 'win32', windowsHide: true, env: process.env });
      child.stdout.pipe(log); child.stderr.pipe(log);
      child.once('error', reject);
      child.once('close', resolve);
    });
    await new Promise(resolve => log.end(resolve));
    report.commands.push({ command: ['npm', ...args].join(' '), exitCode: code, elapsedMs: Date.now() - started, log: logName });
    if (code !== 0) throw new Error(`Clean checkout failed: npm ${args.join(' ')}; see ${directory}/${logName}`);
  }
  report.passed = true;
} catch (error) {
  report.passed = false;
  report.error = String(error);
  throw error;
} finally {
  report.finished = new Date().toISOString();
  await writeFile(resolve(directory, 'verification.json'), JSON.stringify(report, null, 2));
  console.log(JSON.stringify(report, null, 2));
}
