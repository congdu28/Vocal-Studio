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
  dereverb: 40,
  declip: true,
  isolateVocal: false,
  pitchSemitones: 0,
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
    dereverb: clamp(input.dereverb, 0, 100, base.dereverb),
    declip: normalizeBool(input.declip, base.declip),
    isolateVocal: normalizeBool(input.isolateVocal, base.isolateVocal),
    pitchSemitones: clamp(input.pitchSemitones, -6, 6, base.pitchSemitones),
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

  // 1.5. Pitch Shift (giữ nguyên âm sắc formant bằng rubberband)
  if (Math.abs(params.pitchSemitones) >= 0.05) {
    const pitchRatio = Math.pow(2, params.pitchSemitones / 12).toFixed(6);
    preFilters.push(`rubberband=pitch=${pitchRatio}:formant=preserved`);
  }

  // 2. High-pass lọc ù nền / tiếng va chạm mic
  const hpFreq = Math.round(75 + (params.denoise / 100) * 35);
  preFilters.push(`highpass=f=${hpFreq}`);

  // 3. Denoise sâu (afftdn + non-local means anlmdn khi khử ồn >= 40%)
  if (params.denoise > 0) {
    const nr = (params.denoise / 100) * 20;
    preFilters.push(`afftdn=nr=${fmt(nr)}:nf=-25:tn=1`);
    if (params.denoise >= 40 && !forPreview) {
      // anlmdn giúp làm sạch tiếng xì nền phòng ngủ mượt hơn mà không làm méo giọng
      const nlmStrength = Math.min(0.015, ((params.denoise - 30) / 70) * 0.012);
      preFilters.push(`anlmdn=s=${nlmStrength.toFixed(4)}:p=0.004:r=0.01:m=15`);
    }
  }

  // 4. Khử vang phòng sâu (Deep De-reverb): cắt cộng hưởng phòng + downward expansion + gate mềm
  if (params.dereverb > 0) {
    const dr = params.dereverb / 100;
    const roomCut1 = -1.5 - dr * 3.5; // -1.5 .. -5.0 dB tại ~320Hz (âm hộp phòng ngủ)
    const roomCut2 = -0.8 - dr * 2.7; // -0.8 .. -3.5 dB tại ~620Hz (đuôi vang trung trầm)
    preFilters.push(`equalizer=f=320:t=q:w=1.4:g=${fmt(roomCut1)}`);
    preFilters.push(`equalizer=f=620:t=q:w=1.6:g=${fmt(roomCut2)}`);

    // Gate mềm kìm đuôi vang dội giữa các câu hát mà không cụt chữ
    const threshDb = Math.round(-44 + dr * 12); // -44dB .. -32dB
    const gateLinear = Math.pow(10, threshDb / 20).toFixed(5);
    const gateRatio = fmt(1.6 + dr * 1.6); // 1.6 .. 3.2
    const gateRange = fmt(Math.max(0.18, 0.55 - dr * 0.35)); // giữ tối thiểu 18% đuôi tự nhiên
    const releaseMs = Math.round(160 - dr * 60); // 160ms .. 100ms
    preFilters.push(
      `agate=threshold=${gateLinear}:ratio=${gateRatio}:attack=6:release=${releaseMs}:range=${gateRange}`
    );

    if (dr >= 0.45) {
      // Downward expander nhẹ bằng compand để ép nhỏ dội âm nền
      preFilters.push('compand=attacks=0.01:decays=0.18:points=-80/-90|-50/-62|-32/-32|0/0:soft-knee=6');
    }
  } else {
    // Dọn dải đục nhẹ mặc định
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

  // 9. Studio Reverb (parallel multi-tap aecho + lowpass làm mượt đuôi vang)
  if (params.reverb > 0) {
    const wetMix = (params.reverb / 100) * 0.42;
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
    filters.push(`[v_dry]volume=${fmt(dryMix)}[v_dry_g]`);
    filters.push(
      `[v_dry_g][v_wet]amix=inputs=2:duration=longest:dropout_transition=0:normalize=0[v_rev]`
    );
    currentLabel = 'v_rev';
  }

  // 10. Echo / Delay theo nhịp nhạc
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

    if (params.syncMs > 0) {
      vocalPost.push(`adelay=${params.syncMs}|${params.syncMs}`);
    } else if (params.syncMs < 0) {
      const absMs = Math.abs(params.syncMs);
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

  // 12. Master Limiter chống rè / vỡ tiếng
  const masterChain = ['alimiter=limit=0.95:attack=5:release=50'];

  // 13. Chuẩn hóa âm lượng mạng xã hội (-14 LUFS)
  if (params.loudnorm) {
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
  buildDspSeparationFilters,
};
