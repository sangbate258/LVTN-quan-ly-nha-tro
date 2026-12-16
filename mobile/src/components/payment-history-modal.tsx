// SCR-39
import { HinhThucThanhToan } from '@lvtn/shared';
import { Image } from 'expo-image';
import { useEffect, useRef, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';

import { Body, Button, DialogModal, theme } from '@/components/auth-ui';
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
  formatKyThangVi,
  formatVnd,
  getInvoiceRefundAmount,
  getPaymentStatusMeta,
  getPhieuDetail,
  isLiquidationRefundInvoice,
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
    <DialogModal
      maxWidth={480}
      scrollable={false}
      avoidKeyboard={false}
      fixedLayout
      dialogStyle={styles.dialogLimit}
      onRequestClose={() => {
        if (dismissOverlayRef.current()) return;
        onClose();
      }}
      wrapHost={(content) => (
        <ModalOverlayHost dismissRef={dismissOverlayRef}>
          {content}
          {previewPath ? (
            <ImageViewerModal
              uris={[previewPath]}
              initialIndex={0}
              onClose={() => setPreviewPath(null)}
            />
          ) : null}
        </ModalOverlayHost>
      )}
    >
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
                      value={`${formatTenPhongDisplay(detail.tenPhong)} · ${formatKyThangVi(detail.kyThang)}`}
                    />
                    {isLiquidationRefundInvoice(detail) ? (
                      <KeyValueRow
                        label="Chủ trọ cần hoàn"
                        value={formatVnd(getInvoiceRefundAmount(detail))}
                      />
                    ) : (
                      <KeyValueRow label="Tổng tiền phiếu" value={formatVnd(detail.tongTien)} />
                    )}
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
                    <EmptyBox title="Chưa có giao dịch nào" />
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
                              accessibilityLabel="Ảnh chứng từ chuyển khoản"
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
    </DialogModal>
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

const { color } = theme;
const styles = StyleSheet.create({
  dialogLimit: { maxHeight: '88%' },
  title: { fontSize: 22, fontWeight: '700', color: color.text },
  list: { flexGrow: 0, maxHeight: 450 },
  listContent: { gap: theme.space.small },
  rowHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', gap: 8 },
  amount: { fontSize: 17, fontWeight: '700', color: color.text },
  rejectReason: { fontSize: 14, color: color.error, fontWeight: '600' },
  thumb: { width: '100%', height: 140, borderRadius: 8, marginTop: 6, backgroundColor: color.disabled },
  photoLink: { fontSize: 13, color: color.primary, fontWeight: '600', marginTop: 4 },
});
