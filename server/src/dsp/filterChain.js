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
    doubler: clamp(input.doubler, 0, 100, base.doubler),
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
 * Xây dựng filter_complex tạo Video Sóng Âm dọc 9:16 (720x1280, 25fps) bằng filter built-in LGPLv3.
 */
function buildVisualizerFilterComplex({
  hasBgImage = false,
  style = 'wave',
  width = 720,
  height = 1280,
  fps = 25,
} = {}) {
  const waveW = Math.floor((width * 0.91) / 2) * 2;
  const waveH = Math.floor((height * 0.22) / 2) * 2;
  const audioIdx = hasBgImage ? '1:a' : '0:a';
  const waveFilter =
    style === 'bars'
      ? `[${audioIdx}]showfreqs=s=${waveW}x${waveH}:mode=bar:ascale=sqrt:fscale=log:colors=0x0A84FF|0x5AC8FA:win_size=2048[wave]`
      : `[${audioIdx}]showwaves=s=${waveW}x${waveH}:mode=cline:rate=${fps}:colors=0x0A84FF|0x5AC8FA:scale=sqrt[wave]`;

  if (hasBgImage) {
    return {
      filterComplex: [
        `[0:v]scale=${width}:${height}:force_original_aspect_ratio=increase,crop=${width}:${height},setsar=1,colorchannelmixer=rr=0.55:gg=0.55:bb=0.58[bg]`,
        waveFilter,
        '[bg][wave]overlay=(W-w)/2:(H-h)/2:shortest=1[vout]',
      ].join(';'),
      outputLabel: 'vout',
      audioMap: '1:a:0',
    };
  }

  return {
    filterComplex: [
      `color=c=0x0B0E18:s=${width}x${height}:r=${fps}[bg]`,
      waveFilter,
      '[bg][wave]overlay=(W-w)/2:(H-h)/2:shortest=1[vout]',
    ].join(';'),
    outputLabel: 'vout',
    audioMap: '0:a:0',
  };
}

module.exports = {
  PRESETS,
  DEFAULT_PARAMS,
  normalizeParams,
  buildVocalFilterGraph,
  buildDspSeparationFilters,
  buildVisualizerFilterComplex,
};
