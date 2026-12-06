// SCR-57
import { BILLING_CONFIG } from '@lvtn/shared';
import { useRef, useState } from 'react';
import {
  KeyboardAvoidingView,
  Modal,
  Platform,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { Body, Button, FormError, TextField, theme } from '@/components/auth-ui';
import { ImageAttachmentList, ModalOverlayHost } from '@/components/image-attachment-list';
import { errorMessage } from '@/lib/api';
import { useAuth } from '@/lib/auth';
import { formatKyThangVi, reportTransferProof } from '@/lib/billing-api';
import { formatTenPhongDisplay, formatVnd, parseNonNegativeInt } from '@/lib/property-api';

function ReportTransferContent({
  maPhieu,
  subtitle,
  tenPhong,
  kyThang,
  soConThieu,
  onClose,
  onSaved,
}: {
  maPhieu: number;
  subtitle?: string;
  tenPhong?: string;
  kyThang?: string;
  soConThieu: number;
  onClose: () => void;
  onSaved: () => void;
}) {
  const { request } = useAuth();
  const [soTienText, setSoTienText] = useState(soConThieu > 0 ? String(soConThieu) : '');
  const [paths, setPaths] = useState<string[]>([]);
  const [ghiChu, setGhiChu] = useState('');
  const [uploading, setUploading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const dismissOverlayRef = useRef<() => boolean>(() => false);

  const busy = saving || uploading;

  async function handleSubmit() {
    if (busy) return;
    setError('');
    const amount = parseNonNegativeInt(soTienText);
    if (amount === null || amount <= 0) {
      setError('Số tiền đã chuyển phải là số nguyên lớn hơn 0 đồng.');
      return;
    }
    if (!paths[0]) {
      setError('Vui lòng đính kèm ảnh chụp biên lai hoặc màn hình chuyển khoản.');
      return;
    }

    setSaving(true);
    try {
      await reportTransferProof(request, maPhieu, {
        soTien: amount,
        hinhAnhChungTu: paths[0],
        ghiChu: ghiChu.trim() || null,
      });
      onSaved();
    } catch (err) {
      setError(errorMessage(err));
    } finally {
      setSaving(false);
    }
  }

  const roomLabel = tenPhong ? formatTenPhongDisplay(tenPhong) : '';
  const headerContext =
    subtitle ??
    `${roomLabel}${kyThang ? `${roomLabel ? ' · ' : ''}${formatKyThangVi(kyThang)}` : ''}`;

  return (
    <Modal
      visible
      transparent
      onRequestClose={() => {
        if (dismissOverlayRef.current()) return;
        if (!busy) onClose();
      }}
    >
      <SafeAreaView style={styles.overlay}>
        <ModalOverlayHost dismissRef={dismissOverlayRef}>
          <KeyboardAvoidingView
            style={styles.fill}
            behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
          >
            <ScrollView contentContainerStyle={styles.center} keyboardShouldPersistTaps="handled">
              <View accessibilityViewIsModal style={styles.dialog}>
                <Text accessibilityRole="header" style={styles.title}>
                  Báo đã chuyển khoản
                </Text>
                <Body>
                  {headerContext} · Còn thiếu {formatVnd(soConThieu)}
                </Body>

                <TextField
                  label="Số tiền đã chuyển (đồng) *"
                  money
                  value={soTienText}
                  onChangeText={setSoTienText}
                  placeholder="Ví dụ: 1.500.000"
                  editable={!saving}
                />

                <ImageAttachmentList
                  label="Ảnh chứng từ chuyển khoản *"
                  paths={paths}
                  folder="thanh-toan"
                  maxImages={1}
                  editable={!saving}
                  onUploadingChange={setUploading}
                  emptyText="Chưa có ảnh chứng từ."
                  onChange={setPaths}
                />

                <TextField
                  label="Ghi chú cho Chủ trọ"
                  value={ghiChu}
                  onChangeText={setGhiChu}
                  placeholder="Tùy chọn (ví dụ: chuyển từ VCB)"
                  autoCapitalize="sentences"
                  maxLength={BILLING_CONFIG.GHI_CHU_MAX_LENGTH}
                  editable={!saving}
                />

                <FormError message={error} />

                <Button
                  title={
                    uploading
                      ? 'Đang tải ảnh lên…'
                      : saving
                        ? 'Đang gửi báo chuyển khoản…'
                        : 'Gửi báo đã chuyển'
                  }
                  disabled={busy}
                  onPress={() => void handleSubmit()}
                />
                <Button title="Đóng" secondary disabled={busy} onPress={onClose} />
              </View>
            </ScrollView>
          </KeyboardAvoidingView>
        </ModalOverlayHost>
      </SafeAreaView>
    </Modal>
  );
}

export function ReportTransferModal({
  visible,
  maPhieu,
  subtitle,
  tenPhong,
  kyThang,
  soConThieu,
  onClose,
  onSaved,
}: {
  visible: boolean;
  maPhieu: number;
  subtitle?: string;
  tenPhong?: string;
  kyThang?: string;
  soConThieu: number;
  onClose: () => void;
  onSaved: () => void;
}) {
  if (!visible) return null;
  return (
    <ReportTransferContent
      key={`${maPhieu}-${soConThieu}`}
      maPhieu={maPhieu}
      subtitle={subtitle}
      tenPhong={tenPhong}
      kyThang={kyThang}
      soConThieu={soConThieu}
      onClose={onClose}
      onSaved={onSaved}
    />
  );
}

const { color, space } = theme;
const styles = StyleSheet.create({
  overlay: { flex: 1, backgroundColor: 'rgba(15, 23, 42, 0.45)' },
  fill: { flex: 1 },
  center: {
    flexGrow: 1,
    alignItems: 'center',
    justifyContent: 'center',
    padding: space.large,
  },
  dialog: {
    width: '100%',
    maxWidth: 460,
    borderRadius: theme.radius.xl,
    backgroundColor: color.surface,
    padding: space.large,
    gap: space.medium,
    ...theme.shadow.modal,
  },
  title: {
    fontSize: 20,
    fontWeight: '700',
    color: color.text,
  },
});
