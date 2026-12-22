import React, { useEffect, useRef, useState } from 'react';
import {
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { SafeAreaView, useSafeAreaInsets } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { useVideoPlayer } from 'expo-video';
import { COLORS, RADIUS, SQUIRCLE, TOUCH, TYPE } from '../constants/theme';
import { INITIAL_PARAMS, PRESETS } from '../constants/presets';
import { APP_VERSION } from '../constants/version';
import { pickAnyMediaFile, pickImageFromGallery, pickVideoFromGallery } from '../utils/media';
import {
  AiCapabilities,
  EngineMode,
  ExportQuality,
  OutputFormat,
  ProcessingProgress,
  ReleaseInfo,
  RenderResponse,
  SelectedMedia,
  StudioParams,
  StudioPreset,
  StudioTab,
  VisualizerStyle,
} from '../types/studio';
import {
  checkHealth,
  getDefaultEngineMode,
  getDefaultServerUrl,
  isCancelledError,
  isLocalEngineSupported,
  loadSavedEngineMode,
  loadSavedServerUrl,
  requestPrepareBeatAudio,
  requestPrepareRealtimeAudio,
  requestRender,
  requestVisualizer,
  saveEngineMode,
  saveServerUrl,
} from '../services/api';
import { cleanupOldStudioCache } from '../services/cacheManager';
import {
  deleteCustomPreset,
  loadCustomPresets,
  saveCustomPreset,
} from '../services/customPresets';
import { checkLatestRelease } from '../services/updater';
import { RealtimeMonitorMode } from '../audio/realtimeDspSource';
import {
  RealtimeAudioHandle,
  RealtimeAudioHost,
  RealtimeTickEvent,
} from '../components/RealtimeAudioHost';
import { AmbientBackdrop } from '../components/AmbientBackdrop';
import { GlassSurface, SoftGlassCard } from '../components/GlassSurface';
import { StudioStage } from '../components/StudioStage';
import { WaveformView } from '../components/WaveformView';
import { StudioEditorDock } from '../components/StudioEditorDock';
import { ExportSheet } from '../components/ExportSheet';
import { SavePresetModal } from '../components/SavePresetModal';
import { ProcessingProgressCard } from '../components/ProcessingProgressCard';
import { RecorderStudio } from '../components/RecorderStudio';
import { VocalSeparatorPanel } from '../components/VocalSeparatorPanel';
import { SettingsPanel } from '../components/SettingsPanel';
import { UpdateModal } from '../components/UpdateModal';

const MAX_HISTORY = 30;

export function StudioScreen() {
  const insets = useSafeAreaInsets();

  const [activeTab, setActiveTab] = useState<StudioTab>('studio');
  const [engineMode, setEngineMode] = useState<EngineMode>(getDefaultEngineMode());
  const [serverUrl, setServerUrl] = useState(getDefaultServerUrl());
  const [serverOnline, setServerOnline] = useState<boolean | null>(null);
  const [aiCapabilities, setAiCapabilities] = useState<AiCapabilities | undefined>(undefined);

  const [releaseInfo, setReleaseInfo] = useState<ReleaseInfo | null>(null);
  const [updateModalOpen, setUpdateModalOpen] = useState(false);

  const [customPresets, setCustomPresets] = useState<StudioPreset[]>([]);
  const [savePresetModalOpen, setSavePresetModalOpen] = useState(false);

  const [media, setMedia] = useState<SelectedMedia | null>(null);
  const [beat, setBeat] = useState<SelectedMedia | null>(null);
  const [waveformPeaks, setWaveformPeaks] = useState<number[] | null>(null);
  const [durationSec, setDurationSec] = useState(0);

  const [params, setParams] = useState<StudioParams>(INITIAL_PARAMS);
  const [pastHistory, setPastHistory] = useState<StudioParams[]>([]);
  const [futureHistory, setFutureHistory] = useState<StudioParams[]>([]);
  const pendingDragSnapshotRef = useRef<StudioParams | null>(null);
  const paramsRef = useRef<StudioParams>(params);
  paramsRef.current = params;

  const [trimStartText, setTrimStartText] = useState('0');
  const [trimEndText, setTrimEndText] = useState('0');

  const [exportOpen, setExportOpen] = useState(false);
  const [outputFormat, setOutputFormat] = useState<OutputFormat>('mp4');
  const [exportQuality, setExportQuality] = useState<ExportQuality>('standard');
  const [visualizerStyle, setVisualizerStyle] = useState<VisualizerStyle>('wave');
  const [visualizerBgImage, setVisualizerBgImage] = useState<SelectedMedia | null>(null);

  // Realtime Audio Engine state
  const audioEngineRef = useRef<RealtimeAudioHandle | null>(null);
  const [rtReady, setRtReady] = useState(false);
  const [rtPreparing, setRtPreparing] = useState(false);
  const [rtProgress, setRtProgress] = useState<ProcessingProgress | null>(null);
  const [rtPreparingLabel, setRtPreparingLabel] = useState('Đang nạp âm thanh...');
  const rtCancelRef = useRef<(() => void) | null>(null);
  const prepSeqRef = useRef(0);
  const loadedBakeKeyRef = useRef<string>('');

  const [isPlaying, setIsPlaying] = useState(false);
  const isPlayingRef = useRef(false);
  isPlayingRef.current = isPlaying;
  const [currentTimeSec, setCurrentTimeSec] = useState(0);
  const currentTimeRef = useRef(0);
  currentTimeRef.current = currentTimeSec;
  const [monitorMode, setMonitorMode] = useState<RealtimeMonitorMode>('after');
  const [peakL, setPeakL] = useState(0);
  const [peakR, setPeakR] = useState(0);

  const [videoError, setVideoError] = useState(false);

  const [renderLoading, setRenderLoading] = useState(false);
  const [renderProgress, setRenderProgress] = useState<ProcessingProgress | null>(null);
  const renderCancelRef = useRef<(() => void) | null>(null);
  const [renderResult, setRenderResult] = useState<RenderResponse | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  // Full-length muted video player synced to Realtime Web Audio master clock
  const videoPlayer = useVideoPlayer(
    media?.isVideo ? media.uri : null,
    (p) => {
      p.muted = true;
      p.loop = false;
      p.audioMixingMode = 'mixWithOthers';
    }
  );
  const videoPlayerRef = useRef(videoPlayer);
  videoPlayerRef.current = videoPlayer;

  useEffect(() => {
    setVideoError(false);
    if (!videoPlayer) return;
    const sub = videoPlayer.addListener('statusChange', ({ status }) => {
      if (status === 'error') setVideoError(true);
      else if (status === 'readyToPlay') setVideoError(false);
    });
    return () => {
      sub.remove();
    };
  }, [videoPlayer, media?.uri]);

  // Startup: load engineMode, server URL, custom presets, auto cleanup >24h cache, check update
  useEffect(() => {
    let cancelled = false;
    void cleanupOldStudioCache();

    (async () => {
      const savedPresets = await loadCustomPresets();
      if (!cancelled) setCustomPresets(savedPresets);
    })();

    (async () => {
      const savedMode = await loadSavedEngineMode();
      const saved = await loadSavedServerUrl();
      if (cancelled) return;
      setEngineMode(savedMode);
      setServerUrl(saved);
      if (savedMode === 'server') {
        try {
          const h = await checkHealth(saved);
          if (!cancelled) {
            setServerOnline(true);
            setAiCapabilities(h.aiCapabilities);
          }
        } catch {
          if (!cancelled) setServerOnline(false);
        }
      } else {
        setServerOnline(true);
      }
    })();

    (async () => {
      try {
        const latest = await checkLatestRelease();
        if (!cancelled) setReleaseInfo(latest);
      } catch {
        // silent
      }
    })();

    return () => {
      cancelled = true;
    };
  }, []);

  const pausePlayback = () => {
    audioEngineRef.current?.pause();
    try {
      videoPlayerRef.current?.pause();
    } catch {
      // ignore
    }
    setIsPlaying(false);
    setPeakL(0);
    setPeakR(0);
  };

  // Helper: prepare full-length realtime audio (only re-runs FFmpeg when media / pitch / isolateVocal changes!)
  const prepareAndLoadVocal = async (
    targetMedia: SelectedMedia,
    opts: { pitchSemitones: number; isolateVocal: boolean; preservePosition?: boolean; label?: string }
  ) => {
    const seq = ++prepSeqRef.current;
    rtCancelRef.current?.();
    rtCancelRef.current = null;

    const bakeKey = `${targetMedia.uri}|p=${opts.pitchSemitones.toFixed(1)}|iso=${opts.isolateVocal ? 1 : 0}|m=${engineMode}`;
    if (bakeKey === loadedBakeKeyRef.current && opts.preservePosition) {
      return;
    }

    setRtPreparing(true);
    setRtPreparingLabel(opts.label || 'Đang nạp âm thanh...');
    setRtProgress({ fraction: 0, percent: 0, speed: 0, stage: opts.label || 'Đang nạp âm thanh...' });
    setErrorMsg(null);

    try {
      const res = await requestPrepareRealtimeAudio({
        engineMode,
        serverUrl,
        media: targetMedia,
        pitchSemitones: opts.pitchSemitones,
        isolateVocal: opts.isolateVocal,
        onProgress: (p) => {
          if (prepSeqRef.current === seq) setRtProgress(p);
        },
        onCancelReady: (fn) => {
          if (prepSeqRef.current === seq) rtCancelRef.current = fn;
        },
      });
      if (prepSeqRef.current !== seq) return;

      loadedBakeKeyRef.current = bakeKey;
      const actualIsVideo = Boolean(res.probe.hasVideo);
      if (actualIsVideo) {
        setOutputFormat((prev) => (prev === 'visualizer' ? prev : 'mp4'));
      } else {
        setOutputFormat((prev) => (prev === 'mp4' ? 'mp3' : prev));
      }
      if (res.probe.duration > 0) {
        setDurationSec(res.probe.duration);
      }
      setMedia((prev) =>
        prev && prev.uri === targetMedia.uri
          ? {
              ...prev,
              isVideo: actualIsVideo,
              durationSec: res.probe.duration || prev.durationSec,
            }
          : prev
      );

      audioEngineRef.current?.setParams(paramsRef.current);
      audioEngineRef.current?.setMonitorMode(monitorMode);
      audioEngineRef.current?.setTrim(paramsRef.current.trimStart, paramsRef.current.trimEnd);

      await audioEngineRef.current?.loadVocalFromFile(res.vocalAudioUri, {
        preservePosition: Boolean(opts.preservePosition),
      });

      if (res.beatAudioUri) {
        await audioEngineRef.current?.loadBeatFromFile(res.beatAudioUri);
      } else if (!beat) {
        audioEngineRef.current?.clearBeat();
      }
    } catch (err: any) {
      if (prepSeqRef.current === seq && !isCancelledError(err)) {
        const msg = err?.message || 'Không nạp được âm thanh để chỉnh realtime.';
        setErrorMsg(msg);
        if (/fetch|network|abort/i.test(msg)) setServerOnline(false);
      }
    } finally {
      if (prepSeqRef.current === seq) {
        rtCancelRef.current = null;
        setRtProgress(null);
        setRtPreparing(false);
      }
    }
  };

  // Load new media into full-length Realtime Studio automatically on pick!
  useEffect(() => {
    if (!media) {
      prepSeqRef.current += 1;
      rtCancelRef.current?.();
      loadedBakeKeyRef.current = '';
      audioEngineRef.current?.clearVocal();
      setRtReady(false);
      setRtPreparing(false);
      setWaveformPeaks(null);
      setDurationSec(0);
      setCurrentTimeSec(0);
      setIsPlaying(false);
      setPeakL(0);
      setPeakR(0);
      setRenderResult(null);
      setErrorMsg(null);
      return;
    }

    if (media.isVideo) setOutputFormat('mp4');
    else setOutputFormat((prev) => (prev === 'mp4' ? 'mp3' : prev));

    setRtReady(false);
    setRenderResult(null);
    setCurrentTimeSec(0);
    setDurationSec(media.durationSec || 0);
    setTrimStartText('0');
    setTrimEndText('0');
    setParams((prev) => ({ ...prev, trimStart: 0, trimEnd: 0 }));
    setErrorMsg(null);

    if (engineMode === 'local' || serverOnline !== false) {
      void prepareAndLoadVocal(media, {
        pitchSemitones: paramsRef.current.pitchSemitones,
        isolateVocal: paramsRef.current.isolateVocal,
        preservePosition: false,
        label: media.isVideo ? 'Đang nạp video & âm thanh...' : 'Đang nạp bài hát...',
      });
    }
  }, [media?.uri, engineMode]);

  // Load/clear karaoke beat into Realtime Engine
  useEffect(() => {
    if (!beat) {
      if (!paramsRef.current.isolateVocal) {
        audioEngineRef.current?.clearBeat();
      }
      return;
    }
    let cancelled = false;
    (async () => {
      try {
        const beatUri = await requestPrepareBeatAudio({ engineMode, beat });
        if (!cancelled) {
          await audioEngineRef.current?.loadBeatFromFile(beatUri);
        }
      } catch (err: any) {
        if (!cancelled) {
          setErrorMsg(err?.message || 'Không nạp được file Beat karaoke.');
        }
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [beat?.uri, engineMode]);

  // Pause realtime playback when switching away from Studio tab or opening Export sheet
  useEffect(() => {
    if (activeTab !== 'studio' || exportOpen) {
      pausePlayback();
    }
  }, [activeTab, exportOpen]);

  // Realtime Audio Engine callbacks
  const handleVocalReady = ({ duration, peaks }: { duration: number; peaks: number[] }) => {
    if (duration > 0) setDurationSec(duration);
    if (peaks.length >= 24) setWaveformPeaks(peaks);
    setRtReady(true);
    setRtPreparing(false);
    audioEngineRef.current?.setParams(paramsRef.current);
    audioEngineRef.current?.setMonitorMode(monitorMode);
    audioEngineRef.current?.setTrim(paramsRef.current.trimStart, paramsRef.current.trimEnd);
  };

  const handleAudioTick = (tick: RealtimeTickEvent) => {
    setCurrentTimeSec(tick.time);
    setIsPlaying(tick.playing);
    setPeakL(tick.peakL);
    setPeakR(tick.peakR);

    if (media?.isVideo && videoPlayerRef.current && !videoError) {
      try {
        if (!tick.playing) {
          if (videoPlayerRef.current.playing) videoPlayerRef.current.pause();
        } else {
          if (!videoPlayerRef.current.playing) videoPlayerRef.current.play();
          const vTime = videoPlayerRef.current.currentTime || 0;
          if (Math.abs(vTime - tick.time) > 0.28) {
            videoPlayerRef.current.currentTime = tick.time;
          }
        }
      } catch {
        // ignore player sync edge cases
      }
    }
  };

  const handleAudioEnded = (endTime: number) => {
    setIsPlaying(false);
    setCurrentTimeSec(endTime);
    setPeakL(0);
    setPeakR(0);
    try {
      videoPlayerRef.current?.pause();
    } catch {
      // ignore
    }
  };

  const handleTogglePlay = () => {
    if (!media || !rtReady) return;
    if (isPlayingRef.current) {
      pausePlayback();
      return;
    }

    const total = durationSec || media.durationSec || 0;
    const tStart = paramsRef.current.trimStart || 0;
    const tEnd =
      paramsRef.current.trimEnd > tStart && paramsRef.current.trimEnd < total
        ? paramsRef.current.trimEnd
        : total;
    let startAt = currentTimeRef.current;
    if (startAt < tStart || (tEnd > 0 && startAt >= tEnd - 0.12)) {
      startAt = tStart;
      setCurrentTimeSec(startAt);
    }

    audioEngineRef.current?.play(startAt);
    if (media.isVideo && videoPlayerRef.current && !videoError) {
      try {
        videoPlayerRef.current.currentTime = startAt;
        videoPlayerRef.current.play();
      } catch {
        // ignore
      }
    }
    setIsPlaying(true);
  };

  const handleSeekSec = (sec: number) => {
    const total = durationSec || media?.durationSec || 0;
    if (total <= 0) return;
    const clamped = Math.max(0, Math.min(total, sec));
    setCurrentTimeSec(clamped);
    audioEngineRef.current?.seek(clamped);
    if (media?.isVideo && videoPlayerRef.current && !videoError) {
      try {
        videoPlayerRef.current.currentTime = clamped;
      } catch {
        // ignore
      }
    }
  };

  const handleSkipBy = (deltaSec: number) => {
    handleSeekSec(currentTimeRef.current + deltaSec);
  };

  const handleChangeMonitorMode = (mode: RealtimeMonitorMode) => {
    setMonitorMode(mode);
    audioEngineRef.current?.setMonitorMode(mode);
  };

  // Undo / Redo helpers (immediately push to realtime DSP!)
  const pushSnapshot = (snapshot: StudioParams) => {
    setPastHistory((prev) => [...prev.slice(-(MAX_HISTORY - 1)), snapshot]);
    setFutureHistory([]);
  };

  const applyAndSyncParams = (next: StudioParams) => {
    setParams(next);
    paramsRef.current = next;
    audioEngineRef.current?.setParams(next);
    audioEngineRef.current?.setTrim(next.trimStart, next.trimEnd);
  };

  const handleUndo = () => {
    setPastHistory((prev) => {
      if (prev.length === 0) return prev;
      const last = prev[prev.length - 1];
      setFutureHistory((f) => [paramsRef.current, ...f.slice(0, MAX_HISTORY - 1)]);
      applyAndSyncParams(last);
      setTrimStartText(String(last.trimStart));
      setTrimEndText(String(last.trimEnd));
      return prev.slice(0, -1);
    });
  };

  const handleRedo = () => {
    setFutureHistory((prev) => {
      if (prev.length === 0) return prev;
      const next = prev[0];
      setPastHistory((p) => [...p.slice(-(MAX_HISTORY - 1)), paramsRef.current]);
      applyAndSyncParams(next);
      setTrimStartText(String(next.trimStart));
      setTrimEndText(String(next.trimEnd));
      return prev.slice(1);
    });
  };

  const updateParam = <K extends keyof StudioParams>(
    key: K,
    val: StudioParams[K],
    commitImmediately = false
  ) => {
    const next: StudioParams = { ...paramsRef.current, [key]: val };
    if (commitImmediately) {
      pushSnapshot(paramsRef.current);
      pendingDragSnapshotRef.current = null;
      applyAndSyncParams(next);
      return;
    }
    if (!pendingDragSnapshotRef.current) {
      pendingDragSnapshotRef.current = paramsRef.current;
    }
    applyAndSyncParams(next);
  };

  const commitPendingHistory = () => {
    if (pendingDragSnapshotRef.current) {
      pushSnapshot(pendingDragSnapshotRef.current);
      pendingDragSnapshotRef.current = null;
    }
  };

  const handlePitchCommit = (nextPitch: number) => {
    if (!media) return;
    void prepareAndLoadVocal(media, {
      pitchSemitones: nextPitch,
      isolateVocal: paramsRef.current.isolateVocal,
      preservePosition: true,
      label: 'Đang đổi tone toàn bài...',
    });
  };

  const handleIsolateToggle = (nextIso: boolean) => {
    updateParam('isolateVocal', nextIso, true);
    if (!media) return;
    void prepareAndLoadVocal(media, {
      pitchSemitones: paramsRef.current.pitchSemitones,
      isolateVocal: nextIso,
      preservePosition: true,
      label: nextIso ? 'Đang tách giọng khỏi nhạc...' : 'Đang khôi phục âm thanh gốc...',
    });
  };

  const allPresets = [...PRESETS, ...customPresets];

  const handleSelectPreset = (preset: StudioPreset) => {
    pushSnapshot(paramsRef.current);
    const next: StudioParams = {
      ...paramsRef.current,
      ...preset.params,
      presetId: preset.id,
      pitchSemitones: paramsRef.current.pitchSemitones,
      syncMs: paramsRef.current.syncMs,
    };
    applyAndSyncParams(next);
  };

  const handleResetPreset = () => {
    const current = allPresets.find((p) => p.id === paramsRef.current.presetId) || PRESETS[0];
    pushSnapshot(paramsRef.current);
    const next: StudioParams = {
      ...paramsRef.current,
      ...current.params,
      presetId: current.id,
      trimStart: 0,
      trimEnd: 0,
    };
    setTrimStartText('0');
    setTrimEndText('0');
    applyAndSyncParams(next);
  };

  const handleSaveCustomPreset = async (name: string) => {
    const { preset, presets } = await saveCustomPreset(name, buildCurrentParams());
    setCustomPresets(presets);
    setParams((prev) => ({ ...prev, presetId: preset.id }));
  };

  const handleDeleteCustomPreset = async (id: string) => {
    const next = await deleteCustomPreset(id);
    setCustomPresets(next);
    if (paramsRef.current.presetId === id) {
      setParams((prev) => ({ ...prev, presetId: PRESETS[0].id }));
    }
  };

  const handleWaveformTrimChange = (startSec: number, endSec: number) => {
    if (!pendingDragSnapshotRef.current) {
      pendingDragSnapshotRef.current = paramsRef.current;
    }
    const cleanStart = Math.max(0, Number(startSec.toFixed(1)));
    const cleanEnd = endSec > cleanStart ? Number(endSec.toFixed(1)) : 0;
    setTrimStartText(String(cleanStart));
    setTrimEndText(String(cleanEnd));
    const next = { ...paramsRef.current, trimStart: cleanStart, trimEnd: cleanEnd };
    applyAndSyncParams(next);
  };

  const handleTrimStartTextChange = (v: string) => {
    setTrimStartText(v);
    const num = Math.max(0, parseFloat(v.replace(',', '.')) || 0);
    const next = { ...paramsRef.current, trimStart: num };
    applyAndSyncParams(next);
  };

  const handleTrimEndTextChange = (v: string) => {
    setTrimEndText(v);
    const num = Math.max(0, parseFloat(v.replace(',', '.')) || 0);
    const next = { ...paramsRef.current, trimEnd: num > paramsRef.current.trimStart ? num : 0 };
    applyAndSyncParams(next);
  };

  const buildCurrentParams = (): StudioParams => {
    const tStart = Math.max(0, parseFloat(trimStartText.replace(',', '.')) || 0);
    const tEnd = Math.max(0, parseFloat(trimEndText.replace(',', '.')) || 0);
    return {
      ...paramsRef.current,
      trimStart: tStart,
      trimEnd: tEnd > tStart ? tEnd : 0,
    };
  };

  const handleChangeEngineMode = async (next: EngineMode) => {
    const saved = await saveEngineMode(next);
    setEngineMode(saved);
    setErrorMsg(null);
    if (saved === 'server') {
      try {
        const h = await checkHealth(serverUrl);
        setServerOnline(true);
        setAiCapabilities(h.aiCapabilities);
      } catch {
        setServerOnline(false);
      }
    } else {
      setServerOnline(true);
    }
  };

  const handleSaveServer = async (url: string, online: boolean, caps?: AiCapabilities) => {
    const clean = await saveServerUrl(url);
    setServerUrl(clean);
    setServerOnline(online);
    if (caps) setAiCapabilities(caps);
  };

  const handlePickMedia = async () => {
    try {
      const picked = await pickAnyMediaFile('video-or-audio');
      if (picked) setMedia(picked);
    } catch (err) {
      console.warn('Picker error:', err);
    }
  };

  const handlePickVideo = async () => {
    try {
      const picked = await pickVideoFromGallery();
      if (picked) setMedia(picked);
    } catch (err) {
      console.warn('Video gallery error:', err);
    }
  };

  const handlePickVisualizerBg = async () => {
    try {
      const picked = await pickImageFromGallery();
      if (picked) setVisualizerBgImage(picked);
    } catch (err) {
      console.warn('Image picker error:', err);
    }
  };

  const handleRender = async () => {
    if (!media) return;
    setErrorMsg(null);
    setRenderLoading(true);
    setRenderProgress({
      fraction: 0,
      percent: 0,
      speed: 0,
      stage:
        outputFormat === 'visualizer'
          ? 'Đang chuẩn bị Video Sóng Âm 9:16...'
          : `Đang chuẩn bị xuất ${outputFormat.toUpperCase()}...`,
    });
    renderCancelRef.current = null;
    setRenderResult(null);
    try {
      const finalParams = buildCurrentParams();
      const res =
        outputFormat === 'visualizer'
          ? await requestVisualizer({
              engineMode,
              serverUrl,
              media,
              beat,
              bgImage: visualizerBgImage,
              params: finalParams,
              style: visualizerStyle,
              quality: exportQuality,
              onProgress: setRenderProgress,
              onCancelReady: (fn) => {
                renderCancelRef.current = fn;
              },
            })
          : await requestRender({
              engineMode,
              serverUrl,
              media,
              beat,
              params: finalParams,
              outputFormat: media.isVideo
                ? outputFormat
                : outputFormat === 'mp4'
                  ? 'mp3'
                  : outputFormat,
              quality: exportQuality,
              onProgress: setRenderProgress,
              onCancelReady: (fn) => {
                renderCancelRef.current = fn;
              },
            });
      setRenderResult(res);
      setServerOnline(true);
    } catch (err: any) {
      if (!isCancelledError(err)) {
        const msg = err?.message || 'Không xuất được file Studio.';
        setErrorMsg(msg);
        if (/fetch|network|abort/i.test(msg)) setServerOnline(false);
      }
    } finally {
      renderCancelRef.current = null;
      setRenderProgress(null);
      setRenderLoading(false);
    }
  };

  const handleRecordingReady = (vocal: SelectedMedia, recBeat: SelectedMedia | null) => {
    setMedia(vocal);
    if (recBeat) setBeat(recBeat);
    setActiveTab('studio');
  };

  const handleSeparatedVocal = (vocal: SelectedMedia) => {
    setMedia(vocal);
    setActiveTab('studio');
  };

  const handleSeparatedBeat = (sepBeat: SelectedMedia) => {
    setBeat(sepBeat);
    setActiveTab('record');
  };

  const canUndo = pastHistory.length > 0;
  const canRedo = futureHistory.length > 0;
  const topToolbarHeight = 62;
  const tabBottomOffset = Math.max(insets.bottom, 12);
  const tabBarHeight = 62;

  return (
    <SafeAreaView style={styles.safeArea} edges={['top', 'left', 'right']}>
      <View style={styles.root}>
        {/* Atmospheric Soft Glass Midnight Backdrop */}
        <AmbientBackdrop />

        {/* Always-mounted 0ms Realtime Web Audio DSP Engine */}
        <RealtimeAudioHost
          ref={audioEngineRef}
          onVocalReady={handleVocalReady}
          onBeatReady={() => {}}
          onTick={handleAudioTick}
          onEnded={handleAudioEnded}
          onError={(msg) => setErrorMsg(msg)}
        />

        {/* MAIN CONTENT */}
        <ScrollView
          style={styles.scroll}
          contentContainerStyle={[
            styles.scrollContent,
            {
              paddingTop: topToolbarHeight + 12,
              paddingBottom: tabBarHeight + tabBottomOffset + 28,
            },
          ]}
          keyboardShouldPersistTaps="handled"
        >
          <View style={styles.innerContainer}>
            {/* Subtle Update Banner */}
            {releaseInfo?.hasUpdate ? (
              <Pressable
                onPress={() => setUpdateModalOpen(true)}
                style={styles.updateBanner}
              >
                <Ionicons name="cloud-download-outline" size={18} color={COLORS.accent} />
                <Text style={styles.updateBannerText}>
                  Có bản cập nhật mới <Text style={styles.monoBold}>{releaseInfo.latestVersion}</Text>
                </Text>
                <Ionicons name="chevron-forward" size={16} color={COLORS.labelSecondary} />
              </Pressable>
            ) : null}

            {/* Subtle Offline Warning — chỉ hiện khi đang chọn chế độ Máy chủ PC */}
            {engineMode === 'server' &&
            serverOnline === false &&
            activeTab !== 'settings' &&
            activeTab !== 'record' ? (
              <Pressable
                onPress={() => setActiveTab('settings')}
                style={styles.offlineBanner}
              >
                <Ionicons name="wifi-outline" size={18} color={COLORS.warning} />
                <Text style={styles.offlineBannerText}>
                  {isLocalEngineSupported
                    ? 'Chưa kết nối máy chủ PC. Chạm để cấu hình IP hoặc chuyển về xử lý Offline.'
                    : 'Chưa kết nối máy chủ FFmpeg. Chạm để cấu hình IP.'}
                </Text>
              </Pressable>
            ) : null}

            {/* TAB 1: PRO REALTIME STUDIO (Zen when empty, Unified Liquid Glass when loaded) */}
            {activeTab === 'studio' ? (
              !media ? (
                <StudioStage
                  media={null}
                  videoPlayer={null}
                  videoError={false}
                  isPlaying={false}
                  isReady={false}
                  preparing={false}
                  monitorMode={monitorMode}
                  peakL={0}
                  peakR={0}
                  onTogglePlay={handleTogglePlay}
                  onChangeMonitorMode={handleChangeMonitorMode}
                  onPickMedia={handlePickMedia}
                  onPickVideo={handlePickVideo}
                  onGoRecord={() => setActiveTab('record')}
                  onClearMedia={() => setMedia(null)}
                />
              ) : (
                <>
                  {/* Unified Stage + Full-Length Timeline inside ONE Soft Glass Hero */}
                  <SoftGlassCard style={styles.unifiedHero}>
                    <StudioStage
                      media={media}
                      videoPlayer={videoPlayer}
                      videoError={videoError}
                      isPlaying={isPlaying}
                      isReady={rtReady}
                      preparing={rtPreparing}
                      preparingLabel={rtPreparingLabel}
                      monitorMode={monitorMode}
                      peakL={peakL}
                      peakR={peakR}
                      onTogglePlay={handleTogglePlay}
                      onChangeMonitorMode={handleChangeMonitorMode}
                      onPickMedia={handlePickMedia}
                      onPickVideo={handlePickVideo}
                      onGoRecord={() => setActiveTab('record')}
                      onClearMedia={() => setMedia(null)}
                    />

                    <WaveformView
                      mediaName={media.name}
                      peaks={waveformPeaks}
                      durationSec={durationSec}
                      currentTimeSec={currentTimeSec}
                      trimStartSec={params.trimStart}
                      trimEndSec={params.trimEnd}
                      isPlaying={isPlaying}
                      isReady={rtReady}
                      preparing={rtPreparing}
                      monitorMode={monitorMode}
                      onTogglePlay={handleTogglePlay}
                      onSkipBy={handleSkipBy}
                      onSeekSec={handleSeekSec}
                      onChangeTrim={handleWaveformTrimChange}
                      onCommitTrim={commitPendingHistory}
                    />
                  </SoftGlassCard>

                  {rtPreparing && !rtReady ? (
                    <View style={{ marginTop: 14 }}>
                      <ProcessingProgressCard
                        progress={rtProgress}
                        fallbackLabel={rtPreparingLabel}
                        onCancel={() => rtCancelRef.current?.()}
                        compact
                      />
                    </View>
                  ) : null}

                  {errorMsg ? (
                    <View style={styles.errorBox}>
                      <Ionicons name="alert-circle-outline" size={18} color={COLORS.dangerText} />
                      <Text style={styles.errorText}>{errorMsg}</Text>
                    </View>
                  ) : null}

                  <StudioEditorDock
                    presets={allPresets}
                    customPresetsCount={customPresets.length}
                    params={params}
                    beat={beat}
                    trimStartText={trimStartText}
                    trimEndText={trimEndText}
                    aiCapabilities={aiCapabilities}
                    onSelectPreset={handleSelectPreset}
                    onOpenSavePreset={() => setSavePresetModalOpen(true)}
                    onUpdateParam={updateParam}
                    onCommitHistory={commitPendingHistory}
                    onPitchCommit={handlePitchCommit}
                    onIsolateToggle={handleIsolateToggle}
                    onSelectBeat={(nextBeat) => setBeat(nextBeat)}
                    onTrimStartChange={handleTrimStartTextChange}
                    onTrimEndChange={handleTrimEndTextChange}
                    onResetPreset={handleResetPreset}
                  />
                </>
              )
            ) : null}

            {/* TAB 2: RECORD */}
            {activeTab === 'record' ? (
              <RecorderStudio
                initialBeat={beat}
                onBeatChange={setBeat}
                onSendToStudio={handleRecordingReady}
              />
            ) : null}

            {/* TAB 3: SEPARATE */}
            {activeTab === 'separate' ? (
              <VocalSeparatorPanel
                engineMode={engineMode}
                serverUrl={serverUrl}
                aiCapabilities={aiCapabilities}
                onUseVocal={handleSeparatedVocal}
                onUseBeatForRecord={handleSeparatedBeat}
              />
            ) : null}

            {/* TAB 4: SETTINGS */}
            {activeTab === 'settings' ? (
              <SettingsPanel
                engineMode={engineMode}
                onChangeEngineMode={handleChangeEngineMode}
                serverUrl={serverUrl}
                serverOnline={serverOnline}
                aiCapabilities={aiCapabilities}
                releaseInfo={releaseInfo}
                onSaveServer={handleSaveServer}
                onReleaseUpdated={setReleaseInfo}
              />
            ) : null}
          </View>
        </ScrollView>

        {/* AIRY LIQUID GLASS TOP HEADER */}
        <GlassSurface
          intensity={58}
          variant="bar"
          style={[styles.topToolbar, { height: topToolbarHeight }]}
          contentStyle={styles.topToolbarContent}
        >
          <View style={styles.brandGroup}>
            <Text style={styles.brandTitle}>Vocal Studio</Text>
          </View>

          <View style={styles.toolbarActions}>
            {media ? (
              <>
                <Pressable
                  onPress={handleUndo}
                  disabled={!canUndo}
                  accessibilityLabel="Hoàn tác"
                  style={({ pressed }) => [
                    styles.toolbarIconBtn,
                    !canUndo && styles.disabledIcon,
                    pressed && { opacity: 0.7 },
                  ]}
                >
                  <Ionicons name="arrow-undo-outline" size={19} color={COLORS.label} />
                </Pressable>

                <Pressable
                  onPress={handleRedo}
                  disabled={!canRedo}
                  accessibilityLabel="Làm lại"
                  style={({ pressed }) => [
                    styles.toolbarIconBtn,
                    !canRedo && styles.disabledIcon,
                    pressed && { opacity: 0.7 },
                  ]}
                >
                  <Ionicons name="arrow-redo-outline" size={19} color={COLORS.label} />
                </Pressable>
              </>
            ) : null}

            <Pressable
              onPress={() => setExportOpen(true)}
              accessibilityLabel="Xuất file Studio"
              style={({ pressed }) => [
                styles.exportBtn,
                !media && styles.exportBtnMuted,
                pressed && { opacity: 0.85 },
              ]}
            >
              <Ionicons name="share-outline" size={17} color="#FFFFFF" />
              <Text style={styles.exportText}>Xuất</Text>
            </Pressable>
          </View>
        </GlassSurface>

        {/* FLOATING LIQUID GLASS TAB CAPSULE (iOS 26 style) */}
        <View style={[styles.tabCapsuleWrap, { bottom: tabBottomOffset }]} pointerEvents="box-none">
          <GlassSurface
            intensity={72}
            variant="pill"
            style={[styles.tabCapsule, { height: tabBarHeight }]}
            contentStyle={styles.tabBarContent}
          >
            {(
              [
                { id: 'studio', label: 'Studio', icon: 'options-outline', activeIcon: 'options' },
                { id: 'record', label: 'Thu Âm', icon: 'mic-outline', activeIcon: 'mic' },
                { id: 'separate', label: 'Tách AI', icon: 'git-branch-outline', activeIcon: 'git-branch' },
                { id: 'settings', label: 'Cài đặt', icon: 'settings-outline', activeIcon: 'settings' },
              ] as const
            ).map((tab) => {
              const active = activeTab === tab.id;
              const showDot = tab.id === 'settings' && releaseInfo?.hasUpdate;
              return (
                <Pressable
                  key={tab.id}
                  onPress={() => setActiveTab(tab.id)}
                  style={[styles.tabItem, active && styles.tabItemActive]}
                >
                  <View style={styles.tabIconWrap}>
                    <Ionicons
                      name={active ? tab.activeIcon : tab.icon}
                      size={20}
                      color={active ? COLORS.accent : COLORS.labelSecondary}
                    />
                    {showDot ? <View style={styles.tabDot} /> : null}
                  </View>
                  <Text
                    style={[
                      styles.tabLabel,
                      { color: active ? COLORS.label : COLORS.labelTertiary },
                    ]}
                  >
                    {tab.label}
                  </Text>
                </Pressable>
              );
            })}
          </GlassSurface>
        </View>
      </View>

      {/* Export Bottom Sheet */}
      <ExportSheet
        visible={exportOpen}
        media={media}
        durationSec={durationSec || media?.durationSec || 0}
        trimStartSec={params.trimStart}
        trimEndSec={params.trimEnd}
        outputFormat={outputFormat}
        exportQuality={exportQuality}
        visualizerStyle={visualizerStyle}
        visualizerBgImage={visualizerBgImage}
        rendering={renderLoading}
        renderProgress={renderProgress}
        renderResult={renderResult}
        errorMsg={errorMsg}
        onSelectFormat={setOutputFormat}
        onSelectQuality={setExportQuality}
        onSelectVisualizerStyle={setVisualizerStyle}
        onPickVisualizerBg={handlePickVisualizerBg}
        onClearVisualizerBg={() => setVisualizerBgImage(null)}
        onCancelRender={() => renderCancelRef.current?.()}
        onRender={handleRender}
        onClose={() => setExportOpen(false)}
      />

      {/* Save & Manage Custom Presets Modal */}
      <SavePresetModal
        visible={savePresetModalOpen}
        customPresets={customPresets}
        onSave={handleSaveCustomPreset}
        onDelete={handleDeleteCustomPreset}
        onClose={() => setSavePresetModalOpen(false)}
      />

      {/* Direct In-App Update Modal */}
      <UpdateModal
        visible={updateModalOpen}
        initialRelease={releaseInfo}
        onClose={() => setUpdateModalOpen(false)}
        onReleaseUpdated={setReleaseInfo}
      />
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safeArea: {
    flex: 1,
    backgroundColor: COLORS.bg,
  },
  root: {
    flex: 1,
    position: 'relative',
    backgroundColor: COLORS.bg,
  },
  scroll: {
    flex: 1,
  },
  scrollContent: {
    paddingHorizontal: 14,
    alignItems: 'center',
  },
  innerContainer: {
    width: '100%',
    maxWidth: 700,
  },
  unifiedHero: {
    overflow: 'hidden',
  },
  topToolbar: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: 'rgba(255, 255, 255, 0.08)',
    zIndex: 20,
  },
  topToolbarContent: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 16,
    maxWidth: 732,
    width: '100%',
    alignSelf: 'center',
  },
  brandGroup: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  brandTitle: {
    ...TYPE.headline,
    fontSize: 19,
    color: COLORS.label,
    fontWeight: '700',
    letterSpacing: -0.3,
  },
  toolbarActions: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  toolbarIconBtn: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: COLORS.glassPill,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: COLORS.hairline,
    alignItems: 'center',
    justifyContent: 'center',
  },
  disabledIcon: {
    opacity: 0.3,
  },
  exportBtn: {
    minWidth: 78,
    minHeight: 40,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    paddingHorizontal: 16,
    borderRadius: RADIUS.pill,
    backgroundColor: COLORS.accentFill,
    shadowColor: '#0A84FF',
    shadowOffset: { width: 0, height: 3 },
    shadowOpacity: 0.32,
    shadowRadius: 8,
    elevation: 4,
  },
  exportBtnMuted: {
    backgroundColor: COLORS.glassPill,
    borderWidth: 1,
    borderColor: COLORS.hairline,
    shadowOpacity: 0,
    elevation: 0,
  },
  exportText: {
    ...TYPE.subheadline,
    color: '#FFFFFF',
    fontWeight: '600',
  },
  updateBanner: {
    minHeight: TOUCH.minSize,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    backgroundColor: COLORS.accentSoft,
    borderWidth: 1,
    borderColor: COLORS.accentBorder,
    borderRadius: RADIUS.pill,
    paddingHorizontal: 16,
    marginBottom: 12,
  },
  updateBannerText: {
    ...TYPE.footnote,
    color: COLORS.label,
    flex: 1,
  },
  monoBold: {
    ...TYPE.mono,
    fontWeight: '700',
    color: COLORS.accent,
  },
  offlineBanner: {
    minHeight: TOUCH.minSize,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    backgroundColor: COLORS.warningSoft,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: 'rgba(255, 214, 10, 0.35)',
    borderRadius: RADIUS.pill,
    paddingHorizontal: 16,
    marginBottom: 12,
  },
  offlineBannerText: {
    ...TYPE.footnote,
    color: '#FFE57F',
    flex: 1,
  },
  errorBox: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    padding: 12,
    borderRadius: RADIUS.control,
    backgroundColor: COLORS.recordRedSoft,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: 'rgba(255, 69, 58, 0.35)',
    marginTop: 12,
    ...SQUIRCLE,
  },
  errorText: {
    ...TYPE.footnote,
    color: '#FFB4AE',
    flex: 1,
  },
  tabCapsuleWrap: {
    position: 'absolute',
    left: 16,
    right: 16,
    alignItems: 'center',
    zIndex: 25,
  },
  tabCapsule: {
    width: '100%',
    maxWidth: 420,
    borderRadius: RADIUS.pill,
    borderWidth: 1,
    borderColor: COLORS.hairlineStrong,
    borderTopColor: COLORS.specularTop,
    shadowColor: '#000000',
    shadowOffset: { width: 0, height: 10 },
    shadowOpacity: 0.45,
    shadowRadius: 22,
    elevation: 14,
  },
  tabBarContent: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 6,
  },
  tabItem: {
    flex: 1,
    minHeight: 48,
    borderRadius: RADIUS.pill,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 2,
  },
  tabItemActive: {
    backgroundColor: COLORS.accentSoft,
  },
  tabIconWrap: {
    position: 'relative',
  },
  tabDot: {
    position: 'absolute',
    top: -1,
    right: -4,
    width: 8,
    height: 8,
    borderRadius: 4,
    backgroundColor: COLORS.accent,
  },
  tabLabel: {
    ...TYPE.micro,
  },
});
