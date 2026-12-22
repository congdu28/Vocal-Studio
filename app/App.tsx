import React from 'react';
import { StatusBar } from 'expo-status-bar';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { StudioScreen } from './src/screens/StudioScreen';

export default function App() {
  return (
    <SafeAreaProvider>
      <StatusBar style="light" />
      <StudioScreen />
    </SafeAreaProvider>
  );
}
