import { StudioParams, VideoEditParams, VisualizerStyle } from '../types/studio';
import {
  DEFAULT_VIDEO_PARAMS,
  getVideoFilterPreset,
  normalizeVideoParams,
} from '../constants/videoEdit';
import { escapeFFmpegFilterPath } from './assGenerator';

/**
 * Chuỗi lọc FFmpeg DSP chạy 100% cục bộ trên điện thoại (LGPLv3 built-in filters —
 * tương thích đầy đủ với munim-ffmpeg FFmpeg 9.0.2, không phụ thuộc libx264, eq, boxblur hay librubberband).
 */
export const DEFAULT_LOCAL_PARAMS: StudioParams = {
  presetId: 'ballad',
  denoise: 45,
  dereverb: 40,
  declip: true,
  isolateVocal: false,
  pitchSemitones: 0,
  warmth: 35,
  brightness: 15,
  deess: true,
  compression: 55,
  doubler: 24,
  reverb: 48,
  echo: 18,
  loudnorm: true,
  vocalGain: 100,
  beatGain: 80,
  syncMs: 0,
  trimStart: 0,
  trimEnd: 0,
  video: { ...DEFAULT_VIDEO_PARAMS },
};

function clamp(value: number, min: number, max: number, fallback: number): number {
  const num = Number(value);
  if (!Number.isFinite(num)) return fallback;
  return Math.max(min, Math.min(max, num));
}

function fmt(num: number): string {
  return Number(num).toFixed(2);
}

/**
 * Chia hệ số tốc độ thành chuỗi filter atempo hợp lệ (mỗi tầng trong [0.5, 2.0]).
 */
export function buildAtempoChain(factor: number): string[] {
  const stages: string[] = [];
  let f = Number(factor);
  if (!Number.isFinite(f) || f <= 0) return stages;

  while (f > 2.0) {
    stages.push('atempo=2.0');
    f /= 2.0;
  }
  while (f < 0.5) {
    stages.push('atempo=0.5');
    f /= 0.5;
  }
  if (Math.abs(f - 1) >= 0.001) {
    stages.push(`atempo=${f.toFixed(5)}`);
  }
  return stages;
}

export function normalizeParams(raw: Partial<StudioParams> = {}): StudioParams {
  const trimStart = Math.max(0, clamp(raw.trimStart ?? 0, 0, 7200, 0));
  const rawTrimEnd = clamp(raw.trimEnd ?? 0, 0, 7200, 0);
  const trimEnd = rawTrimEnd > trimStart ? rawTrimEnd : 0;

  return {
    presetId: raw.presetId || DEFAULT_LOCAL_PARAMS.presetId,
    denoise: clamp(raw.denoise ?? DEFAULT_LOCAL_PARAMS.denoise, 0, 100, DEFAULT_LOCAL_PARAMS.denoise),
    dereverb: clamp(raw.dereverb ?? DEFAULT_LOCAL_PARAMS.dereverb, 0, 100, DEFAULT_LOCAL_PARAMS.dereverb),
    declip: typeof raw.declip === 'boolean' ? raw.declip : DEFAULT_LOCAL_PARAMS.declip,
    isolateVocal: typeof raw.isolateVocal === 'boolean' ? raw.isolateVocal : false,
    pitchSemitones: clamp(raw.pitchSemitones ?? 0, -6, 6, 0),
    warmth: clamp(raw.warmth ?? DEFAULT_LOCAL_PARAMS.warmth, -100, 100, DEFAULT_LOCAL_PARAMS.warmth),
    brightness: clamp(raw.brightness ?? DEFAULT_LOCAL_PARAMS.brightness, -100, 100, DEFAULT_LOCAL_PARAMS.brightness),
    deess: typeof raw.deess === 'boolean' ? raw.deess : DEFAULT_LOCAL_PARAMS.deess,
    compression: clamp(raw.compression ?? DEFAULT_LOCAL_PARAMS.compression, 0, 100, DEFAULT_LOCAL_PARAMS.compression),
    doubler: clamp(raw.doubler ?? DEFAULT_LOCAL_PARAMS.doubler, 0, 100, DEFAULT_LOCAL_PARAMS.doubler),
    reverb: clamp(raw.reverb ?? DEFAULT_LOCAL_PARAMS.reverb, 0, 100, DEFAULT_LOCAL_PARAMS.reverb),
    echo: clamp(raw.echo ?? DEFAULT_LOCAL_PARAMS.echo, 0, 100, DEFAULT_LOCAL_PARAMS.echo),
    loudnorm: typeof raw.loudnorm === 'boolean' ? raw.loudnorm : DEFAULT_LOCAL_PARAMS.loudnorm,
    vocalGain: clamp(raw.vocalGain ?? 100, 0, 200, 100),
    beatGain: clamp(raw.beatGain ?? 80, 0, 200, 80),
    syncMs: Math.round(clamp(raw.syncMs ?? 0, -2000, 2000, 0)),
    trimStart,
    trimEnd,
    video: normalizeVideoParams(raw.video),
  };
}

export function buildDspSeparationFilters() {
  const vocalFilter = [
    'aresample=44100',
    'aformat=sample_fmts=fltp:channel_layouts=stereo',
    'pan=stereo|c0=0.5*c0+0.5*c1|c1=0.5*c0+0.5*c1',
    'highpass=f=110',
    'lowpass=f=11500',
    'equalizer=f=2600:t=q:w=1.2:g=2.5',
    'afftdn=nr=10:nf=-26:tn=1',
    'agate=threshold=0.01259:ratio=2.0:attack=8:release=140:range=0.35',
    'alimiter=limit=0.95',
  ].join(',');

  const beatFilterComplex = [
    '[0:a]aresample=44100,aformat=sample_fmts=fltp:channel_layouts=stereo,asplit=2[b_full][b_low_in]',
    '[b_full]pan=stereo|c0=c0-c1|c1=c1-c0,highpass=f=150[b_side]',
    '[b_low_in]lowpass=f=160,volume=0.85[b_low]',
    '[b_side][b_low]amix=inputs=2:duration=first:dropout_transition=0:normalize=0,alimiter=limit=0.95[b_out]',
  ].join(';');

  return {
    vocalFilter,
    beatFilterComplex,
    beatOutLabel: 'b_out',
  };
}

export interface FilterGraphOptions {
  hasBeat?: boolean;
  trimStart?: number;
  trimDuration?: number;
  skipInputTrimForVocal?: boolean;
}

export function buildVocalFilterGraph(
  rawParams: Partial<StudioParams>,
  options: FilterGraphOptions = {}
) {
  const params = normalizeParams(rawParams);
  const {
    hasBeat = false,
    trimStart = 0,
    trimDuration = 0,
    skipInputTrimForVocal = false,
  } = options;

  const speed = params.video.speed;
  const hasSpeed = Math.abs(speed - 1) >= 0.01;
  const preservePitch = params.video.preservePitch;
  const pitchSemitones = params.pitchSemitones;
  const pitchRatio = Math.pow(2, pitchSemitones / 12);

  const filters: string[] = [];
  const preFilters: string[] = [
    'aresample=44100',
    'aformat=sample_fmts=fltp:channel_layouts=stereo',
  ];

  if (!skipInputTrimForVocal) {
    if (trimStart > 0 && trimDuration > 0) {
      preFilters.push(`atrim=start=${fmt(trimStart)}:duration=${fmt(trimDuration)}`);
      preFilters.push('asetpts=PTS-STARTPTS');
    } else if (trimStart > 0) {
      preFilters.push(`atrim=start=${fmt(trimStart)}`);
      preFilters.push('asetpts=PTS-STARTPTS');
    } else if (trimDuration > 0) {
      preFilters.push(`atrim=duration=${fmt(trimDuration)}`);
      preFilters.push('asetpts=PTS-STARTPTS');
    }
  }

  // 1. De-clip / De-click
  if (params.declip) {
    preFilters.push('adeclip=w=55:o=75:a=8:t=10:n=1000');
    preFilters.push('adeclick=w=55:o=75:a=2:t=2');
  }

  // 1.5. Pitch Shift + Speed bằng filter built-in (asetrate + aresample + atempo chain)
  if (preservePitch) {
    if (Math.abs(pitchSemitones) >= 0.05) {
      const targetRate = Math.round(44100 * pitchRatio);
      preFilters.push(`asetrate=${targetRate},aresample=44100`);
      const tempoStages = buildAtempoChain(speed / pitchRatio);
      if (tempoStages.length > 0) preFilters.push(...tempoStages);
    } else if (hasSpeed) {
      const tempoStages = buildAtempoChain(speed);
      if (tempoStages.length > 0) preFilters.push(...tempoStages);
    }
  } else {
    // Slowed+Reverb / Nightcore: tốc độ thay đổi kéo theo cao độ tự nhiên
    const rateRatio = speed * pitchRatio;
    if (Math.abs(rateRatio - 1) >= 0.002) {
      const targetRate = Math.round(44100 * rateRatio);
      preFilters.push(`asetrate=${targetRate},aresample=44100`);
    }
    if (Math.abs(pitchSemitones) >= 0.05) {
      const tempoStages = buildAtempoChain(1 / pitchRatio);
      if (tempoStages.length > 0) preFilters.push(...tempoStages);
    }
  }

  // 2. High-pass lọc ù nền
  const hpFreq = Math.round(75 + (params.denoise / 100) * 35);
  preFilters.push(`highpass=f=${hpFreq}`);

  // 3. Denoise sâu (afftdn + anlmdn nhẹ đồng nhất giữa Preview & Export)
  if (params.denoise > 0) {
    const nr = (params.denoise / 100) * 20;
    preFilters.push(`afftdn=nr=${fmt(nr)}:nf=-25:tn=1`);
    if (params.denoise >= 50) {
      const nlmStrength = Math.min(0.015, ((params.denoise - 40) / 60) * 0.012);
      preFilters.push(`anlmdn=s=${nlmStrength.toFixed(4)}:p=0.002:r=0.006:m=15`);
    }
  }

  // 4. Deep De-reverb mượt, an toàn cho giọng hát nhỏ
  if (params.dereverb > 0) {
    const dr = params.dereverb / 100;
    const roomCut1 = -1.2 - dr * 3.8;
    const roomCut2 = -0.6 - dr * 2.9;
    preFilters.push(`equalizer=f=320:t=q:w=1.4:g=${fmt(roomCut1)}`);
    preFilters.push(`equalizer=f=620:t=q:w=1.6:g=${fmt(roomCut2)}`);

    const threshDb = Math.round(-54 + dr * 14);
    const gateLinear = Math.pow(10, threshDb / 20).toFixed(5);
    const gateRatio = fmt(1.3 + dr * 0.9);
    const gateRange = fmt(Math.max(0.35, 0.65 - dr * 0.3));
    preFilters.push(
      `agate=threshold=${gateLinear}:ratio=${gateRatio}:attack=8:release=180:range=${gateRange}`
    );
  } else {
    preFilters.push('equalizer=f=280:t=q:w=1.2:g=-2.2');
  }

  // 5. Warmth
  const warmthGain = (params.warmth / 100) * 6.5;
  if (Math.abs(warmthGain) > 0.1) {
    preFilters.push(`equalizer=f=160:t=q:w=1.0:g=${fmt(warmthGain)}`);
  }

  // 6. Brightness / Air
  const presenceGain = (params.brightness / 100) * 5.5;
  const airGain = (params.brightness / 100) * 4.5;
  if (Math.abs(presenceGain) > 0.1) {
    preFilters.push(`equalizer=f=3600:t=q:w=1.1:g=${fmt(presenceGain)}`);
  }
  if (Math.abs(airGain) > 0.1) {
    preFilters.push(`equalizer=f=10000:t=h:w=1.0:g=${fmt(airGain)}`);
  }

  // 7. De-esser
  if (params.deess) {
    preFilters.push('equalizer=f=6800:t=q:w=2.2:g=-3.5');
  }

  // 8. Compressor
  if (params.compression > 0) {
    const ratio = 1.5 + (params.compression / 100) * 4.5;
    const makeup = 1.0 + (params.compression / 100) * 4.5;
    preFilters.push(
      `acompressor=threshold=-20dB:ratio=${fmt(ratio)}:attack=10:release=140:makeup=${fmt(makeup)}dB`
    );
  }

  let currentLabel = 'v_pre';
  filters.push(`[0:a]${preFilters.join(',')}[${currentLabel}]`);

  // 8.5. Vocal Doubler / Stereo Widener (Haas micro-delay L 11ms / R 19ms, lọc dải 240Hz-6.5kHz)
  if (params.doubler > 0) {
    const dbl = params.doubler / 100;
    const wetGain = dbl * 0.34;
    const dryGain = 1 - wetGain * 0.2;
    filters.push(`[${currentLabel}]asplit=2[dbl_dry][dbl_in]`);
    filters.push(
      `[dbl_in]highpass=f=240,lowpass=f=6500,adelay=11|19,volume=${fmt(wetGain)}[dbl_wet]`
    );
    filters.push(`[dbl_dry]volume=${fmt(dryGain)}[dbl_dry_g]`);
    filters.push(
      `[dbl_dry_g][dbl_wet]amix=inputs=2:duration=first:dropout_transition=0:normalize=0[v_dbl]`
    );
    currentLabel = 'v_dbl';
  }

  // 9. Studio Reverb (pre-delay 24ms chống méo pha)
  if (params.reverb > 0) {
    const wetMix = (params.reverb / 100) * 0.4;
    const dryMix = 1 - wetMix * 0.25;
    const revScale = params.reverb / 100;
    const d1 = Math.min(0.45, 0.22 + revScale * 0.2);
    const d2 = Math.min(0.38, 0.16 + revScale * 0.18);
    const d3 = Math.min(0.32, 0.11 + revScale * 0.16);
    const d4 = Math.min(0.25, 0.07 + revScale * 0.14);

    filters.push(`[${currentLabel}]asplit=2[v_dry][v_wet_in]`);
    filters.push(
      `[v_wet_in]highpass=f=260,adelay=24|24,aecho=0.8:0.88:41|79|127|191:${fmt(d1)}|${fmt(d2)}|${fmt(d3)}|${fmt(d4)},lowpass=f=5000,volume=${fmt(wetMix)}[v_wet]`
    );
    filters.push(`[v_dry]volume=${fmt(dryMix)}[v_dry_g]`);
    filters.push(
      `[v_dry_g][v_wet]amix=inputs=2:duration=first:dropout_transition=0:normalize=0[v_rev]`
    );
    currentLabel = 'v_rev';
  }

  // 10. Echo / Delay (pre-delay 260ms)
  if (params.echo > 0) {
    const echoWet = (params.echo / 100) * 0.36;
    const fb1 = Math.min(0.55, 0.24 + (params.echo / 100) * 0.26);
    const fb2 = Math.min(0.35, 0.12 + (params.echo / 100) * 0.16);
    filters.push(`[${currentLabel}]asplit=2[e_dry][e_in]`);
    filters.push(
      `[e_in]highpass=f=300,adelay=260|260,aecho=0.8:0.7:260|520:${fmt(fb1)}|${fmt(fb2)},lowpass=f=4200,volume=${fmt(echoWet)}[e_wet]`
    );
    filters.push(
      `[e_dry][e_wet]amix=inputs=2:duration=first:dropout_transition=0:normalize=0[v_echo]`
    );
    currentLabel = 'v_echo';
  }

  // 11. Hòa giọng với Beat
  if (hasBeat) {
    const vocalVol = Math.max(0, params.vocalGain / 100);
    const beatVol = Math.max(0, params.beatGain / 100);

    const vocalPost: string[] = [];
    const beatPost: string[] = ['aresample=44100', 'aformat=sample_fmts=fltp:channel_layouts=stereo'];

    if (trimStart > 0 && trimDuration > 0) {
      beatPost.push(`atrim=start=${fmt(trimStart)}:duration=${fmt(trimDuration)}`);
      beatPost.push('asetpts=PTS-STARTPTS');
    } else if (trimStart > 0) {
      beatPost.push(`atrim=start=${fmt(trimStart)}`);
      beatPost.push('asetpts=PTS-STARTPTS');
    } else if (trimDuration > 0) {
      beatPost.push(`atrim=duration=${fmt(trimDuration)}`);
      beatPost.push('asetpts=PTS-STARTPTS');
    }

    if (hasSpeed) {
      if (preservePitch) {
        const beatTempo = buildAtempoChain(speed);
        if (beatTempo.length > 0) beatPost.push(...beatTempo);
      } else {
        beatPost.push(`asetrate=${Math.round(44100 * speed)},aresample=44100`);
      }
    }

    const scaledSyncMs = Math.round(params.syncMs / speed);
    if (scaledSyncMs > 0) {
      vocalPost.push(`adelay=${scaledSyncMs}|${scaledSyncMs}`);
    } else if (scaledSyncMs < 0) {
      const absMs = Math.abs(scaledSyncMs);
      beatPost.push(`adelay=${absMs}|${absMs}`);
    }

    beatPost.push('equalizer=f=2400:t=q:w=1.0:g=-2.5');
    beatPost.push(`volume=${fmt(beatVol)}`);
    vocalPost.push(`volume=${fmt(vocalVol)}`);

    filters.push(`[${currentLabel}]${vocalPost.join(',')}[v_mix_in]`);
    filters.push(`[1:a]${beatPost.join(',')}[b_mix_in]`);
    filters.push(
      `[v_mix_in][b_mix_in]amix=inputs=2:duration=first:dropout_transition=2:normalize=0[mixed]`
    );
    currentLabel = 'mixed';
  }

  // 12. Master Limiter + -14 LUFS + vocalGain sau loudnorm ở chế độ 1 file
  const masterChain: string[] = ['alimiter=limit=0.95:attack=5:release=50'];

  if (params.loudnorm) {
    masterChain.push('loudnorm=I=-14:TP=-1.5:LRA=11');
  }

  if (!hasBeat) {
    const vocalVol = Math.max(0.05, params.vocalGain / 100);
    if (Math.abs(vocalVol - 1) > 0.01) {
      masterChain.push(`volume=${fmt(vocalVol)}`);
      masterChain.push('alimiter=limit=0.98:attack=5:release=50');
    }
  }

  filters.push(`[${currentLabel}]${masterChain.join(',')}[outa]`);

  return {
    filterComplex: filters.join(';'),
    outputLabel: 'outa',
    params,
  };
}

export interface VideoFilterGraphOptions {
  inputLabel?: string;
  outputLabel?: string;
  targetWidth?: number | null;
  targetHeight?: number | null;
  maxScaleBound?: number | null;
  sourceFps?: number;
  forFramePreview?: boolean;
  assFilePath?: string | null;
}

export interface VideoFilterGraphResult {
  filterGraph: string | null;
  outputLabel: string;
  hasEdits: boolean;
}

/**
 * Xây dựng filter graph hình ảnh 100% LGPLv3 (KHÔNG dùng eq, boxblur, colormatrix).
 * Nhãn video dùng prefix vid_* tách biệt hoàn toàn với nhãn âm thanh để ghép chung trong 1 -filter_complex.
 */
export function buildVideoFilterGraph(
  rawVideo?: Partial<VideoEditParams> | null,
  options: VideoFilterGraphOptions = {}
): VideoFilterGraphResult {
  const v = normalizeVideoParams(rawVideo);
  const inputLabel = options.inputLabel || '0:v:0';
  const outputLabel = options.outputLabel || 'vid_out';
  const speed = options.forFramePreview ? 1 : v.speed;
  const hasSpeed = Math.abs(speed - 1) >= 0.01;
  const targetFps = Math.max(24, Math.min(60, Math.round(options.sourceFps || 30)));
  const hasAss = Boolean(options.assFilePath);

  const colorFilters: string[] = [];
  const preset = getVideoFilterPreset(v.filterPreset);

  const effBright = clamp(v.brightness + preset.brightness, -80, 80, 0);
  const effContrast = clamp(v.contrast + preset.contrast, -80, 80, 0);
  const effSat = clamp(v.saturation + preset.saturation, -100, 120, 0);
  const effTemp = clamp(v.temperature + preset.temperature, -80, 80, 0);
  const effVig = clamp(v.vignette + preset.vignette, 0, 100, 0);
  const fadeLift = clamp(preset.fadeLift || 0, 0, 60, 0);

  // Độ sáng + tương phản + nâng nền mờ (Fade) bằng lutyuv (LGPL built-in)
  if (Math.abs(effBright) >= 1 || Math.abs(effContrast) >= 1 || fadeLift > 0) {
    const c = clamp(1 + effContrast / 100, 0.45, 1.8, 1).toFixed(3);
    const b = ((effBright / 50) * 45).toFixed(2);
    const lift = fadeLift.toFixed(1);
    const liftScale = (1 - fadeLift / 255).toFixed(4);
    colorFilters.push(
      `lutyuv=y='clip(((val-128)*${c}+128+${b})*${liftScale}+${lift},0,255)'`
    );
  }

  // Bão hòa màu & đen trắng bằng hue (LGPL built-in)
  if (preset.grayscale) {
    colorFilters.push('hue=s=0');
  } else if (Math.abs(effSat) >= 1) {
    const sat = clamp(1 + effSat / 100, 0, 2.5, 1).toFixed(3);
    colorFilters.push(`hue=s=${sat}`);
  }

  // Tông cổ điển Sepia bằng colorchannelmixer (LGPL built-in)
  if (preset.sepia) {
    colorFilters.push(
      'colorchannelmixer=rr=0.92:rg=0.10:rb=0.04:gr=0.05:gg=0.90:gb=0.04:br=0.03:bg=0.08:bb=0.78'
    );
  }

  // Nhiệt độ màu & sắc thái Điện ảnh (Teal & Orange) bằng colorbalance (LGPL built-in)
  let rs = 0;
  let gs = 0;
  let bs = 0;
  let rm = 0;
  let gm = 0;
  let bm = 0;
  let rh = 0;
  let gh = 0;
  let bh = 0;

  if (Math.abs(effTemp) >= 1) {
    const t = effTemp / 50; // -1.6 .. +1.6
    rm += t * 0.14;
    bm -= t * 0.14;
    rh += t * 0.08;
    bh -= t * 0.08;
  }

  if (preset.cinemaGrade) {
    // Shadows teal, highlights warm orange
    rs -= 0.12;
    gs += 0.03;
    bs += 0.14;
    rh += 0.14;
    gh += 0.04;
    bh -= 0.10;
  }

  const cBal = (x: number) => clamp(x, -0.8, 0.8, 0);
  rs = cBal(rs);
  gs = cBal(gs);
  bs = cBal(bs);
  rm = cBal(rm);
  gm = cBal(gm);
  bm = cBal(bm);
  rh = cBal(rh);
  gh = cBal(gh);
  bh = cBal(bh);

  if (
    Math.abs(rs) >= 0.01 ||
    Math.abs(gs) >= 0.01 ||
    Math.abs(bs) >= 0.01 ||
    Math.abs(rm) >= 0.01 ||
    Math.abs(gm) >= 0.01 ||
    Math.abs(bm) >= 0.01 ||
    Math.abs(rh) >= 0.01 ||
    Math.abs(gh) >= 0.01 ||
    Math.abs(bh) >= 0.01
  ) {
    colorFilters.push(
      `colorbalance=rs=${rs.toFixed(3)}:gs=${gs.toFixed(3)}:bs=${bs.toFixed(3)}:rm=${rm.toFixed(3)}:gm=${gm.toFixed(3)}:bm=${bm.toFixed(3)}:rh=${rh.toFixed(3)}:gh=${gh.toFixed(3)}:bh=${bh.toFixed(3)}`
    );
  }

  // Độ nét bằng unsharp (LGPL built-in)
  if (v.sharpen > 0) {
    const la = ((v.sharpen / 100) * 1.3).toFixed(2);
    colorFilters.push(`unsharp=5:5:${la}:5:5:0.0`);
  }

  // Viền tối bằng vignette (LGPL built-in)
  if (effVig > 0) {
    const angle = (0.25 + (effVig / 100) * 0.65).toFixed(3);
    colorFilters.push(`vignette=angle=${angle}:mode=forward`);
  }

  const hasTargetDims = Boolean(options.targetWidth && options.targetHeight);
  const hasMaxBound = Boolean(!hasTargetDims && options.maxScaleBound);
  const hasFraming = hasTargetDims || hasMaxBound;

  if (!hasSpeed && !hasFraming && colorFilters.length === 0 && !hasAss) {
    return {
      filterGraph: null,
      outputLabel: inputLabel,
      hasEdits: false,
    };
  }

  const chains: string[] = [];
  let cur = inputLabel;

  // Tối ưu hiệu năng: tăng tốc (>1x) bỏ frame thừa trước khi scale/lọc màu
  if (hasSpeed && speed > 1) {
    chains.push(`[${cur}]setpts=PTS/${speed.toFixed(4)},fps=${targetFps}[vid_spd_pre]`);
    cur = 'vid_spd_pre';
  }

  if (hasTargetDims && options.targetWidth && options.targetHeight) {
    const W = Math.max(2, Math.floor(options.targetWidth / 2) * 2);
    const H = Math.max(2, Math.floor(options.targetHeight / 2) * 2);

    if (v.fitMode === 'blur') {
      const BW = Math.max(64, Math.floor(W / 8) * 2);
      const BH = Math.max(64, Math.floor(H / 8) * 2);
      chains.push(`[${cur}]split=2[vid_bg_src][vid_fg_src]`);
      chains.push(
        `[vid_bg_src]scale=${BW}:${BH}:force_original_aspect_ratio=increase,crop=${BW}:${BH},avgblur=sizeX=8:sizeY=8,colorchannelmixer=rr=0.58:gg=0.58:bb=0.60,scale=${W}:${H}:flags=bilinear,setsar=1[vid_bg]`
      );
      chains.push(
        `[vid_fg_src]scale=${W}:${H}:force_original_aspect_ratio=decrease,setsar=1[vid_fg]`
      );
      chains.push(`[vid_bg][vid_fg]overlay=(W-w)/2:(H-h)/2[vid_framed]`);
      cur = 'vid_framed';
    } else if (v.fitMode === 'pad') {
      chains.push(
        `[${cur}]scale=${W}:${H}:force_original_aspect_ratio=decrease,pad=${W}:${H}:(ow-iw)/2:(oh-ih)/2:color=black,setsar=1[vid_framed]`
      );
      cur = 'vid_framed';
    } else {
      chains.push(
        `[${cur}]scale=${W}:${H}:force_original_aspect_ratio=increase,crop=${W}:${H},setsar=1[vid_framed]`
      );
      cur = 'vid_framed';
    }
  } else if (hasMaxBound && options.maxScaleBound) {
    const bound = Math.max(64, Math.floor(options.maxScaleBound / 2) * 2);
    chains.push(
      `[${cur}]scale=w='if(gt(iw,ih),trunc(min(${bound},iw)/2)*2,-2)':h='if(gt(iw,ih),-2,trunc(min(${bound},ih)/2)*2)',setsar=1[vid_framed]`
    );
    cur = 'vid_framed';
  }

  const tailFilters: string[] = [...colorFilters];
  // Tối ưu hiệu năng: giảm tốc (<1x) lọc màu xong mới nhân frame
  if (hasSpeed && speed < 1) {
    tailFilters.push(`setpts=PTS/${speed.toFixed(4)}`, `fps=${targetFps}`);
  }
  // Chữ (libass) LUÔN chạy cuối cùng để sắc nét đúng độ phân giải & không bị ảnh hưởng bởi bộ lọc màu / tốc độ
  if (options.assFilePath) {
    tailFilters.push(`ass=filename='${escapeFFmpegFilterPath(options.assFilePath)}'`);
  }

  if (tailFilters.length > 0) {
    chains.push(`[${cur}]${tailFilters.join(',')}[${outputLabel}]`);
  } else {
    chains.push(`[${cur}]null[${outputLabel}]`);
  }

  return {
    filterGraph: chains.join(';'),
    outputLabel,
    hasEdits: true,
  };
}

/**
 * Xây dựng filter_complex tạo Video Sóng Âm đa tỉ lệ bằng 100% filter LGPLv3 built-in.
 */
export function buildVisualizerFilterComplex(options: {
  hasBgImage: boolean;
  style?: VisualizerStyle;
  width?: number;
  height?: number;
  fps?: number;
  assFilePath?: string | null;
}) {
  const {
    hasBgImage,
    style = 'wave',
    width = 720,
    height = 1280,
    fps = 25,
    assFilePath = null,
  } = options;
  const heightRatio = height > width ? 0.22 : height === width ? 0.26 : 0.32;
  const waveW = Math.floor((width * 0.91) / 2) * 2;
  const waveH = Math.floor((height * heightRatio) / 2) * 2;
  const audioIdx = hasBgImage ? '1:a' : '0:a';
  const waveFilter =
    style === 'bars'
      ? `[${audioIdx}]showfreqs=s=${waveW}x${waveH}:mode=bar:ascale=sqrt:fscale=log:colors=0x0A84FF|0x5AC8FA:win_size=2048[wave]`
      : `[${audioIdx}]showwaves=s=${waveW}x${waveH}:mode=cline:rate=${fps}:colors=0x0A84FF|0x5AC8FA:scale=sqrt[wave]`;
  const assChain = assFilePath
    ? `,ass=filename='${escapeFFmpegFilterPath(assFilePath)}'`
    : '';

  if (hasBgImage) {
    return {
      filterComplex: [
        `[0:v]scale=${width}:${height}:force_original_aspect_ratio=increase,crop=${width}:${height},setsar=1,colorchannelmixer=rr=0.55:gg=0.55:bb=0.58[bg]`,
        waveFilter,
        `[bg][wave]overlay=(W-w)/2:(H-h)/2:shortest=1${assChain}[vout]`,
      ].join(';'),
      outputLabel: 'vout',
      audioMap: '1:a:0',
    };
  }

  return {
    filterComplex: [
      `color=c=0x0B0E18:s=${width}x${height}:r=${fps}[bg]`,
      waveFilter,
      `[bg][wave]overlay=(W-w)/2:(H-h)/2:shortest=1${assChain}[vout]`,
    ].join(';'),
    outputLabel: 'vout',
    audioMap: '0:a:0',
  };
}
