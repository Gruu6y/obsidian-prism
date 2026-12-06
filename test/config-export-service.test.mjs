// config-export-service 单元回归：落盘路径、滚存裁剪、符号链接守卫与 Electron 导出降级路径
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import {
  EXPORT_MAX_COUNT,
  getExportsDir,
  writeConfigExport,
} from '../src/daemon/config-export-service.mjs';
import { handleSnapshotAndResetAction } from '../src/daemon/prism-dock-reset.mjs';

function makeTmp(prefix = 'prism-cfg-export-') {
  return fs.realpathSync(fs.mkdtempSync(path.join(os.tmpdir(), prefix)));
}

test('writeConfigExport writes under backups/exports with timestamped name and never clobbers non-export files', (t) => {
  const dir = makeTmp();
  t.after(() => fs.rmSync(dir, { recursive: true, force: true }));

  const payload = { version: 1, exportedAt: new Date().toISOString(), config: { palette: 'warm' } };
  const res = writeConfigExport(dir, payload);
  assert.equal(res.ok, true);
  assert.equal(path.dirname(res.path), getExportsDir(dir));
  assert.match(res.fileName, /^obsidian-prism-config-[A-Za-z0-9_-]{6,64}\.json$/);
  const onDisk = JSON.parse(fs.readFileSync(res.path, 'utf8'));
  assert.deepEqual(onDisk, payload);

  // user-owned assets must never be touched
  const keepPath = path.join(getExportsDir(dir), 'my-personal-notes.json');
  fs.writeFileSync(keepPath, '{"keep":true}', 'utf8');
  const res2 = writeConfigExport(dir, payload);
  assert.equal(fs.existsSync(keepPath), true);
  assert.equal(fs.readFileSync(keepPath, 'utf8'), '{"keep":true}');
  if (res2.fileName === res.fileName) {
    assert.notEqual(res2.path, res.path);
  }
});

test('writeConfigExport rolling retention deletes only matching export files beyond the cap', (t) => {
  const dir = makeTmp();
  t.after(() => fs.rmSync(dir, { recursive: true, force: true }));
  const exportsDir = getExportsDir(dir);
  fs.mkdirSync(exportsDir, { recursive: true });

  // pre-seed more old exports than the cap plus one foreign file
  for (let i = 0; i < EXPORT_MAX_COUNT + 5; i++) {
    const stamp = `20200101-0000${String(i).padStart(2, '0')}`;
    fs.writeFileSync(path.join(exportsDir, `obsidian-prism-config-${stamp}.json`), '{}', 'utf8');
  }
  const foreign = path.join(exportsDir, 'user-backup-copy.json');
  fs.writeFileSync(foreign, '{"foreign":1}', 'utf8');

  writeConfigExport(dir, { version: 1, exportedAt: '', config: {} });
  const remaining = fs.readdirSync(exportsDir).filter((n) => n.startsWith('obsidian-prism-config-'));
  assert.equal(remaining.length, EXPORT_MAX_COUNT);
  assert.equal(fs.existsSync(foreign), true, 'non-export user file must survive retention pruning');
});

test('handleSnapshotAndResetAction config-export degrades gracefully when exports dir cannot be created', (t) => {
  const dir = makeTmp();
  t.after(() => fs.rmSync(dir, { recursive: true, force: true }));

  // sabotage: place a regular file where the backups dir must go
  fs.writeFileSync(path.join(dir, 'backups'), 'not-a-dir', 'utf8');

  const env = {
    baseDir: dir,
    readConfig: () => ({ palette: 'warm', apiKey: 'sk-should-never-export' }),
    refresh: async () => true,
  };
  return handleSnapshotAndResetAction('config-export', {}, env).then((res) => {
    assert.equal(res.ok, true, 'clipboard fallback must stay available even when disk write fails');
    assert.equal(res.fileWritten, false);
    assert.equal(typeof res.exportWriteError, 'string');
    assert.equal(Object.prototype.hasOwnProperty.call(res.config, 'apiKey'), false);
    assert.equal(JSON.stringify(res).includes('sk-should-never-export'), false);
  });
});

test('handleSnapshotAndResetAction config-export writes redacted payload to disk and returns absolute path', async (t) => {
  const dir = makeTmp();
  t.after(() => fs.rmSync(dir, { recursive: true, force: true }));

  const env = {
    baseDir: dir,
    readConfig: () => ({ palette: 'warm', accentTone: 'iris', apiKey: 'sk-hidden', authToken: 'tok-hidden' }),
    refresh: async () => true,
  };
  const res = await handleSnapshotAndResetAction('config-export', {}, env);
  assert.equal(res.ok, true);
  assert.equal(res.fileWritten, true);
  assert.equal(path.isAbsolute(res.exportPath), true);
  assert.equal(path.dirname(res.exportPath), path.join(dir, 'backups', 'exports'));
  const onDisk = JSON.parse(fs.readFileSync(res.exportPath, 'utf8'));
  assert.equal(onDisk.config.palette, 'warm');
  assert.equal(Object.prototype.hasOwnProperty.call(onDisk.config, 'apiKey'), false);
  assert.equal(Object.prototype.hasOwnProperty.call(onDisk.config, 'authToken'), false);
  assert.equal(JSON.stringify(onDisk).includes('sk-hidden'), false);
  assert.equal(JSON.stringify(onDisk).includes('tok-hidden'), false);
});
