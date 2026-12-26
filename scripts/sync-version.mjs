import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const nextVersion = process.argv[2]?.trim();
const semverRe = /^\d+\.\d+\.\d+(?:-[0-9A-Za-z.-]+)?(?:\+[0-9A-Za-z.-]+)?$/;

if (!nextVersion || !semverRe.test(nextVersion)) {
  console.error('用法: node scripts/sync-version.mjs <semver>');
  console.error('示例: node scripts/sync-version.mjs 0.2.0');
  process.exit(1);
}

const rootDir = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');

function updateJsonVersion(relPath) {
  const fullPath = path.join(rootDir, relPath);
  const data = JSON.parse(fs.readFileSync(fullPath, 'utf8'));
  const prev = data.version;
  data.version = nextVersion;
  fs.writeFileSync(fullPath, `${JSON.stringify(data, null, 2)}\n`, 'utf8');
  console.log(`${relPath}: ${prev} -> ${nextVersion}`);
}

function updateCargoVersion(relPath) {
  const fullPath = path.join(rootDir, relPath);
  const content = fs.readFileSync(fullPath, 'utf8');
  const pkgSectionRe = /(\[package\][\s\S]*?^version\s*=\s*")([^"]+)(")/m;
  const match = content.match(pkgSectionRe);
  if (!match) {
    throw new Error(`未在 ${relPath} 的 [package] 中找到 version 字段`);
  }
  const prev = match[2];
  const updated = content.replace(pkgSectionRe, `$1${nextVersion}$3`);
  fs.writeFileSync(fullPath, updated, 'utf8');
  console.log(`${relPath}: ${prev} -> ${nextVersion}`);
}

updateJsonVersion('package.json');
updateJsonVersion('src-tauri/tauri.conf.json');
updateCargoVersion('src-tauri/Cargo.toml');
