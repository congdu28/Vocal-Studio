const PRESETS = [
  {
    id: 'ballad',
    name: 'Ballad Ấm Áp',
    description: 'Dày giọng, vang mượt, tình cảm cho nhạc nhẹ & ballad Việt.',
    icon: 'heart',
    color: '#A78BFA',
    params: {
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
    },
  },
  {
    id: 'bolero',
    name: 'Bolero Ngọt Ngào',
    description: 'Rõ chữ, ấm áp, echo nhè nhẹ chuẩn phong cách trữ tình.',
    icon: 'musical-notes',
    color: '#F472B6',
    params: {
      denoise: 50,
      dereverb: 45,
      declip: true,
      isolateVocal: false,
      pitchSemitones: 0,
      warmth: 40,
      brightness: 25,
      deess: true,
      compression: 50,
      doubler: 16,
      reverb: 42,
      echo: 45,
      loudnorm: true,
      vocalGain: 105,
      beatGain: 78,
      syncMs: 0,
    },
  },
  {
    id: 'acoustic',
    name: 'Acoustic Mộc',
    description: 'Trong trẻo, tự nhiên, giữ trọn chất giọng thật.',
    icon: 'cafe',
    color: '#34D399',
    params: {
      denoise: 35,
      dereverb: 30,
      declip: true,
      isolateVocal: false,
      pitchSemitones: 0,
      warmth: 18,
      brightness: 22,
      deess: true,
      compression: 38,
      doubler: 10,
      reverb: 28,
      echo: 8,
      loudnorm: true,
      vocalGain: 100,
      beatGain: 82,
      syncMs: 0,
    },
  },
  {
    id: 'pop',
    name: 'Pop / R&B Hiện Đại',
    description: 'Sáng giọng, nén chắc, nổi bật rõ ràng trên nền beat.',
    icon: 'flash',
    color: '#38BDF8',
    params: {
      denoise: 55,
      dereverb: 50,
      declip: true,
      isolateVocal: false,
      pitchSemitones: 0,
      warmth: 12,
      brightness: 45,
      deess: true,
      compression: 72,
      doubler: 36,
      reverb: 34,
      echo: 22,
      loudnorm: true,
      vocalGain: 108,
      beatGain: 76,
      syncMs: 0,
    },
  },
  {
    id: 'live',
    name: 'Sân Khấu Live',
    description: 'Không gian rộng lớn, vang dày đầy nội lực như hát live.',
    icon: 'mic',
    color: '#FB923C',
    params: {
      denoise: 40,
      dereverb: 20,
      declip: true,
      isolateVocal: false,
      pitchSemitones: 0,
      warmth: 25,
      brightness: 20,
      deess: true,
      compression: 60,
      doubler: 30,
      reverb: 68,
      echo: 32,
      loudnorm: true,
      vocalGain: 102,
      beatGain: 84,
      syncMs: 0,
    },
  },
];

const { escapeFFmpegFilterPath } = require('./assGenerator');

const DEFAULT_VIDEO_PARAMS = {
  aspectRatio: 'original',
  fitMode: 'crop',
  speed: 1,
  preservePitch: true,
  filterPreset: 'none',
  brightness: 0,
  contrast: 0,
  saturation: 0,
  temperature: 0,
  sharpen: 0,
  vignette: 0,
  textLayers: [],
};

const VALID_TEXT_STYLES = ['classic', 'pill', 'karaoke', 'cinema', 'neon'];
const HEX_COLOR_RE = /^#[0-9a-fA-F]{6}$/;

function safeHex(val, fallback) {
  return typeof val === 'string' && HEX_COLOR_RE.test(val.trim())
    ? val.trim().toUpperCase()
    : fallback;
}

function normalizeTextLayer(raw = {}, idx = 0) {
  const src = raw && typeof raw === 'object' ? raw : {};
  const stylePreset = VALID_TEXT_STYLES.includes(src.stylePreset)
    ? src.stylePreset
    : 'classic';
  const startSec = Math.max(0, Number(clamp(src.startSec, 0, 7200, 0).toFixed(2)));
  const rawEnd = Number(clamp(src.endSec, 0, 7200, 0).toFixed(2));
  const endSec = rawEnd > startSec ? rawEnd : 0;

  return {
    id:
      typeof src.id === 'string' && src.id.trim()
        ? src.id.trim().slice(0, 48)
        : `txt_${idx}`,
    text: typeof src.text === 'string' ? src.text.slice(0, 240) : '',
    x: Number(clamp(src.x, 0.08, 0.92, 0.5).toFixed(3)),
    y: Number(clamp(src.y, 0.08, 0.92, 0.78).toFixed(3)),
    fontSize: Math.round(clamp(src.fontSize, 24, 96, 48)),
    color: safeHex(src.color, '#FFFFFF'),
    bgColor: src.bgColor ? safeHex(src.bgColor, '#000000') : null,
    bgOpacity: Math.round(clamp(src.bgOpacity, 0, 100, 0)),
    outlineColor: safeHex(src.outlineColor, '#000000'),
    outlineWidth: Number(clamp(src.outlineWidth, 0, 6, 3).toFixed(1)),
    bold: normalizeBool(src.bold, true),
    italic: normalizeBool(src.italic, false),
    stylePreset,
    startSec,
    endSec,
    fade: normalizeBool(src.fade, true),
  };
}

function normalizeTextLayers(raw) {
  if (!Array.isArray(raw)) return [];
  return raw
    .slice(0, 12)
    .filter((item) => item && typeof item === 'object')
    .map((item, idx) => normalizeTextLayer(item, idx));
}

const VIDEO_FILTER_PRESETS = [
  { id: 'none', brightness: 0, contrast: 0, saturation: 0, temperature: 0, vignette: 0, fadeLift: 0 },
  { id: 'vivid', brightness: 4, contrast: 12, saturation: 32, temperature: 4, vignette: 0, fadeLift: 0 },
  { id: 'warm', brightness: 3, contrast: 6, saturation: 10, temperature: 26, vignette: 0, fadeLift: 0 },
  { id: 'cool', brightness: 2, contrast: 8, saturation: 5, temperature: -26, vignette: 0, fadeLift: 0 },
  { id: 'cinema', brightness: -2, contrast: 18, saturation: -8, temperature: 6, vignette: 28, fadeLift: 0, cinemaGrade: true },
  { id: 'vintage', brightness: 2, contrast: -6, saturation: -22, temperature: 18, vignette: 32, fadeLift: 16, sepia: true },
  { id: 'bw', brightness: 0, contrast: 16, saturation: -100, temperature: 0, vignette: 14, fadeLift: 0, grayscale: true },
  { id: 'fade', brightness: 5, contrast: -16, saturation: -18, temperature: 0, vignette: 10, fadeLift: 24 },
];

const VALID_RATIOS = ['original', '9:16', '16:9', '1:1', '4:5', '3:4'];
const VALID_FIT_MODES = ['crop', 'blur', 'pad'];
const VALID_FILTERS = VIDEO_FILTER_PRESETS.map((p) => p.id);

const DEFAULT_PARAMS = {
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

function clamp(value, min, max, fallback) {
  const num = Number(value);
  if (!Number.isFinite(num)) return fallback;
  return Math.max(min, Math.min(max, num));
}

function normalizeBool(value, fallback) {
  if (typeof value === 'boolean') return value;
  if (value === 'true' || value === 1 || value === '1') return true;
  if (value === 'false' || value === 0 || value === '0') return false;
  return fallback;
}

function normalizeVideoParams(raw = {}) {
  const src = raw && typeof raw === 'object' ? raw : {};
  const aspectRatio = VALID_RATIOS.includes(src.aspectRatio)
    ? src.aspectRatio
    : DEFAULT_VIDEO_PARAMS.aspectRatio;
  const fitMode = VALID_FIT_MODES.includes(src.fitMode)
    ? src.fitMode
    : DEFAULT_VIDEO_PARAMS.fitMode;
  const filterPreset = VALID_FILTERS.includes(src.filterPreset)
    ? src.filterPreset
    : DEFAULT_VIDEO_PARAMS.filterPreset;
  const speed = Number(clamp(src.speed, 0.5, 2.0, 1).toFixed(2));

  return {
    aspectRatio,
    fitMode,
    speed,
    preservePitch: normalizeBool(src.preservePitch, true),
    filterPreset,
    brightness: Math.round(clamp(src.brightness, -50, 50, 0)),
    contrast: Math.round(clamp(src.contrast, -50, 50, 0)),
    saturation: Math.round(clamp(src.saturation, -100, 100, 0)),
    temperature: Math.round(clamp(src.temperature, -50, 50, 0)),
    sharpen: Math.round(clamp(src.sharpen, 0, 100, 0)),
    vignette: Math.round(clamp(src.vignette, 0, 100, 0)),
    textLayers: normalizeTextLayers(src.textLayers),
  };
}

function hasActiveColorEdits(v = {}) {
  return (
    v.filterPreset !== 'none' ||
    Math.abs(v.brightness || 0) >= 1 ||
    Math.abs(v.contrast || 0) >= 1 ||
    Math.abs(v.saturation || 0) >= 1 ||
    Math.abs(v.temperature || 0) >= 1 ||
    (v.sharpen || 0) >= 1 ||
    (v.vignette || 0) >= 1
  );
}

function hasActiveTextLayers(v = {}) {
  return Array.isArray(v.textLayers) && v.textLayers.some((l) => typeof l.text === 'string' && l.text.trim().length > 0);
}

function hasActiveVideoEdits(v = {}) {
  return (
    v.aspectRatio !== 'original' ||
    Math.abs((v.speed ?? 1) - 1) >= 0.01 ||
    hasActiveColorEdits(v) ||
    hasActiveTextLayers(v)
  );
}

function resolveVideoOutputDimensions(
  aspectRatio = 'original',
  quality = 'standard',
  sourceW = 0,
  sourceH = 0,
  isVisualizer = false
) {
  if (!isVisualizer && aspectRatio === 'original') {
    return null;
  }

  const effectiveRatio = aspectRatio === 'original' ? '9:16' : aspectRatio;

  let base = 1080;
  if (isVisualizer) {
    base = quality === 'compact' || quality === 'standard' ? 720 : 1080;
  } else if (quality === 'compact') {
    base = 720;
  } else if (quality === 'master') {
    base = Math.max(sourceW || 0, sourceH || 0) >= 2160 ? 2160 : 1080;
  } else {
    base = 1080;
  }

  const even = (val) => Math.max(2, Math.round(val / 2) * 2);

  switch (effectiveRatio) {
    case '9:16':
      return { width: even(base), height: even((base * 16) / 9) };
    case '16:9':
      return { width: even((base * 16) / 9), height: even(base) };
    case '1:1':
      return { width: even(base), height: even(base) };
    case '4:5':
      return { width: even(base), height: even((base * 5) / 4) };
    case '3:4':
      return { width: even(base), height: even((base * 4) / 3) };
    default:
      return { width: even(base), height: even((base * 16) / 9) };
  }
}

function buildAtempoChain(factor) {
  const stages = [];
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

function normalizeParams(raw = {}) {
  let input = raw;
  if (typeof raw === 'string') {
    try {
      input = JSON.parse(raw);
    } catch {
      input = {};
    }
  }
  const preset = PRESETS.find((p) => p.id === input.presetId) || PRESETS[0];
  const base = { ...DEFAULT_PARAMS, ...preset.params, presetId: preset.id };

  const trimStart = Math.max(0, clamp(input.trimStart, 0, 7200, 0));
  const rawTrimEnd = clamp(input.trimEnd, 0, 7200, 0);
  const trimEnd = rawTrimEnd > trimStart ? rawTrimEnd : 0;

  return {
    presetId: preset.id,
    denoise: clamp(input.denoise, 0, 100, base.denoise),
    dereverb: clamp(input.dereverb, 0, 100, base.dereverb),
    declip: normalizeBool(input.declip, base.declip),
    isolateVocal: normalizeBool(input.isolateVocal, base.isolateVocal),
    pitchSemitones: clamp(input.pitchSemitones, -6, 6, base.pitchSemitones),
    warmth: clamp(input.warmth, -100, 100, base.warmth),
    brightness: clamp(input.brightness, -100, 100, base.brightness),
    deess: normalizeBool(input.deess, base.deess),
    compression: clamp(input.compression, 0, 100, base.compression),
    doubler: clamp(input.doubler, 0, 100, base.doubler),
    reverb: clamp(input.reverb, 0, 100, base.reverb),
    echo: clamp(input.echo, 0, 100, base.echo),
    loudnorm: normalizeBool(input.loudnorm, base.loudnorm),
    vocalGain: clamp(input.vocalGain, 0, 200, base.vocalGain),
    beatGain: clamp(input.beatGain, 0, 200, base.beatGain),
    syncMs: Math.round(clamp(input.syncMs, -2000, 2000, 0)),
    trimStart,
    trimEnd,
    video: normalizeVideoParams(input.video),
  };
}

function fmt(num) {
  return Number(num).toFixed(2);
}

/**
 * Xây dựng filter_complex tách giọng (vocal) & nhạc nền (beat) bằng DSP Stereo Mid/Side.
 * - Vocal: giữ tín hiệu trung tâm (L+R), lọc dải tần giọng hát (110Hz - 11.5kHz), khử ồn nhẹ & chặn đuôi nhạc phụ.
 * - Beat: triệt tiêu kênh giữa (L-R / R-L) nhưng giữ lại dải bass sâu (< 160Hz) để beat vẫn đầy đặn.
 */
function buildDspSeparationFilters() {
  const vocalFilter = [
    'aresample=44100',
    'aformat=sample_fmts=fltp:channel_layouts=stereo',
    'pan=stereo|c0=0.5*c0+0.5*c1|c1=0.5*c0+0.5*c1',
    'highpass=f=110',
    'lowpass=f=11500',
    'equalizer=f=2600:t=q:w=1.2:g=2.5',
    'afftdn=nr=10:nf=-26:tn=1',
    'agate=threshold=-38dB:ratio=2.0:attack=8:release=140:range=0.35',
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

/**
 * Xây dựng filter_complex cho FFmpeg.
 * Trả về { filterComplex, outputLabel, params }.
 */
function buildVocalFilterGraph(rawParams, options = {}) {
  const params = normalizeParams(rawParams);
  const {
    hasBeat = false,
    forPreview = false,
    trimStart = 0,
    trimDuration = 0,
    skipInputTrimForVocal = false,
  } = options;

  const filters = [];

  // 0. Đảm bảo stereo 44.1kHz đồng nhất
  const preFilters = ['aresample=44100', 'aformat=sample_fmts=fltp:channel_layouts=stereo'];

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

  // 1. De-clip / De-click: phục hồi tiếng vỡ / lép bép khi hát cao quá gần mic điện thoại
  if (params.declip) {
    preFilters.push('adeclip=w=55:o=75:a=8:t=10:n=1000');
    preFilters.push('adeclick=w=55:o=75:a=2:t=2');
  }

  const speed = params.video.speed;
  const hasSpeed = Math.abs(speed - 1) >= 0.01;
  const preservePitch = params.video.preservePitch;
  const pitchSemitones = params.pitchSemitones;
  const pitchRatio = Math.pow(2, pitchSemitones / 12);

  // 1.5. Pitch Shift + Speed (giữ formant bằng rubberband khi bật giữ cao độ)
  if (preservePitch) {
    if (Math.abs(pitchSemitones) >= 0.05) {
      preFilters.push(`rubberband=pitch=${pitchRatio.toFixed(6)}:formant=preserved`);
    }
    if (hasSpeed) {
      const tempoStages = buildAtempoChain(speed);
      if (tempoStages.length > 0) preFilters.push(...tempoStages);
    }
  } else {
    // Slowed+Reverb / Nightcore: tốc độ kéo theo cao độ tự nhiên
    const rateRatio = speed * pitchRatio;
    if (Math.abs(rateRatio - 1) >= 0.002) {
      preFilters.push(`asetrate=${Math.round(44100 * rateRatio)},aresample=44100`);
    }
    if (Math.abs(pitchSemitones) >= 0.05) {
      const tempoStages = buildAtempoChain(1 / pitchRatio);
      if (tempoStages.length > 0) preFilters.push(...tempoStages);
    }
  }

  // 2. High-pass lọc ù nền / tiếng va chạm mic
  const hpFreq = Math.round(75 + (params.denoise / 100) * 35);
  preFilters.push(`highpass=f=${hpFreq}`);

  // 3. Denoise sâu (afftdn + non-local means anlmdn đồng nhất giữa Preview & Export)
  if (params.denoise > 0) {
    const nr = (params.denoise / 100) * 20;
    preFilters.push(`afftdn=nr=${fmt(nr)}:nf=-25:tn=1`);
    if (params.denoise >= 50) {
      const nlmStrength = Math.min(0.015, ((params.denoise - 40) / 60) * 0.012);
      preFilters.push(`anlmdn=s=${nlmStrength.toFixed(4)}:p=0.002:r=0.006:m=15`);
    }
  }

  // 4. Khử vang phòng sâu (Deep De-reverb) — mượt, không cắt cụt giọng nhỏ & không nhảy ngưỡng
  if (params.dereverb > 0) {
    const dr = params.dereverb / 100;
    const roomCut1 = -1.2 - dr * 3.8; // -1.2 .. -5.0 dB tại ~320Hz (âm hộp phòng ngủ)
    const roomCut2 = -0.6 - dr * 2.9; // -0.6 .. -3.5 dB tại ~620Hz (đuôi vang trung trầm)
    preFilters.push(`equalizer=f=320:t=q:w=1.4:g=${fmt(roomCut1)}`);
    preFilters.push(`equalizer=f=620:t=q:w=1.6:g=${fmt(roomCut2)}`);

    // Gate mềm an toàn cho giọng hát (-54dB .. -40dB, giữ tối thiểu 35-65% đuôi tự nhiên)
    const threshDb = Math.round(-54 + dr * 14);
    const gateLinear = Math.pow(10, threshDb / 20).toFixed(5);
    const gateRatio = fmt(1.3 + dr * 0.9); // 1.3 .. 2.2
    const gateRange = fmt(Math.max(0.35, 0.65 - dr * 0.30)); // 0.65 .. 0.35
    preFilters.push(
      `agate=threshold=${gateLinear}:ratio=${gateRatio}:attack=8:release=180:range=${gateRange}`
    );
  } else {
    preFilters.push('equalizer=f=280:t=q:w=1.2:g=-2.2');
  }

  // 5. Độ ấm (Warmth)
  const warmthGain = (params.warmth / 100) * 6.5;
  if (Math.abs(warmthGain) > 0.1) {
    preFilters.push(`equalizer=f=160:t=q:w=1.0:g=${fmt(warmthGain)}`);
  }

  // 6. Độ sáng & Air (Brightness)
  const presenceGain = (params.brightness / 100) * 5.5;
  const airGain = (params.brightness / 100) * 4.5;
  if (Math.abs(presenceGain) > 0.1) {
    preFilters.push(`equalizer=f=3600:t=q:w=1.1:g=${fmt(presenceGain)}`);
  }
  if (Math.abs(airGain) > 0.1) {
    preFilters.push(`equalizer=f=10000:t=h:w=1.0:g=${fmt(airGain)}`);
  }

  // 7. De-esser (giảm chói tiếng s/x)
  if (params.deess) {
    preFilters.push('equalizer=f=6800:t=q:w=2.2:g=-3.5');
  }

  // 8. Compressor (đều giọng, chống vỡ)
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

  // 9. Studio Reverb (thêm pre-delay 24ms trên nhánh wet để tránh comb-filtering/méo pha)
  if (params.reverb > 0) {
    const wetMix = (params.reverb / 100) * 0.40;
    const dryMix = 1 - wetMix * 0.25;
    const revScale = params.reverb / 100;
    const d1 = Math.min(0.45, 0.22 + revScale * 0.20);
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

  // 10. Echo / Delay (thêm pre-delay 260ms để nhánh wet không trùng pha với giọng gốc)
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

  // 11. Hòa giọng với Beat (Mode 2 hoặc sau khi tách giọng tự động)
  if (hasBeat) {
    const vocalVol = Math.max(0, params.vocalGain / 100);
    const beatVol = Math.max(0, params.beatGain / 100);

    const vocalPost = [];
    const beatPost = ['aresample=44100', 'aformat=sample_fmts=fltp:channel_layouts=stereo'];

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

  // 12. Master Limiter + Chuẩn hóa -14 LUFS + Áp dụng vocalGain thực tế ở chế độ 1 file
  const masterChain = ['alimiter=limit=0.95:attack=5:release=50'];

  if (params.loudnorm) {
    masterChain.push('loudnorm=I=-14:TP=-1.5:LRA=11');
  }

  if (!hasBeat) {
    // Đảm bảo thanh Volume (-14dB .. +5dB) hoạt động thật sự kể cả khi bật loudnorm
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

/**
 * Xây dựng filter graph hình ảnh 100% LGPLv3 (KHÔNG dùng eq, boxblur, colormatrix).
 * Đồng nhất tuyệt đối với app/src/dsp/filterChain.ts.
 */
function buildVideoFilterGraph(rawVideo, options = {}) {
  const v = normalizeVideoParams(rawVideo);
  const inputLabel = options.inputLabel || '0:v:0';
  const outputLabel = options.outputLabel || 'vid_out';
  const speed = options.forFramePreview ? 1 : v.speed;
  const hasSpeed = Math.abs(speed - 1) >= 0.01;
  const targetFps = Math.max(24, Math.min(60, Math.round(options.sourceFps || 30)));
  const hasAss = Boolean(options.assFilePath);

  const colorFilters = [];
  const preset = VIDEO_FILTER_PRESETS.find((p) => p.id === v.filterPreset) || VIDEO_FILTER_PRESETS[0];

  const effBright = clamp(v.brightness + preset.brightness, -80, 80, 0);
  const effContrast = clamp(v.contrast + preset.contrast, -80, 80, 0);
  const effSat = clamp(v.saturation + preset.saturation, -100, 120, 0);
  const effTemp = clamp(v.temperature + preset.temperature, -80, 80, 0);
  const effVig = clamp(v.vignette + preset.vignette, 0, 100, 0);
  const fadeLift = clamp(preset.fadeLift || 0, 0, 60, 0);

  if (Math.abs(effBright) >= 1 || Math.abs(effContrast) >= 1 || fadeLift > 0) {
    const c = clamp(1 + effContrast / 100, 0.45, 1.8, 1).toFixed(3);
    const b = ((effBright / 50) * 45).toFixed(2);
    const lift = fadeLift.toFixed(1);
    const liftScale = (1 - fadeLift / 255).toFixed(4);
    colorFilters.push(
      `lutyuv=y='clip(((val-128)*${c}+128+${b})*${liftScale}+${lift},0,255)'`
    );
  }

  if (preset.grayscale) {
    colorFilters.push('hue=s=0');
  } else if (Math.abs(effSat) >= 1) {
    const sat = clamp(1 + effSat / 100, 0, 2.5, 1).toFixed(3);
    colorFilters.push(`hue=s=${sat}`);
  }

  if (preset.sepia) {
    colorFilters.push(
      'colorchannelmixer=rr=0.92:rg=0.10:rb=0.04:gr=0.05:gg=0.90:gb=0.04:br=0.03:bg=0.08:bb=0.78'
    );
  }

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
    const t = effTemp / 50;
    rm += t * 0.14;
    bm -= t * 0.14;
    rh += t * 0.08;
    bh -= t * 0.08;
  }

  if (preset.cinemaGrade) {
    rs -= 0.12;
    gs += 0.03;
    bs += 0.14;
    rh += 0.14;
    gh += 0.04;
    bh -= 0.10;
  }

  const cBal = (x) => clamp(x, -0.8, 0.8, 0);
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

  if (v.sharpen > 0) {
    const la = ((v.sharpen / 100) * 1.3).toFixed(2);
    colorFilters.push(`unsharp=5:5:${la}:5:5:0.0`);
  }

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

  const chains = [];
  let cur = inputLabel;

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

  const tailFilters = [...colorFilters];
  if (hasSpeed && speed < 1) {
    tailFilters.push(`setpts=PTS/${speed.toFixed(4)}`, `fps=${targetFps}`);
  }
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
 * Xây dựng filter_complex tạo Video Sóng Âm đa tỉ lệ bằng filter built-in LGPLv3.
 */
function buildVisualizerFilterComplex({
  hasBgImage = false,
  style = 'wave',
  width = 720,
  height = 1280,
  fps = 25,
  assFilePath = null,
} = {}) {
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

module.exports = {
  PRESETS,
  DEFAULT_PARAMS,
  DEFAULT_VIDEO_PARAMS,
  VIDEO_FILTER_PRESETS,
  normalizeParams,
  normalizeVideoParams,
  normalizeTextLayer,
  normalizeTextLayers,
  hasActiveColorEdits,
  hasActiveTextLayers,
  hasActiveVideoEdits,
  resolveVideoOutputDimensions,
  buildAtempoChain,
  buildVocalFilterGraph,
  buildVideoFilterGraph,
  buildDspSeparationFilters,
  buildVisualizerFilterComplex,
};
