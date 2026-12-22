import React from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { SelectedMedia } from '../types/studio';
import { COLORS, RADIUS, SQUIRCLE, TOUCH, TYPE } from '../constants/theme';
import { formatBytes, formatSeconds } from '../utils/format';
import { pickAnyMediaFile, pickVideoFromGallery } from '../utils/media';

interface MediaPickerCardProps {
  title: string;
  subtitle: string;
  media: SelectedMedia | null;
  acceptMode: 'video-or-audio' | 'audio-only';
  onSelect: (media: SelectedMedia) => void;
  onClear?: () => void;
}

export function MediaPickerCard({
  title,
  subtitle,
  media,
  acceptMode,
  onSelect,
  onClear,
}: MediaPickerCardProps) {
  const handlePickFromGallery = async () => {
    try {
      const picked = await pickVideoFromGallery();
      if (picked) onSelect(picked);
    } catch (err) {
      console.warn('Gallery picker error:', err);
    }
  };

  const handlePickDocument = async () => {
    try {
      const picked = await pickAnyMediaFile(acceptMode);
      if (picked) onSelect(picked);
    } catch (err) {
      console.warn('Document picker error:', err);
    }
  };

  return (
    <View style={[styles.card, media && styles.cardSelected]}>
      <View style={styles.headerRow}>
        <View style={styles.titleWrap}>
          <Text style={styles.title}>{title}</Text>
          <Text style={styles.subtitle}>{subtitle}</Text>
        </View>
        {media && onClear ? (
          <Pressable
            onPress={onClear}
            accessibilityLabel="Xóa file"
            style={({ pressed }) => [styles.clearBtn, pressed && { opacity: 0.7 }]}
          >
            <Ionicons name="trash-outline" size={19} color={COLORS.labelSecondary} />
          </Pressable>
        ) : null}
      </View>

      {media ? (
        <View style={styles.selectedBox}>
          <View style={styles.typeBadge}>
            <Ionicons
              name={media.isVideo ? 'videocam-outline' : 'musical-note-outline'}
              size={20}
              color={COLORS.accent}
            />
          </View>
          <View style={styles.fileMeta}>
            <Text style={styles.fileName} numberOfLines={1}>
              {media.name}
            </Text>
            <Text style={styles.fileInfo}>
              {media.isVideo ? 'VIDEO' : 'AUDIO'}
              {media.size ? ` · ${formatBytes(media.size)}` : ''}
              {media.durationSec ? ` · ${formatSeconds(media.durationSec)}` : ''}
            </Text>
          </View>
        </View>
      ) : null}

      <View style={styles.btnRow}>
        {acceptMode === 'video-or-audio' ? (
          <Pressable
            onPress={handlePickFromGallery}
            style={({ pressed }) => [styles.btn, pressed && styles.btnPressed]}
          >
            <Ionicons name="images-outline" size={18} color={COLORS.accent} />
            <Text style={styles.btnText}>Thư viện Video</Text>
          </Pressable>
        ) : null}

        <Pressable
          onPress={handlePickDocument}
          style={({ pressed }) => [styles.btn, pressed && styles.btnPressed]}
        >
          <Ionicons
            name={acceptMode === 'audio-only' ? 'musical-notes-outline' : 'folder-open-outline'}
            size={18}
            color={COLORS.accent}
          />
          <Text style={styles.btnText}>
            {acceptMode === 'audio-only' ? 'Chọn mọi file nhạc / beat' : 'Mọi file Nhạc / Video'}
          </Text>
        </Pressable>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    backgroundColor: COLORS.surface,
    borderRadius: RADIUS.card,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: COLORS.hairline,
    padding: 14,
    marginBottom: 12,
    ...SQUIRCLE,
  },
  cardSelected: {
    borderColor: COLORS.accentBorder,
  },
  headerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 10,
    gap: 12,
  },
  titleWrap: {
    flex: 1,
  },
  title: {
    ...TYPE.subheadline,
    color: COLORS.label,
    fontWeight: '600',
  },
  subtitle: {
    ...TYPE.caption,
    color: COLORS.labelTertiary,
    marginTop: 2,
  },
  clearBtn: {
    width: TOUCH.minSize,
    height: TOUCH.minSize,
    borderRadius: RADIUS.control,
    backgroundColor: COLORS.surfaceElevated,
    alignItems: 'center',
    justifyContent: 'center',
    ...SQUIRCLE,
  },
  selectedBox: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: COLORS.stage,
    borderRadius: RADIUS.control,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: COLORS.hairline,
    padding: 10,
    marginBottom: 12,
    gap: 12,
    ...SQUIRCLE,
  },
  typeBadge: {
    width: 40,
    height: 40,
    borderRadius: RADIUS.control,
    backgroundColor: COLORS.accentSoft,
    alignItems: 'center',
    justifyContent: 'center',
    ...SQUIRCLE,
  },
  fileMeta: {
    flex: 1,
  },
  fileName: {
    ...TYPE.subheadline,
    color: COLORS.label,
    fontWeight: '600',
  },
  fileInfo: {
    ...TYPE.caption,
    ...TYPE.mono,
    color: COLORS.labelSecondary,
    marginTop: 2,
  },
  btnRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: TOUCH.gap,
  },
  btn: {
    flexGrow: 1,
    flexBasis: 140,
    minHeight: TOUCH.minSize,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    paddingHorizontal: 14,
    borderRadius: RADIUS.control,
    backgroundColor: COLORS.surfaceElevated,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: COLORS.hairlineStrong,
    ...SQUIRCLE,
  },
  btnPressed: {
    opacity: 0.78,
  },
  btnText: {
    ...TYPE.subheadline,
    color: COLORS.label,
    fontWeight: '600',
  },
});
