const { spawn } = require('child_process');
const fs = require('fs');
const path = require('path');
const { v4: uuidv4 } = require('uuid');
const ffmpegPath = require('ffmpeg-static');
const ffprobeStatic = require('ffprobe-static');
const { buildVocalFilterGraph, normalizeParams } = require('../dsp/filterChain');

const ffprobePath = ffprobeStatic.path;
const TMP_DIR = path.resolve(__dirname, '../../tmp');

function ensureTmpDir() {
  if (!fs.existsSync(TMP_DIR)) {
    fs.mkdirSync(TMP_DIR, { recursive: true });
  }
}

function runCommand(binary, args, label = 'ffmpeg') {
  return new Promise((resolve, reject) => {
    const proc = spawn(binary, args, { windowsHide: true });
    let stdout = '';
    let stderr = '';

    proc.stdout.on('data', (chunk) => {
      stdout += chunk.toString();
    });
    proc.stderr.on('data', (chunk) => {
      stderr += chunk.toString();
    });
    proc.on('error', (err) => {
      reject(new Error(`${label} failed to start: ${err.message}`));
    });
    proc.on('close', (code) => {
      if (code === 0) {
        resolve({ stdout, stderr });
      } else {
        const tail = stderr.slice(-1200);
        reject(new Error(`${label} exited with code ${code}: ${tail}`));
      }
    });
  });
}

async function probeMedia(filePath) {
  const args = [
    '-v', 'error',
    '-print_format', 'json',
    '-show_format',
    '-show_streams',
    filePath,
  ];
  const { stdout } = await runCommand(ffprobePath, args, 'ffprobe');
  const data = JSON.parse(stdout || '{}');
  const streams = Array.isArray(data.streams) ? data.streams : [];
  const videoStream = streams.find((s) => s.codec_type === 'video' && s.disposition?.attached_pic !== 1);
  const audioStream = streams.find((s) => s.codec_type === 'audio');
  const duration = Number(data.format?.duration || audioStream?.duration || videoStream?.duration || 0);

  return {
    duration: Number.isFinite(duration) ? Number(duration.toFixed(2)) : 0,
    hasVideo: Boolean(videoStream),
    hasAudio: Boolean(audioStream),
    width: videoStream?.width || 0,
    height: videoStream?.height || 0,
    audioCodec: audioStream?.codec_name || null,
    videoCodec: videoStream?.codec_name || null,
  };
}

function cleanupOldFiles(maxAgeMs = 2 * 60 * 60 * 1000) {
  ensureTmpDir();
  const now = Date.now();
  try {
    const entries = fs.readdirSync(TMP_DIR);
    for (const name of entries) {
      const fullPath = path.join(TMP_DIR, name);
      try {
        const stat = fs.statSync(fullPath);
        if (stat.isFile() && now - stat.mtimeMs > maxAgeMs) {
          fs.unlinkSync(fullPath);
        }
      } catch {
        // Bỏ qua file đang bận
      }
    }
  } catch {
    // Bỏ qua lỗi dọn dẹp
  }
}

async function renderPreview({
  inputPath,
  beatPath = null,
  params: rawParams = {},
  previewStart = 0,
  previewDuration = 15,
}) {
  ensureTmpDir();
  const probe = await probeMedia(inputPath);
  if (!probe.hasAudio) {
    throw new Error('File không có kênh âm thanh để xử lý.');
  }

  const params = normalizeParams(rawParams);
  const totalDuration = probe.duration || 15;
  const start = Math.max(0, Math.min(Number(previewStart) || 0, Math.max(0, totalDuration - 1)));
  const duration = Math.max(1, Math.min(Number(previewDuration) || 15, Math.max(1, totalDuration - start)));

  const id = uuidv4().slice(0, 12);
  const beforeFilename = `preview_before_${id}.mp3`;
  const afterFilename = `preview_after_${id}.mp3`;
  const beforePath = path.join(TMP_DIR, beforeFilename);
  const afterPath = path.join(TMP_DIR, afterFilename);

  // 1. Xuất bản gốc (Before) cùng đoạn cắt để so sánh chuẩn xác
  const beforeArgs = [
    '-y',
    '-ss', start.toFixed(2),
    '-t', duration.toFixed(2),
    '-i', inputPath,
    '-vn',
    '-c:a', 'libmp3lame',
    '-b:a', '192k',
    '-ar', '44100',
    '-ac', '2',
    beforePath,
  ];

  // 2. Xuất bản đã xử lý Studio (After)
  const { filterComplex, outputLabel } = buildVocalFilterGraph(params, {
    hasBeat: Boolean(beatPath),
    forPreview: true,
    trimStart: start,
    trimDuration: duration,
  });

  const afterArgs = ['-y', '-i', inputPath];
  if (beatPath) {
    afterArgs.push('-i', beatPath);
  }
  afterArgs.push(
    '-filter_complex', filterComplex,
    '-map', `[${outputLabel}]`,
    '-vn',
    '-c:a', 'libmp3lame',
    '-b:a', '192k',
    '-ar', '44100',
    '-ac', '2',
    afterPath
  );

  await runCommand(ffmpegPath, beforeArgs, 'ffmpeg-before');
  await runCommand(ffmpegPath, afterArgs, 'ffmpeg-after');

  return {
    beforeFilename,
    afterFilename,
    previewStart: Number(start.toFixed(2)),
    previewDuration: Number(duration.toFixed(2)),
    probe,
  };
}

async function renderFull({
  inputPath,
  beatPath = null,
  params: rawParams = {},
  outputFormat = 'mp4',
}) {
  ensureTmpDir();
  const probe = await probeMedia(inputPath);
  if (!probe.hasAudio) {
    throw new Error('File không có kênh âm thanh để xử lý.');
  }

  const params = normalizeParams(rawParams);
  const canOutputVideo = probe.hasVideo && outputFormat === 'mp4';
  const finalFormat = canOutputVideo
    ? 'mp4'
    : outputFormat === 'wav'
      ? 'wav'
      : 'mp3';

  const hasTrim = params.trimStart > 0 || (params.trimEnd > 0 && params.trimEnd < (probe.duration || Infinity));
  const trimStart = params.trimStart;
  const trimDuration = params.trimEnd > params.trimStart
    ? params.trimEnd - params.trimStart
    : 0;

  const id = uuidv4().slice(0, 12);
  const ext = finalFormat;
  const filename = `vocal_studio_${params.presetId}_${id}.${ext}`;
  const outPath = path.join(TMP_DIR, filename);

  const { filterComplex, outputLabel } = buildVocalFilterGraph(params, {
    hasBeat: Boolean(beatPath),
    forPreview: false,
    trimStart: hasTrim ? trimStart : 0,
    trimDuration: hasTrim ? trimDuration : 0,
  });

  const args = ['-y'];

  if (canOutputVideo) {
    if (hasTrim) {
      args.push('-ss', trimStart.toFixed(2));
      if (trimDuration > 0) {
        args.push('-t', trimDuration.toFixed(2));
      }
    }
    args.push('-i', inputPath);
    if (beatPath) {
      args.push('-i', beatPath);
    }

    // Lưu ý: nếu đã -ss/-t ở input[0] thì audio filter graph KHÔNG trim lại vocal ở 0:a,
    // nên ta xây filter graph với trimStart=0 khi video đã seek ở input.
    const videoFilterResult = hasTrim
      ? buildVocalFilterGraph(params, {
          hasBeat: Boolean(beatPath),
          forPreview: false,
          trimStart: 0,
          trimDuration: trimDuration > 0 ? trimDuration : 0,
        })
      : { filterComplex, outputLabel };

    // Nếu có beat + trimStart > 0, cần trim beat đúng vị trí nếu không beat bị lệch
    let finalFilter = videoFilterResult.filterComplex;
    if (beatPath && hasTrim && trimStart > 0) {
      finalFilter = finalFilter.replace(
        '[1:a]',
        `[1:a]atrim=start=${trimStart.toFixed(2)}${trimDuration > 0 ? `:duration=${trimDuration.toFixed(2)}` : ''},asetpts=PTS-STARTPTS,`
      );
    }

    args.push(
      '-filter_complex', finalFilter,
      '-map', '0:v:0',
      '-map', `[${videoFilterResult.outputLabel}]`
    );

    if (hasTrim) {
      args.push(
        '-c:v', 'libx264',
        '-preset', 'veryfast',
        '-crf', '20',
        '-pix_fmt', 'yuv420p'
      );
    } else {
      args.push('-c:v', 'copy');
    }

    args.push(
      '-c:a', 'aac',
      '-b:a', '256k',
      '-ar', '44100',
      '-movflags', '+faststart',
      '-shortest',
      outPath
    );
  } else {
    args.push('-i', inputPath);
    if (beatPath) {
      args.push('-i', beatPath);
    }
    args.push(
      '-filter_complex', filterComplex,
      '-map', `[${outputLabel}]`,
      '-vn'
    );
    if (finalFormat === 'wav') {
      args.push('-c:a', 'pcm_s16le', '-ar', '44100', '-ac', '2', outPath);
    } else {
      args.push('-c:a', 'libmp3lame', '-b:a', '320k', '-ar', '44100', '-ac', '2', outPath);
    }
  }

  await runCommand(ffmpegPath, args, 'ffmpeg-render');

  const stat = fs.statSync(outPath);
  const outProbe = await probeMedia(outPath);

  const mimeMap = {
    mp4: 'video/mp4',
    mp3: 'audio/mpeg',
    wav: 'audio/wav',
  };

  return {
    filename,
    mimeType: mimeMap[finalFormat],
    sizeBytes: stat.size,
    duration: outProbe.duration,
    isVideo: outProbe.hasVideo,
    format: finalFormat,
    probe: outProbe,
  };
}

function getTempFilePath(filename) {
  const safeName = path.basename(filename);
  return path.join(TMP_DIR, safeName);
}

function safeUnlink(filePath) {
  if (!filePath) return;
  try {
    if (fs.existsSync(filePath)) fs.unlinkSync(filePath);
  } catch {
    // ignore
  }
}

module.exports = {
  TMP_DIR,
  ensureTmpDir,
  cleanupOldFiles,
  probeMedia,
  renderPreview,
  renderFull,
  getTempFilePath,
  safeUnlink,
  ffmpegPath,
};
