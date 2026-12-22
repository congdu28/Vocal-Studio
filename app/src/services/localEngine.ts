// Platform-specific resolution:
// - Android / iOS: Metro automatically loads localEngine.native.ts (munim-ffmpeg)
// - Web: Metro automatically loads localEngine.web.ts (stub, no native bundle)
export * from './localEngine.web';
