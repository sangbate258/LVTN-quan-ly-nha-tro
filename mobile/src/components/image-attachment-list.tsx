// SCR-63, SCR-65
import { HOP_DONG_CONFIG } from '@lvtn/shared';
import { Image } from 'expo-image';
import * as ImagePicker from 'expo-image-picker';
import { useState } from 'react';
import {
  Linking,
  Modal,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { Body, Button, FormError, theme } from '@/components/auth-ui';
import { errorMessage, resolveUploadUrl, type UploadFolder } from '@/lib/api';
import { useAuth } from '@/lib/auth';

export function ImageViewerModal({
  uris,
  initialIndex,
  onClose,
}: {
  uris: string[];
  initialIndex: number | null;
  onClose: () => void;
}) {
  const [index, setIndex] = useState(initialIndex ?? 0);
  if (initialIndex === null || uris.length === 0) return null;
  const safeIndex = Math.max(0, Math.min(index, uris.length - 1));
  const currentUri = resolveUploadUrl(uris[safeIndex]!);

  return (
    <Modal visible transparent onRequestClose={onClose}>
      <SafeAreaView style={styles.viewerOverlay}>
        <View style={styles.viewerTopBar}>
          <Text style={styles.viewerCounter}>
            Ảnh {safeIndex + 1} / {uris.length}
          </Text>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Đóng xem ảnh"
            onPress={onClose}
            style={styles.viewerCloseBtn}
          >
            <Text style={styles.viewerCloseText}>Đóng</Text>
          </Pressable>
        </View>

        <View style={styles.viewerBody}>
          <Image
            source={{ uri: currentUri }}
            contentFit="contain"
            style={styles.viewerImage}
          />
        </View>

        {uris.length > 1 ? (
          <View style={styles.viewerNav}>
            <Pressable
              accessibilityRole="button"
              disabled={safeIndex === 0}
              onPress={() => setIndex(Math.max(0, safeIndex - 1))}
              style={[styles.viewerNavBtn, safeIndex === 0 && styles.viewerNavDisabled]}
            >
              <Text style={styles.viewerNavText}>‹ Ảnh trước</Text>
            </Pressable>
            <Pressable
              accessibilityRole="button"
              disabled={safeIndex === uris.length - 1}
              onPress={() => setIndex(Math.min(uris.length - 1, safeIndex + 1))}
              style={[
                styles.viewerNavBtn,
                safeIndex === uris.length - 1 && styles.viewerNavDisabled,
              ]}
            >
              <Text style={styles.viewerNavText}>Ảnh sau ›</Text>
            </Pressable>
          </View>
        ) : null}
      </SafeAreaView>
    </Modal>
  );
}

export function ImageAttachmentList({
  label,
  paths,
  folder = 'hop-dong',
  maxImages = HOP_DONG_CONFIG.MAX_IMAGES_PER_GROUP,
  editable = true,
  disabled = false,
  emptyText = 'Chưa có hình ảnh đính kèm.',
  onChange,
}: {
  label: string;
  paths: string[];
  folder?: UploadFolder;
  maxImages?: number;
  editable?: boolean;
  disabled?: boolean;
  emptyText?: string;
  onChange?: (nextPaths: string[]) => void;
}) {
  const { uploadImage } = useAuth();
  const [uploading, setUploading] = useState(false);
  const [uploadError, setUploadError] = useState('');
  const [viewerIndex, setViewerIndex] = useState<number | null>(null);
  const [permissionAlert, setPermissionAlert] = useState<{
    title: string;
    message: string;
  } | null>(null);

  async function pickAndUpload(source: 'library' | 'camera') {
    if (!editable || !onChange || uploading || disabled) return;
    setUploadError('');

    if (source === 'camera') {
      if (Platform.OS !== 'web') {
        const perm = await ImagePicker.requestCameraPermissionsAsync();
        if (!perm.granted) {
          setPermissionAlert({
            title: 'Cần quyền truy cập Máy ảnh',
            message:
              'Ứng dụng chưa được cấp quyền sử dụng Máy ảnh để chụp ảnh trực tiếp. Vui lòng mở Cài đặt thiết bị để bật quyền rồi thử lại.',
          });
          return;
        }
      }
    } else if (Platform.OS !== 'web') {
      const perm = await ImagePicker.requestMediaLibraryPermissionsAsync();
      if (!perm.granted) {
        setPermissionAlert({
          title: 'Cần quyền truy cập Thư viện ảnh',
          message:
            'Ứng dụng chưa được cấp quyền truy cập Thư viện ảnh để chọn hình đính kèm. Vui lòng mở Cài đặt thiết bị để bật quyền rồi thử lại.',
        });
        return;
      }
    }

    const picked =
      source === 'camera'
        ? await ImagePicker.launchCameraAsync({
            mediaTypes: ['images'],
            quality: 0.85,
          })
        : await ImagePicker.launchImageLibraryAsync({
            mediaTypes: ['images'],
            quality: 0.85,
            allowsMultipleSelection: false,
          });

    if (picked.canceled || !picked.assets[0]) {
      return;
    }

    const asset = picked.assets[0];
    setUploading(true);
    try {
      const res = await uploadImage(
        {
          uri: asset.uri,
          fileName: asset.fileName,
          mimeType: asset.mimeType,
        },
        folder,
      );
      onChange([...paths, res.duongDan]);
    } catch (err) {
      setUploadError(errorMessage(err));
    } finally {
      setUploading(false);
    }
  }

  function removeAt(idx: number) {
    if (!editable || !onChange || disabled || uploading) return;
    onChange(paths.filter((_, i) => i !== idx));
  }

  return (
    <View style={styles.wrap}>
      <Text style={styles.label}>{label}</Text>
      {paths.length === 0 ? (
        <Text style={styles.empty}>{emptyText}</Text>
      ) : (
        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          contentContainerStyle={styles.thumbRow}
        >
          {paths.map((p, idx) => (
            <View key={`${p}-${idx}`} style={styles.thumbCard}>
              <Pressable
                accessibilityRole="button"
                accessibilityLabel={`Xem ảnh ${idx + 1}`}
                onPress={() => setViewerIndex(idx)}
                style={styles.thumbPress}
              >
                <Image
                  source={{ uri: resolveUploadUrl(p) }}
                  contentFit="cover"
                  style={styles.thumbImg}
                />
              </Pressable>
              {editable && onChange ? (
                <Pressable
                  accessibilityRole="button"
                  accessibilityLabel={`Xóa ảnh ${idx + 1}`}
                  disabled={disabled || uploading}
                  onPress={() => removeAt(idx)}
                  style={styles.removeBtn}
                >
                  <Text style={styles.removeText}>×</Text>
                </Pressable>
              ) : null}
            </View>
          ))}
        </ScrollView>
      )}

      <FormError message={uploadError} />

      {editable && onChange && paths.length < maxImages ? (
        Platform.OS === 'web' ? (
          <Button
            title={uploading ? 'Đang tải ảnh lên…' : `Thêm ảnh (${paths.length}/${maxImages})`}
            secondary
            disabled={disabled || uploading}
            onPress={() => void pickAndUpload('library')}
          />
        ) : (
          <View style={styles.pickerRow}>
            <View style={styles.pickerBtnWrap}>
              <Button
                title={uploading ? 'Đang tải…' : `Thư viện (${paths.length}/${maxImages})`}
                secondary
                disabled={disabled || uploading}
                onPress={() => void pickAndUpload('library')}
              />
            </View>
            <View style={styles.pickerBtnWrap}>
              <Button
                title={uploading ? 'Đang tải…' : 'Chụp ảnh'}
                secondary
                disabled={disabled || uploading}
                onPress={() => void pickAndUpload('camera')}
              />
            </View>
          </View>
        )
      ) : null}

      <ImageViewerModal
        key={viewerIndex === null ? 'closed' : String(viewerIndex)}
        uris={paths}
        initialIndex={viewerIndex}
        onClose={() => setViewerIndex(null)}
      />

      <Modal
        visible={permissionAlert !== null}
        transparent
        onRequestClose={() => setPermissionAlert(null)}
      >
        <SafeAreaView style={styles.permOverlay}>
          <ScrollView contentContainerStyle={styles.permCenter}>
            <View accessibilityViewIsModal style={styles.permDialog}>
              {permissionAlert ? (
                <>
                  <Text accessibilityRole="header" style={styles.permTitle}>
                    {permissionAlert.title}
                  </Text>
                  <Body>{permissionAlert.message}</Body>
                  <Button
                    title="Mở Cài đặt thiết bị"
                    onPress={() => {
                      setPermissionAlert(null);
                      void Linking.openSettings();
                    }}
                  />
                  <Button
                    title="Đóng"
                    secondary
                    onPress={() => setPermissionAlert(null)}
                  />
                </>
              ) : null}
            </View>
          </ScrollView>
        </SafeAreaView>
      </Modal>
    </View>
  );
}

const { color, font, space } = theme;
const styles = StyleSheet.create({
  wrap: { gap: space.small },
  label: { fontSize: font.body, fontWeight: '600', color: color.text },
  empty: { fontSize: 14, color: color.muted },
  thumbRow: { gap: space.small, paddingVertical: 4 },
  thumbCard: {
    position: 'relative',
    width: 96,
    height: 96,
    borderRadius: 8,
    overflow: 'hidden',
    borderWidth: 1,
    borderColor: color.border,
    backgroundColor: color.white,
  },
  thumbPress: { width: '100%', height: '100%' },
  thumbImg: { width: '100%', height: '100%' },
  removeBtn: {
    position: 'absolute',
    top: 4,
    right: 4,
    width: 28,
    height: 28,
    borderRadius: 14,
    backgroundColor: 'rgba(25, 36, 55, 0.85)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  removeText: { color: color.white, fontSize: 18, fontWeight: '700', lineHeight: 20 },
  pickerRow: { flexDirection: 'row', gap: space.small },
  pickerBtnWrap: { flex: 1 },
  permOverlay: { flex: 1, backgroundColor: 'rgba(25, 36, 55, 0.55)' },
  permCenter: {
    flexGrow: 1,
    alignItems: 'center',
    justifyContent: 'center',
    padding: space.large,
  },
  permDialog: {
    width: '100%',
    maxWidth: 440,
    borderRadius: 12,
    backgroundColor: color.background,
    padding: space.large,
    gap: space.medium,
  },
  permTitle: { fontSize: 20, fontWeight: '700', color: color.text },
  viewerOverlay: {
    flex: 1,
    backgroundColor: 'rgba(15, 23, 42, 0.96)',
  },
  viewerTopBar: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: space.medium,
    paddingVertical: space.small,
  },
  viewerCounter: { color: color.white, fontSize: font.body, fontWeight: '600' },
  viewerCloseBtn: {
    minHeight: 48,
    paddingHorizontal: 16,
    justifyContent: 'center',
    alignItems: 'center',
    borderRadius: 8,
    backgroundColor: 'rgba(255, 255, 255, 0.16)',
  },
  viewerCloseText: { color: color.white, fontSize: font.body, fontWeight: '700' },
  viewerBody: { flex: 1, justifyContent: 'center', alignItems: 'center', padding: space.medium },
  viewerImage: { width: '100%', height: '100%' },
  viewerNav: {
    flexDirection: 'row',
    justifyContent: 'center',
    gap: space.medium,
    padding: space.medium,
  },
  viewerNavBtn: {
    minHeight: 48,
    minWidth: 110,
    justifyContent: 'center',
    alignItems: 'center',
    borderRadius: 8,
    backgroundColor: 'rgba(255, 255, 255, 0.2)',
    paddingHorizontal: space.medium,
  },
  viewerNavDisabled: { opacity: 0.4 },
  viewerNavText: { color: color.white, fontSize: font.body, fontWeight: '600' },
});
