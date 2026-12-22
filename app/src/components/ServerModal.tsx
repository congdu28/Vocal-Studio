import React, { useEffect, useState } from 'react';
import {
  ActivityIndicator,
  Modal,
  Platform,
  Pressable,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { COLORS } from '../constants/theme';
import { checkHealth } from '../services/api';

interface ServerModalProps {
  visible: boolean;
  serverUrl: string;
  onClose: () => void;
  onSave: (url: string, online: boolean, version?: string) => void;
}

export function ServerModal({
  visible,
  serverUrl,
  onClose,
  onSave,
}: ServerModalProps) {
  const [draftUrl, setDraftUrl] = useState(serverUrl);
  const [testing, setTesting] = useState(false);
  const [statusMsg, setStatusMsg] = useState<{ ok: boolean; text: string } | null>(null);

  useEffect(() => {
    if (visible) {
      setDraftUrl(serverUrl);
      setStatusMsg(null);
    }
  }, [visible, serverUrl]);

  const handleTest = async () => {
    const clean = draftUrl.trim().replace(/\/+$/, '');
    if (!clean) {
      setStatusMsg({ ok: false, text: 'Vui lòng nhập địa chỉ server.' });
      return;
    }
    setTesting(true);
    setStatusMsg(null);
    try {
      const health = await checkHealth(clean);
      setStatusMsg({
        ok: true,
        text: `Kết nối thành công! ${health.name} (${health.version})`,
      });
      onSave(clean, true, health.version);
    } catch (err: any) {
      setStatusMsg({
        ok: false,
        text: `Không kết nối được: ${err?.message || 'Kiểm tra lại IP hoặc Wi-Fi.'}`,
      });
    } finally {
      setTesting(false);
    }
  };

  const handleSaveOnly = () => {
    const clean = draftUrl.trim().replace(/\/+$/, '');
    if (!clean) return;
    onSave(clean, false);
    onClose();
  };

  return (
    <Modal visible={visible} transparent animationType="fade" onRequestClose={onClose}>
      <View style={styles.backdrop}>
        <View style={styles.sheet}>
          <View style={styles.header}>
            <View style={styles.titleRow}>
              <Ionicons name="server-outline" size={20} color={COLORS.primaryLight} />
              <Text style={styles.title}>Kết nối Vocal Studio Server</Text>
            </View>
            <Pressable onPress={onClose} hitSlop={8}>
              <Ionicons name="close" size={22} color={COLORS.textSecondary} />
            </Pressable>
          </View>

          <Text style={styles.desc}>
            Nhập địa chỉ máy tính đang chạy bộ xử lý âm thanh & video FFmpeg (cùng mạng Wi-Fi hoặc link Tunnel).
          </Text>

          <Text style={styles.inputLabel}>Địa chỉ Server URL</Text>
          <TextInput
            value={draftUrl}
            onChangeText={setDraftUrl}
            placeholder={
              Platform.OS === 'web'
                ? 'http://localhost:4000'
                : 'http://192.168.1.10:4000'
            }
            placeholderTextColor={COLORS.textMuted}
            autoCapitalize="none"
            autoCorrect={false}
            keyboardType="url"
            style={styles.input}
          />

          <View style={styles.guideBox}>
            <Text style={styles.guideTitle}>Cách bật Server trên máy tính:</Text>
            <Text style={styles.guideText}>1. Mở thư mục Vocal Studio và chạy:</Text>
            <Text style={styles.codeLine}>npm start</Text>
            <Text style={styles.guideText}>
              2. Màn hình máy tính sẽ hiện dòng IP Wi-Fi dạng{' '}
              <Text style={styles.highlight}>http://192.168.x.x:4000</Text>.
            </Text>
            <Text style={styles.guideText}>
              3. Nhập địa chỉ đó vào ô trên rồi bấm "Kiểm tra kết nối".
            </Text>
          </View>

          {statusMsg ? (
            <View
              style={[
                styles.statusBox,
                statusMsg.ok ? styles.statusOk : styles.statusErr,
              ]}
            >
              <Ionicons
                name={statusMsg.ok ? 'checkmark-circle' : 'alert-circle'}
                size={18}
                color={statusMsg.ok ? COLORS.success : COLORS.danger}
              />
              <Text
                style={[
                  styles.statusText,
                  { color: statusMsg.ok ? '#86EFAC' : '#FCA5A5' },
                ]}
              >
                {statusMsg.text}
              </Text>
            </View>
          ) : null}

          <View style={styles.actions}>
            <Pressable
              onPress={handleSaveOnly}
              style={({ pressed }) => [styles.btnSecondary, pressed && { opacity: 0.8 }]}
            >
              <Text style={styles.btnSecondaryText}>Lưu</Text>
            </Pressable>
            <Pressable
              onPress={handleTest}
              disabled={testing}
              style={({ pressed }) => [
                styles.btnPrimary,
                testing && { opacity: 0.7 },
                pressed && { opacity: 0.85 },
              ]}
            >
              {testing ? (
                <ActivityIndicator size="small" color="#FFFFFF" />
              ) : (
                <Ionicons name="wifi" size={16} color="#FFFFFF" />
              )}
              <Text style={styles.btnPrimaryText}>
                {testing ? 'Đang kiểm tra...' : 'Kiểm tra kết nối'}
              </Text>
            </Pressable>
          </View>
        </View>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  backdrop: {
    flex: 1,
    backgroundColor: 'rgba(5, 7, 14, 0.8)',
    justifyContent: 'center',
    alignItems: 'center',
    padding: 18,
  },
  sheet: {
    width: '100%',
    maxWidth: 460,
    backgroundColor: COLORS.surface,
    borderRadius: 18,
    borderWidth: 1,
    borderColor: COLORS.borderStrong,
    padding: 18,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 8,
  },
  titleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  title: {
    color: COLORS.text,
    fontSize: 16.5,
    fontWeight: '700',
  },
  desc: {
    color: COLORS.textSecondary,
    fontSize: 13,
    lineHeight: 19,
    marginBottom: 14,
  },
  inputLabel: {
    color: COLORS.textSecondary,
    fontSize: 12,
    fontWeight: '600',
    marginBottom: 6,
  },
  input: {
    backgroundColor: COLORS.surfaceElevated,
    borderWidth: 1,
    borderColor: COLORS.borderStrong,
    borderRadius: 12,
    paddingHorizontal: 14,
    paddingVertical: 11,
    color: COLORS.text,
    fontSize: 14,
    marginBottom: 14,
  },
  guideBox: {
    backgroundColor: '#0E1220',
    borderRadius: 12,
    borderWidth: 1,
    borderColor: COLORS.border,
    padding: 12,
    marginBottom: 14,
  },
  guideTitle: {
    color: COLORS.text,
    fontSize: 12.5,
    fontWeight: '700',
    marginBottom: 6,
  },
  guideText: {
    color: COLORS.textSecondary,
    fontSize: 12,
    lineHeight: 18,
    marginBottom: 3,
  },
  codeLine: {
    backgroundColor: COLORS.surfaceHover,
    color: COLORS.cyan,
    fontFamily: Platform.OS === 'ios' ? 'Menlo' : 'monospace',
    fontSize: 12.5,
    paddingHorizontal: 8,
    paddingVertical: 5,
    borderRadius: 6,
    marginVertical: 4,
    overflow: 'hidden',
  },
  highlight: {
    color: COLORS.primaryLight,
    fontWeight: '600',
  },
  statusBox: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    padding: 10,
    borderRadius: 10,
    marginBottom: 14,
    borderWidth: 1,
  },
  statusOk: {
    backgroundColor: 'rgba(34, 197, 94, 0.12)',
    borderColor: 'rgba(34, 197, 94, 0.35)',
  },
  statusErr: {
    backgroundColor: 'rgba(239, 68, 68, 0.12)',
    borderColor: 'rgba(239, 68, 68, 0.35)',
  },
  statusText: {
    flex: 1,
    fontSize: 12.5,
    lineHeight: 17,
  },
  actions: {
    flexDirection: 'row',
    gap: 10,
    justifyContent: 'flex-end',
  },
  btnSecondary: {
    paddingHorizontal: 18,
    paddingVertical: 11,
    borderRadius: 11,
    backgroundColor: COLORS.surfaceElevated,
    borderWidth: 1,
    borderColor: COLORS.borderStrong,
  },
  btnSecondaryText: {
    color: COLORS.text,
    fontSize: 13.5,
    fontWeight: '600',
  },
  btnPrimary: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 7,
    paddingHorizontal: 18,
    paddingVertical: 11,
    borderRadius: 11,
    backgroundColor: COLORS.primary,
  },
  btnPrimaryText: {
    color: '#FFFFFF',
    fontSize: 13.5,
    fontWeight: '700',
  },
});
