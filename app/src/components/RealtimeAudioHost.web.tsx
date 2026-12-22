import { forwardRef, useEffect, useImperativeHandle, useRef } from 'react';
import {
  createStudioDspRuntime,
  RealtimeAudioEvent,
  StudioDspRuntime,
} from '../audio/realtimeDspSource';
import {
  RealtimeAudioHandle,
  RealtimeAudioHostProps,
} from './RealtimeAudioHost.types';

/**
 * Direct Web Audio API host on Expo Web (zero WebView overhead).
 */
export const RealtimeAudioHost = forwardRef<RealtimeAudioHandle, RealtimeAudioHostProps>(
  function RealtimeAudioHost({ onVocalReady, onBeatReady, onTick, onEnded, onError }, ref) {
    const runtimeRef = useRef<StudioDspRuntime | null>(null);
    const callbacksRef = useRef({ onVocalReady, onBeatReady, onTick, onEnded, onError });
    callbacksRef.current = { onVocalReady, onBeatReady, onTick, onEnded, onError };

    const getRuntime = () => {
      if (runtimeRef.current) return runtimeRef.current;
      runtimeRef.current = createStudioDspRuntime((msg: RealtimeAudioEvent) => {
        switch (msg.type) {
          case 'vocalReady':
            callbacksRef.current.onVocalReady({
              duration: Number(msg.duration || 0),
              peaks: Array.isArray(msg.peaks) ? msg.peaks : [],
            });
            break;
          case 'beatReady':
            callbacksRef.current.onBeatReady({
              duration: Number(msg.duration || 0),
            });
            break;
          case 'tick':
            callbacksRef.current.onTick({
              time: Number(msg.time || 0),
              playing: Boolean(msg.playing),
              peakL: Number(msg.peakL || 0),
              peakR: Number(msg.peakR || 0),
            });
            break;
          case 'ended':
            callbacksRef.current.onEnded(Number(msg.time || 0));
            break;
          case 'error':
            callbacksRef.current.onError(msg.message || 'Lỗi Web Audio realtime.');
            break;
        }
      });
      return runtimeRef.current;
    };

    useEffect(() => {
      return () => {
        runtimeRef.current?.dispose();
        runtimeRef.current = null;
      };
    }, []);

    useImperativeHandle(ref, () => ({
      loadVocalFromFile: async (uri, opts) => {
        try {
          const res = await fetch(uri);
          const buf = await res.arrayBuffer();
          await getRuntime().loadArrayBuffer('vocal', buf, opts);
        } catch (err: any) {
          callbacksRef.current.onError(err?.message || 'Không tải được âm thanh.');
        }
      },
      loadBeatFromFile: async (uri) => {
        try {
          const res = await fetch(uri);
          const buf = await res.arrayBuffer();
          await getRuntime().loadArrayBuffer('beat', buf);
        } catch (err: any) {
          callbacksRef.current.onError(err?.message || 'Không tải được nhạc beat.');
        }
      },
      clearVocal: () => runtimeRef.current?.clearSlot('vocal'),
      clearBeat: () => runtimeRef.current?.clearSlot('beat'),
      play: (atSec) => {
        void getRuntime().play(atSec);
      },
      pause: () => runtimeRef.current?.pause(),
      seek: (sec) => getRuntime().seek(sec),
      setParams: (params) => getRuntime().setParams(params),
      setMonitorMode: (mode) => getRuntime().setMonitorMode(mode),
      setTrim: (startSec, endSec) => getRuntime().setTrim(startSec, endSec),
      setPlaybackRate: (rate) => getRuntime().setPlaybackRate(rate),
    }));

    return null;
  }
);
