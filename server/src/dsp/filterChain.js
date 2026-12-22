const PRESETS = [
  {
    id: 'ballad',
    name: 'Ballad Ấm Áp',
    description: 'Dày giọng, vang mượt, tình cảm cho nhạc nhẹ & ballad Việt.',
    icon: 'heart',
    color: '#A78BFA',
    params: {
      denoise: 45,
      warmth: 35,
      brightness: 15,
      deess: true,
      compression: 55,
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
      warmth: 40,
      brightness: 25,
      deess: true,
      compression: 50,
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
      warmth: 18,
      brightness: 22,
      deess: true,
      compression: 38,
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
      warmth: 12,
      brightness: 45,
      deess: true,
      compression: 72,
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
      warmth: 25,
      brightness: 20,
      deess: true,
      compression: 60,
      reverb: 68,
      echo: 32,
      loudnorm: true,
      vocalGain: 102,
      beatGain: 84,
      syncMs: 0,
    },
  },
];

const DEFAULT_PARAMS = {
  presetId: 'ballad',
  denoise: 45,
  warmth: 35,
  brightness: 15,
  deess: true,
  compression: 55,
  reverb: 48,
  echo: 18,
  loudnorm: true,
  vocalGain: 100,
  beatGain: 80,
  syncMs: 0,
  trimStart: 0,
  trimEnd: 0,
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
    warmth: clamp(input.warmth, -100, 100, base.warmth),
    brightness: clamp(input.brightness, -100, 100, base.brightness),
    deess: normalizeBool(input.deess, base.deess),
    compression: clamp(input.compression, 0, 100, base.compression),
    reverb: clamp(input.reverb, 0, 100, base.reverb),
    echo: clamp(input.echo, 0, 100, base.echo),
    loudnorm: normalizeBool(input.loudnorm, base.loudnorm),
    vocalGain: clamp(input.vocalGain, 0, 200, base.vocalGain),
    beatGain: clamp(input.beatGain, 0, 200, base.beatGain),
    syncMs: Math.round(clamp(input.syncMs, -2000, 2000, 0)),
    trimStart,
    trimEnd,
  };
}

function fmt(num) {
  return Number(num).toFixed(2);
}

/**
 * Xây dựng filter_complex cho FFmpeg.
 * Trả về { filterComplex, outputLabel }.
 */
function buildVocalFilterGraph(rawParams, options = {}) {
  const params = normalizeParams(rawParams);
  const {
    hasBeat = false,
    forPreview = false,
    trimStart = 0,
    trimDuration = 0,
  } = options;

  const filters = [];

  // 0. Đảm bảo stereo 44.1kHz đồng nhất cho xử lý không gian
  const preFilters = ['aresample=44100', 'aformat=sample_fmts=fltp:channel_layouts=stereo'];

  // Nếu cần cắt audio (khi render preview hoặc có trim trong filter graph)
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

  // 1. High-pass lọc ù nền / tiếng va mic
  const hpFreq = Math.round(75 + (params.denoise / 100) * 35); // 75Hz .. 110Hz
  preFilters.push(`highpass=f=${hpFreq}`);

  // 2. Denoise (afftdn)
  if (params.denoise > 0) {
    const nr = (params.denoise / 100) * 20; // 0 .. 20 dB noise reduction
    preFilters.push(`afftdn=nr=${fmt(nr)}:nf=-25:tn=1`);
  }

  // 3. Dọn dải đục (boxiness) nhẹ
  preFilters.push('equalizer=f=280:t=q:w=1.2:g=-2.5');

  // 4. Độ ấm (Warmth)
  const warmthGain = (params.warmth / 100) * 6.5; // -6.5 .. +6.5 dB
  if (Math.abs(warmthGain) > 0.1) {
    preFilters.push(`equalizer=f=160:t=q:w=1.0:g=${fmt(warmthGain)}`);
  }

  // 5. Độ sáng & Air (Brightness)
  const presenceGain = (params.brightness / 100) * 5.5;
  const airGain = (params.brightness / 100) * 4.5;
  if (Math.abs(presenceGain) > 0.1) {
    preFilters.push(`equalizer=f=3600:t=q:w=1.1:g=${fmt(presenceGain)}`);
  }
  if (Math.abs(airGain) > 0.1) {
    preFilters.push(`equalizer=f=10000:t=h:w=1.0:g=${fmt(airGain)}`);
  }

  // 6. De-esser (giảm chói tiếng s/x)
  if (params.deess) {
    preFilters.push('equalizer=f=6800:t=q:w=2.2:g=-3.5');
  }

  // 7. Compressor (đều giọng, chống vỡ)
  if (params.compression > 0) {
    const ratio = 1.5 + (params.compression / 100) * 4.5; // 1.5 .. 6.0
    const makeup = 1.0 + (params.compression / 100) * 4.5; // 1.0 .. 5.5 dB
    preFilters.push(
      `acompressor=threshold=-20dB:ratio=${fmt(ratio)}:attack=10:release=140:makeup=${fmt(makeup)}dB`
    );
  }

  let currentLabel = 'v_pre';
  filters.push(`[0:a]${preFilters.join(',')}[${currentLabel}]`);

  // 8. Studio Reverb (dry/wet parallel multi-tap aecho + lowpass làm mượt đuôi vang)
  if (params.reverb > 0) {
    const wetMix = (params.reverb / 100) * 0.42; // tối đa 42% wet để rõ chữ
    const dryMix = 1 - wetMix * 0.35;
    const revScale = params.reverb / 100;
    const d1 = Math.min(0.45, 0.20 + revScale * 0.20);
    const d2 = Math.min(0.38, 0.14 + revScale * 0.18);
    const d3 = Math.min(0.32, 0.10 + revScale * 0.16);
    const d4 = Math.min(0.25, 0.06 + revScale * 0.14);

    filters.push(`[${currentLabel}]asplit=2[v_dry][v_wet_in]`);
    filters.push(
      `[v_wet_in]highpass=f=220,aecho=0.85:0.88:37|69|113|179:${fmt(d1)}|${fmt(d2)}|${fmt(d3)}|${fmt(d4)},lowpass=f=5500,volume=${fmt(wetMix)}[v_wet]`
    );
    filters.push(
      `[v_dry]volume=${fmt(dryMix)}[v_dry_g]`
    );
    filters.push(
      `[v_dry_g][v_wet]amix=inputs=2:duration=longest:dropout_transition=0:normalize=0[v_rev]`
    );
    currentLabel = 'v_rev';
  }

  // 9. Echo / Delay theo nhịp nhạc
  if (params.echo > 0) {
    const echoWet = (params.echo / 100) * 0.38;
    const fb1 = Math.min(0.55, 0.22 + (params.echo / 100) * 0.28);
    const fb2 = Math.min(0.35, 0.10 + (params.echo / 100) * 0.18);
    filters.push(`[${currentLabel}]asplit=2[e_dry][e_in]`);
    filters.push(
      `[e_in]highpass=f=260,aecho=0.8:0.75:260|520:${fmt(fb1)}|${fmt(fb2)},lowpass=f=4500,volume=${fmt(echoWet)}[e_wet]`
    );
    filters.push(
      `[e_dry][e_wet]amix=inputs=2:duration=longest:dropout_transition=0:normalize=0[v_echo]`
    );
    currentLabel = 'v_echo';
  }

  // 10. Hòa giọng với Beat (Mode 2)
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

    // Căn chỉnh độ trễ mic/tai nghe (ms)
    if (params.syncMs > 0) {
      vocalPost.push(`adelay=${params.syncMs}|${params.syncMs}`);
    } else if (params.syncMs < 0) {
      const absMs = Math.abs(params.syncMs);
      beatPost.push(`adelay=${absMs}|${absMs}`);
    }

    // Giảm nhẹ dải giữa của beat để giọng hát nổi bật hơn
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

  // 11. Master Limiter chống rè / vỡ tiếng
  const masterChain = ['alimiter=limit=0.95:attack=5:release=50'];

  // 12. Chuẩn hóa âm lượng mạng xã hội (-14 LUFS)
  if (params.loudnorm && !forPreview) {
    masterChain.push('loudnorm=I=-14:TP=-1.5:LRA=11');
  } else if (params.loudnorm && forPreview) {
    masterChain.push('loudnorm=I=-14:TP=-1.5:LRA=11');
  }

  filters.push(`[${currentLabel}]${masterChain.join(',')}[outa]`);

  return {
    filterComplex: filters.join(';'),
    outputLabel: 'outa',
    params,
  };
}

module.exports = {
  PRESETS,
  DEFAULT_PARAMS,
  normalizeParams,
  buildVocalFilterGraph,
};
