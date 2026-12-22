import React from 'react';
import { Pressable, StyleSheet, Text } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { StudioPreset } from '../types/studio';
import { COLORS, RADIUS, SQUIRCLE, TOUCH, TYPE } from '../constants/theme';

interface PresetCardProps {
  preset: StudioPreset;
  active: boolean;
  onPress: () => void;
  onLongPress?: () => void;
}

/**
 * Chip Preset tối giản theo Apple HIG:
 * - Bo góc mượt continuous 8px, cao tối thiểu 44pt
 * - Chỉ dùng 1 màu nhấn duy nhất (Accent Blue) cho trạng thái active
 */
export function PresetCard({ preset, active, onPress, onLongPress }: PresetCardProps) {
  return (
    <Pressable
      onPress={onPress}
      onLongPress={onLongPress}
      style={({ pressed }) => [
        styles.chip,
        active && styles.chipActive,
        pressed && { opacity: 0.78 },
      ]}
    >
      <Ionicons
        name={preset.icon}
        size={18}
        color={active ? COLORS.accent : COLORS.labelSecondary}
      />
      <Text style={[styles.name, active && styles.nameActive]} numberOfLines={1}>
        {preset.name}
      </Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  chip: {
    minHeight: TOUCH.minSize,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    paddingHorizontal: 16,
    borderRadius: RADIUS.pill,
    backgroundColor: COLORS.glassPill,
    borderWidth: 1,
    borderColor: COLORS.hairline,
    borderTopColor: 'rgba(255, 255, 255, 0.16)',
    marginRight: 10,
    ...SQUIRCLE,
  },
  chipActive: {
    backgroundColor: COLORS.accentSoft,
    borderColor: COLORS.accentBorder,
    borderTopColor: 'rgba(130, 198, 255, 0.65)',
  },
  name: {
    ...TYPE.subheadline,
    color: COLORS.labelSecondary,
    fontWeight: '600',
  },
  nameActive: {
    color: COLORS.label,
  },
});
