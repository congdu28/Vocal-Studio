#!/usr/bin/env node
/**
 * Trích xuất ghi chú thay đổi của riêng 1 phiên bản từ CHANGELOG.md (hoặc git log kể từ tag trước)
 * để tạo GitHub Release notes gọn gàng và đồng bộ với trình cập nhật trong ứng dụng.
 *
 * Cách dùng:
 *   node scripts/extract-release-notes.js v2.4.1 Vocal-Studio-v2.4.1-arm64.apk
 */
const { execSync } = require('child_process');
const fs = require('fs');
const path = require('path');

const rawVersion = (process.argv[2] || '').trim();
if (!rawVersion) {
  console.error('Thiếu phiên bản. Ví dụ: node scripts/extract-release-notes.js v2.4.1');
  process.exit(1);
}

const versionTag = rawVersion.startsWith('v') || rawVersion.startsWith('V')
  ? `v${rawVersion.slice(1)}`
  : `v${rawVersion}`;
const normalizedTarget = versionTag.slice(1).toLowerCase();
const apkName = (process.argv[3] || `Vocal-Studio-${versionTag}-arm64.apk`).trim();

const rootDir = path.resolve(__dirname, '..');
const changelogPath = path.join(rootDir, 'CHANGELOG.md');

function extractFromChangelog(filePath) {
  if (!fs.existsSync(filePath)) return '';
  const content = fs.readFileSync(filePath, 'utf8').replace(/\r\n/g, '\n');
  const lines = content.split('\n');
  const headingRe = /^##\s+\[?v?([^\]\s]+)\]?(?:\s|$|-)/i;

  let capturing = false;
  const collected = [];

  for (const line of lines) {
    const match = line.match(headingRe);
    if (match) {
      if (capturing) break;
      const found = match[1].toLowerCase();
      if (found === normalizedTarget) {
        capturing = true;
      }
      continue;
    }
    if (capturing) {
      collected.push(line);
    }
  }

  return collected.join('\n').trim();
}

function extractFromGitLog() {
  try {
    const tagsRaw = execSync('git tag --sort=-v:refname', {
      cwd: rootDir,
      encoding: 'utf8',
      stdio: ['ignore', 'pipe', 'ignore'],
    });
    const tags = tagsRaw
      .split(/\r?\n/)
      .map((t) => t.trim())
      .filter(Boolean);
    const prevTag = tags.find(
      (t) => t.replace(/^v/i, '').toLowerCase() !== normalizedTarget
    );
    const range = prevTag ? `${prevTag}..HEAD` : '-n 10';
    const cmd = prevTag
      ? `git log ${range} --no-merges --pretty=format:"- %s"`
      : `git log -n 10 --no-merges --pretty=format:"- %s"`;
    const logRaw = execSync(cmd, {
      cwd: rootDir,
      encoding: 'utf8',
      stdio: ['ignore', 'pipe', 'ignore'],
    });
    const filtered = logRaw
      .split(/\r?\n/)
      .map((l) => l.trim())
      .filter(Boolean)
      .filter((l) => {
        const msg = l.replace(/^-\s*/, '');
        return !/^release:/i.test(msg) && !/^chore\(release\)/i.test(msg);
      });
    return filtered.join('\n').trim();
  } catch {
    return '';
  }
}

let notes = extractFromChangelog(changelogPath);
if (!notes) {
  notes = extractFromGitLog();
}
if (!notes) {
  notes = '- Cải thiện hiệu năng và sửa lỗi nhỏ.';
}

const markdown = `## ✨ Có gì mới ở bản ${versionTag}

<!-- CHANGELOG_START -->
${notes}
<!-- CHANGELOG_END -->

---

<details>
<summary>📲 Hướng dẫn cài đặt APK (${apkName})</summary>

1. Tải file **\`${apkName}\`** ở mục **Assets** bên dưới (hoặc bấm **Cập nhật** ngay trong ứng dụng).
2. Mở file APK trên điện thoại Android để cài đặt (cho phép cài từ nguồn này nếu được hỏi).
3. Toàn bộ xử lý âm thanh & video chạy 100% Offline trên điện thoại bằng FFmpeg 9.0.2.

</details>
`;

process.stdout.write(markdown);
