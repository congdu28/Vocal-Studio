const { spawn, spawnSync } = require('child_process');
const fs = require('fs');
const path = require('path');

let cachedCapabilities = null;

function hasCommand(cmd, args = ['--help']) {
  try {
    const res = spawnSync(cmd, args, {
      encoding: 'utf8',
      timeout: 5000,
      windowsHide: true,
    });
    return !res.error && (res.status === 0 || res.status === 2);
  } catch {
    return false;
  }
}

function getAiCapabilities(forceRefresh = false) {
  if (cachedCapabilities && !forceRefresh) return cachedCapabilities;

  const hasDemucs = hasCommand('demucs', ['--help']);
  const hasDeepFilter = hasCommand('deepFilter', ['--help']);

  cachedCapabilities = {
    vocalSeparation: hasDemucs ? 'demucs' : 'dsp-smart',
    deepDereverb: hasDeepFilter ? 'deepfilter' : 'dsp-deep',
  };
  return cachedCapabilities;
}

function runProcess(cmd, args, label) {
  return new Promise((resolve, reject) => {
    const proc = spawn(cmd, args, { windowsHide: true });
    let stderr = '';
    proc.stderr.on('data', (chunk) => {
      stderr += chunk.toString();
    });
    proc.on('error', (err) => reject(new Error(`${label} failed to start: ${err.message}`)));
    proc.on('close', (code) => {
      if (code === 0) resolve();
      else reject(new Error(`${label} exited with code ${code}: ${stderr.slice(-1000)}`));
    });
  });
}

/**
 * Tách giọng hát và beat bằng Demucs (nếu đã cài Python demucs local).
 */
async function runDemucsSeparation(inputPath, outDir) {
  fs.mkdirSync(outDir, { recursive: true });
  await runProcess(
    'demucs',
    ['--two-stems=vocals', '-n', 'htdemucs', '-o', outDir, inputPath],
    'demucs'
  );

  const baseName = path.basename(inputPath, path.extname(inputPath));
  const stemDir = path.join(outDir, 'htdemucs', baseName);
  const vocalPath = path.join(stemDir, 'vocals.wav');
  const beatPath = path.join(stemDir, 'no_vocals.wav');

  if (!fs.existsSync(vocalPath) || !fs.existsSync(beatPath)) {
    throw new Error('Demucs không xuất đủ file vocals.wav / no_vocals.wav');
  }
  return { vocalPath, beatPath, engine: 'demucs' };
}

/**
 * Khử ồn/vang sâu bằng DeepFilterNet (nếu đã cài deepFilter local).
 */
async function runDeepFilter(inputPath, outDir) {
  fs.mkdirSync(outDir, { recursive: true });
  await runProcess('deepFilter', ['-o', outDir, inputPath], 'deepFilter');
  const baseName = path.basename(inputPath);
  const candidate = path.join(outDir, baseName);
  if (fs.existsSync(candidate)) return candidate;
  const files = fs.readdirSync(outDir).filter((f) => /\.(wav|mp3|flac)$/i.test(f));
  if (files.length > 0) return path.join(outDir, files[0]);
  throw new Error('DeepFilter không tạo được file đầu ra.');
}

module.exports = {
  getAiCapabilities,
  runDemucsSeparation,
  runDeepFilter,
};
