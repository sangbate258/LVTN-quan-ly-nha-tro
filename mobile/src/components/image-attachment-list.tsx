// SCR-63, SCR-65
import { HOP_DONG_CONFIG } from '@lvtn/shared';
import { Image } from 'expo-image';
import * as ImagePicker from 'expo-image-picker';
import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useId,
  useRef,
  useState,
  type MutableRefObject,
  type PropsWithChildren,
  type ReactNode,
} from 'react';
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

interface OverlayEntry {
  id: string;
  node: ReactNode;
  onDismiss: () => void;
}

class ModalOverlayStore {
  private entries: OverlayEntry[] = [];
  private listeners = new Set<(entries: OverlayEntry[]) => void>();

  private emit() {
    const snapshot = [...this.entries];
    for (const listener of this.listeners) {
      listener(snapshot);
    }
  }

  subscribe = (listener: (entries: OverlayEntry[]) => void) => {
    this.listeners.add(listener);
    listener([...this.entries]);
    return () => {
      this.listeners.delete(listener);
    };
  };

  show = (id: string, node: ReactNode, onDismiss: () => void) => {
    const idx = this.entries.findIndex((item) => item.id === id);
    if (idx >= 0) {
      this.entries[idx] = { id, node, onDismiss };
    } else {
      this.entries.push({ id, node, onDismiss });
    }
    this.emit();
  };

  clear = (id: string) => {
    if (!this.entries.some((item) => item.id === id)) return;
    this.entries = this.entries.filter((item) => item.id !== id);
    this.emit();
  };

  dismiss = (): boolean => {
    const top = this.entries[this.entries.length - 1];
    if (!top) return false;
    this.clear(top.id);
    top.onDismiss();
    return true;
  };
}

const ModalOverlayContext = createContext<ModalOverlayStore | null>(null);

function OverlayLayer({ store }: { store: ModalOverlayStore }) {
  const [entries, setEntries] = useState<OverlayEntry[]>([]);
  useEffect(() => store.subscribe(setEntries), [store]);
  const top = entries[entries.length - 1];
  if (!top) return null;
  return <View style={styles.hostOverlay}>{top.node}</View>;
}

export function ModalOverlayHost({
  dismissRef,
  children,
}: PropsWithChildren<{ dismissRef?: MutableRefObject<() => boolean> }>) {
  const [store] = useState(() => new ModalOverlayStore());

  useEffect(() => {
    if (!dismissRef) return;
    dismissRef.current = store.dismiss;
    return () => {
      dismissRef.current = () => false;
    };
  }, [dismissRef, store]);

  return (
    <ModalOverlayContext.Provider value={store}>
      <View style={styles.hostWrap}>
        {children}
        <OverlayLayer store={store} />
      </View>
    </ModalOverlayContext.Provider>
  );
}

function ImageViewerSurface({
  safeIndex,
  total,
  currentUri,
  onPrev,
  onNext,
  onClose,
}: {
  safeIndex: number;
  total: number;
  currentUri: string;
  onPrev: () => void;
  onNext: () => void;
  onClose: () => void;
}) {
  return (
    <SafeAreaView style={styles.viewerOverlay}>
      <View style={styles.viewerTopBar}>
        <Text style={styles.viewerCounter}>
          Ảnh {safeIndex + 1} / {total}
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

      {total > 1 ? (
        <View style={styles.viewerNav}>
          <Pressable
            accessibilityRole="button"
            disabled={safeIndex === 0}
            onPress={onPrev}
            style={[styles.viewerNavBtn, safeIndex === 0 && styles.viewerNavDisabled]}
          >
            <Text style={styles.viewerNavText}>‹ Ảnh trước</Text>
          </Pressable>
          <Pressable
            accessibilityRole="button"
            disabled={safeIndex === total - 1}
            onPress={onNext}
            style={[
              styles.viewerNavBtn,
              safeIndex === total - 1 && styles.viewerNavDisabled,
            ]}
          >
            <Text style={styles.viewerNavText}>Ảnh sau ›</Text>
          </Pressable>
        </View>
      ) : null}
    </SafeAreaView>
  );
}

export function ImageViewerModal({
  uris,
  initialIndex,
  inline = false,
  onClose,
}: {
  uris: string[];
  initialIndex: number | null;
  inline?: boolean;
  onClose: () => void;
}) {
  const host = useContext(ModalOverlayContext);
  const viewerId = useId();
  const [index, setIndex] = useState(initialIndex ?? 0);
  const onCloseRef = useRef(onClose);
  useEffect(() => {
    onCloseRef.current = onClose;
  }, [onClose]);

  const urisCount = uris.length;
  const active = initialIndex !== null && urisCount > 0;
  const safeIndex = active ? Math.max(0, Math.min(index, urisCount - 1)) : 0;
  const currentUri = active ? resolveUploadUrl(uris[safeIndex]!) : '';

  const handlePrev = useCallback(() => {
    setIndex((prev) => Math.max(0, prev - 1));
  }, []);
  const handleNext = useCallback(() => {
    setIndex((prev) => Math.min(urisCount - 1, prev + 1));
  }, [urisCount]);
  const handleClose = useCallback(() => {
    onCloseRef.current();
  }, []);

  useEffect(() => {
    if (!host || inline) return;
    if (!active) {
      host.clear(viewerId);
      return;
    }
    host.show(
      viewerId,
      <ImageViewerSurface
        safeIndex={safeIndex}
        total={urisCount}
        currentUri={currentUri}
        onPrev={handlePrev}
        onNext={handleNext}
        onClose={handleClose}
      />,
      handleClose,
    );
  }, [active, currentUri, handleClose, handleNext, handlePrev, host, inline, safeIndex, urisCount, viewerId]);

  useEffect(() => {
    if (!host || inline) return;
    return () => host.clear(viewerId);
  }, [host, inline, viewerId]);

  if (!active) return null;
  if (host && !inline) return null;

  const surface = (
    <ImageViewerSurface
      safeIndex={safeIndex}
      total={urisCount}
      currentUri={currentUri}
      onPrev={handlePrev}
      onNext={handleNext}
      onClose={handleClose}
    />
  );

  if (inline) {
    return <View style={styles.inlineViewerWrap}>{surface}</View>;
  }

  return (
    <Modal visible transparent onRequestClose={handleClose}>
      {surface}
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
  inlineOverlay = false,
  emptyText = 'Chưa có hình ảnh đính kèm.',
  onUploadingChange,
  onChange,
}: {
  label: string;
  paths: string[];
  folder?: UploadFolder;
  maxImages?: number;
  editable?: boolean;
  disabled?: boolean;
  inlineOverlay?: boolean;
  emptyText?: string;
  onUploadingChange?: (uploading: boolean) => void;
  onChange?: (nextPaths: string[]) => void;
}) {
  const { uploadImage } = useAuth();
  const host = useContext(ModalOverlayContext);
  const permId = useId();
  const [uploading, setUploading] = useState(false);
  const [uploadProgress, setUploadProgress] = useState<{
    done: number;
    total: number;
  } | null>(null);
  const [uploadError, setUploadError] = useState('');
  const [viewerIndex, setViewerIndex] = useState<number | null>(null);
  const [permissionAlert, setPermissionAlert] = useState<{
    title: string;
    message: string;
  } | null>(null);
  const pickingRef = useRef(false);
  const onUploadingChangeRef = useRef(onUploadingChange);
  const didMountRef = useRef(false);

  useEffect(() => {
    onUploadingChangeRef.current = onUploadingChange;
  }, [onUploadingChange]);

  useEffect(() => {
    if (!didMountRef.current) {
      didMountRef.current = true;
      return;
    }
    onUploadingChangeRef.current?.(uploading);
  }, [uploading]);

  const useHostForPerm = Boolean(host && !inlineOverlay);
  const permTitle = permissionAlert?.title ?? '';
  const permMessage = permissionAlert?.message ?? '';

  useEffect(() => {
    if (!host || inlineOverlay) return;
    if (!permTitle) {
      host.clear(permId);
      return;
    }
    host.show(
      permId,
      <SafeAreaView style={styles.permOverlay}>
        <ScrollView contentContainerStyle={styles.permCenter}>
          <View accessibilityViewIsModal style={styles.permDialog}>
            <Text accessibilityRole="header" style={styles.permTitle}>
              {permTitle}
            </Text>
            <Body>{permMessage}</Body>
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
          </View>
        </ScrollView>
      </SafeAreaView>,
      () => setPermissionAlert(null),
    );
  }, [host, inlineOverlay, permId, permMessage, permTitle]);

  useEffect(() => {
    if (!host || inlineOverlay) return;
    return () => host.clear(permId);
  }, [host, inlineOverlay, permId]);

  async function pickAndUpload(source: 'library' | 'camera') {
    if (!editable || !onChange || uploading || disabled || pickingRef.current) return;
    const remaining = maxImages - paths.length;
    if (remaining <= 0) return;

    pickingRef.current = true;
    setUploadError('');

    let picked: ImagePicker.ImagePickerResult;
    try {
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
        picked = await ImagePicker.launchCameraAsync({
          mediaTypes: ['images'],
          quality: 0.85,
        });
      } else {
        if (Platform.OS !== 'web') {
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
        const allowMultiple = maxImages > 1 && remaining > 1;
        picked = await ImagePicker.launchImageLibraryAsync({
          mediaTypes: ['images'],
          quality: 0.85,
          allowsMultipleSelection: allowMultiple,
          ...(allowMultiple ? { selectionLimit: remaining } : {}),
        });
      }
    } catch (err) {
      setUploadError(errorMessage(err));
      return;
    } finally {
      pickingRef.current = false;
    }

    if (picked.canceled || picked.assets.length === 0) {
      return;
    }

    // Web <input type="file" multiple> không tự giới hạn số tệp chọn, cần cắt theo chỗ trống còn lại
    const totalPicked = picked.assets.length;
    const assetsToUpload = picked.assets.slice(0, remaining);
    const trimmedCount = totalPicked - assetsToUpload.length;

    setUploading(true);
    setUploadProgress(
      assetsToUpload.length > 1 ? { done: 0, total: assetsToUpload.length } : null,
    );

    const uploadedPaths: string[] = [];
    let firstError = '';
    try {
      for (let i = 0; i < assetsToUpload.length; i += 1) {
        const asset = assetsToUpload[i]!;
        if (assetsToUpload.length > 1) {
          setUploadProgress({ done: i + 1, total: assetsToUpload.length });
        }
        try {
          const res = await uploadImage(
            {
              uri: asset.uri,
              fileName: asset.fileName,
              mimeType: asset.mimeType,
            },
            folder,
          );
          uploadedPaths.push(res.duongDan);
        } catch (err) {
          if (!firstError) {
            firstError = errorMessage(err);
          }
        }
      }
      if (uploadedPaths.length > 0) {
        onChange([...paths, ...uploadedPaths]);
      }
      if (firstError) {
        const failedCount = assetsToUpload.length - uploadedPaths.length;
        setUploadError(
          uploadedPaths.length > 0
            ? `Đã tải ${uploadedPaths.length}/${assetsToUpload.length} ảnh; ${failedCount} ảnh lỗi: ${firstError}`
            : firstError,
        );
      } else if (trimmedCount > 0) {
        setUploadError(
          `Chỉ giữ tối đa ${maxImages} ảnh (đã bỏ qua ${trimmedCount} ảnh vượt giới hạn).`,
        );
      }
    } finally {
      setUploading(false);
      setUploadProgress(null);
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
        editable && onChange ? null : (
          <Text style={styles.empty}>{emptyText}</Text>
        )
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
                  hitSlop={8}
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
            title={
              uploading
                ? uploadProgress
                  ? `Đang tải ảnh ${uploadProgress.done}/${uploadProgress.total}…`
                  : 'Đang tải ảnh lên…'
                : `Thêm ảnh (${paths.length}/${maxImages})`
            }
            secondary
            disabled={disabled || uploading}
            onPress={() => void pickAndUpload('library')}
          />
        ) : (
          <View style={styles.pickerRow}>
            <View style={styles.pickerBtnWrap}>
              <Button
                title={
                  uploading
                    ? uploadProgress
                      ? `Đang tải ${uploadProgress.done}/${uploadProgress.total}…`
                      : 'Đang tải…'
                    : `Thư viện (${paths.length}/${maxImages})`
                }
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

      {editable && onChange && maxImages > 1 ? (
        <Text style={styles.hint}>
          Đính kèm tối đa {maxImages} ảnh (có thể chọn nhiều ảnh cùng lúc).
        </Text>
      ) : null}

      <ImageViewerModal
        key={viewerIndex === null ? 'closed' : String(viewerIndex)}
        uris={paths}
        initialIndex={viewerIndex}
        inline={!host && inlineOverlay}
        onClose={() => setViewerIndex(null)}
      />

      {permissionAlert && !useHostForPerm ? (
        inlineOverlay ? (
          <View style={styles.inlinePermWrap}>
            <View accessibilityViewIsModal style={styles.permDialog}>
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
            </View>
          </View>
        ) : (
          <Modal
            visible
            transparent
            onRequestClose={() => setPermissionAlert(null)}
          >
            <SafeAreaView style={styles.permOverlay}>
              <ScrollView contentContainerStyle={styles.permCenter}>
                <View accessibilityViewIsModal style={styles.permDialog}>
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
                </View>
              </ScrollView>
            </SafeAreaView>
          </Modal>
        )
      ) : null}
    </View>
  );
}

const { color, font, space } = theme;
const styles = StyleSheet.create({
  hostWrap: { flex: 1, position: 'relative' },
  hostOverlay: {
    position: 'absolute',
    top: 0,
    right: 0,
    bottom: 0,
    left: 0,
    zIndex: 100,
  },
  wrap: { gap: space.small },
  label: { fontSize: font.body, fontWeight: '600', color: color.text },
  hint: { fontSize: 12, color: color.muted },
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
    borderRadius: theme.radius.xl,
    backgroundColor: color.surface,
    padding: space.large,
    gap: space.medium,
    ...theme.shadow.modal,
  },
  permTitle: { fontSize: 20, fontWeight: '700', color: color.text },
  inlineViewerWrap: {
    position: 'absolute',
    top: 0,
    right: 0,
    bottom: 0,
    left: 0,
    zIndex: 50,
  },
  inlinePermWrap: {
    position: 'absolute',
    top: 0,
    right: 0,
    bottom: 0,
    left: 0,
    zIndex: 50,
    backgroundColor: 'rgba(15, 23, 42, 0.5)',
    justifyContent: 'center',
    alignItems: 'center',
    padding: space.large,
  },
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
