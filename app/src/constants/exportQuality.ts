import { ExportQuality, OutputFormat, VideoAspectRatio } from '../types/studio';
import { resolveVideoOutputDimensions } from './videoEdit';

export interface ExportQualityOption {
  id: ExportQuality;
  label: string;
}

export const EXPORT_QUALITY_OPTIONS: ExportQualityOption[] = [
  { id: 'compact', label: 'Nhẹ' },
  { id: 'standard', label: 'Chuẩn' },
  { id: 'high', label: 'Cao' },
  { id: 'master', label: 'Master' },
];

export interface ExportQualitySummary {
  specText: string;
  estimatedBytes: number | null;
}

export interface ExportQualitySummaryOptions {
  aspectRatio?: VideoAspectRatio;
  speed?: number;
  willStreamCopy?: boolean;
  sourceSizeBytes?: number;
}

const BITRATE_BPS: Record<OutputFormat, Record<ExportQuality, number>> = {
  mp4: {
    compact: 2_628_000,   // ~2.5 Mbps video + 128k audio
    standard: 5_192_000,  // ~5 Mbps video + 192k audio
    high: 8_256_000,      // ~8 Mbps video + 256k audio
    master: 12_320_000,   // ~12 Mbps video + 320k audio
  },
  visualizer: {
    compact: 2_128_000,   // 720p 24fps + 128k
    standard: 3_692_000,  // 720p 25fps + 192k
    high: 6_256_000,      // 1080p 30fps + 256k
    master: 10_320_000,   // 1080p HQ 30fps + 320k
  },
  mp3: {
    compact: 128_000,
    standard: 192_000,
    high: 256_000,
    master: 320_000,
  },
  wav: {
    compact: 44_100 * 2 * 2 * 8,  // 16-bit 44.1 kHz stereo
    standard: 48_000 * 2 * 2 * 8, // 16-bit 48 kHz stereo
    high: 44_100 * 2 * 3 * 8,     // 24-bit 44.1 kHz stereo
    master: 48_000 * 2 * 3 * 8,   // 24-bit 48 kHz stereo
  },
};

const AUDIO_BITRATE_LABELS: Record<ExportQuality, string> = {
  compact: '128k',
  standard: '192k',
  high: '256k',
  master: '320k',
};

const MP4_VIDEO_BITRATE_LABELS: Record<ExportQuality, string> = {
  compact: '2.5 Mbps',
  standard: '5 Mbps',
  high: '8 Mbps',
  master: '12 Mbps',
};

const VIZ_FPS: Record<ExportQuality, number> = {
  compact: 24,
  standard: 25,
  high: 30,
  master: 30,
};

const SPEC_LABELS: Record<OutputFormat, Record<ExportQuality, string>> = {
  mp4: {
    compact: '720p · 2.5 Mbps · AAC 128k',
    standard: '1080p · 5 Mbps · AAC 192k',
    high: '1080p HQ · 8 Mbps · AAC 256k',
    master: 'Gốc (4K+) · 12 Mbps · AAC 320k',
  },
  visualizer: {
    compact: '720×1280 · 24fps · AAC 128k',
    standard: '720×1280 · 25fps · AAC 192k',
    high: 'Full HD 1080×1920 · 30fps · AAC 256k',
    master: 'Full HD Master · 30fps · AAC 320k',
  },
  mp3: {
    compact: 'MP3 128 kbps · 44.1 kHz',
    standard: 'MP3 192 kbps · 44.1 kHz',
    high: 'MP3 256 kbps · 44.1 kHz',
    master: 'MP3 320 kbps · 44.1 kHz',
  },
  wav: {
    compact: 'WAV 16-bit · 44.1 kHz',
    standard: 'WAV 16-bit · 48 kHz',
    high: 'WAV 24-bit · 44.1 kHz',
    master: 'WAV 24-bit · 48 kHz',
  },
};

export function getExportQualitySummary(
  format: OutputFormat,
  quality: ExportQuality,
  durationSec = 0,
  options: ExportQualitySummaryOptions = {}
): ExportQualitySummary {
  const safeSpeed = Math.max(0.5, Math.min(2, Number(options.speed) || 1));
  const effectiveDuration = durationSec > 0 ? durationSec / safeSpeed : 0;

  if (format === 'mp4' && quality === 'master' && options.willStreamCopy) {
    const specText = 'Giữ hình gốc (Copy nhanh) · AAC 320k';
    const estimatedBytes =
      options.sourceSizeBytes && options.sourceSizeBytes > 0
        ? Math.round(options.sourceSizeBytes)
        : effectiveDuration > 0
          ? Math.round((BITRATE_BPS.mp4.master / 8) * effectiveDuration)
          : null;
    return { specText, estimatedBytes };
  }

  let specText = SPEC_LABELS[format][quality];

  if (format === 'mp4' && options.aspectRatio && options.aspectRatio !== 'original') {
    const dims = resolveVideoOutputDimensions(options.aspectRatio, quality, 0, 0, false);
    if (dims) {
      specText = `${options.aspectRatio} · ${dims.width}×${dims.height} · ${MP4_VIDEO_BITRATE_LABELS[quality]} · AAC ${AUDIO_BITRATE_LABELS[quality]}`;
    }
  } else if (format === 'visualizer') {
    const effRatio =
      options.aspectRatio && options.aspectRatio !== 'original' ? options.aspectRatio : '9:16';
    const dims = resolveVideoOutputDimensions(effRatio, quality, 0, 0, true);
    if (dims) {
      specText = `${effRatio} · ${dims.width}×${dims.height} · ${VIZ_FPS[quality]}fps · AAC ${AUDIO_BITRATE_LABELS[quality]}`;
    }
  }

  const estimatedBytes =
    effectiveDuration > 0
      ? Math.round((BITRATE_BPS[format][quality] / 8) * effectiveDuration)
      : null;
  return { specText, estimatedBytes };
}
