// SCR-37
import { Image } from 'expo-image';
import { useState } from 'react';
import { Modal, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import {
  Body,
  Button,
  FormError,
  TextField,
  theme,
} from '@/components/auth-ui';
import { ImageViewerModal } from '@/components/image-attachment-list';
import { DangerButton, KeyValueRow } from '@/components/property-ui';
import { errorMessage, resolveUploadUrl } from '@/lib/api';
import { useAuth } from '@/lib/auth';
import {
  confirmTransferReport,
  formatVnd,
  rejectTransferReport,
  type PendingTransferReportDto,
} from '@/lib/billing-api';
import { formatDateTimeVi } from '@/lib/contract-api';
import { parseNonNegativeInt } from '@/lib/property-api';

function TransferReviewContent({
  report,
  onClose,
  onDone,
}: {
  report: PendingTransferReportDto;
  onClose: () => void;
  onDone: () => void;
}) {
  const { request } = useAuth();
  const [actualAmountText, setActualAmountText] = useState(String(report.soTien));
  const [rejectMode, setRejectMode] = useState(false);
  const [lyDoTuChoi, setLyDoTuChoi] = useState('');
  const [viewerOpen, setViewerOpen] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');

  async function handleConfirm() {
    setError('');
    const amount = parseNonNegativeInt(actualAmountText);
    if (amount === null || amount <= 0) {
      setError('Số tiền thực nhận phải là số nguyên lớn hơn 0 đồng.');
      return;
    }

    setSaving(true);
    try {
      await confirmTransferReport(request, report.maThanhToan, {
        soTienThucNhan: amount,
      });
      onDone();
    } catch (err) {
      setError(errorMessage(err));
    } finally {
      setSaving(false);
    }
  }

  async function handleReject() {
    setError('');
    if (!lyDoTuChoi.trim()) {
      setError('Vui lòng nhập lý do từ chối báo chuyển khoản.');
      return;
    }
    setSaving(true);
    try {
      await rejectTransferReport(request, report.maThanhToan, lyDoTuChoi.trim());
      onDone();
    } catch (err) {
      setError(errorMessage(err));
    } finally {
      setSaving(false);
    }
  }

  return (
    <SafeAreaView style={styles.overlay}>
      <ScrollView contentContainerStyle={styles.center} keyboardShouldPersistTaps="handled">
        <View accessibilityViewIsModal style={styles.dialog}>
          <Text accessibilityRole="header" style={styles.title}>
            Duyệt báo chuyển khoản
          </Text>

          <KeyValueRow label="Phòng / kỳ" value={`${report.tenPhong} (${report.kyThang})`} />
          <KeyValueRow label="Mã tham chiếu" value={report.maThamChieu} />
          <KeyValueRow label="Người báo" value={report.tenNguoiTra ?? 'Khách thuê'} />
          <KeyValueRow label="Số tiền khách báo" value={formatVnd(report.soTien)} />
          <KeyValueRow label="Còn thiếu trên phiếu" value={formatVnd(report.soConThieuPhieu)} />
          <KeyValueRow label="Thời điểm báo" value={formatDateTimeVi(report.thoiDiemTao)} />

          {report.hinhAnhChungTu ? (
            <Pressable accessibilityRole="button" onPress={() => setViewerOpen(true)}>
              <Text style={styles.photoLabel}>Ảnh chứng từ (nhấn để phóng to)</Text>
              <Image
                source={{ uri: resolveUploadUrl(report.hinhAnhChungTu) }}
                contentFit="cover"
                style={styles.thumb}
              />
            </Pressable>
          ) : (
            <Body>Không có ảnh chứng từ.</Body>
          )}

          {!rejectMode ? (
            <>
              <TextField
                label="Số tiền thực nhận (đồng)"
                value={actualAmountText}
                onChangeText={setActualAmountText}
                keyboardType="number-pad"
              />
              <FormError message={error} />
              <Button
                title={saving ? 'Đang xác nhận…' : 'Xác nhận đã nhận tiền'}
                disabled={saving}
                onPress={handleConfirm}
              />
              <DangerButton
                title="Từ chối báo chuyển khoản"
                disabled={saving}
                onPress={() => {
                  setError('');
                  setRejectMode(true);
                }}
              />
            </>
          ) : (
            <>
              <TextField
                label="Lý do từ chối (bắt buộc)"
                value={lyDoTuChoi}
                onChangeText={setLyDoTuChoi}
                placeholder="Ví dụ: Chưa thấy tiền vào tài khoản hoặc trùng giao dịch tự động"
                autoCapitalize="sentences"
                maxLength={255}
              />
              <FormError message={error} />
              <DangerButton
                title={saving ? 'Đang từ chối…' : 'Xác nhận từ chối'}
                disabled={saving}
                onPress={handleReject}
              />
              <Button
                title="Quay lại xác nhận tiền"
                secondary
                disabled={saving}
                onPress={() => {
                  setError('');
                  setRejectMode(false);
                }}
              />
            </>
          )}

          <Button title="Đóng" secondary disabled={saving} onPress={onClose} />
        </View>
      </ScrollView>

      {report.hinhAnhChungTu ? (
        <ImageViewerModal
          uris={[report.hinhAnhChungTu]}
          initialIndex={viewerOpen ? 0 : null}
          onClose={() => setViewerOpen(false)}
        />
      ) : null}
    </SafeAreaView>
  );
}

export function TransferReviewModal({
  visible,
  report,
  onClose,
  onDone,
}: {
  visible: boolean;
  report: PendingTransferReportDto | null;
  onClose: () => void;
  onDone: () => void;
}) {
  if (!visible || !report) return null;
  return (
    <Modal visible transparent onRequestClose={onClose}>
      <TransferReviewContent
        key={report.maThanhToan}
        report={report}
        onClose={onClose}
        onDone={onDone}
      />
    </Modal>
  );
}

const { color, space } = theme;
const styles = StyleSheet.create({
  overlay: { flex: 1, backgroundColor: 'rgba(25, 36, 55, 0.55)' },
  center: { flexGrow: 1, justifyContent: 'center', alignItems: 'center', padding: space.medium },
  dialog: {
    width: '100%',
    maxWidth: 480,
    borderRadius: 12,
    backgroundColor: color.background,
    padding: space.large,
    gap: space.small,
  },
  title: { fontSize: 22, fontWeight: '700', color: color.text },
  photoLabel: { fontSize: 14, fontWeight: '600', color: color.primary, marginBottom: 6 },
  thumb: { width: '100%', height: 180, borderRadius: 10, backgroundColor: '#E2E8F0' },
});
