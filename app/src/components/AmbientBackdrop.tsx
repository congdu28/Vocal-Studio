import React from 'react';
import { StyleSheet, View } from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';

/**
 * Nền tối chiều sâu dịu mắt (Midnight Atmospheric Backdrop) với ánh sáng tán xạ mềm,
 * giúp các tấm Liquid Glass & Soft Glass có độ trong suốt và chiều sâu thật.
 */
export function AmbientBackdrop() {
  return (
    <View style={StyleSheet.absoluteFill} pointerEvents="none">
      <LinearGradient
        colors={['#060A14', '#0B1326', '#060912']}
        locations={[0, 0.45, 1]}
        style={StyleSheet.absoluteFill}
      />

      {/* Soft Ocean Blue Glow — top right */}
      <LinearGradient
        colors={['rgba(10, 132, 255, 0.22)', 'rgba(10, 132, 255, 0.05)', 'transparent']}
        start={{ x: 0.5, y: 0.5 }}
        end={{ x: 0, y: 1 }}
        style={styles.orbTopRight}
      />

      {/* Soft Indigo Glow — bottom left */}
      <LinearGradient
        colors={['rgba(94, 92, 230, 0.18)', 'rgba(94, 92, 230, 0.04)', 'transparent']}
        start={{ x: 0.5, y: 0.5 }}
        end={{ x: 1, y: 0 }}
        style={styles.orbBottomLeft}
      />

      {/* Subtle Cool Teal Mist — mid left */}
      <LinearGradient
        colors={['rgba(50, 173, 230, 0.09)', 'transparent']}
        start={{ x: 0.3, y: 0.3 }}
        end={{ x: 1, y: 1 }}
        style={styles.orbMid}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  orbTopRight: {
    position: 'absolute',
    top: -120,
    right: -90,
    width: 360,
    height: 360,
    borderRadius: 180,
  },
  orbBottomLeft: {
    position: 'absolute',
    bottom: -100,
    left: -110,
    width: 380,
    height: 380,
    borderRadius: 190,
  },
  orbMid: {
    position: 'absolute',
    top: '32%',
    left: -80,
    width: 280,
    height: 280,
    borderRadius: 140,
  },
});
