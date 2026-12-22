#!/usr/bin/env node
/**
 * Nâng phiên bản đồng bộ cho Vocal Studio (root, server, app, app.json, version.ts).
 * Cách dùng:
 *   npm run release:bump -- v1.1
 *   npm run release:bump -- 1.2.0
 */
const fs = require('fs');
const path = require('path');

const rawArg = process.argv[2];
if (!rawArg) {
  console.error('Vui lòng nhập version cần nâng. Ví dụ: npm run release:bump -- v1.1');
  process.exit(1);
}

const cleaned = rawArg.trim().replace(/^v/i, '');
const parts = cleaned.split('.').map((p) => Number(p));

if (
  parts.length < 2 ||
  parts.length > 3 ||
  parts.some((n) => !Number.isInteger(n) || n < 0)
) {
  console.error(`Version không hợp lệ: "${rawArg}". Hãy dùng định dạng v1.1 hoặc v1.1.0`);
  process.exit(1);
}

const major = parts[0];
const minor = parts[1];
const patch = parts.length === 3 ? parts[2] : 0;

const tagVersion = parts.length === 3 && patch !== 0
  ? `v${major}.${minor}.${patch}`
  : `v${major}.${minor}`;
const semver = `${major}.${minor}.${patch}`;

const rootDir = path.resolve(__dirname, '..');

function updateJson(relPath, updater) {
  const fullPath = path.join(rootDir, relPath);
  if (!fs.existsSync(fullPath)) {
    console.warn(`Bỏ qua (không tìm thấy): ${relPath}`);
    return;
  }
  const data = JSON.parse(fs.readFileSync(fullPath, 'utf8'));
  updater(data);
  fs.writeFileSync(fullPath, JSON.stringify(data, null, 2) + '\n', 'utf8');
  console.log(`Đã cập nhật ${relPath}`);
}

updateJson('package.json', (pkg) => {
  pkg.version = semver;
});

updateJson('server/package.json', (pkg) => {
  pkg.version = semver;
});

updateJson('app/package.json', (pkg) => {
  pkg.version = semver;
});

let nextVersionCode = 1;
updateJson('app/app.json', (appJson) => {
  if (!appJson.expo) appJson.expo = {};
  appJson.expo.version = semver;
  if (!appJson.expo.android) appJson.expo.android = {};
  nextVersionCode = (Number(appJson.expo.android.versionCode) || 1) + 1;
  appJson.expo.android.versionCode = nextVersionCode;
});

const versionTsPath = path.join(rootDir, 'app/src/constants/version.ts');
if (fs.existsSync(versionTsPath)) {
  const content = `export const APP_VERSION = '${tagVersion}';\nexport const APP_SEMVER = '${semver}';\n`;
  fs.writeFileSync(versionTsPath, content, 'utf8');
  console.log('Đã cập nhật app/src/constants/version.ts');
}

console.log('');
console.log(`✅ Đã nâng Vocal Studio lên ${tagVersion} (semver: ${semver}, versionCode: ${nextVersionCode})`);
console.log('');
console.log(`Nhớ thêm mục "## [${tagVersion}] - YYYY-MM-DD" vào CHANGELOG.md trước khi gắn tag để ghi chú cập nhật trong app hiển thị đúng thay đổi mới.`);
console.log('');
console.log('Chạy các lệnh sau để đẩy lên GitHub và tự động build APK release:');
console.log(`  git add -A`);
console.log(`  git commit -m "release: ${tagVersion}"`);
console.log(`  git tag -a ${tagVersion} -m "Vocal Studio ${tagVersion}"`);
console.log(`  git push origin main --tags`);
