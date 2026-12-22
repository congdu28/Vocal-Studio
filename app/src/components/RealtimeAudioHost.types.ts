import { StudioParams } from '../types/studio';
import { RealtimeMonitorMode } from '../audio/realtimeDspSource';

export interface RealtimeTickEvent {
  time: number;
  playing: boolean;
  peakL: number;
  peakR: number;
}

export interface RealtimeAudioHandle {
  loadVocalFromFile: (
    uri: string,
    options?: { preservePosition?: boolean }
  ) => Promise<void>;
  loadBeatFromFile: (uri: string) => Promise<void>;
  clearVocal: () => void;
  clearBeat: () => void;
  play: (atSec?: number) => void;
  pause: () => void;
  seek: (sec: number) => void;
  setParams: (params: StudioParams) => void;
  setMonitorMode: (mode: RealtimeMonitorMode) => void;
  setTrim: (startSec: number, endSec: number) => void;
  setPlaybackRate: (rate: number) => void;
}

export interface RealtimeAudioHostProps {
  onVocalReady: (info: { duration: number; peaks: number[] }) => void;
  onBeatReady: (info: { duration: number }) => void;
  onTick: (tick: RealtimeTickEvent) => void;
  onEnded: (time: number) => void;
  onError: (message: string) => void;
}
