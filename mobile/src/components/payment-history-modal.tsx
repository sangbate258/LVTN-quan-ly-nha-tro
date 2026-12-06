// SCR-39
import { HinhThucThanhToan } from '@lvtn/shared';
import { Image } from 'expo-image';
import { useEffect, useRef, useState } from 'react';
import { Modal, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { Body, Button, theme } from '@/components/auth-ui';
import { ImageViewerModal, ModalOverlayHost } from '@/components/image-attachment-list';
import {
  Card,
  EmptyBox,
  ErrorRetryBox,
  KeyValueRow,
  LoadingBox,
  StatusBadge,
} from '@/components/property-ui';
import { errorMessage, resolveUploadUrl } from '@/lib/api';
import { useAuth } from '@/lib/auth';
import {
  formatVnd,
  getPaymentStatusMeta,
  getPhieuDetail,
  type PhieuDetailDto,
} from '@/lib/billing-api';
import { formatDateTimeVi } from '@/lib/contract-api';
import { formatTenPhongDisplay } from '@/lib/property-api';

function PaymentHistoryContent({
  maPhieu,
  onClose,
}: {
  maPhieu: number;
  onClose: () => void;
}) {
  const { request } = useAuth();
  const [reloadKey, setReloadKey] = useState(0);
  const [detail, setDetail] = useState<PhieuDetailDto | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [previewPath, setPreviewPath] = useState<string | null>(null);
  const dismissOverlayRef = useRef<() => boolean>(() => false);

  useEffect(() => {
    let active = true;
    getPhieuDetail(request, maPhieu)
      .then((res) => {
        if (!active) return;
        setDetail(res);
        setError('');
      })
      .catch((err) => {
        if (active) setError(errorMessage(err));
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [maPhieu, reloadKey, request]);

  return (
    <Modal
      visible
      transparent
      onRequestClose={() => {
        if (dismissOverlayRef.current()) return;
        onClose();
      }}
    >
      <SafeAreaView style={styles.overlay}>
        <ModalOverlayHost dismissRef={dismissOverlayRef}>
          <View style={styles.center}>
            <View accessibilityViewIsModal style={styles.dialog}>
              <Text accessibilityRole="header" style={styles.title}>
                Lịch sử thanh toán
              </Text>

              {loading ? (
                <LoadingBox label="Đang tải lịch sử thanh toán…" />
              ) : error ? (
                <ErrorRetryBox
                  message={error}
                  onRetry={() => {
                    setError('');
                    setLoading(true);
                    setReloadKey((k) => k + 1);
                  }}
                />
              ) : detail ? (
                <ScrollView style={styles.list} contentContainerStyle={styles.listContent}>
                  <Card>
                    <KeyValueRow
                      label="Phiếu"
                      value={`${formatTenPhongDisplay(detail.tenPhong)} • ${detail.kyThang} (${detail.maThamChieu})`}
                    />
                    <KeyValueRow label="Tổng tiền phiếu" value={formatVnd(detail.tongTien)} />
                    <KeyValueRow label="Đã xác nhận" value={formatVnd(detail.soDaTra)} />
                    <KeyValueRow label="Còn thiếu" value={formatVnd(detail.soConThieu)} />
                    {detail.soTienDu > 0 ? (
                      <KeyValueRow
                        label="Trạng thái thừa"
                        value={`Dư – cần hoàn cho khách (${formatVnd(detail.soTienDu)})`}
                      />
                    ) : null}
                  </Card>

                  {detail.thanhToan.length === 0 ? (
                    <EmptyBox
                      title="Chưa có giao dịch nào"
                      description="Phiếu này chưa có khoản thu tiền mặt hay báo chuyển khoản nào."
                    />
                  ) : (
                    detail.thanhToan.map((tt) => (
                      <Card key={tt.maThanhToan}>
                        <View style={styles.rowHeader}>
                          <Text style={styles.amount}>{formatVnd(tt.soTien)}</Text>
                          <StatusBadge meta={getPaymentStatusMeta(tt.trangThai)} />
                        </View>
                        <Body>
                          Hình thức:{' '}
                          {tt.hinhThuc === HinhThucThanhToan.TIEN_MAT ? 'Tiền mặt' : 'Chuyển khoản'}
                        </Body>
                        {tt.tenNguoiTra ? <Body>Người trả: {tt.tenNguoiTra}</Body> : null}
                        <Body>Tạo lúc: {formatDateTimeVi(tt.thoiDiemTao)}</Body>
                        {tt.thoiDiemXacNhan ? (
                          <Body>Xác nhận: {formatDateTimeVi(tt.thoiDiemXacNhan)}</Body>
                        ) : null}
                        {tt.lyDoTuChoi ? (
                          <Text style={styles.rejectReason}>Lý do từ chối: {tt.lyDoTuChoi}</Text>
                        ) : null}
                        {tt.ghiChu ? <Body>Ghi chú: {tt.ghiChu}</Body> : null}
                        {tt.hinhAnhChungTu ? (
                          <Pressable
                            accessibilityRole="button"
                            onPress={() => setPreviewPath(tt.hinhAnhChungTu)}
                          >
                            <Image
                              source={{ uri: resolveUploadUrl(tt.hinhAnhChungTu) }}
                              contentFit="cover"
                              style={styles.thumb}
                            />
                            <Text style={styles.photoLink}>Nhấn để xem ảnh chứng từ</Text>
                          </Pressable>
                        ) : null}
                      </Card>
                    ))
                  )}
                </ScrollView>
              ) : null}

              <Button title="Đóng" secondary onPress={onClose} />
            </View>
          </View>

          {previewPath ? (
            <ImageViewerModal
              uris={[previewPath]}
              initialIndex={0}
              onClose={() => setPreviewPath(null)}
            />
          ) : null}
        </ModalOverlayHost>
      </SafeAreaView>
    </Modal>
  );
}

export function PaymentHistoryModal({
  visible,
  maPhieu,
  onClose,
}: {
  visible: boolean;
  maPhieu: number | null;
  onClose: () => void;
}) {
  if (!visible || maPhieu === null) return null;
  return <PaymentHistoryContent key={maPhieu} maPhieu={maPhieu} onClose={onClose} />;
}

const { color, space } = theme;
const styles = StyleSheet.create({
  overlay: { flex: 1, backgroundColor: 'rgba(15, 23, 42, 0.45)' },
  center: { flex: 1, justifyContent: 'center', alignItems: 'center', padding: space.medium },
  dialog: {
    width: '100%',
    maxWidth: 480,
    maxHeight: '88%',
    borderRadius: theme.radius.xl,
    backgroundColor: color.surface,
    padding: space.large,
    gap: space.medium,
    ...theme.shadow.modal,
  },
  title: { fontSize: 22, fontWeight: '700', color: color.text },
  list: { flexGrow: 0, maxHeight: 450 },
  listContent: { gap: space.small },
  rowHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', gap: 8 },
  amount: { fontSize: 17, fontWeight: '700', color: color.text },
  rejectReason: { fontSize: 14, color: color.error, fontWeight: '600' },
  thumb: { width: '100%', height: 140, borderRadius: 8, marginTop: 6, backgroundColor: '#E2E8F0' },
  photoLink: { fontSize: 13, color: color.primary, fontWeight: '600', marginTop: 4 },
});
