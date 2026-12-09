// SCR-37
import { Image } from 'expo-image';
import { useRef, useState } from 'react';
import { Pressable, StyleSheet, Text } from 'react-native';

import {
  Body,
  Button,
  DialogModal,
  FormError,
  TextField,
  theme,
} from '@/components/auth-ui';
import { ImageViewerModal, ModalOverlayHost } from '@/components/image-attachment-list';
import { InfoBanner, KeyValueRow } from '@/components/property-ui';
import { errorMessage, resolveUploadUrl } from '@/lib/api';
import { useAuth } from '@/lib/auth';
import {
  confirmTransferReport,
  formatKyThangVi,
  formatVnd,
  rejectTransferReport,
  type PendingTransferReportDto,
} from '@/lib/billing-api';
import { formatDateTimeVi } from '@/lib/contract-api';
import { formatTenPhongDisplay } from '@/lib/property-api';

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
  const [rejectMode, setRejectMode] = useState(false);
  const [lyDoTuChoi, setLyDoTuChoi] = useState('');
  const [viewerOpen, setViewerOpen] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const savingRef = useRef(false);
  const dismissOverlayRef = useRef<() => boolean>(() => false);

  async function handleConfirm() {
    if (savingRef.current) return;
    savingRef.current = true;
    setError('');
    setSaving(true);
    try {
      await confirmTransferReport(request, report.maThanhToan, {});
      onDone();
    } catch (err) {
      setError(errorMessage(err));
    } finally {
      savingRef.current = false;
      setSaving(false);
    }
  }

  async function handleReject() {
    if (savingRef.current) return;
    setError('');
    if (!lyDoTuChoi.trim()) {
      setError('Vui lòng nhập lý do từ chối báo chuyển khoản.');
      return;
    }
    savingRef.current = true;
    setSaving(true);
    try {
      await rejectTransferReport(request, report.maThanhToan, lyDoTuChoi.trim());
      onDone();
    } catch (err) {
      setError(errorMessage(err));
    } finally {
      savingRef.current = false;
      setSaving(false);
    }
  }

  return (
    <DialogModal
      maxWidth={480}
      dialogStyle={styles.dialogGap}
      onRequestClose={() => {
        if (dismissOverlayRef.current()) return;
        if (!saving) onClose();
      }}
      wrapHost={(content) => (
        <ModalOverlayHost dismissRef={dismissOverlayRef}>
          {content}
          {report.hinhAnhChungTu ? (
            <ImageViewerModal
              uris={[report.hinhAnhChungTu]}
              initialIndex={viewerOpen ? 0 : null}
              onClose={() => setViewerOpen(false)}
            />
          ) : null}
        </ModalOverlayHost>
      )}
    >
      <Text accessibilityRole="header" style={styles.title}>
        Duyệt báo chuyển khoản
      </Text>

      <KeyValueRow
        label="Phòng / kỳ"
        value={`${formatTenPhongDisplay(report.tenPhong)} (${formatKyThangVi(report.kyThang)})`}
      />
      <KeyValueRow label="Mã tham chiếu" value={report.maThamChieu} />
      <KeyValueRow label="Người báo" value={report.tenNguoiTra ?? 'Khách thuê'} />
      <KeyValueRow label="Số tiền khách báo" value={formatVnd(report.soTien)} />
      <KeyValueRow label="Còn thiếu trên phiếu" value={formatVnd(report.soConThieuPhieu)} />
      <KeyValueRow label="Thời điểm báo" value={formatDateTimeVi(report.thoiDiemTao)} />
      {report.ghiChu ? <KeyValueRow label="Ghi chú của khách" value={report.ghiChu} /> : null}

      {report.hinhAnhChungTu ? (
        <Pressable accessibilityRole="button" onPress={() => setViewerOpen(true)}>
          <Text style={styles.photoLabel}>Ảnh chứng từ (nhấn để phóng to)</Text>
          <Image
            source={{ uri: resolveUploadUrl(report.hinhAnhChungTu) }}
            contentFit="cover"
            style={styles.thumb}
            accessibilityLabel="Ảnh chứng từ chuyển khoản"
          />
        </Pressable>
      ) : (
        <Body>Không có ảnh chứng từ.</Body>
      )}

      {!rejectMode ? (
        <>
          <InfoBanner message="Nếu số tiền thực nhận trong ngân hàng khác số khách đã báo, hãy bấm Từ chối kèm lý do để khách gửi lại cho chính xác." />
          <FormError message={error} />
          <Button
            title={saving ? 'Đang xác nhận…' : `Xác nhận đã nhận ${formatVnd(report.soTien)}`}
            disabled={saving}
            onPress={handleConfirm}
          />
          <Button
            title="Từ chối báo chuyển khoản"
            variant="danger"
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
            editable={!saving}
            maxLength={255}
          />
          <FormError message={error} />
          <Button
            title={saving ? 'Đang từ chối…' : 'Xác nhận từ chối'}
            variant="danger"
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
    </DialogModal>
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
    <TransferReviewContent
      key={report.maThanhToan}
      report={report}
      onClose={onClose}
      onDone={onDone}
    />
  );
}

const { color, space } = theme;
const styles = StyleSheet.create({
  dialogGap: { gap: space.small },
  title: { fontSize: 22, fontWeight: '700', color: color.text },
  photoLabel: { fontSize: 14, fontWeight: '600', color: color.primary, marginBottom: 6 },
  thumb: { width: '100%', height: 180, borderRadius: 10, backgroundColor: color.divider },
});
