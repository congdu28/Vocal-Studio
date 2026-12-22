import React, { useEffect, useState } from 'react';
import {
  Modal,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { COLORS, RADIUS, SQUIRCLE, TOUCH, TYPE } from '../constants/theme';
import { StudioPreset } from '../types/studio';
import { GlassSurface } from './GlassSurface';

interface SavePresetModalProps {
  visible: boolean;
  customPresets: StudioPreset[];
  onSave: (name: string) => void;
  onDelete: (id: string) => void;
  onClose: () => void;
}

export function SavePresetModal({
  visible,
  customPresets,
  onSave,
  onDelete,
  onClose,
}: SavePresetModalProps) {
  const [name, setName] = useState('');

  useEffect(() => {
    if (visible) setName('');
  }, [visible]);

  const handleConfirm = () => {
    onSave(name.trim() || 'Preset của tôi');
    setName('');
    onClose();
  };

  return (
    <Modal visible={visible} transparent animationType="fade" onRequestClose={onClose}>
      <View style={styles.backdrop}>
        <Pressable style={styles.dismissArea} onPress={onClose} />
        <GlassSurface strong intensity={85} style={styles.card}>
          <View style={styles.header}>
            <Text style={styles.title}>Preset của tôi</Text>
            <Pressable
              onPress={onClose}
              accessibilityLabel="Đóng"
              style={({ pressed }) => [styles.closeBtn, pressed && { opacity: 0.7 }]}
            >
              <Ionicons name="close" size={22} color={COLORS.labelSecondary} />
            </Pressable>
          </View>

          <Text style={styles.sub}>
            Lưu toàn bộ thông số giọng hát hiện tại (Echo, Reverb, Doubler, EQ...) để dùng lại 1 chạm.
          </Text>

          <TextInput
            value={name}
            onChangeText={setName}
            placeholder="Ví dụ: Giọng tối đêm, Bolero ấm..."
            placeholderTextColor={COLORS.labelTertiary}
            maxLength={28}
            style={styles.input}
            returnKeyType="done"
            onSubmitEditing={handleConfirm}
          />

          <View style={styles.actions}>
            <Pressable
              onPress={onClose}
              style={({ pressed }) => [styles.secondaryBtn, pressed && { opacity: 0.78 }]}
            >
              <Text style={styles.secondaryText}>Đóng</Text>
            </Pressable>
            <Pressable
              onPress={handleConfirm}
              style={({ pressed }) => [styles.primaryBtn, pressed && { opacity: 0.85 }]}
            >
              <Ionicons name="bookmark-outline" size={18} color="#FFFFFF" />
              <Text style={styles.primaryText}>Lưu Preset</Text>
            </Pressable>
          </View>

          {customPresets.length > 0 ? (
            <View style={styles.listSection}>
              <Text style={styles.listLabel}>ĐÃ LƯU ({customPresets.length})</Text>
              <ScrollView style={styles.listScroll}>
                {customPresets.map((p) => (
                  <View key={p.id} style={styles.presetItem}>
                    <View style={styles.presetInfo}>
                      <Ionicons name="star-outline" size={17} color={COLORS.accent} />
                      <Text style={styles.presetName} numberOfLines={1}>
                        {p.name}
                      </Text>
                    </View>
                    <Pressable
                      onPress={() => onDelete(p.id)}
                      accessibilityLabel={`Xóa preset ${p.name}`}
                      style={({ pressed }) => [styles.deleteBtn, pressed && { opacity: 0.7 }]}
                    >
                      <Ionicons name="trash-outline" size={18} color={COLORS.dangerText} />
                    </Pressable>
                  </View>
                ))}
              </ScrollView>
            </View>
          ) : null}
        </GlassSurface>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  backdrop: {
    flex: 1,
    backgroundColor: 'rgba(0, 0, 0, 0.62)',
    justifyContent: 'center',
    alignItems: 'center',
    padding: 20,
  },
  dismissArea: {
    position: 'absolute',
    top: 0,
    right: 0,
    bottom: 0,
    left: 0,
  },
  card: {
    width: '100%',
    maxWidth: 420,
    borderRadius: RADIUS.sheet,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: COLORS.hairlineStrong,
    padding: 18,
    ...SQUIRCLE,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 6,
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
  sub: {
    ...TYPE.footnote,
    color: COLORS.labelSecondary,
    lineHeight: 19,
    marginBottom: 14,
  },
  input: {
    ...TYPE.callout,
    minHeight: TOUCH.minSize,
    backgroundColor: COLORS.stage,
    borderRadius: RADIUS.control,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: COLORS.hairlineStrong,
    paddingHorizontal: 14,
    color: COLORS.label,
    marginBottom: 14,
    ...SQUIRCLE,
  },
  actions: {
    flexDirection: 'row',
    gap: TOUCH.gap,
  },
  secondaryBtn: {
    minHeight: TOUCH.minSize,
    minWidth: 84,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 16,
    borderRadius: RADIUS.pill,
    backgroundColor: COLORS.glassPill,
    borderWidth: 1,
    borderColor: COLORS.hairline,
  },
  secondaryText: {
    ...TYPE.subheadline,
    color: COLORS.label,
    fontWeight: '600',
  },
  primaryBtn: {
    flex: 1,
    minHeight: TOUCH.minSize,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    paddingHorizontal: 16,
    borderRadius: RADIUS.pill,
    backgroundColor: COLORS.accentFill,
  },
  primaryText: {
    ...TYPE.subheadline,
    color: '#FFFFFF',
    fontWeight: '600',
  },
  listSection: {
    marginTop: 18,
    paddingTop: 14,
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: COLORS.hairline,
  },
  listLabel: {
    ...TYPE.caption,
    ...TYPE.mono,
    color: COLORS.labelTertiary,
    fontWeight: '600',
    marginBottom: 8,
  },
  listScroll: {
    maxHeight: 180,
  },
  presetItem: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    minHeight: TOUCH.minSize,
    paddingLeft: 12,
    paddingRight: 4,
    borderRadius: RADIUS.control,
    backgroundColor: COLORS.surface,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: COLORS.hairline,
    marginBottom: 8,
    ...SQUIRCLE,
  },
  presetInfo: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  presetName: {
    ...TYPE.subheadline,
    color: COLORS.label,
    fontWeight: '500',
    flexShrink: 1,
  },
  deleteBtn: {
    width: TOUCH.minSize,
    height: TOUCH.minSize,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: RADIUS.control,
  },
});
