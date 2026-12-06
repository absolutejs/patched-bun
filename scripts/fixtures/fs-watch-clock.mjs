import assert from 'node:assert/strict';
import { watch, writeFileSync, mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
const sleep = ms => new Promise(resolve => setTimeout(resolve, ms));
const root = mkdtempSync(join(tmpdir(), 'bun-watch-clock-'));
const offsetFile = process.env.HMR_CLOCK_OFFSET_FILE;
assert.ok(offsetFile, 'process-local clock control required');
writeFileSync(offsetFile, '0');
const file = join(root, 'page.tsx');
writeFileSync(file, 'initial');
const events = [];
const watcher = watch(root, { recursive: true }, (type, path) => events.push({ type, path }));
const edit = async text => {
  events.length = 0;
  writeFileSync(file, text);
  for (let i = 0; i < 100 && !events.some(event => event.path === 'page.tsx'); i++) await sleep(10);
  assert.ok(events.some(event => event.type === 'change' && event.path === 'page.tsx'), `lost ${text}`);
  await sleep(30);
};
try {
  await sleep(50);
  await edit('ordinary edit');
  const before = Date.now();
  writeFileSync(offsetFile, '-5000');
  assert.ok(Date.now() - before < -4000, 'clock shim must actually shift wall time');
  await edit('edit after backward clock step');
  await edit('second edit while wall time remains behind');
  writeFileSync(offsetFile, '5000');
  await edit('edit after forward clock step');
  writeFileSync(offsetFile, '0');
  await edit('edit after restoring clock');
  console.log(`fs.watch survives forward/backward clock steps on ${process.versions.bun}`);
} finally {
  watcher.close();
  writeFileSync(offsetFile, '0');
  rmSync(root, { recursive: true, force: true });
}
