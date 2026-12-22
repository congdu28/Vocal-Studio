import { VideoTextLayer } from '../types/studio';

const HEX_COLOR_RE = /^#[0-9a-fA-F]{6}$/;

/**
 * Escapes a filesystem path for use inside FFmpeg filter_complex arguments
 * such as `ass=filename='...'`.
 */
export function escapeFFmpegFilterPath(filePath: string): string {
  return String(filePath || '')
    .replace(/\\/g, '/')
    .replace(/:/g, '\\:')
    .replace(/'/g, "\\'")
    .replace(/\[/g, '\\[')
    .replace(/\]/g, '\\]')
    .replace(/,/g, '\\,')
    .replace(/;/g, '\\;');
}

/**
 * Converts #RRGGBB + alpha (0 = opaque, 255 = transparent) into ASS &HAABBGGRR format.
 */
export function hexToAssColor(hex: string, alpha0to255 = 0): string {
  const clean =
    typeof hex === 'string' && HEX_COLOR_RE.test(hex.trim())
      ? hex.trim().slice(1).toUpperCase()
      : 'FFFFFF';
  const rr = clean.slice(0, 2);
  const gg = clean.slice(2, 4);
  const bb = clean.slice(4, 6);
  const alpha = Math.max(0, Math.min(255, Math.round(alpha0to255)));
  const aa = alpha.toString(16).padStart(2, '0').toUpperCase();
  return `&H${aa}${bb}${gg}${rr}`;
}

/**
 * Formats seconds into ASS timestamp `H:MM:SS.cc`.
 */
export function formatAssTime(sec: number): string {
  const safe = Math.max(0, Number.isFinite(sec) ? sec : 0);
  const totalCs = Math.round(safe * 100);
  const cs = totalCs % 100;
  const totalSec = Math.floor(totalCs / 100);
  const s = totalSec % 60;
  const totalMin = Math.floor(totalSec / 60);
  const m = totalMin % 60;
  const h = Math.floor(totalMin / 60);
  return `${h}:${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}.${String(cs).padStart(2, '0')}`;
}

/**
 * Escapes ASS control characters and converts newlines into `\N`.
 */
export function sanitizeAssText(text: string): string {
  return String(text || '')
    .replace(/\\/g, '\\\\')
    .replace(/\{/g, '\\{')
    .replace(/\}/g, '\\}')
    .replace(/\r\n|\r|\n/g, '\\N');
}

export interface GenerateAssOptions {
  width: number;
  height: number;
  durationSec?: number;
  trimStart?: number;
  trimEnd?: number;
  speed?: number;
  forFramePreview?: boolean;
  previewTimeSec?: number;
}

/**
 * Generates an Advanced SubStation Alpha (ASS v4.00+) file string for libass rendering.
 * Supports full Vietnamese UTF-8 diacritics, positioning, opaque pill background boxes,
 * outlines, drop shadows, fade transitions, trim offsets, and speed scaling.
 */
export function generateAssSubtitle(
  layers: VideoTextLayer[] | null | undefined,
  options: GenerateAssOptions
): string | null {
  if (!Array.isArray(layers) || layers.length === 0) return null;

  const activeLayers = layers.filter(
    (l) => l && typeof l.text === 'string' && l.text.trim().length > 0
  );
  if (activeLayers.length === 0) return null;

  const W = Math.max(64, Math.round(options.width || 1280));
  const H = Math.max(64, Math.round(options.height || 720));
  const shortScale = Math.min(W, H) / 720;
  const speed = Math.max(0.5, Math.min(2, Number(options.speed) || 1));
  const trimStart = Math.max(0, Number(options.trimStart) || 0);
  const rawTrimEnd = Number(options.trimEnd) || 0;
  const origEnd =
    rawTrimEnd > trimStart
      ? rawTrimEnd
      : Math.max(trimStart + 1, Number(options.durationSec) || 3600);
  const previewTimeSec = Math.max(0, Number(options.previewTimeSec) || 0);

  const styleLines: string[] = [];
  const eventLines: string[] = [];

  for (let i = 0; i < activeLayers.length; i++) {
    const layer = activeLayers[i];
    const styleName = `Layer_${i}`;

    let assStartSec = 0;
    let assEndSec = 10;

    if (options.forFramePreview) {
      const visibleNow =
        previewTimeSec >= layer.startSec &&
        (layer.endSec <= layer.startSec || previewTimeSec <= layer.endSec);
      if (!visibleNow) continue;
      assStartSec = 0;
      assEndSec = 10;
    } else {
      const cStart = Math.max(trimStart, layer.startSec || 0);
      const cEnd =
        layer.endSec > layer.startSec ? Math.min(origEnd, layer.endSec) : origEnd;
      if (cEnd <= cStart) continue;
      assStartSec = (cStart - trimStart) / speed;
      assEndSec = (cEnd - trimStart) / speed;
    }

    const fontSizePx = Math.max(14, Math.round((layer.fontSize || 48) * shortScale));
    const primaryColour = hexToAssColor(layer.color || '#FFFFFF', 0);
    const boldFlag = layer.bold ? -1 : 0;
    const italicFlag = layer.italic ? -1 : 0;
    const hasBgBox = Boolean(layer.bgColor) && (layer.bgOpacity || 0) > 0;

    let borderStyle = 1;
    let outlineColour = hexToAssColor(layer.outlineColor || '#000000', 0);
    let backColour = '&H80000000';
    let outline = Number(((layer.outlineWidth ?? 3) * shortScale).toFixed(1));
    let shadow =
      (layer.outlineWidth ?? 3) > 0
        ? Math.max(1, Number((shortScale * 1.5).toFixed(1)))
        : 0;

    if (hasBgBox && layer.bgColor) {
      borderStyle = 3;
      const bgAlpha = Math.round((1 - Math.max(0, Math.min(100, layer.bgOpacity)) / 100) * 255);
      outlineColour = hexToAssColor(layer.bgColor, bgAlpha);
      backColour = '&H00000000';
      outline = Math.max(4, Math.round(fontSizePx * 0.24));
      shadow = 0;
    }

    styleLines.push(
      `Style: ${styleName},sans-serif,${fontSizePx},${primaryColour},&H000000FF,${outlineColour},${backColour},${boldFlag},${italicFlag},0,0,100,100,0,0,${borderStyle},${outline},${shadow},5,16,16,16,1`
    );

    const px = Math.round(Math.max(0, Math.min(1, layer.x ?? 0.5)) * W);
    const py = Math.round(Math.max(0, Math.min(1, layer.y ?? 0.78)) * H);
    const fadeTag = !options.forFramePreview && layer.fade ? '\\fad(250,250)' : '';
    const override = `{\\an5\\pos(${px},${py})${fadeTag}}`;
    const body = sanitizeAssText(layer.text.trim());

    eventLines.push(
      `Dialogue: 0,${formatAssTime(assStartSec)},${formatAssTime(assEndSec)},${styleName},,0,0,0,,${override}${body}`
    );
  }

  if (eventLines.length === 0) return null;

  return [
    '[Script Info]',
    'ScriptType: v4.00+',
    `PlayResX: ${W}`,
    `PlayResY: ${H}`,
    'WrapStyle: 2',
    'ScaledBorderAndShadow: yes',
    '',
    '[V4+ Styles]',
    'Format: Name, Fontname, Fontsize, PrimaryColour, SecondaryColour, OutlineColour, BackColour, Bold, Italic, Underline, StrikeOut, ScaleX, ScaleY, Spacing, Angle, BorderStyle, Outline, Shadow, Alignment, MarginL, MarginR, MarginV, Encoding',
    ...styleLines,
    '',
    '[Events]',
    'Format: Layer, Start, End, Style, Name, MarginL, MarginR, MarginV, Effect, Text',
    ...eventLines,
    '',
  ].join('\n');
}
