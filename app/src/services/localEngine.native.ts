import { File as ExpoFile, Paths } from 'expo-file-system';
import {
  cancel,
  execute,
  getFFmpegVersion,
  getMediaDuration,
  getMediaInformation,
  getVideoStream,
  pickEncoder,
} from 'munim-ffmpeg';
import {
  buildDspSeparationFilters,
  buildVisualizerFilterComplex,
  buildVocalFilterGraph,
  normalizeParams,
} from '../dsp/filterChain';
import {
  ExportQuality,
  OutputFormat,
  PreviewResponse,
  ProbeInfo,
  ProbeResponse,
  ProcessingProgress,
  RenderResponse,
  SelectedMedia,
  SeparateResponse,
  StudioParams,
  VisualizerStyle,
} from '../types/studio';

export const isLocalEngineSupported = true;

export class ProcessingCancelledError extends Error {
  readonly isCancelled = true;
  constructor() {
    super('Đã hủy xử lý.');
    this.name = 'ProcessingCancelledError';
  }
}

export function isCancelledError(err: unknown): boolean {
  return (
    err instanceof ProcessingCancelledError ||
    Boolean((err as { isCancelled?: boolean } | null)?.isCancelled)
  );
}

export function getLocalEngineVersion(): string | null {
  try {
    return getFFmpegVersion();
  } catch {
    return 'FFmpeg 9.0';
  }
}

function makeId(): string {
  return `${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 8)}`;
}

function makeCacheFile(filename: string): ExpoFile {
  return new ExpoFile(Paths.cache, filename);
}

function safeDeleteFile(file: ExpoFile | null | undefined) {
  if (!file) return;
  try {
    if (file.exists) file.delete();
  } catch {
    // ignore cleanup errors
  }
}

interface CancelState {
  cancelled: boolean;
  activeSessionId: number | null;
}

function createCancelController(onCancelReady?: (cancelFn: () => void) => void): CancelState {
  const state: CancelState = { cancelled: false, activeSessionId: null };
  onCancelReady?.(() => {
    state.cancelled = true;
    if (state.activeSessionId != null) {
      try {
        cancel(state.activeSessionId);
      } catch {
        // ignore cancel error
      }
    }
  });
  return state;
}

interface RunFFmpegOptions {
  expectedDurationSec?: number;
  fractionRange?: [number, number];
  stage?: string;
  onProgress?: (p: ProcessingProgress) => void;
  cancelState?: CancelState;
}

async function runFFmpeg(
  args: string[],
  label: string,
  opts: RunFFmpegOptions = {}
): Promise<void> {
  const {
    expectedDurationSec = 0,
    fractionRange = [0, 1],
    stage,
    onProgress,
    cancelState,
  } = opts;

  if (cancelState?.cancelled) {
    throw new ProcessingCancelledError();
  }

  const [startFrac, endFrac] = fractionRange;
  let lastEmit = 0;

  if (onProgress) {
    onProgress({
      fraction: startFrac,
      percent: Math.round(startFrac * 100),
      speed: 0,
      stage,
    });
  }

  const result = await execute(
    args,
    undefined,
    onProgress
      ? (timeMs, _sizeBytes, _bitrateKbits, speed) => {
          const now = Date.now();
          if (now - lastEmit < 100) return;
          lastEmit = now;
          const durMs = Math.max(500, expectedDurationSec * 1000);
          const localFrac = Math.max(0, Math.min(0.99, timeMs / durMs));
          const frac = startFrac + (endFrac - startFrac) * localFrac;
          onProgress({
            fraction: frac,
            percent: Math.round(frac * 100),
            speed: Number.isFinite(speed) && speed > 0 ? Number(speed.toFixed(1)) : 0,
            stage,
          });
        }
      : undefined,
    (sessionId) => {
      if (cancelState) {
        cancelState.activeSessionId = sessionId;
        if (cancelState.cancelled) {
          try {
            cancel(sessionId);
          } catch {
            // ignore
          }
        }
      }
    }
  );

  if (cancelState) {
    cancelState.activeSessionId = null;
  }

  if (result.cancelled || cancelState?.cancelled) {
    throw new ProcessingCancelledError();
  }

  if (!result.success) {
    const tail = (result.failStackTrace || result.output || '').slice(-700);
    throw new Error(`${label} lỗi (mã ${result.returnCode}): ${tail || 'Không rõ nguyên nhân.'}`);
  }

  if (onProgress) {
    onProgress({
      fraction: endFrac,
      percent: Math.round(endFrac * 100),
      speed: 0,
      stage,
    });
  }
}

async function probePath(pathOrUri: string): Promise<ProbeInfo> {
  const info = await getMediaInformation(pathOrUri);
  const videoStream = getVideoStream(info);
  const audioStream = info.streams?.find((s) => s.codec_type === 'audio');
  const duration = getMediaDuration(info) ?? 0;

  return {
    duration: Number.isFinite(duration) ? Number(duration.toFixed(2)) : 0,
    hasVideo: Boolean(videoStream),
    hasAudio: Boolean(audioStream),
    width: Number(videoStream?.width || 0),
    height: Number(videoStream?.height || 0),
    audioCodec: audioStream?.codec_name || null,
    videoCodec: videoStream?.codec_name || null,
  };
}

/**
 * Trích xuất 72 cột sóng âm thực tế ngay trên điện thoại bằng FFmpeg cục bộ.
 */
async function extractLocalWaveform(inputUri: string, bars = 72): Promise<number[] | null> {
  const pcmFile = makeCacheFile(`wf_${makeId()}.pcm`);
  try {
    safeDeleteFile(pcmFile);
    await runFFmpeg(
      ['-y', '-i', inputUri, '-vn', '-ac', '1', '-ar', '1000', '-f', 'f32le', pcmFile.uri],
      'waveform'
    );
    if (!pcmFile.exists || pcmFile.size < bars * 4) return null;

    const bytes = await pcmFile.bytes();
    const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
    const sampleCount = Math.floor(bytes.byteLength / 4);
    if (sampleCount < bars) return null;

    const peaks: number[] = new Array(bars).fill(0);
    const blockSize = Math.max(1, Math.floor(sampleCount / bars));
    let maxPeak = 0;

    for (let i = 0; i < bars; i++) {
      const start = i * blockSize;
      const end = i === bars - 1 ? sampleCount : Math.min(sampleCount, start + blockSize);
      let localMax = 0;
      for (let j = start; j < end; j++) {
        const amp = Math.abs(view.getFloat32(j * 4, true));
        if (amp > localMax) localMax = amp;
      }
      peaks[i] = localMax;
      if (localMax > maxPeak) maxPeak = localMax;
    }

    if (maxPeak <= 0.0001) return new Array(bars).fill(0.12);

    return peaks.map((p) => {
      const val = Math.pow(p / maxPeak, 0.72);
      return Number(Math.max(0.08, Math.min(1, val)).toFixed(3));
    });
  } catch {
    return null;
  } finally {
    safeDeleteFile(pcmFile);
  }
}

export async function localProbe(media: SelectedMedia): Promise<ProbeResponse> {
  const probe = await probePath(media.uri);
  const waveform = probe.hasAudio ? await extractLocalWaveform(media.uri, 72) : null;
  return { probe, waveform };
}

async function runLocalSeparateInternal(options: {
  media: SelectedMedia;
  outputFormat?: 'mp3' | 'wav';
  onProgress?: (p: ProcessingProgress) => void;
  cancelState: CancelState;
  fractionRange?: [number, number];
}): Promise<SeparateResponse> {
  const probe = await probePath(options.media.uri);
  if (!probe.hasAudio) {
    throw new Error('Tệp này không có kênh âm thanh để tách giọng.');
  }

  const ext = options.outputFormat === 'wav' ? 'wav' : 'mp3';
  const id = makeId();
  const vocalFilename = `separated_vocal_${id}.${ext}`;
  const beatFilename = `separated_beat_${id}.${ext}`;
  const vocalFile = makeCacheFile(vocalFilename);
  const beatFile = makeCacheFile(beatFilename);
  safeDeleteFile(vocalFile);
  safeDeleteFile(beatFile);

  const codecArgs =
    ext === 'wav'
      ? ['-c:a', 'pcm_s16le', '-ar', '44100', '-ac', '2']
      : ['-c:a', 'libmp3lame', '-b:a', '256k', '-ar', '44100', '-ac', '2'];

  const { vocalFilter, beatFilterComplex, beatOutLabel } = buildDspSeparationFilters();
  const [fStart, fEnd] = options.fractionRange || [0, 1];
  const fMid = fStart + (fEnd - fStart) * 0.5;

  try {
    await runFFmpeg(
      ['-y', '-i', options.media.uri, '-vn', '-af', vocalFilter, ...codecArgs, vocalFile.uri],
      'tách giọng',
      {
        expectedDurationSec: probe.duration || 15,
        fractionRange: [fStart, fMid],
        stage: 'Đang tách giọng hát (Vocal)...',
        onProgress: options.onProgress,
        cancelState: options.cancelState,
      }
    );
    await runFFmpeg(
      [
        '-y',
        '-i',
        options.media.uri,
        '-vn',
        '-filter_complex',
        beatFilterComplex,
        '-map',
        `[${beatOutLabel}]`,
        ...codecArgs,
        beatFile.uri,
      ],
      'tách beat',
      {
        expectedDurationSec: probe.duration || 15,
        fractionRange: [fMid, fEnd],
        stage: 'Đang tách nhạc nền (Beat)...',
        onProgress: options.onProgress,
        cancelState: options.cancelState,
      }
    );
  } catch (err) {
    safeDeleteFile(vocalFile);
    safeDeleteFile(beatFile);
    throw err;
  }

  return {
    vocalUrl: vocalFile.uri,
    beatUrl: beatFile.uri,
    vocalFilename,
    beatFilename,
    engine: 'dsp-smart',
    duration: probe.duration,
    vocalSizeBytes: vocalFile.size || 0,
    beatSizeBytes: beatFile.size || 0,
    format: ext,
    mimeType: ext === 'wav' ? 'audio/wav' : 'audio/mpeg',
  };
}

export async function localSeparate(options: {
  media: SelectedMedia;
  outputFormat?: 'mp3' | 'wav';
  onProgress?: (p: ProcessingProgress) => void;
  onCancelReady?: (cancelFn: () => void) => void;
}): Promise<SeparateResponse> {
  const cancelState = createCancelController(options.onCancelReady);
  return await runLocalSeparateInternal({
    media: options.media,
    outputFormat: options.outputFormat,
    onProgress: options.onProgress,
    cancelState,
    fractionRange: [0, 1],
  });
}

export async function localPreview(options: {
  media: SelectedMedia;
  beat?: SelectedMedia | null;
  params: StudioParams;
  previewStart: number;
  previewDuration?: number;
  skipWaveform?: boolean;
  onProgress?: (p: ProcessingProgress) => void;
  onCancelReady?: (cancelFn: () => void) => void;
}): Promise<PreviewResponse> {
  const cancelState = createCancelController(options.onCancelReady);
  const probe = await probePath(options.media.uri);
  if (!probe.hasAudio) {
    throw new Error('Tệp này không có kênh âm thanh để xử lý.');
  }

  if (cancelState.cancelled) throw new ProcessingCancelledError();

  const waveform = options.skipWaveform
    ? null
    : await extractLocalWaveform(options.media.uri, 72);

  if (cancelState.cancelled) throw new ProcessingCancelledError();

  const params = normalizeParams(options.params);
  const totalDuration = probe.duration || 15;
  const start = Math.max(0, Math.min(Number(options.previewStart) || 0, Math.max(0, totalDuration - 1)));
  const duration = Math.max(
    1,
    Math.min(Number(options.previewDuration) || 15, Math.max(1, totalDuration - start))
  );

  const id = makeId();
  const beforeFile = makeCacheFile(`preview_before_${id}.mp3`);
  const afterFile = makeCacheFile(`preview_after_${id}.mp3`);
  safeDeleteFile(beforeFile);
  safeDeleteFile(afterFile);

  const tempFiles: ExpoFile[] = [];
  let effectiveVocalUri = options.media.uri;
  let effectiveBeatUri = options.beat?.uri || null;
  const needsIsolate = params.isolateVocal && !effectiveBeatUri;

  try {
    await runFFmpeg(
      [
        '-y',
        '-ss',
        start.toFixed(2),
        '-t',
        duration.toFixed(2),
        '-i',
        options.media.uri,
        '-vn',
        '-c:a',
        'libmp3lame',
        '-b:a',
        '192k',
        '-ar',
        '44100',
        '-ac',
        '2',
        beforeFile.uri,
      ],
      'nghe thử gốc',
      {
        expectedDurationSec: duration,
        fractionRange: [0, 0.15],
        stage: 'Đang cắt đoạn nghe thử gốc...',
        onProgress: options.onProgress,
        cancelState,
      }
    );

    if (needsIsolate) {
      const sep = await runLocalSeparateInternal({
        media: options.media,
        outputFormat: 'wav',
        onProgress: options.onProgress,
        cancelState,
        fractionRange: [0.15, 0.55],
      });
      const vFile = makeCacheFile(sep.vocalFilename);
      const bFile = makeCacheFile(sep.beatFilename);
      tempFiles.push(vFile, bFile);
      effectiveVocalUri = vFile.uri;
      effectiveBeatUri = bFile.uri;
    }

    const { filterComplex, outputLabel } = buildVocalFilterGraph(params, {
      hasBeat: Boolean(effectiveBeatUri),
      trimStart: start,
      trimDuration: duration,
    });

    const afterArgs = ['-y', '-i', effectiveVocalUri];
    if (effectiveBeatUri) {
      afterArgs.push('-i', effectiveBeatUri);
    }
    afterArgs.push(
      '-filter_complex',
      filterComplex,
      '-map',
      `[${outputLabel}]`,
      '-vn',
      '-c:a',
      'libmp3lame',
      '-b:a',
      '192k',
      '-ar',
      '44100',
      '-ac',
      '2',
      afterFile.uri
    );

    await runFFmpeg(afterArgs, 'xử lý nghe thử', {
      expectedDurationSec: duration,
      fractionRange: [needsIsolate ? 0.55 : 0.15, 1],
      stage: 'Đang áp dụng hiệu ứng Studio...',
      onProgress: options.onProgress,
      cancelState,
    });
  } catch (err) {
    safeDeleteFile(beforeFile);
    safeDeleteFile(afterFile);
    throw err;
  } finally {
    tempFiles.forEach(safeDeleteFile);
  }

  return {
    beforeUrl: beforeFile.uri,
    afterUrl: afterFile.uri,
    previewStart: Number(start.toFixed(2)),
    previewDuration: Number(duration.toFixed(2)),
    duration: probe.duration,
    probe,
    waveform,
  };
}

export async function localRender(options: {
  media: SelectedMedia;
  beat?: SelectedMedia | null;
  params: StudioParams;
  outputFormat: OutputFormat;
  quality?: ExportQuality;
  onProgress?: (p: ProcessingProgress) => void;
  onCancelReady?: (cancelFn: () => void) => void;
}): Promise<RenderResponse> {
  const cancelState = createCancelController(options.onCancelReady);
  const probe = await probePath(options.media.uri);
  if (!probe.hasAudio) {
    throw new Error('Tệp này không có kênh âm thanh để xuất.');
  }

  const quality: ExportQuality = options.quality || 'standard';
  const aacBitrate =
    quality === 'compact' ? '128k' : quality === 'standard' ? '192k' : quality === 'high' ? '256k' : '320k';
  const mp3Bitrate = aacBitrate;
  const wavCodec = quality === 'high' || quality === 'master' ? 'pcm_s24le' : 'pcm_s16le';
  const wavRate = quality === 'standard' || quality === 'master' ? '48000' : '44100';
  const videoBitrate =
    quality === 'compact' ? '2500k' : quality === 'standard' ? '5M' : quality === 'high' ? '8M' : '12M';
  const maxDim = Math.max(probe.width || 0, probe.height || 0);

  const params = normalizeParams(options.params);
  const canOutputVideo = probe.hasVideo && options.outputFormat === 'mp4';
  const finalFormat: OutputFormat = canOutputVideo
    ? 'mp4'
    : options.outputFormat === 'wav'
      ? 'wav'
      : 'mp3';

  const hasTrim =
    params.trimStart > 0 || (params.trimEnd > 0 && params.trimEnd < (probe.duration || Infinity));
  const trimStart = params.trimStart;
  const trimDuration = params.trimEnd > params.trimStart ? params.trimEnd - params.trimStart : 0;
  const expectedDuration =
    trimDuration > 0 ? trimDuration : Math.max(1, (probe.duration || 15) - trimStart);

  const mp4CopySafeCodecs = ['h264', 'hevc', 'mpeg4'];
  const isCopySafe = mp4CopySafeCodecs.includes((probe.videoCodec || '').toLowerCase());
  const canCopyVideo =
    canOutputVideo &&
    !hasTrim &&
    isCopySafe &&
    quality !== 'compact' &&
    (quality === 'master' || maxDim <= 1920);
  const needsScale =
    canOutputVideo &&
    !canCopyVideo &&
    ((quality === 'compact' && maxDim > 1280) ||
      ((quality === 'standard' || quality === 'high') && maxDim > 1920));
  const scaleBound = quality === 'compact' ? 1280 : 1920;

  const id = makeId();
  const filename = `vocal_studio_${params.presetId}_${id}.${finalFormat}`;
  const outFile = makeCacheFile(filename);
  safeDeleteFile(outFile);

  const tempFiles: ExpoFile[] = [];
  let effectiveVocalUri = options.media.uri;
  let effectiveBeatUri = options.beat?.uri || null;
  const needsIsolate = params.isolateVocal && !effectiveBeatUri;

  try {
    if (needsIsolate) {
      const sep = await runLocalSeparateInternal({
        media: options.media,
        outputFormat: 'wav',
        onProgress: options.onProgress,
        cancelState,
        fractionRange: [0, 0.35],
      });
      const vFile = makeCacheFile(sep.vocalFilename);
      const bFile = makeCacheFile(sep.beatFilename);
      tempFiles.push(vFile, bFile);
      effectiveVocalUri = vFile.uri;
      effectiveBeatUri = bFile.uri;
    }

    const mainStart = needsIsolate ? 0.35 : 0;

    if (canOutputVideo) {
      const separateAudioInput = effectiveVocalUri !== options.media.uri;
      let audioOnlySource: ExpoFile | null = null;
      let videoStart = mainStart;

      if (separateAudioInput) {
        audioOnlySource = makeCacheFile(`mixed_${id}.wav`);
        tempFiles.push(audioOnlySource);

        const audioFilter = buildVocalFilterGraph(params, {
          hasBeat: Boolean(effectiveBeatUri),
          trimStart: hasTrim ? trimStart : 0,
          trimDuration: hasTrim && trimDuration > 0 ? trimDuration : 0,
        });
        const mixArgs = ['-y', '-i', effectiveVocalUri];
        if (effectiveBeatUri) mixArgs.push('-i', effectiveBeatUri);
        mixArgs.push(
          '-filter_complex',
          audioFilter.filterComplex,
          '-map',
          `[${audioFilter.outputLabel}]`,
          '-c:a',
          'pcm_s16le',
          '-ar',
          '44100',
          '-ac',
          '2',
          audioOnlySource.uri
        );
        await runFFmpeg(mixArgs, 'trộn âm thanh', {
          expectedDurationSec: expectedDuration,
          fractionRange: [mainStart, 0.58],
          stage: 'Đang xử lý giọng hát Studio...',
          onProgress: options.onProgress,
          cancelState,
        });
        videoStart = 0.58;
      }

      const buildVideoArgs = (encoder: string | null) => {
        const args = ['-y'];
        if (hasTrim) {
          args.push('-ss', trimStart.toFixed(2));
          if (trimDuration > 0) args.push('-t', trimDuration.toFixed(2));
        }
        args.push('-i', options.media.uri);

        if (audioOnlySource) {
          args.push('-i', audioOnlySource.uri, '-map', '0:v:0', '-map', '1:a:0');
        } else {
          if (effectiveBeatUri) args.push('-i', effectiveBeatUri);
          const vf = buildVocalFilterGraph(params, {
            hasBeat: Boolean(effectiveBeatUri),
            skipInputTrimForVocal: hasTrim,
            trimStart: hasTrim ? trimStart : 0,
            trimDuration: hasTrim && trimDuration > 0 ? trimDuration : 0,
          });
          args.push('-filter_complex', vf.filterComplex, '-map', '0:v:0', '-map', `[${vf.outputLabel}]`);
        }

        if (!encoder) {
          args.push('-c:v', 'copy');
        } else {
          if (needsScale) {
            args.push(
              '-vf',
              `scale=w='if(gt(iw,ih),min(${scaleBound},iw),-2)':h='if(gt(iw,ih),-2,min(${scaleBound},ih))'`
            );
          }
          if (encoder === 'h264_mediacodec') {
            args.push('-c:v', 'h264_mediacodec', '-pix_fmt', 'nv12', '-b:v', videoBitrate);
          } else if (encoder === 'libopenh264') {
            args.push('-c:v', 'libopenh264', '-pix_fmt', 'yuv420p', '-b:v', videoBitrate);
          } else {
            args.push('-c:v', encoder, '-pix_fmt', 'yuv420p', '-q:v', quality === 'compact' ? '7' : '4');
          }
        }

        args.push(
          '-c:a',
          'aac',
          '-b:a',
          aacBitrate,
          '-ar',
          quality === 'master' ? '48000' : '44100',
          '-movflags',
          '+faststart',
          '-shortest',
          outFile.uri
        );
        return args;
      };

      const videoRunOpts: RunFFmpegOptions = {
        expectedDurationSec: expectedDuration,
        fractionRange: [videoStart, 1],
        stage: canCopyVideo ? 'Đang đóng gói video MP4...' : 'Đang mã hóa video MP4...',
        onProgress: options.onProgress,
        cancelState,
      };

      if (canCopyVideo) {
        await runFFmpeg(buildVideoArgs(null), 'xuất video', videoRunOpts);
      } else {
        const chosen = (await pickEncoder(['h264_mediacodec', 'libopenh264', 'mpeg4'])) || 'mpeg4';
        try {
          await runFFmpeg(buildVideoArgs(chosen), `xuất video (${chosen})`, videoRunOpts);
        } catch (err) {
          if (isCancelledError(err)) throw err;
          if (chosen === 'h264_mediacodec') {
            safeDeleteFile(outFile);
            const fallback = (await pickEncoder(['libopenh264', 'mpeg4'])) || 'mpeg4';
            await runFFmpeg(buildVideoArgs(fallback), `xuất video (${fallback})`, {
              ...videoRunOpts,
              stage: 'Đang xuất video (dự phòng)...',
            });
          } else {
            throw err;
          }
        }
      }
    } else {
      const { filterComplex, outputLabel } = buildVocalFilterGraph(params, {
        hasBeat: Boolean(effectiveBeatUri),
        trimStart: hasTrim ? trimStart : 0,
        trimDuration: hasTrim && trimDuration > 0 ? trimDuration : 0,
      });

      const args = ['-y', '-i', effectiveVocalUri];
      if (effectiveBeatUri) args.push('-i', effectiveBeatUri);
      args.push('-filter_complex', filterComplex, '-map', `[${outputLabel}]`, '-vn');
      if (finalFormat === 'wav') {
        args.push('-c:a', wavCodec, '-ar', wavRate, '-ac', '2', outFile.uri);
      } else {
        args.push('-c:a', 'libmp3lame', '-b:a', mp3Bitrate, '-ar', '44100', '-ac', '2', outFile.uri);
      }
      await runFFmpeg(args, 'xuất âm thanh', {
        expectedDurationSec: expectedDuration,
        fractionRange: [mainStart, 1],
        stage: `Đang xuất ${finalFormat.toUpperCase()} chuẩn Studio...`,
        onProgress: options.onProgress,
        cancelState,
      });
    }
  } catch (err) {
    safeDeleteFile(outFile);
    throw err;
  } finally {
    tempFiles.forEach(safeDeleteFile);
  }

  const outProbe = await probePath(outFile.uri);
  const mimeMap: Record<Exclude<OutputFormat, 'visualizer'>, string> = {
    mp4: 'video/mp4',
    mp3: 'audio/mpeg',
    wav: 'audio/wav',
  };

  return {
    downloadUrl: outFile.uri,
    filename,
    mimeType: mimeMap[finalFormat as Exclude<OutputFormat, 'visualizer'>] || 'audio/mpeg',
    sizeBytes: outFile.size || 0,
    duration: outProbe.duration || probe.duration,
    isVideo: outProbe.hasVideo,
    format: finalFormat,
  };
}

/**
 * Tạo Video Sóng Âm dọc 9:16 (720x1280 MP4) trực tiếp trên điện thoại bằng FFmpeg cục bộ.
 */
export async function localRenderVisualizer(options: {
  media: SelectedMedia;
  beat?: SelectedMedia | null;
  bgImage?: SelectedMedia | null;
  params: StudioParams;
  style?: VisualizerStyle;
  quality?: ExportQuality;
  onProgress?: (p: ProcessingProgress) => void;
  onCancelReady?: (cancelFn: () => void) => void;
}): Promise<RenderResponse> {
  const cancelState = createCancelController(options.onCancelReady);
  const probe = await probePath(options.media.uri);
  if (!probe.hasAudio) {
    throw new Error('Tệp này không có kênh âm thanh để tạo Video Sóng Âm.');
  }

  const quality: ExportQuality = options.quality || 'standard';
  const vizSpec =
    quality === 'compact'
      ? { width: 720, height: 1280, fps: 24, vBitrate: '2M', aBitrate: '128k', ar: '44100' }
      : quality === 'high'
        ? { width: 1080, height: 1920, fps: 30, vBitrate: '6M', aBitrate: '256k', ar: '44100' }
        : quality === 'master'
          ? { width: 1080, height: 1920, fps: 30, vBitrate: '10M', aBitrate: '320k', ar: '48000' }
          : { width: 720, height: 1280, fps: 25, vBitrate: '3500k', aBitrate: '192k', ar: '44100' };

  const params = normalizeParams(options.params);
  const hasTrim =
    params.trimStart > 0 || (params.trimEnd > 0 && params.trimEnd < (probe.duration || Infinity));
  const trimStart = params.trimStart;
  const trimDuration = params.trimEnd > params.trimStart ? params.trimEnd - params.trimStart : 0;
  const expectedDuration =
    trimDuration > 0 ? trimDuration : Math.max(1, (probe.duration || 15) - trimStart);

  const id = makeId();
  const tempWav = makeCacheFile(`viz_audio_${id}.wav`);
  const filename = `vocal_studio_viz_${params.presetId}_${id}.mp4`;
  const outFile = makeCacheFile(filename);
  safeDeleteFile(tempWav);
  safeDeleteFile(outFile);

  const tempFiles: ExpoFile[] = [tempWav];
  let effectiveVocalUri = options.media.uri;
  let effectiveBeatUri = options.beat?.uri || null;
  const needsIsolate = params.isolateVocal && !effectiveBeatUri;

  try {
    if (needsIsolate) {
      const sep = await runLocalSeparateInternal({
        media: options.media,
        outputFormat: 'wav',
        onProgress: options.onProgress,
        cancelState,
        fractionRange: [0, 0.22],
      });
      const vFile = makeCacheFile(sep.vocalFilename);
      const bFile = makeCacheFile(sep.beatFilename);
      tempFiles.push(vFile, bFile);
      effectiveVocalUri = vFile.uri;
      effectiveBeatUri = bFile.uri;
    }

    const audioFilter = buildVocalFilterGraph(params, {
      hasBeat: Boolean(effectiveBeatUri),
      trimStart: hasTrim ? trimStart : 0,
      trimDuration: hasTrim && trimDuration > 0 ? trimDuration : 0,
    });
    const audioArgs = ['-y', '-i', effectiveVocalUri];
    if (effectiveBeatUri) audioArgs.push('-i', effectiveBeatUri);
    audioArgs.push(
      '-filter_complex',
      audioFilter.filterComplex,
      '-map',
      `[${audioFilter.outputLabel}]`,
      '-vn',
      '-c:a',
      'pcm_s16le',
      '-ar',
      '44100',
      '-ac',
      '2',
      tempWav.uri
    );

    await runFFmpeg(audioArgs, 'xử lý âm thanh', {
      expectedDurationSec: expectedDuration,
      fractionRange: [needsIsolate ? 0.22 : 0, 0.35],
      stage: 'Đang tối ưu giọng hát Studio...',
      onProgress: options.onProgress,
      cancelState,
    });

    const hasBgImage = Boolean(options.bgImage?.uri);
    const viz = buildVisualizerFilterComplex({
      hasBgImage,
      style: options.style === 'bars' ? 'bars' : 'wave',
      width: vizSpec.width,
      height: vizSpec.height,
      fps: vizSpec.fps,
    });

    const buildVizArgs = (encoder: string) => {
      const args = ['-y'];
      if (hasBgImage && options.bgImage?.uri) {
        args.push('-loop', '1', '-framerate', String(vizSpec.fps), '-i', options.bgImage.uri);
      }
      args.push(
        '-i',
        tempWav.uri,
        '-filter_complex',
        viz.filterComplex,
        '-map',
        `[${viz.outputLabel}]`,
        '-map',
        viz.audioMap
      );
      if (encoder === 'h264_mediacodec') {
        args.push('-c:v', 'h264_mediacodec', '-pix_fmt', 'nv12', '-b:v', vizSpec.vBitrate);
      } else if (encoder === 'libopenh264') {
        args.push('-c:v', 'libopenh264', '-pix_fmt', 'yuv420p', '-b:v', vizSpec.vBitrate);
      } else {
        args.push('-c:v', encoder, '-pix_fmt', 'yuv420p', '-q:v', quality === 'compact' ? '7' : '4');
      }
      args.push(
        '-c:a',
        'aac',
        '-b:a',
        vizSpec.aBitrate,
        '-ar',
        vizSpec.ar,
        '-movflags',
        '+faststart',
        '-shortest',
        outFile.uri
      );
      return args;
    };

    const chosen = (await pickEncoder(['h264_mediacodec', 'libopenh264', 'mpeg4'])) || 'mpeg4';
    const vizOpts: RunFFmpegOptions = {
      expectedDurationSec: expectedDuration,
      fractionRange: [0.35, 1],
      stage: 'Đang dựng Video Sóng Âm 9:16...',
      onProgress: options.onProgress,
      cancelState,
    };

    try {
      await runFFmpeg(buildVizArgs(chosen), `tạo visualizer (${chosen})`, vizOpts);
    } catch (err) {
      if (isCancelledError(err)) throw err;
      if (chosen === 'h264_mediacodec') {
        safeDeleteFile(outFile);
        const fallback = (await pickEncoder(['libopenh264', 'mpeg4'])) || 'mpeg4';
        await runFFmpeg(buildVizArgs(fallback), `tạo visualizer (${fallback})`, {
          ...vizOpts,
          stage: 'Đang dựng Video Sóng Âm (dự phòng)...',
        });
      } else {
        throw err;
      }
    }
  } catch (err) {
    safeDeleteFile(outFile);
    throw err;
  } finally {
    tempFiles.forEach(safeDeleteFile);
  }

  const outProbe = await probePath(outFile.uri);
  return {
    downloadUrl: outFile.uri,
    filename,
    mimeType: 'video/mp4',
    sizeBytes: outFile.size || 0,
    duration: outProbe.duration || expectedDuration,
    isVideo: true,
    format: 'mp4',
  };
}

export interface PrepareRealtimeAudioResult {
  probe: ProbeInfo;
  vocalAudioUri: string;
  beatAudioUri: string | null;
}

/**
 * Tách nhanh toàn bộ audio gốc sang MP3 nhẹ (tùy chọn Pitch/Tone hoặc Tách giọng loa)
 * để nạp vào bộ xử lý Realtime Web Audio — KHÔNG giới hạn 15 giây!
 */
export async function localPrepareRealtimeAudio(options: {
  media: SelectedMedia;
  pitchSemitones?: number;
  isolateVocal?: boolean;
  onProgress?: (p: ProcessingProgress) => void;
  onCancelReady?: (cancelFn: () => void) => void;
}): Promise<PrepareRealtimeAudioResult> {
  const cancelState = createCancelController(options.onCancelReady);
  const probe = await probePath(options.media.uri);
  if (!probe.hasAudio) {
    throw new Error('Tệp này không có kênh âm thanh để chỉnh sửa.');
  }

  const dur = probe.duration || 60;
  // Tự động chọn bitrate hợp lý để giải mã nhanh & tiết kiệm RAM với video dài
  const sampleRate = dur <= 360 ? '44100' : dur <= 600 ? '32000' : '22050';
  const bitrate = dur <= 360 ? '128k' : dur <= 600 ? '96k' : '64k';

  const pitch = Number(options.pitchSemitones) || 0;
  const hasPitch = Math.abs(pitch) >= 0.05;
  const pitchFilter = hasPitch
    ? (() => {
        const ratio = Math.pow(2, pitch / 12);
        const invTempo = 1 / ratio;
        const targetRate = Math.round(44100 * ratio);
        return `asetrate=${targetRate},aresample=44100,atempo=${invTempo.toFixed(5)}`;
      })()
    : null;

  const id = makeId();
  const vocalFile = makeCacheFile(`rt_vocal_${id}.mp3`);
  safeDeleteFile(vocalFile);
  let beatFile: ExpoFile | null = null;
  const tempFiles: ExpoFile[] = [];

  try {
    if (options.isolateVocal) {
      const sep = await runLocalSeparateInternal({
        media: options.media,
        outputFormat: 'wav',
        onProgress: options.onProgress,
        cancelState,
        fractionRange: [0, 0.72],
      });
      const sepVocal = makeCacheFile(sep.vocalFilename);
      const sepBeat = makeCacheFile(sep.beatFilename);
      tempFiles.push(sepVocal, sepBeat);

      const vocalArgs = ['-y', '-i', sepVocal.uri, '-vn'];
      if (pitchFilter) vocalArgs.push('-af', pitchFilter);
      vocalArgs.push(
        '-c:a',
        'libmp3lame',
        '-b:a',
        bitrate,
        '-ar',
        sampleRate,
        '-ac',
        '2',
        vocalFile.uri
      );
      await runFFmpeg(vocalArgs, 'chuẩn bị vocal realtime', {
        expectedDurationSec: dur,
        fractionRange: [0.72, 0.88],
        stage: hasPitch ? 'Đang đổi tone & tối ưu vocal...' : 'Đang nạp vocal realtime...',
        onProgress: options.onProgress,
        cancelState,
      });

      beatFile = makeCacheFile(`rt_beat_${id}.mp3`);
      safeDeleteFile(beatFile);
      await runFFmpeg(
        [
          '-y',
          '-i',
          sepBeat.uri,
          '-vn',
          '-c:a',
          'libmp3lame',
          '-b:a',
          bitrate,
          '-ar',
          sampleRate,
          '-ac',
          '2',
          beatFile.uri,
        ],
        'chuẩn bị beat realtime',
        {
          expectedDurationSec: dur,
          fractionRange: [0.88, 1],
          stage: 'Đang nạp nhạc nền realtime...',
          onProgress: options.onProgress,
          cancelState,
        }
      );
    } else {
      const args = ['-y', '-i', options.media.uri, '-vn'];
      if (pitchFilter) args.push('-af', pitchFilter);
      args.push(
        '-c:a',
        'libmp3lame',
        '-b:a',
        bitrate,
        '-ar',
        sampleRate,
        '-ac',
        '2',
        vocalFile.uri
      );
      await runFFmpeg(args, 'chuẩn bị âm thanh realtime', {
        expectedDurationSec: dur,
        fractionRange: [0, 1],
        stage: hasPitch ? 'Đang đổi tone toàn bài...' : 'Đang tách âm thanh để nghe realtime...',
        onProgress: options.onProgress,
        cancelState,
      });
    }
  } catch (err) {
    safeDeleteFile(vocalFile);
    if (beatFile) safeDeleteFile(beatFile);
    throw err;
  } finally {
    tempFiles.forEach(safeDeleteFile);
  }

  return {
    probe,
    vocalAudioUri: vocalFile.uri,
    beatAudioUri: beatFile ? beatFile.uri : null,
  };
}

/**
 * Chuyển mọi định dạng file Beat (.flac, .ogg, .wma, .amr...) sang MP3 chuẩn để Web Audio giải mã tức thì.
 */
export async function localPrepareBeatAudio(beat: SelectedMedia): Promise<string> {
  const probe = await probePath(beat.uri);
  if (!probe.hasAudio) {
    throw new Error('File Beat không có kênh âm thanh hợp lệ.');
  }
  const dur = probe.duration || 60;
  const sampleRate = dur <= 360 ? '44100' : '32000';
  const bitrate = dur <= 360 ? '128k' : '96k';
  const beatFile = makeCacheFile(`rt_beat_${makeId()}.mp3`);
  safeDeleteFile(beatFile);
  await runFFmpeg(
    ['-y', '-i', beat.uri, '-vn', '-c:a', 'libmp3lame', '-b:a', bitrate, '-ar', sampleRate, '-ac', '2', beatFile.uri],
    'nạp beat karaoke'
  );
  return beatFile.uri;
}
