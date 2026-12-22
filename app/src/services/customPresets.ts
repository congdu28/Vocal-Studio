import AsyncStorage from '@react-native-async-storage/async-storage';
import { StudioParams, StudioPreset } from '../types/studio';

const STORAGE_KEY_CUSTOM_PRESETS = '@vocal_studio_custom_presets';

export async function loadCustomPresets(): Promise<StudioPreset[]> {
  try {
    const raw = await AsyncStorage.getItem(STORAGE_KEY_CUSTOM_PRESETS);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed
      .filter((p) => p && typeof p.id === 'string' && typeof p.name === 'string' && p.params)
      .map((p) => ({
        ...p,
        icon: 'star-outline' as const,
        isCustom: true,
        params: {
          ...p.params,
          doubler: typeof p.params.doubler === 'number' ? p.params.doubler : 24,
        },
      }));
  } catch {
    return [];
  }
}

async function persistCustomPresets(presets: StudioPreset[]): Promise<void> {
  try {
    await AsyncStorage.setItem(STORAGE_KEY_CUSTOM_PRESETS, JSON.stringify(presets));
  } catch {
    // ignore storage write errors
  }
}

export async function saveCustomPreset(
  name: string,
  params: StudioParams
): Promise<{ preset: StudioPreset; presets: StudioPreset[] }> {
  const cleanName = name.trim().slice(0, 28) || 'Preset của tôi';
  const existing = await loadCustomPresets();
  const { presetId: _pid, trimStart: _ts, trimEnd: _te, video: _vid, ...rest } = params;

  const newPreset: StudioPreset = {
    id: `custom_${Date.now().toString(36)}`,
    name: cleanName,
    description: 'Preset cá nhân đã lưu.',
    icon: 'star-outline',
    isCustom: true,
    params: { ...rest },
  };

  const next = [newPreset, ...existing];
  await persistCustomPresets(next);
  return { preset: newPreset, presets: next };
}

export async function deleteCustomPreset(id: string): Promise<StudioPreset[]> {
  const existing = await loadCustomPresets();
  const next = existing.filter((p) => p.id !== id);
  await persistCustomPresets(next);
  return next;
}
