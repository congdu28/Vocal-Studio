const { spawn } = require('child_process');
const fs = require('fs');
const path = require('path');
const { v4: uuidv4 } = require('uuid');
const ffmpegPath = require('ffmpeg-static');
const ffprobeStatic = require('ffprobe-static');
const {
  buildVocalFilterGraph,
  buildVideoFilterGraph,
  buildDspSeparationFilters,
  buildVisualizerFilterComplex,
  hasActiveVideoEdits,
  resolveVideoOutputDimensions,
  normalizeParams,
} = require('../dsp/filterChain');
const { generateAssSubtitle } = require('../dsp/assGenerator');
const {
  getAiCapabilities,
  runDemucsSeparation,
  runDeepFilter,
} = require('./aiEngine');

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

function parseFps(rateStr) {
  if (!rateStr || typeof rateStr !== 'string') return 30;
  const parts = rateStr.split('/');
  if (parts.length === 2) {
    const num = Number(parts[0]);
    const den = Number(parts[1]);
    if (Number.isFinite(num) && Number.isFinite(den) && den > 0) {
      const fps = num / den;
      if (fps >= 5 && fps <= 120) return Math.max(24, Math.min(60, Math.round(fps)));
    }
  } else {
    const fps = Number(rateStr);
    if (Number.isFinite(fps) && fps >= 5 && fps <= 120) {
      return Math.max(24, Math.min(60, Math.round(fps)));
    }
  }
  return 30;
}

function getDisplayDimensions(videoStream) {
  const width = Number(videoStream?.width || 0);
  const height = Number(videoStream?.height || 0);
  if (!width || !height) return { width, height };
  const sideData = Array.isArray(videoStream?.side_data_list) ? videoStream.side_data_list : [];
  const matrix = sideData.find((entry) => typeof entry?.rotation === 'number');
  const degrees = matrix !== undefined ? -matrix.rotation : Number(videoStream?.tags?.rotate ?? 0);
  const norm = Number.isFinite(degrees)
    ? (((Math.round(degrees / 90) * 90) % 360) + 360) % 360
    : 0;
  return norm % 180 === 0 ? { width, height } : { width: height, height: width };
}

function resolveEffectiveVideoSize(targetDims, needsScale, scaleBound, sourceW, sourceH) {
  const even = (n) => Math.max(2, Math.floor(n / 2) * 2);
  if (targetDims && targetDims.width > 0 && targetDims.height > 0) {
    return { width: even(targetDims.width), height: even(targetDims.height) };
  }
  const w = Math.max(2, sourceW || 1280);
  const h = Math.max(2, sourceH || 720);
  if (needsScale && scaleBound > 0) {
    const maxDim = Math.max(w, h);
    if (maxDim > scaleBound) {
      const s = scaleBound / maxDim;
      return { width: even(w * s), height: even(h * s) };
    }
  }
  return { width: even(w), height: even(h) };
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
  const dims = videoStream ? getDisplayDimensions(videoStream) : { width: 0, height: 0 };

  return {
    duration: Number.isFinite(duration) ? Number(duration.toFixed(2)) : 0,
    hasVideo: Boolean(videoStream),
    hasAudio: Boolean(audioStream),
    width: dims.width,
    height: dims.height,
    fps: videoStream ? parseFps(videoStream.avg_frame_rate || videoStream.r_frame_rate) : 30,
    audioCodec: audioStream?.codec_name || null,
    videoCodec: videoStream?.codec_name || null,
  };
}

/**
 * Trích xuất mảng peak sóng âm (mặc định 72 cột, chuẩn hoá 0.08..1.0) bằng ffmpeg-static.
 * Trả về null nếu không đọc được để không làm lỗi probe/preview.
 */
function extractWaveformPeaks(filePath, bars = 72) {
  return new Promise((resolve) => {
    const args = [
      '-v', 'error',
      '-i', filePath,
      '-vn',
      '-ac', '1',
      '-ar', '2000',
      '-f', 'f32le',
      '-',
    ];
    const chunks = [];
    let totalBytes = 0;
    const MAX_BYTES = 8 * 1024 * 1024; // ~16 phút mono 2kHz float32

    let settled = false;
    const done = (val) => {
      if (!settled) {
        settled = true;
        resolve(val);
      }
    };

    let proc;
    try {
      proc = spawn(ffmpegPath, args, { windowsHide: true });
    } catch {
      return done(null);
    }

    proc.stdout.on('data', (chunk) => {
      if (totalBytes < MAX_BYTES) {
        chunks.push(chunk);
        totalBytes += chunk.length;
      }
    });

    proc.on('error', () => done(null));
    proc.on('close', (code) => {
      if (code !== 0 && totalBytes === 0) return done(null);
      try {
        const buf = Buffer.concat(chunks);
        const sampleCount = Math.floor(buf.length / 4);
        if (sampleCount < bars) return done(null);

        const peaks = new Array(bars).fill(0);
        const blockSize = Math.max(1, Math.floor(sampleCount / bars));
        let maxPeak = 0;

        for (let i = 0; i < bars; i++) {
          const start = i * blockSize;
          const end = i === bars - 1 ? sampleCount : Math.min(sampleCount, start + blockSize);
          let localMax = 0;
          for (let j = start; j < end; j++) {
            const amp = Math.abs(buf.readFloatLE(j * 4));
            if (amp > localMax) localMax = amp;
          }
          peaks[i] = localMax;
          if (localMax > maxPeak) maxPeak = localMax;
        }

        if (maxPeak <= 0.0001) {
          return done(new Array(bars).fill(0.12));
        }

        const normalized = peaks.map((p) => {
          const val = Math.pow(p / maxPeak, 0.72);
          return Number(Math.max(0.08, Math.min(1, val)).toFixed(3));
        });
        done(normalized);
      } catch {
        done(null);
      }
    });
  });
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

function safeUnlink(filePath) {
  if (!filePath) return;
  try {
    if (fs.existsSync(filePath)) fs.unlinkSync(filePath);
  } catch {
    // ignore
  }
}

function safeRmDir(dirPath) {
  if (!dirPath) return;
  try {
    if (fs.existsSync(dirPath)) fs.rmSync(dirPath, { recursive: true, force: true });
  } catch {
    // ignore
  }
}

/**
 * Tách giọng hát và nhạc nền/beat (dùng AI Demucs nếu máy có cài, ngược lại dùng Smart Studio DSP).
 */
async function separateVocalAndBeat({ inputPath, outputFormat = 'mp3' }) {
  ensureTmpDir();
  const probe = await probeMedia(inputPath);
  if (!probe.hasAudio) {
    throw new Error('File không có kênh âm thanh để tách giọng.');
  }

  const id = uuidv4().slice(0, 12);
  const ext = outputFormat === 'wav' ? 'wav' : 'mp3';
  const vocalFilename = `separated_vocal_${id}.${ext}`;
  const beatFilename = `separated_beat_${id}.${ext}`;
  const vocalOutPath = path.join(TMP_DIR, vocalFilename);
  const beatOutPath = path.join(TMP_DIR, beatFilename);

  const codecArgs = ext === 'wav'
    ? ['-c:a', 'pcm_s16le', '-ar', '44100', '-ac', '2']
    : ['-c:a', 'libmp3lame', '-b:a', '256k', '-ar', '44100', '-ac', '2'];

  const caps = getAiCapabilities();
  let engine = 'dsp-smart';
  let workDir = null;

  try {
    if (caps.vocalSeparation === 'demucs') {
      workDir = path.join(TMP_DIR, `demucs_${id}`);
      try {
        const demucsOut = await runDemucsSeparation(inputPath, workDir);
        await runCommand(ffmpegPath, ['-y', '-i', demucsOut.vocalPath, ...codecArgs, vocalOutPath], 'ffmpeg-vocal-encode');
        await runCommand(ffmpegPath, ['-y', '-i', demucsOut.beatPath, ...codecArgs, beatOutPath], 'ffmpeg-beat-encode');
        engine = 'demucs';
      } catch (err) {
        console.warn('[AI Demucs fallback to DSP]', err.message);
      }
    }

    if (engine !== 'demucs') {
      const { vocalFilter, beatFilterComplex, beatOutLabel } = buildDspSeparationFilters();
      await runCommand(
        ffmpegPath,
        ['-y', '-i', inputPath, '-vn', '-af', vocalFilter, ...codecArgs, vocalOutPath],
        'ffmpeg-sep-vocal'
      );
      await runCommand(
        ffmpegPath,
        ['-y', '-i', inputPath, '-vn', '-filter_complex', beatFilterComplex, '-map', `[${beatOutLabel}]`, ...codecArgs, beatOutPath],
        'ffmpeg-sep-beat'
      );
      engine = 'dsp-smart';
    }
  } finally {
    if (workDir) safeRmDir(workDir);
  }

  const vocalStat = fs.statSync(vocalOutPath);
  const beatStat = fs.statSync(beatOutPath);

  return {
    vocalFilename,
    beatFilename,
    engine,
    duration: probe.duration,
    vocalSizeBytes: vocalStat.size,
    beatSizeBytes: beatStat.size,
    format: ext,
    mimeType: ext === 'wav' ? 'audio/wav' : 'audio/mpeg',
  };
}

/**
 * Chuẩn bị nguồn vocal/beat nếu bật chế độ isolateVocal hoặc DeepFilterNet.
 */
async function maybePrepareIsolatedTracks({ inputPath, beatPath, params }) {
  const cleanupPaths = [];
  let effectiveVocalAudioPath = inputPath;
  let effectiveBeatPath = beatPath;
  let usedAiVocal = false;

  if (params.isolateVocal && !beatPath) {
    const sep = await separateVocalAndBeat({ inputPath, outputFormat: 'wav' });
    effectiveVocalAudioPath = path.join(TMP_DIR, sep.vocalFilename);
    effectiveBeatPath = path.join(TMP_DIR, sep.beatFilename);
    cleanupPaths.push(effectiveVocalAudioPath, effectiveBeatPath);
    usedAiVocal = true;
  }

  const caps = getAiCapabilities();
  if (caps.deepDereverb === 'deepfilter' && params.dereverb >= 50) {
    const dfDir = path.join(TMP_DIR, `df_${uuidv4().slice(0, 8)}`);
    try {
      const cleaned = await runDeepFilter(effectiveVocalAudioPath, dfDir);
      effectiveVocalAudioPath = cleaned;
      cleanupPaths.push(dfDir);
    } catch (err) {
      console.warn('[DeepFilter fallback to DSP]', err.message);
      safeRmDir(dfDir);
    }
  }

  return { effectiveVocalAudioPath, effectiveBeatPath, usedAiVocal, cleanupPaths };
}

function cleanupPathsList(paths) {
  for (const p of paths) {
    try {
      if (fs.existsSync(p)) {
        const stat = fs.statSync(p);
        if (stat.isDirectory()) safeRmDir(p);
        else safeUnlink(p);
      }
    } catch {
      // ignore
    }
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

  const waveform = await extractWaveformPeaks(inputPath, 72);

  const params = normalizeParams(rawParams);
  const totalDuration = probe.duration || 15;
  const start = Math.max(0, Math.min(Number(previewStart) || 0, Math.max(0, totalDuration - 1)));
  const duration = Math.max(1, Math.min(Number(previewDuration) || 15, Math.max(1, totalDuration - start)));

  const id = uuidv4().slice(0, 12);
  const beforeFilename = `preview_before_${id}.mp3`;
  const afterFilename = `preview_after_${id}.mp3`;
  const beforePath = path.join(TMP_DIR, beforeFilename);
  const afterPath = path.join(TMP_DIR, afterFilename);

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
  await runCommand(ffmpegPath, beforeArgs, 'ffmpeg-before');

  const prepared = await maybePrepareIsolatedTracks({ inputPath, beatPath, params });
  try {
    const { filterComplex, outputLabel } = buildVocalFilterGraph(params, {
      hasBeat: Boolean(prepared.effectiveBeatPath),
      forPreview: true,
      trimStart: start,
      trimDuration: duration,
    });

    const afterArgs = ['-y', '-i', prepared.effectiveVocalAudioPath];
    if (prepared.effectiveBeatPath) {
      afterArgs.push('-i', prepared.effectiveBeatPath);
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

    await runCommand(ffmpegPath, afterArgs, 'ffmpeg-after');
  } finally {
    cleanupPathsList(prepared.cleanupPaths);
  }

  return {
    beforeFilename,
    afterFilename,
    previewStart: Number(start.toFixed(2)),
    previewDuration: Number(duration.toFixed(2)),
    probe,
    waveform,
  };
}

function normalizeQuality(raw) {
  const q = String(raw || 'standard').toLowerCase();
  if (q === 'compact' || q === 'standard' || q === 'high' || q === 'master') return q;
  return 'standard';
}

async function renderFull({
  inputPath,
  beatPath = null,
  params: rawParams = {},
  outputFormat = 'mp4',
  quality: rawQuality = 'standard',
}) {
  ensureTmpDir();
  const probe = await probeMedia(inputPath);
  if (!probe.hasAudio) {
    throw new Error('File không có kênh âm thanh để xử lý.');
  }

  const quality = normalizeQuality(rawQuality);
  const audioBitrate =
    quality === 'compact' ? '128k' : quality === 'standard' ? '192k' : quality === 'high' ? '256k' : '320k';
  const wavCodec = quality === 'high' || quality === 'master' ? 'pcm_s24le' : 'pcm_s16le';
  const wavRate = quality === 'standard' || quality === 'master' ? '48000' : '44100';
  const crf = quality === 'compact' ? '26' : quality === 'standard' ? '22' : quality === 'high' ? '19' : '17';
  const maxRate =
    quality === 'compact' ? '2500k' : quality === 'standard' ? '5M' : quality === 'high' ? '8M' : '12M';
  const bufSize =
    quality === 'compact' ? '5000k' : quality === 'standard' ? '10M' : quality === 'high' ? '16M' : '24M';
  const maxDim = Math.max(probe.width || 0, probe.height || 0);

  const params = normalizeParams(rawParams);
  const canOutputVideo = probe.hasVideo && outputFormat === 'mp4';
  const finalFormat = canOutputVideo
    ? 'mp4'
    : outputFormat === 'wav'
      ? 'wav'
      : 'mp3';

  const hasTrim = params.trimStart > 0 || (params.trimEnd > 0 && params.trimEnd < (probe.duration || Infinity));
  const videoHasEdits = hasActiveVideoEdits(params.video);
  // Chỉ stream-copy khi chọn chất lượng Master, codec gốc tương thích MP4, không trim và không chỉnh video
  const mp4CopySafeCodecs = ['h264', 'hevc', 'mpeg4'];
  const isCopySafe = mp4CopySafeCodecs.includes((probe.videoCodec || '').toLowerCase());
  const canCopyVideo =
    canOutputVideo &&
    !hasTrim &&
    !videoHasEdits &&
    isCopySafe &&
    quality === 'master';
  const hasOddDims =
    (probe.width > 0 && probe.width % 2 !== 0) ||
    (probe.height > 0 && probe.height % 2 !== 0);
  const needsScale =
    canOutputVideo &&
    !canCopyVideo &&
    ((quality === 'compact' && maxDim > 1280) ||
      ((quality === 'standard' || quality === 'high') && maxDim > 1920) ||
      hasOddDims);
  const scaleBound =
    quality === 'compact' ? 1280 : quality === 'master' ? Math.max(2, maxDim) : 1920;
  const targetDims = resolveVideoOutputDimensions(
    params.video.aspectRatio,
    quality,
    probe.width,
    probe.height,
    false
  );
  const trimStart = params.trimStart;
  const trimDuration = params.trimEnd > params.trimStart
    ? params.trimEnd - params.trimStart
    : 0;

  const id = uuidv4().slice(0, 12);
  const ext = finalFormat;
  const filename = `vocal_studio_${params.presetId}_${id}.${ext}`;
  const outPath = path.join(TMP_DIR, filename);

  const prepared = await maybePrepareIsolatedTracks({ inputPath, beatPath, params });
  try {
    const args = ['-y'];

    if (canOutputVideo) {
      const separateAudioInput = prepared.effectiveVocalAudioPath !== inputPath;
      let assFilePath = null;
      if (!canCopyVideo && params.video.textLayers.length > 0) {
        const effSize = resolveEffectiveVideoSize(
          targetDims,
          needsScale,
          scaleBound,
          probe.width,
          probe.height
        );
        const assContent = generateAssSubtitle(params.video.textLayers, {
          width: effSize.width,
          height: effSize.height,
          durationSec: probe.duration || 0,
          trimStart: hasTrim ? trimStart : 0,
          trimEnd: params.trimEnd,
          speed: params.video.speed,
        });
        if (assContent) {
          assFilePath = path.join(TMP_DIR, `text_${id}.ass`);
          fs.writeFileSync(assFilePath, assContent, 'utf8');
          prepared.cleanupPaths.push(assFilePath);
        }
      }

      const videoGraph = canCopyVideo
        ? { filterGraph: null, outputLabel: '0:v:0', hasEdits: false }
        : buildVideoFilterGraph(params.video, {
            inputLabel: '0:v:0',
            outputLabel: 'vid_out',
            targetWidth: targetDims ? targetDims.width : null,
            targetHeight: targetDims ? targetDims.height : null,
            maxScaleBound: !targetDims && needsScale ? scaleBound : null,
            sourceFps: probe.fps || 30,
            assFilePath,
          });

      if (!separateAudioInput) {
        if (hasTrim) {
          args.push('-ss', trimStart.toFixed(2));
          if (trimDuration > 0) args.push('-t', trimDuration.toFixed(2));
        }
        args.push('-i', inputPath);
        if (prepared.effectiveBeatPath) {
          args.push('-i', prepared.effectiveBeatPath);
        }

        const videoFilterResult = buildVocalFilterGraph(params, {
          hasBeat: Boolean(prepared.effectiveBeatPath),
          forPreview: false,
          skipInputTrimForVocal: hasTrim,
          trimStart: hasTrim ? trimStart : 0,
          trimDuration: hasTrim && trimDuration > 0 ? trimDuration : 0,
        });

        const combinedGraph = videoGraph.filterGraph
          ? `${videoFilterResult.filterComplex};${videoGraph.filterGraph}`
          : videoFilterResult.filterComplex;
        const videoMap = videoGraph.filterGraph ? `[${videoGraph.outputLabel}]` : '0:v:0';

        args.push(
          '-filter_complex', combinedGraph,
          '-map', videoMap,
          '-map', `[${videoFilterResult.outputLabel}]`
        );
      } else {
        // Video từ input[0], audio đã xử lý từ input[1]
        const tempAudioOut = path.join(TMP_DIR, `mixed_audio_${id}.wav`);
        prepared.cleanupPaths.push(tempAudioOut);

        const audioFilterResult = buildVocalFilterGraph(params, {
          hasBeat: Boolean(prepared.effectiveBeatPath),
          forPreview: false,
          trimStart: hasTrim ? trimStart : 0,
          trimDuration: hasTrim && trimDuration > 0 ? trimDuration : 0,
        });
        const audioArgs = ['-y', '-i', prepared.effectiveVocalAudioPath];
        if (prepared.effectiveBeatPath) audioArgs.push('-i', prepared.effectiveBeatPath);
        audioArgs.push(
          '-filter_complex', audioFilterResult.filterComplex,
          '-map', `[${audioFilterResult.outputLabel}]`,
          '-c:a', 'pcm_s16le',
          '-ar', '44100',
          '-ac', '2',
          tempAudioOut
        );
        await runCommand(ffmpegPath, audioArgs, 'ffmpeg-isolated-mix');

        if (hasTrim) {
          args.push('-ss', trimStart.toFixed(2));
          if (trimDuration > 0) args.push('-t', trimDuration.toFixed(2));
        }
        args.push('-i', inputPath, '-i', tempAudioOut);
        if (videoGraph.filterGraph) {
          args.push(
            '-filter_complex', videoGraph.filterGraph,
            '-map', `[${videoGraph.outputLabel}]`,
            '-map', '1:a:0'
          );
        } else {
          args.push('-map', '0:v:0', '-map', '1:a:0');
        }
      }

      if (!canCopyVideo) {
        args.push(
          '-c:v', 'libx264',
          '-preset', 'veryfast',
          '-crf', crf,
          '-maxrate', maxRate,
          '-bufsize', bufSize,
          '-pix_fmt', 'yuv420p'
        );
      } else {
        args.push('-c:v', 'copy');
      }

      args.push(
        '-c:a', 'aac',
        '-b:a', audioBitrate,
        '-ar', quality === 'master' ? '48000' : '44100',
        '-movflags', '+faststart',
        '-shortest',
        outPath
      );
    } else {
      const { filterComplex, outputLabel } = buildVocalFilterGraph(params, {
        hasBeat: Boolean(prepared.effectiveBeatPath),
        forPreview: false,
        trimStart: hasTrim ? trimStart : 0,
        trimDuration: hasTrim && trimDuration > 0 ? trimDuration : 0,
      });

      args.push('-i', prepared.effectiveVocalAudioPath);
      if (prepared.effectiveBeatPath) {
        args.push('-i', prepared.effectiveBeatPath);
      }
      args.push('-filter_complex', filterComplex, '-map', `[${outputLabel}]`, '-vn');
      if (finalFormat === 'wav') {
        args.push('-c:a', wavCodec, '-ar', wavRate, '-ac', '2', outPath);
      } else {
        args.push('-c:a', 'libmp3lame', '-b:a', audioBitrate, '-ar', '44100', '-ac', '2', outPath);
      }
    }

    await runCommand(ffmpegPath, args, 'ffmpeg-render');
  } finally {
    cleanupPathsList(prepared.cleanupPaths);
  }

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

async function renderVisualizer({
  inputPath,
  beatPath = null,
  bgImagePath = null,
  params: rawParams = {},
  style = 'wave',
  quality: rawQuality = 'standard',
}) {
  ensureTmpDir();
  const probe = await probeMedia(inputPath);
  if (!probe.hasAudio) {
    throw new Error('File không có kênh âm thanh để tạo Video Sóng Âm.');
  }

  const quality = normalizeQuality(rawQuality);
  const params = normalizeParams(rawParams);
  const vizDims = resolveVideoOutputDimensions(
    params.video.aspectRatio,
    quality,
    0,
    0,
    true
  ) || { width: 720, height: 1280 };
  const vizSpec =
    quality === 'compact'
      ? { width: vizDims.width, height: vizDims.height, fps: 24, crf: '26', aBitrate: '128k', ar: '44100' }
      : quality === 'high'
        ? { width: vizDims.width, height: vizDims.height, fps: 30, crf: '20', aBitrate: '256k', ar: '44100' }
        : quality === 'master'
          ? { width: vizDims.width, height: vizDims.height, fps: 30, crf: '17', aBitrate: '320k', ar: '48000' }
          : { width: vizDims.width, height: vizDims.height, fps: 25, crf: '22', aBitrate: '192k', ar: '44100' };

  const hasTrim = params.trimStart > 0 || (params.trimEnd > 0 && params.trimEnd < (probe.duration || Infinity));
  const trimStart = params.trimStart;
  const trimDuration = params.trimEnd > params.trimStart ? params.trimEnd - params.trimStart : 0;

  const id = uuidv4().slice(0, 12);
  const tempWav = path.join(TMP_DIR, `viz_audio_${id}.wav`);
  const filename = `vocal_studio_viz_${params.presetId}_${id}.mp4`;
  const outPath = path.join(TMP_DIR, filename);

  const prepared = await maybePrepareIsolatedTracks({ inputPath, beatPath, params });
  prepared.cleanupPaths.push(tempWav);

  try {
    const audioFilter = buildVocalFilterGraph(params, {
      hasBeat: Boolean(prepared.effectiveBeatPath),
      forPreview: false,
      trimStart: hasTrim ? trimStart : 0,
      trimDuration: hasTrim && trimDuration > 0 ? trimDuration : 0,
    });
    const audioArgs = ['-y', '-i', prepared.effectiveVocalAudioPath];
    if (prepared.effectiveBeatPath) {
      audioArgs.push('-i', prepared.effectiveBeatPath);
    }
    audioArgs.push(
      '-filter_complex', audioFilter.filterComplex,
      '-map', `[${audioFilter.outputLabel}]`,
      '-vn',
      '-c:a', 'pcm_s16le',
      '-ar', '44100',
      '-ac', '2',
      tempWav
    );
    await runCommand(ffmpegPath, audioArgs, 'ffmpeg-viz-audio');

    let assFilePath = null;
    if (params.video.textLayers.length > 0) {
      const assContent = generateAssSubtitle(params.video.textLayers, {
        width: vizSpec.width,
        height: vizSpec.height,
        durationSec: probe.duration || 0,
        trimStart: hasTrim ? trimStart : 0,
        trimEnd: params.trimEnd,
        speed: params.video.speed,
      });
      if (assContent) {
        assFilePath = path.join(TMP_DIR, `text_viz_${id}.ass`);
        fs.writeFileSync(assFilePath, assContent, 'utf8');
        prepared.cleanupPaths.push(assFilePath);
      }
    }

    const hasBgImage = Boolean(bgImagePath && fs.existsSync(bgImagePath));
    const viz = buildVisualizerFilterComplex({
      hasBgImage,
      style: style === 'bars' ? 'bars' : 'wave',
      width: vizSpec.width,
      height: vizSpec.height,
      fps: vizSpec.fps,
      assFilePath,
    });

    const vizArgs = ['-y'];
    if (hasBgImage) {
      vizArgs.push('-loop', '1', '-framerate', String(vizSpec.fps), '-i', bgImagePath);
    }
    vizArgs.push(
      '-i', tempWav,
      '-filter_complex', viz.filterComplex,
      '-map', `[${viz.outputLabel}]`,
      '-map', viz.audioMap,
      '-c:v', 'libx264',
      '-preset', 'veryfast',
      '-crf', vizSpec.crf,
      '-pix_fmt', 'yuv420p',
      '-c:a', 'aac',
      '-b:a', vizSpec.aBitrate,
      '-ar', vizSpec.ar,
      '-movflags', '+faststart',
      '-shortest',
      outPath
    );
    await runCommand(ffmpegPath, vizArgs, 'ffmpeg-viz-render');
  } finally {
    cleanupPathsList(prepared.cleanupPaths);
  }

  const stat = fs.statSync(outPath);
  const outProbe = await probeMedia(outPath);

  return {
    filename,
    mimeType: 'video/mp4',
    sizeBytes: stat.size,
    duration: outProbe.duration,
    isVideo: true,
    format: 'mp4',
    probe: outProbe,
  };
}

/**
 * Chuẩn bị toàn bộ audio MP3 nhẹ để trình duyệt/điện thoại phát và chỉnh realtime không giới hạn 15s.
 */
async function prepareRealtimeAudio({
  inputPath,
  pitchSemitones = 0,
  isolateVocal = false,
  speed = 1,
  preservePitch = true,
}) {
  ensureTmpDir();
  const probe = await probeMedia(inputPath);
  if (!probe.hasAudio) {
    throw new Error('File không có kênh âm thanh để chỉnh sửa.');
  }

  const dur = probe.duration || 60;
  const sampleRate = dur <= 360 ? '44100' : '32000';
  const bitrate = dur <= 360 ? '128k' : '96k';
  const pitch = Number(pitchSemitones) || 0;
  const s = Math.max(0.5, Math.min(2, Number(speed) || 1));
  const shouldCompensateSpeed = Boolean(preservePitch) && Math.abs(s - 1) >= 0.01;
  const compPitchRatio = shouldCompensateSpeed
    ? Math.pow(2, pitch / 12) / s
    : Math.pow(2, pitch / 12);
  const needsPitchFilter = Math.abs(compPitchRatio - 1) >= 0.002;
  const pitchFilter = needsPitchFilter
    ? `rubberband=pitch=${compPitchRatio.toFixed(6)}:formant=preserved`
    : null;
  const beatCompFilter = shouldCompensateSpeed
    ? `rubberband=pitch=${(1 / s).toFixed(6)}:formant=preserved`
    : null;

  const id = uuidv4().slice(0, 12);
  const vocalFilename = `rt_vocal_${id}.mp3`;
  const vocalOutPath = path.join(TMP_DIR, vocalFilename);
  let beatFilename = null;
  const cleanupPaths = [];

  try {
    if (isolateVocal) {
      const sep = await separateVocalAndBeat({ inputPath, outputFormat: 'wav' });
      const sepVocalPath = path.join(TMP_DIR, sep.vocalFilename);
      const sepBeatPath = path.join(TMP_DIR, sep.beatFilename);
      cleanupPaths.push(sepVocalPath, sepBeatPath);

      const vocalArgs = ['-y', '-i', sepVocalPath, '-vn'];
      if (pitchFilter) vocalArgs.push('-af', pitchFilter);
      vocalArgs.push('-c:a', 'libmp3lame', '-b:a', bitrate, '-ar', sampleRate, '-ac', '2', vocalOutPath);
      await runCommand(ffmpegPath, vocalArgs, 'ffmpeg-rt-vocal');

      beatFilename = `rt_beat_${id}.mp3`;
      const beatOutPath = path.join(TMP_DIR, beatFilename);
      const beatArgs = ['-y', '-i', sepBeatPath, '-vn'];
      if (beatCompFilter) beatArgs.push('-af', beatCompFilter);
      beatArgs.push('-c:a', 'libmp3lame', '-b:a', bitrate, '-ar', sampleRate, '-ac', '2', beatOutPath);
      await runCommand(ffmpegPath, beatArgs, 'ffmpeg-rt-beat');
    } else {
      const args = ['-y', '-i', inputPath, '-vn'];
      if (pitchFilter) args.push('-af', pitchFilter);
      args.push('-c:a', 'libmp3lame', '-b:a', bitrate, '-ar', sampleRate, '-ac', '2', vocalOutPath);
      await runCommand(ffmpegPath, args, 'ffmpeg-rt-audio');
    }
  } finally {
    cleanupPathsList(cleanupPaths);
  }

  return {
    probe,
    vocalFilename,
    beatFilename,
  };
}

/**
 * Kết xuất 1 khung hình JPEG chuẩn màu & bố cục FFmpeg để xem trước chính xác trước khi xuất.
 */
async function renderPreviewFrame({
  inputPath,
  params: rawParams = {},
  timeSec = 0,
}) {
  ensureTmpDir();
  const probe = await probeMedia(inputPath);
  if (!probe.hasVideo) {
    throw new Error('File không có hình ảnh để xem trước khung hình.');
  }

  const params = normalizeParams(rawParams);
  const maxDur = Math.max(0, (probe.duration || 0) - 0.1);
  const seekTime = Math.max(0, Math.min(Number(timeSec) || 0, maxDur));

  const even = (n) => Math.max(64, Math.round(n / 2) * 2);
  let targetWidth = null;
  let targetHeight = null;
  let maxScaleBound = null;

  if (params.video.aspectRatio !== 'original') {
    const fullDims = resolveVideoOutputDimensions(
      params.video.aspectRatio,
      'compact',
      probe.width,
      probe.height,
      false
    );
    if (fullDims) {
      const scale = Math.min(1, 540 / Math.max(fullDims.width, fullDims.height));
      targetWidth = even(fullDims.width * scale);
      targetHeight = even(fullDims.height * scale);
    }
  } else {
    maxScaleBound = 540;
  }

  const effSize = resolveEffectiveVideoSize(
    targetWidth && targetHeight ? { width: targetWidth, height: targetHeight } : null,
    Boolean(maxScaleBound),
    maxScaleBound || 540,
    probe.width,
    probe.height
  );

  let assFilePath = null;
  if (params.video.textLayers.length > 0) {
    const assContent = generateAssSubtitle(params.video.textLayers, {
      width: effSize.width,
      height: effSize.height,
      durationSec: probe.duration || 0,
      forFramePreview: true,
      previewTimeSec: seekTime,
    });
    if (assContent) {
      assFilePath = path.join(TMP_DIR, `text_frame_${uuidv4().slice(0, 12)}.ass`);
      fs.writeFileSync(assFilePath, assContent, 'utf8');
    }
  }

  const videoGraph = buildVideoFilterGraph(params.video, {
    inputLabel: '0:v:0',
    outputLabel: 'vid_out',
    targetWidth,
    targetHeight,
    maxScaleBound,
    sourceFps: probe.fps || 30,
    forFramePreview: true,
    assFilePath,
  });

  const filename = `vframe_${uuidv4().slice(0, 12)}.jpg`;
  const outPath = path.join(TMP_DIR, filename);

  const args = ['-y', '-ss', seekTime.toFixed(2), '-i', inputPath];
  if (videoGraph.filterGraph) {
    args.push('-filter_complex', videoGraph.filterGraph, '-map', `[${videoGraph.outputLabel}]`);
  }
  args.push('-frames:v', '1', '-q:v', '3', outPath);

  try {
    await runCommand(ffmpegPath, args, 'ffmpeg-preview-frame');
  } finally {
    safeUnlink(assFilePath);
  }
  const outProbe = await probeMedia(outPath);

  return {
    filename,
    width: outProbe.width || effSize.width,
    height: outProbe.height || effSize.height,
  };
}

function getTempFilePath(filename) {
  const safeName = path.basename(filename);
  return path.join(TMP_DIR, safeName);
}

module.exports = {
  TMP_DIR,
  ensureTmpDir,
  cleanupOldFiles,
  probeMedia,
  extractWaveformPeaks,
  separateVocalAndBeat,
  renderPreview,
  renderFull,
  renderVisualizer,
  prepareRealtimeAudio,
  renderPreviewFrame,
  getTempFilePath,
  safeUnlink,
  ffmpegPath,
};
