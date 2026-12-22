import React from 'react';
import { Platform, Pressable, StyleSheet, Text, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import * as DocumentPicker from 'expo-document-picker';
import * as ImagePicker from 'expo-image-picker';
import { SelectedMedia } from '../types/studio';
import { COLORS } from '../constants/theme';
import { formatBytes, formatSeconds } from '../utils/format';

interface MediaPickerCardProps {
  title: string;
  subtitle: string;
  media: SelectedMedia | null;
  acceptMode: 'video-or-audio' | 'audio-only';
  accentColor?: string;
  onSelect: (media: SelectedMedia) => void;
  onClear?: () => void;
}

function guessIsVideo(mimeType?: string | null, name?: string | null): boolean {
  const mt = (mimeType || '').toLowerCase();
  if (mt.startsWith('video/')) return true;
  if (mt.startsWith('audio/')) return false;
  const n = (name || '').toLowerCase();
  return /\.(mp4|mov|mkv|webm|avi|3gp|m4v)$/.test(n);
}

export function MediaPickerCard({
  title,
  subtitle,
  media,
  acceptMode,
  accentColor = COLORS.primaryLight,
  onSelect,
  onClear,
}: MediaPickerCardProps) {
  const handlePickFromGallery = async () => {
    try {
      if (Platform.OS !== 'web') {
        const perm = await ImagePicker.requestMediaLibraryPermissionsAsync();
        if (!perm.granted) {
          return;
        }
      }
      const res = await ImagePicker.launchImageLibraryAsync({
        mediaTypes: ['videos'],
        quality: 1,
      });
      if (res.canceled || !res.assets?.length) return;
      const asset = res.assets[0];
      const name = asset.fileName || `video_${Date.now()}.mp4`;
      onSelect({
        uri: asset.uri,
        name,
        mimeType: asset.mimeType || 'video/mp4',
        size: asset.fileSize,
        isVideo: true,
        durationSec: asset.duration ? asset.duration / 1000 : undefined,
        webFile: asset.file,
      });
    } catch (err) {
      console.warn('Gallery picker error:', err);
    }
  };

  const handlePickDocument = async () => {
    try {
      const types =
        acceptMode === 'audio-only'
          ? ['audio/*']
          : ['video/*', 'audio/*'];
      const res = await DocumentPicker.getDocumentAsync({
        type: types,
        copyToCacheDirectory: true,
        multiple: false,
      });
      if (res.canceled || !res.assets?.length) return;
      const asset = res.assets[0];
      const isVideo = guessIsVideo(asset.mimeType, asset.name);
      onSelect({
        uri: asset.uri,
        name: asset.name || (isVideo ? 'video.mp4' : 'audio.m4a'),
        mimeType: asset.mimeType || (isVideo ? 'video/mp4' : 'audio/mpeg'),
        size: asset.size,
        isVideo,
        webFile: asset.file,
      });
    } catch (err) {
      console.warn('Document picker error:', err);
    }
  };

  return (
    <View style={[styles.card, media && { borderColor: `${accentColor}66` }]}>
      <View style={styles.headerRow}>
        <View style={styles.titleWrap}>
          <Text style={styles.title}>{title}</Text>
          <Text style={styles.subtitle}>{subtitle}</Text>
        </View>
        {media && onClear ? (
          <Pressable onPress={onClear} hitSlop={8} style={styles.clearBtn}>
            <Ionicons name="trash-outline" size={16} color={COLORS.textSecondary} />
          </Pressable>
        ) : null}
      </View>

      {media ? (
        <View style={styles.selectedBox}>
          <View
            style={[
              styles.typeBadge,
              {
                backgroundColor: media.isVideo
                  ? 'rgba(236, 72, 153, 0.18)'
                  : 'rgba(56, 189, 248, 0.18)',
              },
            ]}
          >
            <Ionicons
              name={media.isVideo ? 'videocam' : 'musical-note'}
              size={18}
              color={media.isVideo ? '#F472B6' : '#38BDF8'}
            />
          </View>
          <View style={styles.fileMeta}>
            <Text style={styles.fileName} numberOfLines={1}>
              {media.name}
            </Text>
            <Text style={styles.fileInfo}>
              {media.isVideo ? 'VIDEO' : 'AUDIO'}
              {media.size ? ` • ${formatBytes(media.size)}` : ''}
              {media.durationSec ? ` • ${formatSeconds(media.durationSec)}` : ''}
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
            <Ionicons name="images-outline" size={17} color={COLORS.accent} />
            <Text style={styles.btnText}>Chọn Video từ Thư viện</Text>
          </Pressable>
        ) : null}

        <Pressable
          onPress={handlePickDocument}
          style={({ pressed }) => [
            styles.btn,
            styles.btnAlt,
            pressed && styles.btnPressed,
          ]}
        >
          <Ionicons
            name={acceptMode === 'audio-only' ? 'musical-notes-outline' : 'folder-open-outline'}
            size={17}
            color={accentColor}
          />
          <Text style={styles.btnText}>
            {acceptMode === 'audio-only'
              ? 'Chọn file Beat (.mp3 / .wav / .m4a)'
              : 'Chọn File Video / Ghi âm'}
          </Text>
        </Pressable>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    backgroundColor: COLORS.surfaceElevated,
    borderRadius: 14,
    borderWidth: 1,
    borderColor: COLORS.border,
    padding: 14,
    marginBottom: 12,
  },
  headerRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    justifyContent: 'space-between',
    marginBottom: 10,
  },
  titleWrap: {
    flex: 1,
    paddingRight: 8,
  },
  title: {
    color: COLORS.text,
    fontSize: 14.5,
    fontWeight: '700',
  },
  subtitle: {
    color: COLORS.textSecondary,
    fontSize: 12,
    marginTop: 2,
  },
  clearBtn: {
    width: 30,
    height: 30,
    borderRadius: 8,
    backgroundColor: COLORS.surfaceHover,
    alignItems: 'center',
    justifyContent: 'center',
  },
  selectedBox: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#0E1220',
    borderRadius: 10,
    borderWidth: 1,
    borderColor: COLORS.border,
    padding: 10,
    marginBottom: 10,
    gap: 10,
  },
  typeBadge: {
    width: 38,
    height: 38,
    borderRadius: 10,
    alignItems: 'center',
    justifyContent: 'center',
  },
  fileMeta: {
    flex: 1,
  },
  fileName: {
    color: COLORS.text,
    fontSize: 13.5,
    fontWeight: '600',
  },
  fileInfo: {
    color: COLORS.textSecondary,
    fontSize: 11.5,
    marginTop: 2,
  },
  btnRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
  },
  btn: {
    flexGrow: 1,
    flexBasis: 170,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 7,
    paddingVertical: 10,
    paddingHorizontal: 12,
    borderRadius: 10,
    backgroundColor: 'rgba(236, 72, 153, 0.12)',
    borderWidth: 1,
    borderColor: 'rgba(236, 72, 153, 0.35)',
  },
  btnAlt: {
    backgroundColor: 'rgba(139, 92, 246, 0.12)',
    borderColor: 'rgba(139, 92, 246, 0.35)',
  },
  btnPressed: {
    opacity: 0.78,
  },
  btnText: {
    color: COLORS.text,
    fontSize: 12.5,
    fontWeight: '600',
  },
});
