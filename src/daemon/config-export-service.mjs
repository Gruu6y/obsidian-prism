// Obsidian Prism 配置导出落盘服务（<baseDir>/backups/exports/，滚存最多 20 份，单份严格脱敏，0o600 原子落盘）
import fs from 'node:fs';
import path from 'node:path';
import {
  assertNotSymlinkSync,
  hasSymlinkSegment,
  isPathWithinRoot,
  writeFileAtomicSync,
} from './fs-atomic.mjs';

export const EXPORT_MAX_COUNT = 20;
const EXPORT_FILE_RE = /^obsidian-prism-config-[A-Za-z0-9_-]{6,64}\.json$/;

function resolveRoot(baseDir) {
  if (typeof baseDir !== 'string' || !baseDir.trim()) {
    throw new Error('baseDir must be a non-empty string');
  }
  const resolved = path.resolve(baseDir.trim());
  assertNotSymlinkSync(resolved, 'base directory');
  return resolved;
}

export function getExportsDir(baseDir) {
  return path.join(resolveRoot(baseDir), 'backups', 'exports');
}

function ensureExportsDirSync(baseDir) {
  const root = resolveRoot(baseDir);
  const backupsDir = path.join(root, 'backups');
  const exportsDir = path.join(backupsDir, 'exports');
  assertNotSymlinkSync(backupsDir, 'backups directory');
  assertNotSymlinkSync(exportsDir, 'exports directory');
  if (!fs.existsSync(exportsDir)) {
    fs.mkdirSync(exportsDir, { recursive: true, mode: 0o700 });
  }
  assertNotSymlinkSync(backupsDir, 'backups directory');
  const st = assertNotSymlinkSync(exportsDir, 'exports directory');
  if (!st || !st.isDirectory()) {
    throw new Error(`Exports path is not a directory: ${exportsDir}`);
  }
  if (hasSymlinkSegment(root, exportsDir)) {
    throw new Error(`Refusing symbolic link segment in exports path: ${exportsDir}`);
  }
  return { root, exportsDir };
}

function formatStamp(date = new Date()) {
  const pad = (n) => String(n).padStart(2, '0');
  return `${date.getFullYear()}${pad(date.getMonth() + 1)}${pad(date.getDate())}-${pad(date.getHours())}${pad(date.getMinutes())}${pad(date.getSeconds())}`;
}

function listExportFiles(exportsDir) {
  if (!fs.existsSync(exportsDir)) return [];
  assertNotSymlinkSync(exportsDir, 'exports directory');
  const entries = fs.readdirSync(exportsDir, { withFileTypes: true });
  const files = [];
  for (const ent of entries) {
    if (!EXPORT_FILE_RE.test(ent.name) || ent.isSymbolicLink() || !ent.isFile()) continue;
    files.push({ name: ent.name, path: path.join(exportsDir, ent.name) });
  }
  files.sort((a, b) => b.name.localeCompare(a.name));
  return files;
}

/**
 * 将已脱敏的导出载荷原子写入 <baseDir>/backups/exports/obsidian-prism-config-<timestamp>.json。
 * 绝不覆盖非导出文件；同名时间戳文件已存在时追加序号后缀，滚存裁剪仅删除匹配导出命名模式的文件。
 */
export function writeConfigExport(baseDir, payload) {
  const { root, exportsDir } = ensureExportsDirSync(baseDir);
  const stamp = formatStamp();
  let fileName = `obsidian-prism-config-${stamp}.json`;
  if (fs.existsSync(path.join(exportsDir, fileName))) {
    fileName = `obsidian-prism-config-${stamp}-${String(process.pid % 1000)}${Math.floor(Math.random() * 100)}.json`;
  }
  const targetPath = path.join(exportsDir, fileName);
  if (!isPathWithinRoot(exportsDir, targetPath)) {
    throw new Error(`Export path escapes exports directory: ${fileName}`);
  }
  const jsonText = JSON.stringify(payload, null, 2) + '\n';
  writeFileAtomicSync(targetPath, jsonText, { mode: 0o600 });

  const all = listExportFiles(exportsDir);
  if (all.length > EXPORT_MAX_COUNT) {
    for (const stale of all.slice(EXPORT_MAX_COUNT)) {
      if (!isPathWithinRoot(exportsDir, stale.path)) continue;
      if (!isPathWithinRoot(root, stale.path)) continue;
      assertNotSymlinkSync(stale.path, 'stale export');
      try { fs.unlinkSync(stale.path); } catch {}
    }
  }
  return { ok: true, path: targetPath, fileName, bytes: Buffer.byteLength(jsonText, 'utf8') };
}
