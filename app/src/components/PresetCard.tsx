import React from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { StudioPreset } from '../types/studio';
import { COLORS } from '../constants/theme';

interface PresetCardProps {
  preset: StudioPreset;
  active: boolean;
  onPress: () => void;
}

export function PresetCard({ preset, active, onPress }: PresetCardProps) {
  return (
    <Pressable
      onPress={onPress}
      style={({ pressed }) => [
        styles.card,
        active && {
          borderColor: preset.color,
          backgroundColor: `${preset.color}1F`,
        },
        pressed && { opacity: 0.85 },
      ]}
    >
      <View
        style={[
          styles.iconWrap,
          { backgroundColor: active ? preset.color : `${preset.color}28` },
        ]}
      >
        <Ionicons
          name={preset.icon}
          size={18}
          color={active ? '#090B12' : preset.color}
        />
      </View>
      <Text style={styles.name} numberOfLines={1}>
        {preset.name}
      </Text>
      <Text style={styles.desc} numberOfLines={2}>
        {preset.description}
      </Text>
      {active ? (
        <View style={[styles.badge, { backgroundColor: preset.color }]}>
          <Text style={styles.badgeText}>Đang chọn</Text>
        </View>
      ) : null}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  card: {
    width: 158,
    padding: 12,
    borderRadius: 14,
    backgroundColor: COLORS.surfaceElevated,
    borderWidth: 1.5,
    borderColor: COLORS.border,
    marginRight: 10,
  },
  iconWrap: {
    width: 34,
    height: 34,
    borderRadius: 10,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 8,
  },
  name: {
    color: COLORS.text,
    fontSize: 13.5,
    fontWeight: '700',
    marginBottom: 4,
  },
  desc: {
    color: COLORS.textSecondary,
    fontSize: 11.5,
    lineHeight: 15,
    minHeight: 30,
  },
  badge: {
    alignSelf: 'flex-start',
    marginTop: 8,
    paddingHorizontal: 8,
    paddingVertical: 2,
    borderRadius: 99,
  },
  badgeText: {
    color: '#090B12',
    fontSize: 10,
    fontWeight: '800',
  },
});
