import React, { useEffect, useState } from 'react';
import {
  ActivityIndicator,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Switch,
  Text,
  TextInput,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { COLORS } from '../constants/theme';
import { INITIAL_PARAMS, PRESETS } from '../constants/presets';
import { APP_VERSION } from '../constants/version';
import {
  AiCapabilities,
  OutputFormat,
  PreviewResponse,
  ReleaseInfo,
  RenderResponse,
  SelectedMedia,
  StudioMode,
  StudioParams,
  StudioPreset,
} from '../types/studio';
import {
  checkHealth,
  getDefaultServerUrl,
  loadSavedServerUrl,
  requestPreview,
  requestRender,
  saveServerUrl,
} from '../services/api';
import { checkLatestRelease } from '../services/updater';
import { PresetCard } from '../components/PresetCard';
import { MediaPickerCard } from '../components/MediaPickerCard';
import { StudioSlider } from '../components/StudioSlider';
import { BeforeAfterPlayer } from '../components/BeforeAfterPlayer';
import { ResultPlayerCard } from '../components/ResultPlayerCard';
import { ServerModal } from '../components/ServerModal';
import { UpdateModal } from '../components/UpdateModal';
import { RecorderStudio } from '../components/RecorderStudio';
import { VocalSeparatorPanel } from '../components/VocalSeparatorPanel';

export function StudioScreen() {
  const [serverUrl, setServerUrl] = useState(getDefaultServerUrl());
  const [serverOnline, setServerOnline] = useState<boolean | null>(null);
  const [aiCapabilities, setAiCapabilities] = useState<AiCapabilities | undefined>(undefined);
  const [serverModalOpen, setServerModalOpen] = useState(false);

  const [updateModalOpen, setUpdateModalOpen] = useState(false);
  const [releaseInfo, setReleaseInfo] = useState<ReleaseInfo | null>(null);

  const [mode, setMode] = useState<StudioMode>('single');
  const [media, setMedia] = useState<SelectedMedia | null>(null);
  const [beat, setBeat] = useState<SelectedMedia | null>(null);

  const [params, setParams] = useState<StudioParams>(INITIAL_PARAMS);
  const [showAdvanced, setShowAdvanced] = useState(true);

  const [previewStart, setPreviewStart] = useState(0);
  const [trimStartText, setTrimStartText] = useState('0');
  const [trimEndText, setTrimEndText] = useState('0');

  const [outputFormat, setOutputFormat] = useState<OutputFormat>('mp4');

  const [previewLoading, setPreviewLoading] = useState(false);
  const [previewResult, setPreviewResult] = useState<PreviewResponse | null>(null);

  const [renderLoading, setRenderLoading] = useState(false);
  const [renderResult, setRenderResult] = useState<RenderResponse | null>(null);

  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  // Kiểm tra kết nối Server & kiểm tra bản cập nhật GitHub Release âm thầm khi mở app
  useEffect(() => {
    let cancelled = false;
    (async () => {
      const saved = await loadSavedServerUrl();
      if (cancelled) return;
      setServerUrl(saved);
      try {
        const health = await checkHealth(saved);
        if (!cancelled) {
          setServerOnline(true);
          setAiCapabilities(health.aiCapabilities);
        }
      } catch {
        if (!cancelled) setServerOnline(false);
      }
    })();

    (async () => {
      try {
        const latest = await checkLatestRelease();
        if (!cancelled) setReleaseInfo(latest);
      } catch {
        // Bỏ qua lỗi mạng khi tự kiểm tra bản cập nhật nền
      }
    })();

    return () => {
      cancelled = true;
    };
  }, []);

  useEffect(() => {
    if (!media) return;
    if (media.isVideo) {
      setOutputFormat('mp4');
    } else if (outputFormat === 'mp4') {
      setOutputFormat('mp3');
    }
    setPreviewResult(null);
    setRenderResult(null);
    setErrorMsg(null);
  }, [media?.uri]);

  const handleSelectPreset = (preset: StudioPreset) => {
    setParams((prev) => ({
      ...prev,
      ...preset.params,
      presetId: preset.id,
      syncMs: prev.syncMs,
    }));
  };

  const updateParam = <K extends keyof StudioParams>(key: K, val: StudioParams[K]) => {
    setParams((prev) => ({ ...prev, [key]: val }));
  };

  const buildCurrentParams = (): StudioParams => {
    const tStart = Math.max(0, parseFloat(trimStartText.replace(',', '.')) || 0);
    const tEnd = Math.max(0, parseFloat(trimEndText.replace(',', '.')) || 0);
    return {
      ...params,
      trimStart: tStart,
      trimEnd: tEnd > tStart ? tEnd : 0,
    };
  };

  const handleSaveServer = async (url: string, online: boolean) => {
    const clean = await saveServerUrl(url);
    setServerUrl(clean);
    setServerOnline(online);
    try {
      const health = await checkHealth(clean);
      setServerOnline(true);
      setAiCapabilities(health.aiCapabilities);
    } catch {
      if (!online) setServerOnline(false);
    }
  };

  const handlePreview = async () => {
    if (!media) {
      setErrorMsg('Hãy chọn video hoặc file ghi âm giọng hát trước.');
      return;
    }
    setErrorMsg(null);
    setPreviewLoading(true);
    try {
      const res = await requestPreview({
        serverUrl,
        media,
        beat: mode === 'mix' ? beat : null,
        params: buildCurrentParams(),
        previewStart,
        previewDuration: 15,
      });
      setPreviewResult(res);
      setServerOnline(true);
      if (res.duration && !media.durationSec) {
        setMedia((prev) => (prev ? { ...prev, durationSec: res.duration } : prev));
      }
    } catch (err: any) {
      const msg = err?.message || 'Không tạo được bản nghe thử.';
      setErrorMsg(msg);
      if (/fetch|network|abort/i.test(msg)) setServerOnline(false);
    } finally {
      setPreviewLoading(false);
    }
  };

  const handleRender = async () => {
    if (!media) {
      setErrorMsg('Hãy chọn video hoặc file ghi âm giọng hát trước.');
      return;
    }
    setErrorMsg(null);
    setRenderLoading(true);
    setRenderResult(null);
    try {
      const res = await requestRender({
        serverUrl,
        media,
        beat: mode === 'mix' ? beat : null,
        params: buildCurrentParams(),
        outputFormat: media.isVideo
          ? outputFormat
          : outputFormat === 'mp4'
            ? 'mp3'
            : outputFormat,
      });
      setRenderResult(res);
      setServerOnline(true);
    } catch (err: any) {
      const msg = err?.message || 'Không xuất được file Studio.';
      setErrorMsg(msg);
      if (/fetch|network|abort/i.test(msg)) setServerOnline(false);
    } finally {
      setRenderLoading(false);
    }
  };

  const handleRecordingReady = (vocal: SelectedMedia, recBeat: SelectedMedia | null) => {
    setMedia(vocal);
    if (recBeat) {
      setBeat(recBeat);
      setMode('mix');
    } else {
      setMode('single');
    }
    setErrorMsg(null);
  };

  const handleSeparatedVocal = (vocal: SelectedMedia) => {
    setMedia(vocal);
    setMode('single');
    setErrorMsg(null);
  };

  const handleSeparatedBeat = (sepBeat: SelectedMedia) => {
    setBeat(sepBeat);
    setMode('record');
    setErrorMsg(null);
  };

  const activePreset = PRESETS.find((p) => p.id === params.presetId) || PRESETS[0];
  const isEditorMode = mode === 'single' || mode === 'mix';

  return (
    <SafeAreaView style={styles.safeArea} edges={['top', 'left', 'right']}>
      <ScrollView
        style={styles.scroll}
        contentContainerStyle={styles.scrollContent}
        keyboardShouldPersistTaps="handled"
      >
        <View style={styles.innerContainer}>
          {/* HEADER */}
          <View style={styles.header}>
            <View style={styles.brandRow}>
              <View style={styles.logoBox}>
                <Ionicons name="mic" size={22} color="#FFFFFF" />
              </View>
              <View>
                <View style={styles.titleLine}>
                  <Text style={styles.appTitle}>Vocal Studio</Text>
                  <View style={styles.versionBadge}>
                    <Text style={styles.versionText}>{APP_VERSION}</Text>
                  </View>
                </View>
                <Text style={styles.appTagline}>
                  Phòng thu karaoke bỏ túi trên điện thoại & web
                </Text>
              </View>
            </View>

            <View style={styles.headerActions}>
              <Pressable
                onPress={() => setUpdateModalOpen(true)}
                style={({ pressed }) => [
                  styles.updatePill,
                  releaseInfo?.hasUpdate && styles.updatePillActive,
                  pressed && { opacity: 0.8 },
                ]}
              >
                <Ionicons
                  name="cloud-download-outline"
                  size={15}
                  color={releaseInfo?.hasUpdate ? '#86EFAC' : COLORS.cyan}
                />
                <Text
                  style={[
                    styles.updatePillText,
                    releaseInfo?.hasUpdate && { color: '#86EFAC' },
                  ]}
                >
                  {releaseInfo?.hasUpdate ? `Có ${releaseInfo.latestVersion}` : 'Cập nhật'}
                </Text>
                {releaseInfo?.hasUpdate ? <View style={styles.updateDot} /> : null}
              </Pressable>

              <Pressable
                onPress={() => setServerModalOpen(true)}
                style={({ pressed }) => [
                  styles.serverPill,
                  serverOnline === true && styles.serverOnline,
                  serverOnline === false && styles.serverOffline,
                  pressed && { opacity: 0.8 },
                ]}
              >
                <View
                  style={[
                    styles.statusDot,
                    {
                      backgroundColor:
                        serverOnline === true
                          ? COLORS.success
                          : serverOnline === false
                            ? COLORS.danger
                            : COLORS.warning,
                    },
                  ]}
                />
                <Text style={styles.serverPillText}>
                  {serverOnline === true
                    ? 'Server OK'
                    : serverOnline === false
                      ? 'Offline'
                      : '...'}
                </Text>
                <Ionicons name="settings-outline" size={14} color={COLORS.textSecondary} />
              </Pressable>
            </View>
          </View>

          {/* BANNER CÓ BẢN CẬP NHẬT MỚI */}
          {releaseInfo?.hasUpdate ? (
            <Pressable
              onPress={() => setUpdateModalOpen(true)}
              style={styles.updateBanner}
            >
              <Ionicons name="sparkles" size={17} color="#86EFAC" />
              <Text style={styles.updateBannerText}>
                Đã có bản mới <Text style={{ fontWeight: '800' }}>{releaseInfo.latestVersion}</Text>! Chạm vào đây để tải APK và cài đặt trực tiếp.
              </Text>
              <Ionicons name="chevron-forward" size={16} color="#86EFAC" />
            </Pressable>
          ) : null}

          {/* BANNER KHI CHƯA KẾT NỐI SERVER */}
          {serverOnline === false && mode !== 'record' ? (
            <Pressable
              onPress={() => setServerModalOpen(true)}
              style={styles.offlineBanner}
            >
              <Ionicons name="warning-outline" size={18} color="#FCD34D" />
              <Text style={styles.offlineBannerText}>
                Chưa kết nối máy chủ FFmpeg ({serverUrl}). Chạm vào đây để nhập IP máy tính của bạn.
              </Text>
            </Pressable>
          ) : null}

          {/* THANH CHỌN 4 CHẾ ĐỘ */}
          <View style={styles.modeGrid}>
            <Pressable
              onPress={() => setMode('single')}
              style={[styles.modeTab, mode === 'single' && styles.modeTabActive]}
            >
              <Ionicons
                name="film-outline"
                size={16}
                color={mode === 'single' ? '#FFFFFF' : COLORS.textSecondary}
              />
              <Text style={[styles.modeTabText, mode === 'single' && styles.modeTabTextActive]}>
                Sửa 1 File
              </Text>
            </Pressable>

            <Pressable
              onPress={() => setMode('mix')}
              style={[styles.modeTab, mode === 'mix' && styles.modeTabActive]}
            >
              <Ionicons
                name="layers-outline"
                size={16}
                color={mode === 'mix' ? '#FFFFFF' : COLORS.textSecondary}
              />
              <Text style={[styles.modeTabText, mode === 'mix' && styles.modeTabTextActive]}>
                Ghép + Beat
              </Text>
            </Pressable>

            <Pressable
              onPress={() => setMode('record')}
              style={[styles.modeTab, mode === 'record' && styles.modeTabRecordActive]}
            >
              <Ionicons
                name="mic-outline"
                size={16}
                color={mode === 'record' ? '#FFFFFF' : '#FB7185'}
              />
              <Text style={[styles.modeTabText, mode === 'record' && styles.modeTabTextActive]}>
                Thu Âm
              </Text>
            </Pressable>

            <Pressable
              onPress={() => setMode('separate')}
              style={[styles.modeTab, mode === 'separate' && styles.modeTabSepActive]}
            >
              <Ionicons
                name="git-branch-outline"
                size={16}
                color={mode === 'separate' ? '#FFFFFF' : COLORS.accent}
              />
              <Text style={[styles.modeTabText, mode === 'separate' && styles.modeTabTextActive]}>
                Tách Giọng AI
              </Text>
            </Pressable>
          </View>

          {/* CHẾ ĐỘ THU ÂM TRỰC TIẾP */}
          {mode === 'record' ? (
            <RecorderStudio
              initialBeat={beat}
              onBeatChange={setBeat}
              onSendToStudio={handleRecordingReady}
            />
          ) : null}

          {/* CHẾ ĐỘ TÁCH GIỌNG / BEAT AI */}
          {mode === 'separate' ? (
            <VocalSeparatorPanel
              serverUrl={serverUrl}
              aiCapabilities={aiCapabilities}
              onUseVocal={handleSeparatedVocal}
              onUseBeatForRecord={handleSeparatedBeat}
            />
          ) : null}

          {/* CHẾ ĐỘ SỬA 1 FILE / GHÉP GIỌNG + BEAT */}
          {isEditorMode ? (
            <>
              <View style={styles.section}>
                <Text style={styles.sectionTitle}>1. Chọn bản thu của bạn</Text>
                <MediaPickerCard
                  title={
                    mode === 'mix'
                      ? 'File Giọng hát (Video hoặc Ghi âm)'
                      : 'Video quay hát hoặc File ghi âm'
                  }
                  subtitle="Hỗ trợ MP4, MOV, M4A, MP3, WAV, WEBM... Giữ nguyên độ nét video gốc."
                  media={media}
                  acceptMode="video-or-audio"
                  onSelect={setMedia}
                  onClear={() => setMedia(null)}
                />

                {mode === 'mix' ? (
                  <>
                    <MediaPickerCard
                      title="File Beat Karaoke (Nhạc nền)"
                      subtitle="Dùng khi bạn đeo tai nghe nghe nhạc rồi thu riêng giọng hát."
                      media={beat}
                      acceptMode="audio-only"
                      accentColor={COLORS.cyan}
                      onSelect={setBeat}
                      onClear={() => setBeat(null)}
                    />

                    {beat ? (
                      <View style={styles.mixCard}>
                        <Text style={styles.subCardTitle}>Căn nhịp & Cân bằng Giọng / Beat</Text>
                        <StudioSlider
                          label="Căn trễ giọng (Sync ms)"
                          hint="Tăng (+) nếu giọng sớm hơn nhạc, giảm (−) nếu giọng trễ hơn nhạc"
                          value={params.syncMs}
                          min={-1500}
                          max={1500}
                          step={10}
                          unit=" ms"
                          accentColor={COLORS.cyan}
                          onChange={(v) => updateParam('syncMs', v)}
                        />
                        <StudioSlider
                          label="Âm lượng Giọng hát"
                          value={params.vocalGain}
                          min={20}
                          max={180}
                          step={2}
                          unit="%"
                          accentColor={COLORS.primaryLight}
                          onChange={(v) => updateParam('vocalGain', v)}
                        />
                        <StudioSlider
                          label="Âm lượng Beat nhạc"
                          value={params.beatGain}
                          min={20}
                          max={150}
                          step={2}
                          unit="%"
                          accentColor={COLORS.cyan}
                          onChange={(v) => updateParam('beatGain', v)}
                        />
                      </View>
                    ) : null}
                  </>
                ) : null}
              </View>

              <View style={styles.section}>
                <Text style={styles.sectionTitle}>2. Chọn Preset Phòng Thu (1 chạm)</Text>
                <ScrollView
                  horizontal
                  showsHorizontalScrollIndicator={false}
                  contentContainerStyle={styles.presetScroll}
                >
                  {PRESETS.map((preset) => (
                    <PresetCard
                      key={preset.id}
                      preset={preset}
                      active={params.presetId === preset.id}
                      onPress={() => handleSelectPreset(preset)}
                    />
                  ))}
                </ScrollView>
              </View>

              <View style={styles.section}>
                <Pressable
                  onPress={() => setShowAdvanced((v) => !v)}
                  style={styles.sectionToggle}
                >
                  <Text style={styles.sectionTitle}>3. Tinh chỉnh âm thanh phòng thu</Text>
                  <Ionicons
                    name={showAdvanced ? 'chevron-up' : 'chevron-down'}
                    size={20}
                    color={COLORS.textSecondary}
                  />
                </Pressable>

                {showAdvanced ? (
                  <View style={styles.controlsCard}>
                    <StudioSlider
                      label="Khử ồn & Lọc ù nền (Deep Denoise)"
                      hint="Giảm tiếng quạt, điều hòa, tiếng xì phòng ngủ"
                      value={params.denoise}
                      min={0}
                      max={100}
                      step={5}
                      unit="%"
                      accentColor={COLORS.cyan}
                      onChange={(v) => updateParam('denoise', v)}
                    />
                    <StudioSlider
                      label="Khử vang phòng sâu (Deep De-reverb)"
                      hint="Cắt âm dội phòng kín & ép nhỏ tiếng vang thừa giữa câu"
                      value={params.dereverb}
                      min={0}
                      max={100}
                      step={5}
                      unit="%"
                      accentColor="#2DD4BF"
                      onChange={(v) => updateParam('dereverb', v)}
                    />
                    <StudioSlider
                      label="Độ ấm giọng (Bass / Warmth)"
                      hint="Tăng độ dày, trầm ấm cho giọng thu điện thoại mỏng"
                      value={params.warmth}
                      min={-100}
                      max={100}
                      step={5}
                      unit="%"
                      accentColor="#F472B6"
                      onChange={(v) => updateParam('warmth', v)}
                    />
                    <StudioSlider
                      label="Độ sáng & Thoáng (Air / Presence)"
                      hint="Giúp giọng trong trẻo, rõ chữ như mic condenser"
                      value={params.brightness}
                      min={-100}
                      max={100}
                      step={5}
                      unit="%"
                      accentColor="#FBBF24"
                      onChange={(v) => updateParam('brightness', v)}
                    />
                    <StudioSlider
                      label="Nén đều giọng (Compressor)"
                      hint="Đoạn hát nhỏ vẫn rõ, đoạn cao trào không bị vỡ tiếng"
                      value={params.compression}
                      min={0}
                      max={100}
                      step={5}
                      unit="%"
                      accentColor={activePreset.color}
                      onChange={(v) => updateParam('compression', v)}
                    />
                    <StudioSlider
                      label="Độ vang (Studio Reverb)"
                      value={params.reverb}
                      min={0}
                      max={100}
                      step={2}
                      unit="%"
                      accentColor={COLORS.primaryLight}
                      onChange={(v) => updateParam('reverb', v)}
                    />
                    <StudioSlider
                      label="Tiếng vọng (Echo / Delay)"
                      value={params.echo}
                      min={0}
                      max={100}
                      step={2}
                      unit="%"
                      accentColor="#34D399"
                      onChange={(v) => updateParam('echo', v)}
                    />

                    {mode === 'single' ? (
                      <View style={styles.switchRow}>
                        <View style={{ flex: 1, paddingRight: 10 }}>
                          <Text style={styles.switchLabel}>
                            Tách giọng trước khi chỉnh (hát chung loa)
                          </Text>
                          <Text style={styles.switchHint}>
                            {aiCapabilities?.vocalSeparation === 'demucs'
                              ? 'Dùng AI Demucs tách riêng giọng để xử lý cực sạch.'
                              : 'Dùng Smart DSP tách giọng giữa & nhạc nền trước khi chỉnh.'}
                          </Text>
                        </View>
                        <Switch
                          value={params.isolateVocal}
                          onValueChange={(v) => updateParam('isolateVocal', v)}
                          trackColor={{ false: '#2A334E', true: COLORS.accent }}
                          thumbColor="#FFFFFF"
                        />
                      </View>
                    ) : null}

                    <View style={styles.switchRow}>
                      <View style={{ flex: 1, paddingRight: 10 }}>
                        <Text style={styles.switchLabel}>
                          Phục hồi vỡ tiếng (De-clip / De-click)
                        </Text>
                        <Text style={styles.switchHint}>
                          Giảm rè và tiếng lép bép khi hát cao trào gần mic
                        </Text>
                      </View>
                      <Switch
                        value={params.declip}
                        onValueChange={(v) => updateParam('declip', v)}
                        trackColor={{ false: '#2A334E', true: COLORS.cyan }}
                        thumbColor="#FFFFFF"
                      />
                    </View>

                    <View style={styles.switchRow}>
                      <View style={{ flex: 1, paddingRight: 10 }}>
                        <Text style={styles.switchLabel}>Giảm tiếng xì / chói ("s", "x")</Text>
                        <Text style={styles.switchHint}>
                          De-esser làm mượt âm cao khi để mic gần
                        </Text>
                      </View>
                      <Switch
                        value={params.deess}
                        onValueChange={(v) => updateParam('deess', v)}
                        trackColor={{ false: '#2A334E', true: COLORS.primary }}
                        thumbColor="#FFFFFF"
                      />
                    </View>

                    <View style={[styles.switchRow, { borderBottomWidth: 0, paddingBottom: 0 }]}>
                      <View style={{ flex: 1, paddingRight: 10 }}>
                        <Text style={styles.switchLabel}>
                          Chuẩn âm lượng mạng xã hội (-14 LUFS)
                        </Text>
                        <Text style={styles.switchHint}>
                          Tối ưu đăng TikTok, Facebook Reels, YouTube
                        </Text>
                      </View>
                      <Switch
                        value={params.loudnorm}
                        onValueChange={(v) => updateParam('loudnorm', v)}
                        trackColor={{ false: '#2A334E', true: COLORS.success }}
                        thumbColor="#FFFFFF"
                      />
                    </View>

                    <View style={styles.trimBox}>
                      <Text style={styles.trimTitle}>Cắt đoạn nhanh (tuỳ chọn, tính bằng giây)</Text>
                      <View style={styles.trimRow}>
                        <View style={styles.trimField}>
                          <Text style={styles.trimLabel}>Bắt đầu (giây)</Text>
                          <TextInput
                            value={trimStartText}
                            onChangeText={setTrimStartText}
                            keyboardType="decimal-pad"
                            placeholder="0"
                            placeholderTextColor={COLORS.textMuted}
                            style={styles.trimInput}
                          />
                        </View>
                        <View style={styles.trimField}>
                          <Text style={styles.trimLabel}>Kết thúc (0 = hết bài)</Text>
                          <TextInput
                            value={trimEndText}
                            onChangeText={setTrimEndText}
                            keyboardType="decimal-pad"
                            placeholder="0"
                            placeholderTextColor={COLORS.textMuted}
                            style={styles.trimInput}
                          />
                        </View>
                      </View>
                    </View>
                  </View>
                ) : null}
              </View>

              {errorMsg ? (
                <View style={styles.errorBox}>
                  <Ionicons name="alert-circle" size={18} color={COLORS.danger} />
                  <Text style={styles.errorText}>{errorMsg}</Text>
                </View>
              ) : null}

              <View style={styles.section}>
                <Text style={styles.sectionTitle}>4. Nghe thử 15 giây (Trước / Sau)</Text>
                <View style={styles.previewCard}>
                  <StudioSlider
                    label="Vị trí bắt đầu nghe thử"
                    hint="Kéo tới đoạn điệp khúc để nghe rõ sự khác biệt"
                    value={previewStart}
                    min={0}
                    max={Math.max(30, Math.floor((media?.durationSec || 180) - 5))}
                    step={5}
                    unit="s"
                    accentColor={COLORS.cyan}
                    onChange={setPreviewStart}
                  />

                  <Pressable
                    onPress={handlePreview}
                    disabled={previewLoading || !media}
                    style={({ pressed }) => [
                      styles.previewBtn,
                      (!media || previewLoading) && { opacity: 0.6 },
                      pressed && { opacity: 0.85 },
                    ]}
                  >
                    {previewLoading ? (
                      <ActivityIndicator size="small" color="#FFFFFF" />
                    ) : (
                      <Ionicons name="headset-outline" size={18} color="#FFFFFF" />
                    )}
                    <Text style={styles.previewBtnText}>
                      {previewLoading
                        ? 'Đang xử lý đoạn nghe thử...'
                        : 'Tạo bản nghe thử 15 giây'}
                    </Text>
                  </Pressable>

                  {previewResult ? (
                    <BeforeAfterPlayer
                      beforeUrl={previewResult.beforeUrl}
                      afterUrl={previewResult.afterUrl}
                      previewStart={previewResult.previewStart}
                      previewDuration={previewResult.previewDuration}
                    />
                  ) : null}
                </View>
              </View>

              <View style={styles.section}>
                <Text style={styles.sectionTitle}>5. Xuất bản Studio hoàn chỉnh</Text>
                <View style={styles.exportCard}>
                  <Text style={styles.formatLabel}>Chọn định dạng xuất:</Text>
                  <View style={styles.formatRow}>
                    {media?.isVideo ? (
                      <Pressable
                        onPress={() => setOutputFormat('mp4')}
                        style={[
                          styles.formatChip,
                          outputFormat === 'mp4' && styles.formatChipActive,
                        ]}
                      >
                        <Ionicons
                          name="videocam-outline"
                          size={15}
                          color={outputFormat === 'mp4' ? '#FFFFFF' : COLORS.textSecondary}
                        />
                        <Text
                          style={[
                            styles.formatChipText,
                            outputFormat === 'mp4' && styles.formatChipTextActive,
                          ]}
                        >
                          MP4 Video
                        </Text>
                      </Pressable>
                    ) : null}

                    <Pressable
                      onPress={() => setOutputFormat('mp3')}
                      style={[
                        styles.formatChip,
                        outputFormat === 'mp3' && styles.formatChipActive,
                      ]}
                    >
                      <Ionicons
                        name="musical-note-outline"
                        size={15}
                        color={outputFormat === 'mp3' ? '#FFFFFF' : COLORS.textSecondary}
                      />
                      <Text
                        style={[
                          styles.formatChipText,
                          outputFormat === 'mp3' && styles.formatChipTextActive,
                        ]}
                      >
                        MP3 320k
                      </Text>
                    </Pressable>

                    <Pressable
                      onPress={() => setOutputFormat('wav')}
                      style={[
                        styles.formatChip,
                        outputFormat === 'wav' && styles.formatChipActive,
                      ]}
                    >
                      <Ionicons
                        name="disc-outline"
                        size={15}
                        color={outputFormat === 'wav' ? '#FFFFFF' : COLORS.textSecondary}
                      />
                      <Text
                        style={[
                          styles.formatChipText,
                          outputFormat === 'wav' && styles.formatChipTextActive,
                        ]}
                      >
                        WAV Studio
                      </Text>
                    </Pressable>
                  </View>

                  <Pressable
                    onPress={handleRender}
                    disabled={renderLoading || !media}
                    style={({ pressed }) => [
                      styles.renderBtn,
                      (!media || renderLoading) && { opacity: 0.6 },
                      pressed && { opacity: 0.88 },
                    ]}
                  >
                    {renderLoading ? (
                      <ActivityIndicator size="small" color="#FFFFFF" />
                    ) : (
                      <Ionicons name="sparkles" size={19} color="#FFFFFF" />
                    )}
                    <Text style={styles.renderBtnText}>
                      {renderLoading
                        ? 'Đang tối ưu âm thanh chuẩn Studio...'
                        : `Xuất ${
                            media?.isVideo && outputFormat === 'mp4'
                              ? 'Video MP4'
                              : outputFormat.toUpperCase()
                          } Chuẩn Studio`}
                    </Text>
                  </Pressable>

                  {renderResult ? <ResultPlayerCard result={renderResult} /> : null}
                </View>
              </View>
            </>
          ) : null}

          <Text style={styles.footer}>
            Vocal Studio {APP_VERSION} • Deep De-reverb • Tách Giọng AI • Thu Âm & Cập nhật APK trực tiếp
          </Text>
        </View>
      </ScrollView>

      <ServerModal
        visible={serverModalOpen}
        serverUrl={serverUrl}
        onClose={() => setServerModalOpen(false)}
        onSave={handleSaveServer}
      />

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
  scroll: {
    flex: 1,
  },
  scrollContent: {
    paddingHorizontal: 16,
    paddingTop: Platform.OS === 'web' ? 20 : 10,
    paddingBottom: 42,
    alignItems: 'center',
  },
  innerContainer: {
    width: '100%',
    maxWidth: 780,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 12,
    flexWrap: 'wrap',
    gap: 10,
  },
  brandRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 11,
  },
  logoBox: {
    width: 44,
    height: 44,
    borderRadius: 14,
    backgroundColor: COLORS.primary,
    alignItems: 'center',
    justifyContent: 'center',
  },
  titleLine: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  appTitle: {
    color: COLORS.text,
    fontSize: 21,
    fontWeight: '800',
    letterSpacing: 0.2,
  },
  versionBadge: {
    backgroundColor: 'rgba(139, 92, 246, 0.22)',
    borderWidth: 1,
    borderColor: 'rgba(167, 139, 250, 0.5)',
    paddingHorizontal: 7,
    paddingVertical: 1.5,
    borderRadius: 99,
  },
  versionText: {
    color: COLORS.primaryLight,
    fontSize: 11,
    fontWeight: '800',
  },
  appTagline: {
    color: COLORS.textSecondary,
    fontSize: 12,
    marginTop: 1,
  },
  headerActions: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 7,
  },
  updatePill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    backgroundColor: COLORS.surfaceElevated,
    borderWidth: 1,
    borderColor: COLORS.borderStrong,
    paddingHorizontal: 10,
    paddingVertical: 7,
    borderRadius: 99,
  },
  updatePillActive: {
    borderColor: 'rgba(34, 197, 94, 0.5)',
    backgroundColor: 'rgba(34, 197, 94, 0.14)',
  },
  updatePillText: {
    color: COLORS.text,
    fontSize: 12,
    fontWeight: '600',
  },
  updateDot: {
    width: 7,
    height: 7,
    borderRadius: 3.5,
    backgroundColor: COLORS.success,
  },
  serverPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    backgroundColor: COLORS.surfaceElevated,
    borderWidth: 1,
    borderColor: COLORS.borderStrong,
    paddingHorizontal: 10,
    paddingVertical: 7,
    borderRadius: 99,
  },
  serverOnline: {
    borderColor: 'rgba(34, 197, 94, 0.45)',
    backgroundColor: 'rgba(34, 197, 94, 0.1)',
  },
  serverOffline: {
    borderColor: 'rgba(239, 68, 68, 0.45)',
    backgroundColor: 'rgba(239, 68, 68, 0.1)',
  },
  statusDot: {
    width: 8,
    height: 8,
    borderRadius: 4,
  },
  serverPillText: {
    color: COLORS.text,
    fontSize: 12,
    fontWeight: '600',
  },
  updateBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 9,
    backgroundColor: 'rgba(34, 197, 94, 0.14)',
    borderWidth: 1,
    borderColor: 'rgba(34, 197, 94, 0.45)',
    padding: 11,
    borderRadius: 12,
    marginBottom: 12,
  },
  updateBannerText: {
    flex: 1,
    color: '#BBF7D0',
    fontSize: 12.5,
    lineHeight: 17,
  },
  offlineBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 9,
    backgroundColor: 'rgba(245, 158, 11, 0.14)',
    borderWidth: 1,
    borderColor: 'rgba(245, 158, 11, 0.4)',
    padding: 12,
    borderRadius: 12,
    marginBottom: 12,
  },
  offlineBannerText: {
    flex: 1,
    color: '#FDE68A',
    fontSize: 12.5,
    lineHeight: 18,
  },
  modeGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    backgroundColor: COLORS.surface,
    borderRadius: 13,
    borderWidth: 1,
    borderColor: COLORS.border,
    padding: 4,
    marginBottom: 16,
    gap: 5,
  },
  modeTab: {
    flexGrow: 1,
    flexBasis: '46%',
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    paddingVertical: 10,
    paddingHorizontal: 8,
    borderRadius: 9,
  },
  modeTabActive: {
    backgroundColor: COLORS.primary,
  },
  modeTabRecordActive: {
    backgroundColor: '#E11D48',
  },
  modeTabSepActive: {
    backgroundColor: '#DB2777',
  },
  modeTabText: {
    color: COLORS.textSecondary,
    fontSize: 12.5,
    fontWeight: '600',
  },
  modeTabTextActive: {
    color: '#FFFFFF',
    fontWeight: '700',
  },
  section: {
    marginBottom: 18,
  },
  sectionToggle: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  sectionTitle: {
    color: COLORS.text,
    fontSize: 15.5,
    fontWeight: '700',
    marginBottom: 10,
  },
  mixCard: {
    backgroundColor: COLORS.surfaceElevated,
    borderRadius: 14,
    borderWidth: 1,
    borderColor: 'rgba(56, 189, 248, 0.3)',
    padding: 14,
    marginTop: 2,
  },
  subCardTitle: {
    color: COLORS.cyan,
    fontSize: 13.5,
    fontWeight: '700',
    marginBottom: 12,
  },
  presetScroll: {
    paddingVertical: 2,
  },
  controlsCard: {
    backgroundColor: COLORS.surfaceElevated,
    borderRadius: 14,
    borderWidth: 1,
    borderColor: COLORS.border,
    padding: 14,
  },
  switchRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingVertical: 10,
    borderTopWidth: 1,
    borderTopColor: COLORS.border,
  },
  switchLabel: {
    color: COLORS.text,
    fontSize: 13.5,
    fontWeight: '600',
  },
  switchHint: {
    color: COLORS.textMuted,
    fontSize: 11.5,
    marginTop: 2,
  },
  trimBox: {
    marginTop: 14,
    paddingTop: 12,
    borderTopWidth: 1,
    borderTopColor: COLORS.border,
  },
  trimTitle: {
    color: COLORS.textSecondary,
    fontSize: 12.5,
    fontWeight: '600',
    marginBottom: 8,
  },
  trimRow: {
    flexDirection: 'row',
    gap: 10,
  },
  trimField: {
    flex: 1,
  },
  trimLabel: {
    color: COLORS.textMuted,
    fontSize: 11.5,
    marginBottom: 4,
  },
  trimInput: {
    backgroundColor: '#0E1220',
    borderWidth: 1,
    borderColor: COLORS.borderStrong,
    borderRadius: 10,
    paddingHorizontal: 12,
    paddingVertical: 8,
    color: COLORS.text,
    fontSize: 13.5,
  },
  errorBox: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    backgroundColor: 'rgba(239, 68, 68, 0.14)',
    borderWidth: 1,
    borderColor: 'rgba(239, 68, 68, 0.4)',
    padding: 12,
    borderRadius: 12,
    marginBottom: 16,
  },
  errorText: {
    flex: 1,
    color: '#FCA5A5',
    fontSize: 12.5,
    lineHeight: 18,
  },
  previewCard: {
    backgroundColor: COLORS.surfaceElevated,
    borderRadius: 14,
    borderWidth: 1,
    borderColor: COLORS.border,
    padding: 14,
  },
  previewBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    backgroundColor: '#0284C7',
    paddingVertical: 12,
    borderRadius: 12,
  },
  previewBtnText: {
    color: '#FFFFFF',
    fontSize: 13.5,
    fontWeight: '700',
  },
  exportCard: {
    backgroundColor: COLORS.surfaceElevated,
    borderRadius: 14,
    borderWidth: 1,
    borderColor: COLORS.border,
    padding: 14,
  },
  formatLabel: {
    color: COLORS.textSecondary,
    fontSize: 12.5,
    fontWeight: '600',
    marginBottom: 8,
  },
  formatRow: {
    flexDirection: 'row',
    gap: 8,
    marginBottom: 14,
    flexWrap: 'wrap',
  },
  formatChip: {
    flex: 1,
    minWidth: 96,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    paddingVertical: 9,
    borderRadius: 10,
    backgroundColor: COLORS.surface,
    borderWidth: 1,
    borderColor: COLORS.borderStrong,
  },
  formatChipActive: {
    backgroundColor: 'rgba(139, 92, 246, 0.28)',
    borderColor: COLORS.primaryLight,
  },
  formatChipText: {
    color: COLORS.textSecondary,
    fontSize: 12.5,
    fontWeight: '600',
  },
  formatChipTextActive: {
    color: '#FFFFFF',
    fontWeight: '700',
  },
  renderBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    backgroundColor: COLORS.primary,
    paddingVertical: 14,
    borderRadius: 12,
  },
  renderBtnText: {
    color: '#FFFFFF',
    fontSize: 14.5,
    fontWeight: '800',
  },
  footer: {
    color: COLORS.textMuted,
    fontSize: 11.5,
    textAlign: 'center',
    marginTop: 8,
  },
});
