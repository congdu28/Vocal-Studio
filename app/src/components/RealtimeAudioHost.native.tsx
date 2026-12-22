import React, { forwardRef, useImperativeHandle, useMemo, useRef } from 'react';
import { View } from 'react-native';
import { WebView } from 'react-native-webview';
import { File as ExpoFile } from 'expo-file-system';
import {
  getRealtimeWebViewHtml,
  RealtimeAudioEvent,
} from '../audio/realtimeDspSource';
import {
  RealtimeAudioHandle,
  RealtimeAudioHostProps,
} from './RealtimeAudioHost.types';

const WebViewCompat = WebView as unknown as React.ComponentType<any>;
const CHUNK_SIZE = 256 * 1024; // 256 KB base64 chars per bridge hop

/**
 * Hidden native WebView hosting the 0ms Realtime Web Audio DSP engine.
 * Reads local file:// audio in chunks via expo-file-system to avoid WebView CORS/file:// limits.
 */
export const RealtimeAudioHost = forwardRef<RealtimeAudioHandle, RealtimeAudioHostProps>(
  function RealtimeAudioHost({ onVocalReady, onBeatReady, onTick, onEnded, onError }, ref) {
    const webViewRef = useRef<any>(null);
    const readyRef = useRef(false);
    const queueRef = useRef<string[]>([]);
    const loadSeqRef = useRef<{ vocal: number; beat: number }>({ vocal: 0, beat: 0 });

    const callbacksRef = useRef({ onVocalReady, onBeatReady, onTick, onEnded, onError });
    callbacksRef.current = { onVocalReady, onBeatReady, onTick, onEnded, onError };

    const html = useMemo(() => getRealtimeWebViewHtml(), []);

    const inject = (js: string) => {
      if (!readyRef.current || !webViewRef.current) {
        queueRef.current.push(js);
        return;
      }
      webViewRef.current.injectJavaScript(`${js};true;`);
    };

    const sendCmd = (cmd: Record<string, any>) => {
      inject(`window.__VS_CMD && window.__VS_CMD(${JSON.stringify(cmd)})`);
    };

    const streamFileToSlot = async (
      slot: 'vocal' | 'beat',
      uri: string,
      preservePosition = false
    ) => {
      const seq = ++loadSeqRef.current[slot];
      try {
        const file = new ExpoFile(uri);
        if (!file.exists) {
          throw new Error('Không tìm thấy tệp âm thanh tạm.');
        }
        const b64 = await file.base64();
        if (loadSeqRef.current[slot] !== seq) return;

        inject(`window.__VS_CHUNK_START && window.__VS_CHUNK_START('${slot}')`);
        for (let i = 0; i < b64.length; i += CHUNK_SIZE) {
          if (loadSeqRef.current[slot] !== seq) return;
          const chunk = b64.slice(i, i + CHUNK_SIZE);
          inject(`window.__VS_CHUNK_ADD && window.__VS_CHUNK_ADD('${slot}',${JSON.stringify(chunk)})`);
          // Yield briefly to UI thread on large files
          if (i > 0 && i % (CHUNK_SIZE * 4) === 0) {
            await new Promise((r) => setTimeout(r, 4));
          }
        }
        if (loadSeqRef.current[slot] !== seq) return;
        inject(
          `window.__VS_CHUNK_END && window.__VS_CHUNK_END('${slot}',${preservePosition ? 'true' : 'false'})`
        );
      } catch (err: any) {
        if (loadSeqRef.current[slot] === seq) {
          callbacksRef.current.onError(err?.message || 'Lỗi nạp âm thanh realtime.');
        }
      }
    };

    useImperativeHandle(ref, () => ({
      loadVocalFromFile: (uri, opts) =>
        streamFileToSlot('vocal', uri, Boolean(opts?.preservePosition)),
      loadBeatFromFile: (uri) => streamFileToSlot('beat', uri, false),
      clearVocal: () => {
        loadSeqRef.current.vocal += 1;
        sendCmd({ type: 'clear', slot: 'vocal' });
      },
      clearBeat: () => {
        loadSeqRef.current.beat += 1;
        sendCmd({ type: 'clear', slot: 'beat' });
      },
      play: (atSec) => sendCmd({ type: 'play', atSec }),
      pause: () => sendCmd({ type: 'pause' }),
      seek: (sec) => sendCmd({ type: 'seek', sec }),
      setParams: (params) => sendCmd({ type: 'params', params }),
      setMonitorMode: (mode) => sendCmd({ type: 'monitor', mode }),
      setTrim: (startSec, endSec) => sendCmd({ type: 'trim', startSec, endSec }),
      setPlaybackRate: (rate) => sendCmd({ type: 'rate', rate }),
    }));

    const handleMessage = (event: { nativeEvent: { data: string } }) => {
      let msg: RealtimeAudioEvent | null = null;
      try {
        msg = JSON.parse(event.nativeEvent.data);
      } catch {
        return;
      }
      if (!msg) return;

      switch (msg.type) {
        case 'booted': {
          readyRef.current = true;
          const pending = queueRef.current.splice(0, queueRef.current.length);
          pending.forEach((js) => webViewRef.current?.injectJavaScript(`${js};true;`));
          break;
        }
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
          callbacksRef.current.onError(msg.message || 'Lỗi bộ xử lý âm thanh realtime.');
          break;
      }
    };

    return (
      <View
        pointerEvents="none"
        style={{
          position: 'absolute',
          width: 1,
          height: 1,
          opacity: 0,
          left: -9999,
          top: -9999,
          overflow: 'hidden',
        }}
      >
        <WebViewCompat
          ref={webViewRef}
          source={{ html }}
          originWhitelist={['*']}
          javaScriptEnabled
          mediaPlaybackRequiresUserAction={false}
          allowsInlineMediaPlayback
          onMessage={handleMessage}
          scrollEnabled={false}
        />
      </View>
    );
  }
);
