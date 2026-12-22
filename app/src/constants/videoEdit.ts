import {
  ExportQuality,
  TextStylePresetId,
  VideoAspectRatio,
  VideoEditParams,
  VideoFilterPresetId,
  VideoFitMode,
  VideoTextLayer,
} from '../types/studio';

export const DEFAULT_VIDEO_PARAMS: VideoEditParams = {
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

export interface AspectRatioOption {
  id: VideoAspectRatio;
  label: string;
  hint: string;
  ratio: number | null;
}

export const ASPECT_RATIO_OPTIONS: AspectRatioOption[] = [
  { id: 'original', label: 'Gốc', hint: 'Giữ nguyên', ratio: null },
  { id: '9:16', label: '9:16', hint: 'TikTok · Reels', ratio: 9 / 16 },
  { id: '16:9', label: '16:9', hint: 'YouTube', ratio: 16 / 9 },
  { id: '1:1', label: '1:1', hint: 'Vuông', ratio: 1 },
  { id: '4:5', label: '4:5', hint: 'IG · FB', ratio: 4 / 5 },
  { id: '3:4', label: '3:4', hint: 'Dọc', ratio: 3 / 4 },
];

export interface FitModeOption {
  id: VideoFitMode;
  label: string;
}

export const FIT_MODE_OPTIONS: FitModeOption[] = [
  { id: 'crop', label: 'Lấp đầy' },
  { id: 'blur', label: 'Nền mờ' },
  { id: 'pad', label: 'Viền đen' },
];

export const SPEED_PRESETS: number[] = [0.5, 0.75, 1, 1.25, 1.5, 2];

export interface VideoFilterPreset {
  id: VideoFilterPresetId;
  label: string;
  swatch: [string, string];
  brightness: number;
  contrast: number;
  saturation: number;
  temperature: number;
  vignette: number;
  fadeLift: number;
  grayscale?: boolean;
  sepia?: boolean;
  cinemaGrade?: boolean;
  previewTint: string | null;
}

export const VIDEO_FILTER_PRESETS: VideoFilterPreset[] = [
  {
    id: 'none',
    label: 'Gốc',
    swatch: ['#3B4358', '#6B7792'],
    brightness: 0,
    contrast: 0,
    saturation: 0,
    temperature: 0,
    vignette: 0,
    fadeLift: 0,
    previewTint: null,
  },
  {
    id: 'vivid',
    label: 'Sống động',
    swatch: ['#FF5E7E', '#3B9CFF'],
    brightness: 4,
    contrast: 12,
    saturation: 32,
    temperature: 4,
    vignette: 0,
    fadeLift: 0,
    previewTint: 'rgba(59, 156, 255, 0.08)',
  },
  {
    id: 'warm',
    label: 'Ấm áp',
    swatch: ['#FF9F43', '#FFD166'],
    brightness: 3,
    contrast: 6,
    saturation: 10,
    temperature: 26,
    vignette: 0,
    fadeLift: 0,
    previewTint: 'rgba(255, 162, 64, 0.14)',
  },
  {
    id: 'cool',
    label: 'Mát lạnh',
    swatch: ['#00B4D8', '#48CAE4'],
    brightness: 2,
    contrast: 8,
    saturation: 5,
    temperature: -26,
    vignette: 0,
    fadeLift: 0,
    previewTint: 'rgba(56, 189, 248, 0.14)',
  },
  {
    id: 'cinema',
    label: 'Điện ảnh',
    swatch: ['#0F766E', '#D97706'],
    brightness: -2,
    contrast: 18,
    saturation: -8,
    temperature: 6,
    vignette: 28,
    fadeLift: 0,
    cinemaGrade: true,
    previewTint: 'rgba(15, 118, 110, 0.14)',
  },
  {
    id: 'vintage',
    label: 'Cổ điển',
    swatch: ['#9C6644', '#DDB892'],
    brightness: 2,
    contrast: -6,
    saturation: -22,
    temperature: 18,
    vignette: 32,
    fadeLift: 16,
    sepia: true,
    previewTint: 'rgba(168, 120, 72, 0.18)',
  },
  {
    id: 'bw',
    label: 'Đen trắng',
    swatch: ['#1F2937', '#D1D5DB'],
    brightness: 0,
    contrast: 16,
    saturation: -100,
    temperature: 0,
    vignette: 14,
    fadeLift: 0,
    grayscale: true,
    previewTint: 'rgba(128, 128, 128, 0.24)',
  },
  {
    id: 'fade',
    label: 'Mờ phim',
    swatch: ['#64748B', '#CBD5E1'],
    brightness: 5,
    contrast: -16,
    saturation: -18,
    temperature: 0,
    vignette: 10,
    fadeLift: 24,
    previewTint: 'rgba(215, 224, 240, 0.14)',
  },
];

export const TEXT_COLOR_SWATCHES: string[] = [
  '#FFFFFF',
  '#FFD60A',
  '#3B9CFF',
  '#FF5E7E',
  '#32D74B',
  '#FF9F43',
  '#111827',
];

export const TEXT_BG_SWATCHES: (string | null)[] = [
  null,
  '#000000',
  '#0A84FF',
  '#FF453A',
  '#FFFFFF',
];

export interface TextStylePreset {
  id: TextStylePresetId;
  label: string;
  color: string;
  bgColor: string | null;
  bgOpacity: number;
  outlineColor: string;
  outlineWidth: number;
  bold: boolean;
  italic: boolean;
}

export const TEXT_STYLE_PRESETS: TextStylePreset[] = [
  {
    id: 'classic',
    label: 'Cơ bản',
    color: '#FFFFFF',
    bgColor: null,
    bgOpacity: 0,
    outlineColor: '#000000',
    outlineWidth: 3,
    bold: true,
    italic: false,
  },
  {
    id: 'pill',
    label: 'Nền kính',
    color: '#FFFFFF',
    bgColor: '#000000',
    bgOpacity: 65,
    outlineColor: '#000000',
    outlineWidth: 0,
    bold: true,
    italic: false,
  },
  {
    id: 'karaoke',
    label: 'Karaoke',
    color: '#FFD60A',
    bgColor: null,
    bgOpacity: 0,
    outlineColor: '#000000',
    outlineWidth: 4,
    bold: true,
    italic: false,
  },
  {
    id: 'cinema',
    label: 'Điện ảnh',
    color: '#F8FAFC',
    bgColor: null,
    bgOpacity: 0,
    outlineColor: '#000000',
    outlineWidth: 2,
    bold: false,
    italic: false,
  },
  {
    id: 'neon',
    label: 'Nổi bật',
    color: '#FFFFFF',
    bgColor: null,
    bgOpacity: 0,
    outlineColor: '#0A84FF',
    outlineWidth: 4,
    bold: true,
    italic: false,
  },
];

const VALID_TEXT_STYLES: TextStylePresetId[] = TEXT_STYLE_PRESETS.map((p) => p.id);
const HEX_COLOR_RE = /^#[0-9a-fA-F]{6}$/;

const VALID_RATIOS: VideoAspectRatio[] = ['original', '9:16', '16:9', '1:1', '4:5', '3:4'];
const VALID_FIT_MODES: VideoFitMode[] = ['crop', 'blur', 'pad'];
const VALID_FILTERS: VideoFilterPresetId[] = VIDEO_FILTER_PRESETS.map((p) => p.id);

function clamp(value: number, min: number, max: number, fallback: number): number {
  const num = Number(value);
  if (!Number.isFinite(num)) return fallback;
  return Math.max(min, Math.min(max, num));
}

function safeHex(val: unknown, fallback: string): string {
  return typeof val === 'string' && HEX_COLOR_RE.test(val.trim())
    ? val.trim().toUpperCase()
    : fallback;
}

export function hexToRgba(hex: string, opacityPct: number): string {
  const clean = safeHex(hex, '#000000').slice(1);
  const r = parseInt(clean.slice(0, 2), 16);
  const g = parseInt(clean.slice(2, 4), 16);
  const b = parseInt(clean.slice(4, 6), 16);
  const a = clamp(opacityPct / 100, 0, 1, 1);
  return `rgba(${r}, ${g}, ${b}, ${a.toFixed(2)})`;
}

export function createDefaultTextLayer(index = 0, startSec = 0): VideoTextLayer {
  const safeStart = Math.max(0, Number((Number(startSec) || 0).toFixed(1)));
  return {
    id: `txt_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 6)}`,
    text: 'Vocal Studio',
    x: 0.5,
    y: Number(clamp(0.78 - (index % 3) * 0.14, 0.18, 0.85, 0.78).toFixed(2)),
    fontSize: 48,
    color: '#FFFFFF',
    bgColor: null,
    bgOpacity: 0,
    outlineColor: '#000000',
    outlineWidth: 3,
    bold: true,
    italic: false,
    stylePreset: 'classic',
    startSec: safeStart,
    endSec: 0,
    fade: true,
  };
}

export function normalizeTextLayer(
  raw?: Partial<VideoTextLayer> | null,
  idx = 0
): VideoTextLayer {
  const src = raw && typeof raw === 'object' ? raw : {};
  const stylePreset: TextStylePresetId = VALID_TEXT_STYLES.includes(
    src.stylePreset as TextStylePresetId
  )
    ? (src.stylePreset as TextStylePresetId)
    : 'classic';
  const startSec = Math.max(0, Number(clamp(src.startSec ?? 0, 0, 7200, 0).toFixed(2)));
  const rawEnd = Number(clamp(src.endSec ?? 0, 0, 7200, 0).toFixed(2));
  const endSec = rawEnd > startSec ? rawEnd : 0;

  return {
    id:
      typeof src.id === 'string' && src.id.trim()
        ? src.id.trim().slice(0, 48)
        : `txt_${idx}`,
    text: typeof src.text === 'string' ? src.text.slice(0, 240) : '',
    x: Number(clamp(src.x ?? 0.5, 0.08, 0.92, 0.5).toFixed(3)),
    y: Number(clamp(src.y ?? 0.78, 0.08, 0.92, 0.78).toFixed(3)),
    fontSize: Math.round(clamp(src.fontSize ?? 48, 24, 96, 48)),
    color: safeHex(src.color, '#FFFFFF'),
    bgColor: src.bgColor ? safeHex(src.bgColor, '#000000') : null,
    bgOpacity: Math.round(clamp(src.bgOpacity ?? 0, 0, 100, 0)),
    outlineColor: safeHex(src.outlineColor, '#000000'),
    outlineWidth: Number(clamp(src.outlineWidth ?? 3, 0, 6, 3).toFixed(1)),
    bold: typeof src.bold === 'boolean' ? src.bold : true,
    italic: typeof src.italic === 'boolean' ? src.italic : false,
    stylePreset,
    startSec,
    endSec,
    fade: typeof src.fade === 'boolean' ? src.fade : true,
  };
}

export function normalizeTextLayers(raw?: unknown): VideoTextLayer[] {
  if (!Array.isArray(raw)) return [];
  return raw
    .slice(0, 12)
    .filter((item) => item && typeof item === 'object')
    .map((item, idx) => normalizeTextLayer(item as Partial<VideoTextLayer>, idx));
}

export function normalizeVideoParams(raw?: Partial<VideoEditParams> | null): VideoEditParams {
  const src = raw && typeof raw === 'object' ? raw : {};
  const aspectRatio: VideoAspectRatio = VALID_RATIOS.includes(src.aspectRatio as VideoAspectRatio)
    ? (src.aspectRatio as VideoAspectRatio)
    : DEFAULT_VIDEO_PARAMS.aspectRatio;
  const fitMode: VideoFitMode = VALID_FIT_MODES.includes(src.fitMode as VideoFitMode)
    ? (src.fitMode as VideoFitMode)
    : DEFAULT_VIDEO_PARAMS.fitMode;
  const filterPreset: VideoFilterPresetId = VALID_FILTERS.includes(
    src.filterPreset as VideoFilterPresetId
  )
    ? (src.filterPreset as VideoFilterPresetId)
    : DEFAULT_VIDEO_PARAMS.filterPreset;

  const rawSpeed = clamp(src.speed ?? 1, 0.5, 2.0, 1);
  const speed = Number(rawSpeed.toFixed(2));

  return {
    aspectRatio,
    fitMode,
    speed,
    preservePitch: typeof src.preservePitch === 'boolean' ? src.preservePitch : true,
    filterPreset,
    brightness: Math.round(clamp(src.brightness ?? 0, -50, 50, 0)),
    contrast: Math.round(clamp(src.contrast ?? 0, -50, 50, 0)),
    saturation: Math.round(clamp(src.saturation ?? 0, -100, 100, 0)),
    temperature: Math.round(clamp(src.temperature ?? 0, -50, 50, 0)),
    sharpen: Math.round(clamp(src.sharpen ?? 0, 0, 100, 0)),
    vignette: Math.round(clamp(src.vignette ?? 0, 0, 100, 0)),
    textLayers: normalizeTextLayers(src.textLayers),
  };
}

export function hasActiveColorEdits(v: VideoEditParams): boolean {
  return (
    v.filterPreset !== 'none' ||
    Math.abs(v.brightness) >= 1 ||
    Math.abs(v.contrast) >= 1 ||
    Math.abs(v.saturation) >= 1 ||
    Math.abs(v.temperature) >= 1 ||
    v.sharpen >= 1 ||
    v.vignette >= 1
  );
}

export function hasActiveTextLayers(v: VideoEditParams): boolean {
  return Array.isArray(v.textLayers) && v.textLayers.some((l) => l.text.trim().length > 0);
}

export function hasActiveVideoEdits(v: VideoEditParams): boolean {
  return (
    v.aspectRatio !== 'original' ||
    Math.abs(v.speed - 1) >= 0.01 ||
    hasActiveColorEdits(v) ||
    hasActiveTextLayers(v)
  );
}

export function getVideoFilterPreset(id: VideoFilterPresetId): VideoFilterPreset {
  return VIDEO_FILTER_PRESETS.find((p) => p.id === id) || VIDEO_FILTER_PRESETS[0];
}

export function getAspectRatioNumeric(ratio: VideoAspectRatio): number | null {
  const opt = ASPECT_RATIO_OPTIONS.find((o) => o.id === ratio);
  return opt ? opt.ratio : null;
}

export function resolveVideoOutputDimensions(
  aspectRatio: VideoAspectRatio,
  quality: ExportQuality,
  sourceW = 0,
  sourceH = 0,
  isVisualizer = false
): { width: number; height: number } | null {
  if (!isVisualizer && aspectRatio === 'original') {
    return null;
  }

  const effectiveRatio: Exclude<VideoAspectRatio, 'original'> =
    aspectRatio === 'original' ? '9:16' : aspectRatio;

  let base = 1080;
  if (isVisualizer) {
    base = quality === 'compact' || quality === 'standard' ? 720 : 1080;
  } else if (quality === 'compact') {
    base = 720;
  } else if (quality === 'master') {
    base = Math.max(sourceW, sourceH) >= 2160 ? 2160 : 1080;
  } else {
    base = 1080;
  }

  const even = (val: number) => Math.max(2, Math.round(val / 2) * 2);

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
  }
}

export function buildWebCssFilter(video: VideoEditParams): string {
  const preset = getVideoFilterPreset(video.filterPreset);
  const effBright = clamp(video.brightness + preset.brightness, -80, 80, 0);
  const effContrast = clamp(video.contrast + preset.contrast, -80, 80, 0);
  const effSat = clamp(video.saturation + preset.saturation, -100, 120, 0);
  const effTemp = clamp(video.temperature + preset.temperature, -80, 80, 0);

  const parts: string[] = [];
  const brightFactor = clamp(1 + effBright / 100, 0.35, 1.8, 1);
  const contrastFactor = clamp(1 + effContrast / 100, 0.45, 1.8, 1);
  const satFactor = preset.grayscale ? 0 : clamp(1 + effSat / 100, 0, 2.5, 1);

  if (Math.abs(brightFactor - 1) >= 0.01) parts.push(`brightness(${brightFactor.toFixed(2)})`);
  if (Math.abs(contrastFactor - 1) >= 0.01) parts.push(`contrast(${contrastFactor.toFixed(2)})`);
  if (preset.grayscale) {
    parts.push('grayscale(1)');
  } else if (Math.abs(satFactor - 1) >= 0.01) {
    parts.push(`saturate(${satFactor.toFixed(2)})`);
  }
  if (preset.sepia) {
    parts.push('sepia(0.35)');
  }
  if (Math.abs(effTemp) >= 2) {
    // Approximate warm/cool shift on Web CSS
    if (effTemp > 0) {
      parts.push(`sepia(${Math.min(0.35, effTemp / 160).toFixed(2)})`);
    } else {
      parts.push(`hue-rotate(${Math.max(-24, effTemp * 0.45).toFixed(1)}deg)`);
    }
  }
  return parts.length > 0 ? parts.join(' ') : 'none';
}

export function getNativeTintOverlay(video: VideoEditParams): {
  color: string | null;
  brightnessOverlay: string | null;
  vignetteOpacity: number;
} {
  const preset = getVideoFilterPreset(video.filterPreset);
  const effBright = clamp(video.brightness + preset.brightness, -80, 80, 0);
  const effTemp = clamp(video.temperature + preset.temperature, -80, 80, 0);
  const effVig = clamp(video.vignette + preset.vignette, 0, 100, 0);

  let color = preset.previewTint;
  if (!color && Math.abs(effTemp) >= 4) {
    const alpha = Math.min(0.22, (Math.abs(effTemp) / 80) * 0.22).toFixed(2);
    color = effTemp > 0 ? `rgba(255, 165, 68, ${alpha})` : `rgba(56, 189, 248, ${alpha})`;
  } else if (preset.id !== 'bw' && Math.abs(video.temperature) >= 6) {
    const alpha = Math.min(0.2, (Math.abs(video.temperature) / 50) * 0.16).toFixed(2);
    color =
      video.temperature > 0
        ? `rgba(255, 165, 68, ${alpha})`
        : `rgba(56, 189, 248, ${alpha})`;
  }

  let brightnessOverlay: string | null = null;
  if (Math.abs(effBright) >= 3) {
    const alpha = Math.min(0.38, (Math.abs(effBright) / 80) * 0.36).toFixed(2);
    brightnessOverlay =
      effBright > 0 ? `rgba(255, 255, 255, ${alpha})` : `rgba(0, 0, 0, ${alpha})`;
  }

  return {
    color,
    brightnessOverlay,
    vignetteOpacity: Number(Math.min(0.55, (effVig / 100) * 0.5).toFixed(2)),
  };
}

export function formatSpeed(speed: number): string {
  const s = Number.isFinite(speed) ? speed : 1;
  return `${s.toFixed(2).replace(/\.?0+$/, '')}×`;
}
