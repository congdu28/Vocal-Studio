import React, { useEffect, useRef, useState } from 'react';
import {
  ActivityIndicator,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { SafeAreaView, useSafeAreaInsets } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { useAudioPlayer, useAudioPlayerStatus } from 'expo-audio';
import { COLORS, RADIUS, SQUIRCLE, TOUCH, TYPE } from '../constants/theme';
import { INITIAL_PARAMS, PRESETS } from '../constants/presets';
import { APP_VERSION } from '../constants/version';
import { pickAnyMediaFile, pickImageFromGallery, pickVideoFromGallery } from '../utils/media';
import {
  AiCapabilities,
  EngineMode,
  OutputFormat,
  PreviewResponse,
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
  requestPreview,
  requestProbe,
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
import { GlassSurface } from '../components/GlassSurface';
import { WaveformView } from '../components/WaveformView';
import { PresetCard } from '../components/PresetCard';
import { StudioSlider } from '../components/StudioSlider';
import { SheetSection, StudioBottomSheet } from '../components/StudioBottomSheet';
import { ExportSheet } from '../components/ExportSheet';
import { SavePresetModal } from '../components/SavePresetModal';
import { ProcessingProgressCard } from '../components/ProcessingProgressCard';
import { RecorderStudio } from '../components/RecorderStudio';
import { VocalSeparatorPanel } from '../components/VocalSeparatorPanel';
import { SettingsPanel } from '../components/SettingsPanel';
import { UpdateModal } from '../components/UpdateModal';

const MAX_HISTORY = 30;

function formatVolumeDb(gainPct: number): string {
  if (gainPct <= 0) return '-∞ dB';
  const db = 20 * Math.log10(gainPct / 100);
  const sign = db > 0.05 ? '+' : '';
  return `${sign}${db.toFixed(1)} dB`;
}

function formatPitch(st: number): string {
  if (Math.abs(st) < 0.05) return '0.0 st';
  return `${st > 0 ? '+' : ''}${st.toFixed(1)} st`;
}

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

  const [params, setParams] = useState<StudioParams>(INITIAL_PARAMS);
  const [pastHistory, setPastHistory] = useState<StudioParams[]>([]);
  const [futureHistory, setFutureHistory] = useState<StudioParams[]>([]);
  const pendingDragSnapshotRef = useRef<StudioParams | null>(null);
  const paramsRef = useRef<StudioParams>(params);
  paramsRef.current = params;

  const [previewStart, setPreviewStart] = useState(0);
  const [trimStartText, setTrimStartText] = useState('0');
  const [trimEndText, setTrimEndText] = useState('0');

  const [sheetOpen, setSheetOpen] = useState(false);
  const [sheetSection, setSheetSection] = useState<SheetSection>('tone');

  const [exportOpen, setExportOpen] = useState(false);
  const [outputFormat, setOutputFormat] = useState<OutputFormat>('mp4');
  const [visualizerStyle, setVisualizerStyle] = useState<VisualizerStyle>('wave');
  const [visualizerBgImage, setVisualizerBgImage] = useState<SelectedMedia | null>(null);

  const [previewLoading, setPreviewLoading] = useState(false);
  const [previewProgress, setPreviewProgress] = useState<ProcessingProgress | null>(null);
  const previewCancelRef = useRef<(() => void) | null>(null);
  const [previewResult, setPreviewResult] = useState<PreviewResponse | null>(null);
  const [previewDirty, setPreviewDirty] = useState(false);
  const [previewMode, setPreviewMode] = useState<'before' | 'after'>('after');
  const autoPlayAfterPreviewRef = useRef(false);

  const [renderLoading, setRenderLoading] = useState(false);
  const [renderProgress, setRenderProgress] = useState<ProcessingProgress | null>(null);
  const renderCancelRef = useRef<(() => void) | null>(null);
  const [renderResult, setRenderResult] = useState<RenderResponse | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  // Audio preview players wired directly into Hero Waveform
  const beforePlayer = useAudioPlayer(previewResult?.beforeUrl || null, { updateInterval: 150 });
  const afterPlayer = useAudioPlayer(previewResult?.afterUrl || null, { updateInterval: 150 });
  const beforeStatus = useAudioPlayerStatus(beforePlayer);
  const afterStatus = useAudioPlayerStatus(afterPlayer);

  const activePlayer = previewMode === 'after' ? afterPlayer : beforePlayer;
  const activeStatus = previewMode === 'after' ? afterStatus : beforeStatus;
  const otherPlayer = previewMode === 'after' ? beforePlayer : afterPlayer;
  const isPlaying = Boolean(beforeStatus.playing || afterStatus.playing);

  // Startup: load engineMode + server URL + custom presets + auto cleanup >24h cache + silent update check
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

  // When media changes: fetch real waveform peaks from server if online
  useEffect(() => {
    if (!media) {
      setWaveformPeaks(null);
      setPreviewResult(null);
      setRenderResult(null);
      setErrorMsg(null);
      return;
    }

    if (media.isVideo) setOutputFormat('mp4');
    else if (outputFormat === 'mp4') setOutputFormat('mp3');

    setPreviewResult(null);
    setPreviewDirty(false);
    setRenderResult(null);
    setPreviewStart(0);
    setTrimStartText('0');
    setTrimEndText('0');
    setParams((prev) => ({ ...prev, trimStart: 0, trimEnd: 0 }));
    setErrorMsg(null);

    if (engineMode === 'local' || serverOnline) {
      let cancelled = false;
      (async () => {
        try {
          const res = await requestProbe({ engineMode, serverUrl, media });
          if (cancelled) return;
          if (res.waveform) setWaveformPeaks(res.waveform);
          if (res.probe) {
            const actualIsVideo = Boolean(res.probe.hasVideo);
            if (actualIsVideo) setOutputFormat('mp4');
            else setOutputFormat((prev) => (prev === 'mp4' ? 'mp3' : prev));
            setMedia((prev) =>
              prev && prev.uri === media.uri
                ? {
                    ...prev,
                    isVideo: actualIsVideo,
                    durationSec: res.probe.duration || prev.durationSec,
                  }
                : prev
            );
          }
        } catch {
          // fallback placeholder waveform stays clean
        }
      })();
      return () => {
        cancelled = true;
      };
    }
  }, [media?.uri, engineMode]);

  // Auto-play newly generated preview immediately when triggered by 1-tap Smart Play
  useEffect(() => {
    if (!previewResult || !autoPlayAfterPreviewRef.current) return;
    autoPlayAfterPreviewRef.current = false;
    const t = setTimeout(() => {
      try {
        beforePlayer.pause();
        afterPlayer.seekTo(0);
        afterPlayer.play();
      } catch {
        // ignore playback start errors
      }
    }, 80);
    return () => clearTimeout(t);
  }, [previewResult?.afterUrl]);

  // Undo / Redo helpers
  const pushSnapshot = (snapshot: StudioParams) => {
    setPastHistory((prev) => [...prev.slice(-(MAX_HISTORY - 1)), snapshot]);
    setFutureHistory([]);
  };

  const handleUndo = () => {
    setPastHistory((prev) => {
      if (prev.length === 0) return prev;
      const last = prev[prev.length - 1];
      setFutureHistory((f) => [paramsRef.current, ...f.slice(0, MAX_HISTORY - 1)]);
      setParams(last);
      setPreviewDirty(true);
      return prev.slice(0, -1);
    });
  };

  const handleRedo = () => {
    setFutureHistory((prev) => {
      if (prev.length === 0) return prev;
      const next = prev[0];
      setPastHistory((p) => [...p.slice(-(MAX_HISTORY - 1)), paramsRef.current]);
      setParams(next);
      setPreviewDirty(true);
      return prev.slice(1);
    });
  };

  const updateParam = <K extends keyof StudioParams>(
    key: K,
    val: StudioParams[K],
    commitImmediately = false
  ) => {
    if (commitImmediately) {
      pushSnapshot(paramsRef.current);
      setParams((prev) => ({ ...prev, [key]: val }));
      setPreviewDirty(true);
      pendingDragSnapshotRef.current = null;
      return;
    }
    if (!pendingDragSnapshotRef.current) {
      pendingDragSnapshotRef.current = paramsRef.current;
    }
    setParams((prev) => ({ ...prev, [key]: val }));
    setPreviewDirty(true);
  };

  const commitPendingHistory = () => {
    if (pendingDragSnapshotRef.current) {
      pushSnapshot(pendingDragSnapshotRef.current);
      pendingDragSnapshotRef.current = null;
    }
  };

  const handleSelectPreset = (preset: StudioPreset) => {
    pushSnapshot(paramsRef.current);
    setParams((prev) => ({
      ...prev,
      ...preset.params,
      presetId: preset.id,
      // Giữ lại tone/key và đồng bộ beat người dùng đã chỉnh
      pitchSemitones: prev.pitchSemitones,
      syncMs: prev.syncMs,
    }));
    setPreviewDirty(true);
  };

  const allPresets = [...PRESETS, ...customPresets];

  const handleResetPreset = () => {
    const current = allPresets.find((p) => p.id === paramsRef.current.presetId) || PRESETS[0];
    pushSnapshot(paramsRef.current);
    setParams((prev) => ({
      ...prev,
      ...current.params,
      presetId: current.id,
      trimStart: 0,
      trimEnd: 0,
    }));
    setTrimStartText('0');
    setTrimEndText('0');
    setPreviewDirty(true);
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
    setParams((prev) => ({ ...prev, trimStart: cleanStart, trimEnd: cleanEnd }));
  };

  const handleTrimStartTextChange = (v: string) => {
    setTrimStartText(v);
    const num = Math.max(0, parseFloat(v.replace(',', '.')) || 0);
    setParams((prev) => ({ ...prev, trimStart: num }));
  };

  const handleTrimEndTextChange = (v: string) => {
    setTrimEndText(v);
    const num = Math.max(0, parseFloat(v.replace(',', '.')) || 0);
    setParams((prev) => ({ ...prev, trimEnd: num > prev.trimStart ? num : 0 }));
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

  const handlePreview = async (autoPlay = true) => {
    if (!media) return;
    beforePlayer.pause();
    afterPlayer.pause();
    setErrorMsg(null);
    setPreviewLoading(true);
    setPreviewProgress({ fraction: 0, percent: 0, speed: 0, stage: 'Đang chuẩn bị nghe thử...' });
    previewCancelRef.current = null;
    autoPlayAfterPreviewRef.current = autoPlay;
    try {
      const res = await requestPreview({
        engineMode,
        serverUrl,
        media,
        beat,
        params: buildCurrentParams(),
        previewStart,
        previewDuration: 15,
        skipWaveform: Boolean(waveformPeaks && waveformPeaks.length >= 24),
        onProgress: setPreviewProgress,
        onCancelReady: (fn) => {
          previewCancelRef.current = fn;
        },
      });
      setPreviewResult(res);
      setPreviewDirty(false);
      setPreviewMode('after');
      setServerOnline(true);
      if (res.waveform) setWaveformPeaks(res.waveform);
      if (res.probe) {
        const actualIsVideo = Boolean(res.probe.hasVideo);
        if (actualIsVideo) {
          setOutputFormat((prev) => (prev === 'visualizer' ? prev : 'mp4'));
        } else {
          setOutputFormat((prev) => (prev === 'mp4' ? 'mp3' : prev));
        }
        setMedia((prev) =>
          prev
            ? {
                ...prev,
                isVideo: actualIsVideo,
                durationSec: res.duration || prev.durationSec,
              }
            : prev
        );
      }
    } catch (err: any) {
      autoPlayAfterPreviewRef.current = false;
      if (!isCancelledError(err)) {
        const msg = err?.message || 'Không tạo được bản nghe thử.';
        setErrorMsg(msg);
        if (/fetch|network|abort/i.test(msg)) setServerOnline(false);
      }
    } finally {
      previewCancelRef.current = null;
      setPreviewProgress(null);
      setPreviewLoading(false);
    }
  };

  const handleSmartPlay = () => {
    if (!media || previewLoading) return;
    if (!previewResult || previewDirty) {
      void handlePreview(true);
      return;
    }
    if (activeStatus.playing) {
      activePlayer.pause();
    } else {
      otherPlayer.pause();
      const dur = activeStatus.duration || previewResult.previewDuration || 15;
      if (dur > 0 && activeStatus.currentTime >= dur - 0.25) {
        activePlayer.seekTo(0);
      }
      activePlayer.play();
    }
  };

  const handleSwitchPreviewMode = (nextMode: 'before' | 'after') => {
    if (nextMode === previewMode || !previewResult) return;
    const wasPlaying = activeStatus.playing;
    const pos = activeStatus.currentTime || 0;
    activePlayer.pause();
    const target = nextMode === 'after' ? afterPlayer : beforePlayer;
    target.seekTo(pos);
    setPreviewMode(nextMode);
    if (wasPlaying) target.play();
  };

  const handleScrubRatio = (ratio: number) => {
    const dur = media?.durationSec || 180;
    if (previewResult && !previewDirty) {
      const prevDur = activeStatus.duration || previewResult.previewDuration || 15;
      activePlayer.seekTo(ratio * prevDur);
    } else {
      const nextStart = Math.max(0, Math.floor(ratio * Math.max(10, dur - 5)));
      setPreviewStart(nextStart);
      if (previewResult) setPreviewDirty(true);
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

  const openDeepSheet = (section: SheetSection) => {
    setSheetSection(section);
    setSheetOpen(true);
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

  const playProgress = previewResult
    ? Math.min(
        1,
        (activeStatus.currentTime || 0) /
          Math.max(0.5, activeStatus.duration || previewResult.previewDuration || 15)
      )
    : 0;

  const canUndo = pastHistory.length > 0;
  const canRedo = futureHistory.length > 0;
  const topToolbarHeight = 60;
  const tabBarHeight = 66 + Math.max(insets.bottom, 6);

  return (
    <SafeAreaView style={styles.safeArea} edges={['top', 'left', 'right']}>
      <View style={styles.root}>
        {/* MAIN CONTENT */}
        <ScrollView
          style={styles.scroll}
          contentContainerStyle={[
            styles.scrollContent,
            {
              paddingTop: topToolbarHeight + 12,
              paddingBottom: tabBarHeight + 24,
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

            {/* TAB 1: STUDIO (Progressive Disclosure) */}
            {activeTab === 'studio' ? (
              <>
                <WaveformView
                  media={media}
                  peaks={waveformPeaks}
                  durationSec={media?.durationSec || 0}
                  playProgress={playProgress}
                  currentTimeSec={activeStatus.currentTime || 0}
                  previewStartSec={previewStart}
                  trimStartSec={params.trimStart}
                  trimEndSec={params.trimEnd}
                  hasPreview={Boolean(previewResult)}
                  previewDirty={previewDirty}
                  previewMode={previewMode}
                  isPlaying={isPlaying}
                  onSwitchPreviewMode={handleSwitchPreviewMode}
                  onScrubRatio={handleScrubRatio}
                  onChangeTrim={handleWaveformTrimChange}
                  onCommitTrim={commitPendingHistory}
                  onPickMedia={handlePickMedia}
                  onPickVideo={handlePickVideo}
                  onGoRecord={() => setActiveTab('record')}
                  onClearMedia={() => setMedia(null)}
                />

                {/* 1-tap Smart Transport Row (all >= 44x44pt, gap: 12pt) */}
                <View style={styles.transportRow}>
                  <Pressable
                    onPress={handleSmartPlay}
                    disabled={!media || previewLoading}
                    accessibilityLabel={isPlaying && !previewDirty ? 'Tạm dừng' : 'Nghe Studio'}
                    style={({ pressed }) => [
                      styles.smartPlayBtn,
                      (!media || previewLoading) && styles.disabledBtn,
                      pressed && { opacity: 0.85 },
                    ]}
                  >
                    {previewLoading ? (
                      <ActivityIndicator size="small" color="#FFFFFF" />
                    ) : (
                      <Ionicons
                        name={isPlaying && !previewDirty ? 'pause' : 'play'}
                        size={20}
                        color="#FFFFFF"
                      />
                    )}
                    <Text style={styles.smartPlayText}>
                      {previewLoading
                        ? 'Đang tạo 15s...'
                        : isPlaying && !previewDirty
                          ? 'Tạm dừng'
                          : previewResult && !previewDirty
                            ? 'Phát Studio'
                            : 'Nghe thử Studio'}
                    </Text>
                  </Pressable>

                  <Pressable
                    onPress={() => setActiveTab('record')}
                    accessibilityLabel="Thu âm trực tiếp"
                    style={({ pressed }) => [styles.transportIconBtn, pressed && { opacity: 0.75 }]}
                  >
                    <Ionicons name="mic-outline" size={21} color={COLORS.recordRed} />
                  </Pressable>

                  <Pressable
                    onPress={handlePickVideo}
                    accessibilityLabel="Chọn video từ thư viện"
                    style={({ pressed }) => [styles.transportIconBtn, pressed && { opacity: 0.75 }]}
                  >
                    <Ionicons name="images-outline" size={20} color={COLORS.label} />
                  </Pressable>

                  <Pressable
                    onPress={handlePickMedia}
                    accessibilityLabel="Chọn mọi file nhạc hoặc video"
                    style={({ pressed }) => [styles.transportIconBtn, pressed && { opacity: 0.75 }]}
                  >
                    <Ionicons name="folder-open-outline" size={20} color={COLORS.label} />
                  </Pressable>
                </View>

                {previewLoading ? (
                  <ProcessingProgressCard
                    progress={previewProgress}
                    fallbackLabel="Đang tạo bản nghe thử 15s..."
                    onCancel={() => previewCancelRef.current?.()}
                    compact
                  />
                ) : null}

                {errorMsg ? (
                  <View style={styles.errorBox}>
                    <Ionicons name="alert-circle-outline" size={18} color={COLORS.dangerText} />
                    <Text style={styles.errorText}>{errorMsg}</Text>
                  </View>
                ) : null}

                {/* Presets (Built-in + Custom + Save button) */}
                <View style={styles.presetHeaderRow}>
                  <Text style={styles.sectionLabel}>PRESET</Text>
                  {customPresets.length > 0 ? (
                    <Pressable
                      onPress={() => setSavePresetModalOpen(true)}
                      hitSlop={8}
                    >
                      <Text style={styles.managePresetsText}>
                        {`Quản lý (${customPresets.length})`}
                      </Text>
                    </Pressable>
                  ) : null}
                </View>
                <ScrollView
                  horizontal
                  showsHorizontalScrollIndicator={false}
                  contentContainerStyle={styles.presetRow}
                >
                  {allPresets.map((preset) => (
                    <PresetCard
                      key={preset.id}
                      preset={preset}
                      active={params.presetId === preset.id}
                      onPress={() => handleSelectPreset(preset)}
                      onLongPress={
                        preset.isCustom ? () => setSavePresetModalOpen(true) : undefined
                      }
                    />
                  ))}
                  <Pressable
                    onPress={() => setSavePresetModalOpen(true)}
                    accessibilityLabel="Lưu preset cá nhân"
                    style={({ pressed }) => [styles.addPresetChip, pressed && { opacity: 0.78 }]}
                  >
                    <Ionicons name="add" size={18} color={COLORS.accent} />
                    <Text style={styles.addPresetText}>Lưu</Text>
                  </Pressable>
                </ScrollView>

                {/* Core Vocal Controls ONLY (Progressive Disclosure) */}
                <Text style={styles.sectionLabel}>ĐIỀU KHIỂN CHÍNH</Text>
                <View style={styles.coreCard}>
                  <StudioSlider
                    label="Âm lượng (Volume)"
                    value={params.vocalGain}
                    min={20}
                    max={180}
                    step={2}
                    formatValue={formatVolumeDb}
                    onChange={(v) => updateParam('vocalGain', v)}
                    onChangeComplete={commitPendingHistory}
                  />
                  <View style={styles.divider} />
                  <StudioSlider
                    label="Pitch / Tone"
                    hint="Đổi tone giữ nguyên âm sắc tự nhiên"
                    value={params.pitchSemitones}
                    min={-6}
                    max={6}
                    step={0.5}
                    formatValue={formatPitch}
                    onChange={(v) => updateParam('pitchSemitones', v)}
                    onChangeComplete={commitPendingHistory}
                  />
                  <View style={styles.divider} />
                  <StudioSlider
                    label="Độ vang (Reverb)"
                    value={params.reverb}
                    min={0}
                    max={100}
                    step={2}
                    unit="%"
                    onChange={(v) => updateParam('reverb', v)}
                    onChangeComplete={commitPendingHistory}
                  />
                </View>

                {/* Single Streamlined Entry Bar to Deep Controls Bottom Sheet */}
                <Pressable
                  onPress={() => openDeepSheet('tone')}
                  style={({ pressed }) => [styles.deepBar, pressed && { opacity: 0.78 }]}
                >
                  <View style={styles.deepBarIcon}>
                    <Ionicons name="options-outline" size={20} color={COLORS.accent} />
                  </View>
                  <View style={styles.deepBarMeta}>
                    <Text style={styles.deepBarTitle}>Tinh chỉnh chuyên sâu</Text>
                    <Text style={styles.deepBarSub} numberOfLines={1}>
                      {`Ồn ${params.denoise}% · Vang ${params.dereverb}% · Doubler ${params.doubler}% · Echo ${params.echo}%${beat ? ' · Beat' : ''}`}
                    </Text>
                  </View>
                  <Ionicons name="chevron-forward" size={20} color={COLORS.labelTertiary} />
                </Pressable>
              </>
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

        {/* TRANSLUCENT TOP TOOLBAR (Apple HIG Glass) */}
        <GlassSurface
          intensity={70}
          style={[styles.topToolbar, { height: topToolbarHeight }]}
          contentStyle={styles.topToolbarContent}
        >
          <View style={styles.brandGroup}>
            <Text style={styles.brandTitle}>Vocal Studio</Text>
            <View style={styles.verPill}>
              <Text style={styles.verPillText}>{APP_VERSION}</Text>
            </View>
          </View>

          <View style={styles.toolbarActions}>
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
              <Ionicons name="arrow-undo-outline" size={20} color={COLORS.label} />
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
              <Ionicons name="arrow-redo-outline" size={20} color={COLORS.label} />
            </Pressable>

            <Pressable
              onPress={() => setExportOpen(true)}
              accessibilityLabel="Xuất file Studio"
              style={({ pressed }) => [
                styles.exportBtn,
                pressed && { opacity: 0.85 },
              ]}
            >
              <Ionicons name="share-outline" size={18} color="#FFFFFF" />
              <Text style={styles.exportText}>Xuất</Text>
            </Pressable>
          </View>
        </GlassSurface>

        {/* TRANSLUCENT BOTTOM TAB BAR (Apple HIG Glass) */}
        <GlassSurface
          intensity={75}
          style={[styles.tabBar, { height: tabBarHeight, paddingBottom: Math.max(insets.bottom, 6) }]}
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
                style={styles.tabItem}
              >
                <View style={styles.tabIconWrap}>
                  <Ionicons
                    name={active ? tab.activeIcon : tab.icon}
                    size={22}
                    color={active ? COLORS.accent : COLORS.labelTertiary}
                  />
                  {showDot ? <View style={styles.tabDot} /> : null}
                </View>
                <Text
                  style={[
                    styles.tabLabel,
                    { color: active ? COLORS.accent : COLORS.labelTertiary },
                  ]}
                >
                  {tab.label}
                </Text>
              </Pressable>
            );
          })}
        </GlassSurface>
      </View>

      {/* Streamlined Deep Controls Bottom Sheet */}
      <StudioBottomSheet
        visible={sheetOpen}
        section={sheetSection}
        params={params}
        beat={beat}
        trimStartText={trimStartText}
        trimEndText={trimEndText}
        aiCapabilities={aiCapabilities}
        previewLoading={previewLoading}
        previewDirty={previewDirty}
        isPlaying={isPlaying}
        hasMedia={Boolean(media)}
        onChangeSection={setSheetSection}
        onUpdateParam={updateParam}
        onCommitHistory={commitPendingHistory}
        onSelectBeat={(nextBeat) => {
          setBeat(nextBeat);
          if (previewResult) setPreviewDirty(true);
        }}
        onTrimStartChange={handleTrimStartTextChange}
        onTrimEndChange={handleTrimEndTextChange}
        onResetPreset={handleResetPreset}
        onSmartPlay={handleSmartPlay}
        onClose={() => setSheetOpen(false)}
      />

      {/* Export Bottom Sheet */}
      <ExportSheet
        visible={exportOpen}
        media={media}
        outputFormat={outputFormat}
        visualizerStyle={visualizerStyle}
        visualizerBgImage={visualizerBgImage}
        rendering={renderLoading}
        renderProgress={renderProgress}
        renderResult={renderResult}
        errorMsg={errorMsg}
        onSelectFormat={setOutputFormat}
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
    paddingHorizontal: 16,
    alignItems: 'center',
  },
  innerContainer: {
    width: '100%',
    maxWidth: 720,
  },
  topToolbar: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: COLORS.hairline,
    zIndex: 20,
  },
  topToolbarContent: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 16,
    maxWidth: 752,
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
    color: COLORS.label,
    fontWeight: '700',
  },
  verPill: {
    paddingHorizontal: 7,
    paddingVertical: 2,
    borderRadius: 6,
    backgroundColor: COLORS.surfaceElevated,
    ...SQUIRCLE,
  },
  verPillText: {
    ...TYPE.micro,
    ...TYPE.mono,
    color: COLORS.labelSecondary,
  },
  toolbarActions: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: TOUCH.gap,
  },
  toolbarIconBtn: {
    width: TOUCH.minSize,
    height: TOUCH.minSize,
    borderRadius: RADIUS.control,
    backgroundColor: 'rgba(255, 255, 255, 0.06)',
    alignItems: 'center',
    justifyContent: 'center',
    ...SQUIRCLE,
  },
  disabledIcon: {
    opacity: 0.32,
  },
  disabledBtn: {
    opacity: 0.45,
  },
  exportBtn: {
    minWidth: TOUCH.minSize,
    minHeight: TOUCH.minSize,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    paddingHorizontal: 14,
    borderRadius: RADIUS.control,
    backgroundColor: COLORS.accentFill,
    ...SQUIRCLE,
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
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: COLORS.accentBorder,
    borderRadius: RADIUS.card,
    paddingHorizontal: 14,
    marginBottom: 12,
    ...SQUIRCLE,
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
    borderRadius: RADIUS.card,
    paddingHorizontal: 14,
    marginBottom: 12,
    ...SQUIRCLE,
  },
  offlineBannerText: {
    ...TYPE.footnote,
    color: '#FFE57F',
    flex: 1,
  },
  transportRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: TOUCH.gap,
    marginTop: 14,
    marginBottom: 20,
  },
  smartPlayBtn: {
    flex: 1,
    minHeight: 48,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    paddingHorizontal: 16,
    borderRadius: RADIUS.control,
    backgroundColor: COLORS.accentFill,
    ...SQUIRCLE,
  },
  smartPlayText: {
    ...TYPE.subheadline,
    color: '#FFFFFF',
    fontWeight: '700',
  },
  transportIconBtn: {
    width: TOUCH.minSize,
    height: TOUCH.minSize,
    borderRadius: RADIUS.control,
    backgroundColor: COLORS.surface,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: COLORS.hairline,
    alignItems: 'center',
    justifyContent: 'center',
    ...SQUIRCLE,
  },
  errorBox: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    padding: 12,
    borderRadius: RADIUS.control,
    backgroundColor: COLORS.recordRedSoft,
    marginBottom: 14,
    ...SQUIRCLE,
  },
  errorText: {
    ...TYPE.footnote,
    color: '#FFB4AE',
    flex: 1,
  },
  sectionLabel: {
    ...TYPE.caption,
    color: COLORS.labelTertiary,
    fontWeight: '600',
    letterSpacing: 0.6,
    marginBottom: 8,
    marginLeft: 2,
  },
  presetHeaderRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 8,
  },
  managePresetsText: {
    ...TYPE.caption,
    color: COLORS.accent,
    fontWeight: '600',
  },
  presetRow: {
    paddingBottom: 18,
  },
  addPresetChip: {
    minHeight: TOUCH.minSize,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 5,
    paddingHorizontal: 14,
    borderRadius: RADIUS.control,
    backgroundColor: COLORS.accentSoft,
    borderWidth: 1,
    borderColor: COLORS.accentBorder,
    ...SQUIRCLE,
  },
  addPresetText: {
    ...TYPE.subheadline,
    color: COLORS.accent,
    fontWeight: '600',
  },
  coreCard: {
    backgroundColor: COLORS.surface,
    borderRadius: RADIUS.card,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: COLORS.hairline,
    padding: 14,
    marginBottom: 18,
    ...SQUIRCLE,
  },
  divider: {
    height: StyleSheet.hairlineWidth,
    backgroundColor: COLORS.hairline,
    marginVertical: 8,
  },
  deepBar: {
    minHeight: 60,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    paddingHorizontal: 14,
    paddingVertical: 10,
    borderRadius: RADIUS.card,
    backgroundColor: COLORS.surface,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: COLORS.hairline,
    ...SQUIRCLE,
  },
  deepBarIcon: {
    width: 40,
    height: 40,
    borderRadius: RADIUS.control,
    backgroundColor: COLORS.accentSoft,
    alignItems: 'center',
    justifyContent: 'center',
    ...SQUIRCLE,
  },
  deepBarMeta: {
    flex: 1,
  },
  deepBarTitle: {
    ...TYPE.subheadline,
    color: COLORS.label,
    fontWeight: '600',
  },
  deepBarSub: {
    ...TYPE.caption,
    ...TYPE.mono,
    color: COLORS.labelSecondary,
    marginTop: 2,
  },
  tabBar: {
    position: 'absolute',
    bottom: 0,
    left: 0,
    right: 0,
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: COLORS.hairline,
    zIndex: 20,
  },
  tabBarContent: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-around',
    maxWidth: 720,
    width: '100%',
    alignSelf: 'center',
    paddingHorizontal: 8,
  },
  tabItem: {
    flex: 1,
    minHeight: TOUCH.minSize,
    minWidth: TOUCH.minSize,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 3,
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
