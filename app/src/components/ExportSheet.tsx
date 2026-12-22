import React from 'react';
import {
  ActivityIndicator,
  Modal,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { COLORS, RADIUS, SQUIRCLE, TOUCH, TYPE } from '../constants/theme';
import { OutputFormat, RenderResponse, SelectedMedia } from '../types/studio';
import { GlassSurface } from './GlassSurface';
import { ResultPlayerCard } from './ResultPlayerCard';

interface ExportSheetProps {
  visible: boolean;
  media: SelectedMedia | null;
  outputFormat: OutputFormat;
  rendering: boolean;
  renderResult: RenderResponse | null;
  errorMsg: string | null;
  onSelectFormat: (fmt: OutputFormat) => void;
  onRender: () => void;
  onClose: () => void;
}

export function ExportSheet({
  visible,
  media,
  outputFormat,
  rendering,
  renderResult,
  errorMsg,
  onSelectFormat,
  onRender,
  onClose,
}: ExportSheetProps) {
  const canVideo = Boolean(media?.isVideo);
  const formats: { id: OutputFormat; label: string; icon: 'videocam-outline' | 'musical-note-outline' | 'disc-outline' }[] = [
    ...(canVideo ? [{ id: 'mp4' as const, label: 'MP4 Video', icon: 'videocam-outline' as const }] : []),
    { id: 'mp3', label: 'MP3 320k', icon: 'musical-note-outline' },
    { id: 'wav', label: 'WAV Studio', icon: 'disc-outline' },
  ];

  return (
    <Modal visible={visible} transparent animationType="slide" onRequestClose={onClose}>
      <View style={styles.backdrop}>
        <Pressable style={styles.dismissArea} onPress={onClose} />

        <GlassSurface strong intensity={85} style={styles.sheet}>
          <View style={styles.grabberWrap}>
            <View style={styles.grabber} />
          </View>

          <View style={styles.header}>
            <Text style={styles.title}>Xuất bản Studio</Text>
            <Pressable
              onPress={onClose}
              accessibilityLabel="Đóng hộp thoại xuất file"
              style={({ pressed }) => [styles.closeBtn, pressed && { opacity: 0.7 }]}
            >
              <Ionicons name="close" size={22} color={COLORS.labelSecondary} />
            </Pressable>
          </View>

          <ScrollView style={styles.scroll} contentContainerStyle={{ paddingBottom: 16 }}>
            {!media ? (
              <Text style={styles.emptyHint}>
                Hãy chọn video hoặc file ghi âm giọng hát ở màn hình Studio trước khi xuất.
              </Text>
            ) : (
              <>
                <Text style={styles.sectionLabel}>Định dạng xuất</Text>
                <View style={styles.formatRow}>
                  {formats.map((f) => {
                    const active = outputFormat === f.id;
                    return (
                      <Pressable
                        key={f.id}
                        onPress={() => onSelectFormat(f.id)}
                        style={({ pressed }) => [
                          styles.formatBtn,
                          active && styles.formatBtnActive,
                          pressed && { opacity: 0.8 },
                        ]}
                      >
                        <Ionicons
                          name={f.icon}
                          size={18}
                          color={active ? COLORS.accent : COLORS.labelSecondary}
                        />
                        <Text
                          style={[
                            styles.formatText,
                            active && styles.formatTextActive,
                          ]}
                        >
                          {f.label}
                        </Text>
                      </Pressable>
                    );
                  })}
                </View>

                {errorMsg ? (
                  <View style={styles.errorBox}>
                    <Ionicons name="alert-circle-outline" size={18} color={COLORS.dangerText} />
                    <Text style={styles.errorText}>{errorMsg}</Text>
                  </View>
                ) : null}

                <Pressable
                  onPress={onRender}
                  disabled={rendering}
                  style={({ pressed }) => [
                    styles.renderBtn,
                    rendering && { opacity: 0.7 },
                    pressed && { opacity: 0.85 },
                  ]}
                >
                  {rendering ? (
                    <ActivityIndicator size="small" color="#FFFFFF" />
                  ) : (
                    <Ionicons name="share-outline" size={20} color="#FFFFFF" />
                  )}
                  <Text style={styles.renderBtnText}>
                    {rendering
                      ? 'Đang xuất chuẩn Studio...'
                      : `Xuất ${outputFormat.toUpperCase()} ngay`}
                  </Text>
                </Pressable>

                {renderResult ? <ResultPlayerCard result={renderResult} /> : null}
              </>
            )}
          </ScrollView>
        </GlassSurface>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  backdrop: {
    flex: 1,
    backgroundColor: 'rgba(0, 0, 0, 0.55)',
    justifyContent: 'flex-end',
  },
  dismissArea: {
    flex: 1,
  },
  sheet: {
    maxHeight: '84%',
    borderTopLeftRadius: RADIUS.sheet,
    borderTopRightRadius: RADIUS.sheet,
    borderTopWidth: StyleSheet.hairlineWidth,
    borderColor: COLORS.hairlineStrong,
    paddingHorizontal: 16,
    paddingBottom: 24,
    ...SQUIRCLE,
  },
  grabberWrap: {
    alignItems: 'center',
    paddingTop: 10,
    paddingBottom: 6,
  },
  grabber: {
    width: 38,
    height: 5,
    borderRadius: 3,
    backgroundColor: 'rgba(255, 255, 255, 0.28)',
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 14,
  },
  title: {
    ...TYPE.headline,
    color: COLORS.label,
  },
  closeBtn: {
    width: TOUCH.minSize,
    height: TOUCH.minSize,
    borderRadius: RADIUS.control,
    alignItems: 'center',
    justifyContent: 'center',
  },
  scroll: {
    flexGrow: 0,
  },
  emptyHint: {
    ...TYPE.body,
    color: COLORS.labelSecondary,
    textAlign: 'center',
    paddingVertical: 28,
  },
  sectionLabel: {
    ...TYPE.subheadline,
    color: COLORS.labelSecondary,
    marginBottom: 10,
  },
  formatRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: TOUCH.gap,
    marginBottom: 16,
  },
  formatBtn: {
    flexGrow: 1,
    minWidth: 100,
    minHeight: TOUCH.minSize,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    paddingHorizontal: 12,
    borderRadius: RADIUS.control,
    backgroundColor: COLORS.surface,
    borderWidth: 1,
    borderColor: COLORS.hairline,
    ...SQUIRCLE,
  },
  formatBtnActive: {
    backgroundColor: COLORS.accentSoft,
    borderColor: COLORS.accentBorder,
  },
  formatText: {
    ...TYPE.subheadline,
    color: COLORS.labelSecondary,
    fontWeight: '600',
  },
  formatTextActive: {
    color: COLORS.label,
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
  renderBtn: {
    minHeight: TOUCH.minSize + 4,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    borderRadius: RADIUS.control,
    backgroundColor: COLORS.accentFill,
    ...SQUIRCLE,
  },
  renderBtnText: {
    ...TYPE.headline,
    color: '#FFFFFF',
  },
});
