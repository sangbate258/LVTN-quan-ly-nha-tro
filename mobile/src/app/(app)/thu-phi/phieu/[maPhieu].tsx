// SCR-34, SCR-55
import {
  LoaiKhoan,
  LoaiPhieu,
  TrangThaiPhieuBaoPhi,
  TrangThaiThanhToan,
  VaiTro,
} from '@lvtn/shared';
import { Image } from 'expo-image';
import { useFocusEffect, useLocalSearchParams, useRouter } from 'expo-router';
import { useCallback, useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import {
  AccessUnavailableView,
  isAccessUnavailableError,
} from '@/components/access-unavailable-view';
import { AuditLogModal } from '@/components/audit-log-modal';
import {
  Body,
  Button,
  FormError,
  FormStatus,
  Screen,
  theme,
} from '@/components/auth-ui';
import { CashPaymentModal } from '@/components/cash-payment-modal';
import { ConfirmDialog } from '@/components/confirm-dialog';
import { ImageViewerModal } from '@/components/image-attachment-list';
import { InvoiceAdjustModal } from '@/components/invoice-adjust-modal';
import { PaymentHistoryModal } from '@/components/payment-history-modal';
import {
  Card,
  DangerButton,
  ErrorRetryBox,
  InfoBanner,
  KeyValueRow,
  LoadingBox,
  SectionHeader,
  StatusBadge,
  copyText,
} from '@/components/property-ui';
import { ReportTransferModal } from '@/components/report-transfer-modal';
import { TransferReviewModal } from '@/components/transfer-review-modal';
import { errorMessage, resolveUploadUrl } from '@/lib/api';
import { useAuth } from '@/lib/auth';
import {
  deleteDraftPhieu,
  formatKyThangVi,
  formatVnd,
  getPhieuDetail,
  getPhieuStatusMeta,
  publishPhieu,
  sendDebtReminder,
  type PendingTransferReportDto,
  type PhieuDetailDto,
  type ThanhToanDto,
} from '@/lib/billing-api';
import { formatDateTimeVi, formatDateVi } from '@/lib/contract-api';

export default function InvoiceDetailScreen() {
  const router = useRouter();
  const params = useLocalSearchParams<{ maPhieu: string }>();
  const { request, session } = useAuth();
  const maPhieu = Number(params.maPhieu);

  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [accessDenied, setAccessDenied] = useState(false);
  const [statusMessage, setStatusMessage] = useState('');
  const [invoice, setInvoice] = useState<PhieuDetailDto | null>(null);

  const [adjustOpen, setAdjustOpen] = useState(false);
  const [cashOpen, setCashOpen] = useState(false);
  const [reportOpen, setReportOpen] = useState(false);
  const [historyOpen, setHistoryOpen] = useState(false);
  const [auditOpen, setAuditOpen] = useState(false);
  const [reviewReport, setReviewReport] = useState<PendingTransferReportDto | null>(null);
  const [previewPhoto, setPreviewPhoto] = useState<string | null>(null);

  const [confirmAction, setConfirmAction] = useState<
    'publish' | 'delete' | 'remind' | null
  >(null);
  const [acting, setActing] = useState(false);

  const loadDetail = useCallback(async () => {
    if (!Number.isInteger(maPhieu) || maPhieu <= 0) {
      throw new Error('Mã phiếu báo phí không hợp lệ.');
    }
    return getPhieuDetail(request, maPhieu);
  }, [maPhieu, request]);

  function refreshDetail() {
    setError('');
    setAccessDenied(false);
    setLoading(true);
    void loadDetail()
      .then((res) => {
        setInvoice(res);
        setError('');
        setAccessDenied(false);
      })
      .catch((err) => {
        setError(errorMessage(err));
        setAccessDenied(isAccessUnavailableError(err));
      })
      .finally(() => setLoading(false));
  }

  useFocusEffect(
    useCallback(() => {
      let active = true;
      loadDetail()
        .then((res) => {
          if (!active) return;
          setInvoice(res);
          setError('');
          setAccessDenied(false);
        })
        .catch((err) => {
          if (!active) return;
          setError(errorMessage(err));
          setAccessDenied(isAccessUnavailableError(err));
        })
        .finally(() => {
          if (active) setLoading(false);
        });

      return () => {
        active = false;
      };
    }, [loadDetail]),
  );

  function openPendingReview(tt: ThanhToanDto) {
    if (!invoice) return;
    setReviewReport({
      ...tt,
      maPhieu: invoice.maPhieu,
      maThamChieu: invoice.maThamChieu,
      kyThang: invoice.kyThang,
      trangThaiPhieu: invoice.trangThai,
      tenPhong: invoice.tenPhong,
      khuDay: invoice.khuDay,
      nguoiDungTen: invoice.nguoiDungTen,
      tongTienPhieu: invoice.tongTien,
      soDaTraPhieu: invoice.soDaTra,
      soConThieuPhieu: invoice.soConThieu,
    });
  }

  async function handleCopyRef() {
    if (!invoice) return;
    const outcome = await copyText(invoice.maThamChieu);
    setStatusMessage(
      outcome === 'copied'
        ? `Đã sao chép mã tham chiếu ${invoice.maThamChieu}.`
        : `Mã tham chiếu của phiếu: ${invoice.maThamChieu}`,
    );
  }

  async function handleConfirmedAction() {
    if (!invoice || !confirmAction) return;
    setActing(true);
    setError('');
    try {
      if (confirmAction === 'publish') {
        const updated = await publishPhieu(request, invoice.maPhieu);
        setInvoice(updated);
        setStatusMessage(
          updated.loaiPhieu === LoaiPhieu.THANH_LY
            ? 'Đã phát hành phiếu thanh lý. Hợp đồng đã thanh lý và phòng đã chuyển về Trống.'
            : 'Đã phát hành phiếu báo phí và thông báo tới Khách thuê.',
        );
      } else if (confirmAction === 'delete') {
        const wasLiquidation = invoice.loaiPhieu === LoaiPhieu.THANH_LY;
        const contractId = invoice.maHopDong;
        await deleteDraftPhieu(request, invoice.maPhieu);
        setConfirmAction(null);
        if (wasLiquidation) {
          router.replace(`/hop-dong/${contractId}`);
        } else {
          router.back();
        }
        return;
      } else {
        const res = await sendDebtReminder(request, invoice.maPhieu);
        setStatusMessage(`Đã gửi nhắc thanh toán tới ${res.soNguoiNhan} thành viên.`);
      }
      setConfirmAction(null);
    } catch (err) {
      setConfirmAction(null);
      setError(errorMessage(err));
    } finally {
      setActing(false);
    }
  }

  if (loading && !invoice) {
    return (
      <Screen title="Chi tiết phiếu báo phí">
        <LoadingBox label="Đang tải phiếu báo phí…" />
      </Screen>
    );
  }

  if (error && !invoice) {
    return (
      <Screen title="Chi tiết phiếu báo phí">
        {accessDenied ? (
          <AccessUnavailableView message={error} />
        ) : (
          <ErrorRetryBox
            message={error}
            onRetry={refreshDetail}
          />
        )}
      </Screen>
    );
  }

  if (!invoice) return null;

  const isLandlord = session?.vaiTro === VaiTro.CHU_TRO && invoice.vaiTroXem === 'CHU_TRO';
  const isLiquidation = invoice.loaiPhieu === LoaiPhieu.THANH_LY;
  const isDraft = invoice.trangThai === TrangThaiPhieuBaoPhi.NHAP;
  const isIssued = invoice.trangThai === TrangThaiPhieuBaoPhi.DA_PHAT_HANH;
  const pendingReports = invoice.thanhToan.filter(
    (tt) => tt.trangThai === TrangThaiThanhToan.CHO_XAC_NHAN,
  );

  return (
    <Screen
      title={
        isLiquidation
          ? `Phiếu thanh lý · ${invoice.tenPhong}`
          : `${invoice.tenPhong} · ${invoice.kyThang}`
      }
    >
      <FormStatus message={statusMessage} />
      <FormError message={error} />

      <Card>
        <View style={styles.headerRow}>
          <View style={styles.flexOne}>
            <Text style={styles.title}>
              {invoice.tenNhaTro}
              {isLiquidation ? ' · Thanh lý hợp đồng' : ''}
            </Text>
            <Text style={styles.sub}>
              {formatKyThangVi(invoice.kyThang)} · Người đứng tên:{' '}
              {invoice.nguoiDungTen ?? 'Chưa có'}
            </Text>
          </View>
          <StatusBadge meta={getPhieuStatusMeta(invoice)} />
        </View>

        <View style={styles.refRow}>
          <KeyValueRow label="Mã tham chiếu VietQR" value={invoice.maThamChieu} selectable />
          <Pressable accessibilityRole="button" onPress={handleCopyRef}>
            <Text style={styles.copyLink}>Sao chép mã</Text>
          </Pressable>
        </View>

        {invoice.ngayPhatHanh ? (
          <KeyValueRow label="Ngày phát hành" value={formatDateVi(invoice.ngayPhatHanh)} />
        ) : null}
        {invoice.hanThanhToan ? (
          <KeyValueRow label="Hạn thanh toán" value={formatDateVi(invoice.hanThanhToan)} />
        ) : null}
        {invoice.ghiChu ? <KeyValueRow label="Ghi chú" value={invoice.ghiChu} /> : null}
      </Card>

      {isLiquidation && isIssued && invoice.tongTien <= 0 ? (
        <InfoBanner
          message={
            invoice.tongTien < 0
              ? `Phiếu thanh lý đã tất toán. Chủ trọ cần hoàn lại cho Khách thuê ${formatVnd(Math.abs(invoice.tongTien))} ngoài ứng dụng (không ghi vào Thu chi).`
              : 'Phiếu thanh lý đã tất toán (tổng công nợ sau khấu trừ cọc bằng 0 đ).'
          }
        />
      ) : null}

      {invoice.thieuChiSo ? (
        <InfoBanner
          tone="warning"
          message={`Chưa có chỉ số chốt cho: ${invoice.khoanThieuChiSo.join(', ')}. Hãy vào Chốt chỉ số trước khi phát hành phiếu.`}
        />
      ) : null}
      {invoice.daQuaHan ? (
        <InfoBanner
          tone="warning"
          message={
            isLandlord
              ? 'Phiếu đã quá hạn thanh toán nhưng không tự tính phạt. Bạn có thể bấm Nhắc thanh toán để gửi thông báo.'
              : 'Phiếu đã quá hạn thanh toán. Vui lòng thanh toán sớm để hoàn tất nghĩa vụ kỳ này.'
          }
        />
      ) : null}
      {!isLandlord && pendingReports.length > 0 ? (
        <InfoBanner
          message={`Có ${pendingReports.length} báo chuyển khoản đang chờ Chủ trọ xác nhận. Số tiền còn thiếu chỉ giảm sau khi Chủ trọ xác nhận hoặc ngân hàng tự khớp.`}
        />
      ) : null}
      {invoice.soTienDu > 0 && !(isLiquidation && invoice.tongTien <= 0 && invoice.soDaTra === 0) ? (
        <InfoBanner
          message={`Khách đã thanh toán dư ${formatVnd(invoice.soTienDu)} (Dư – cần hoàn cho khách ngoài ứng dụng).`}
        />
      ) : null}
      {invoice.daDieuChinh ? (
        <InfoBanner message="Phiếu này đã được điều chỉnh sau phát hành (xem chi tiết trong Nhật ký chỉnh sửa)." />
      ) : null}

      <SectionHeader title="Chi tiết các khoản" />
      {invoice.chiTietPhieu.map((ct) => (
        <Card key={ct.maChiTiet}>
          <View style={styles.lineTop}>
            <Text style={styles.lineTitle}>{ct.noiDung}</Text>
            <Text
              style={[
                styles.lineAmount,
                ct.soTien < 0 && styles.negativeAmount,
                ct.soTien === 0 && styles.mutedAmount,
              ]}
            >
              {formatVnd(ct.soTien)}
            </Text>
          </View>

          {ct.loaiKhoan === LoaiKhoan.DICH_VU && ct.chiSoCu !== null ? (
            <Text style={styles.lineMeta}>
              Chỉ số: {ct.chiSoCu} → {ct.chiSoMoi ?? 'chưa chốt'} ({ct.soLuong} {ct.donViTinh ?? ''} ×{' '}
              {formatVnd(ct.donGia)})
            </Text>
          ) : (
            <Text style={styles.lineMeta}>
              {ct.soLuong} × {formatVnd(ct.donGia)}
            </Text>
          )}

          {ct.lyDoDieuChinh ? (
            <Text style={styles.reasonText}>Lý do: {ct.lyDoDieuChinh}</Text>
          ) : null}

          {ct.hinhAnhCongTo ? (
            <Pressable
              accessibilityRole="button"
              onPress={() => setPreviewPhoto(ct.hinhAnhCongTo)}
              style={styles.photoRow}
            >
              <Image
                source={{ uri: resolveUploadUrl(ct.hinhAnhCongTo) }}
                contentFit="cover"
                style={styles.thumbSmall}
              />
              <Text style={styles.copyLink}>Xem ảnh công tơ</Text>
            </Pressable>
          ) : null}
        </Card>
      ))}

      <Card>
        <KeyValueRow label="Tổng cộng phiếu" value={formatVnd(invoice.tongTien)} />
        <KeyValueRow label="Đã xác nhận thanh toán" value={formatVnd(invoice.soDaTra)} />
        <KeyValueRow label="Còn thiếu" value={formatVnd(invoice.soConThieu)} />
        {invoice.soTienDu > 0 ? (
          <KeyValueRow
            label={
              isLiquidation && invoice.tongTien <= 0 && invoice.soDaTra === 0
                ? 'Cần hoàn trả cho khách'
                : 'Tiền dư cần hoàn'
            }
            value={formatVnd(invoice.soTienDu)}
          />
        ) : null}
      </Card>

      {isLandlord && pendingReports.length > 0 ? (
        <View style={styles.stack}>
          <SectionHeader title={`Báo chuyển khoản chờ duyệt (${pendingReports.length})`} />
          {pendingReports.map((tt) => (
            <Card key={tt.maThanhToan} onPress={() => openPendingReview(tt)}>
              <View style={styles.lineTop}>
                <Text style={styles.lineTitle}>
                  {tt.tenNguoiTra ?? 'Khách thuê'} báo {formatVnd(tt.soTien)}
                </Text>
                <Text style={styles.copyLink}>Xem & duyệt ›</Text>
              </View>
              <Body>{formatDateTimeVi(tt.thoiDiemTao)}</Body>
            </Card>
          ))}
        </View>
      ) : null}

      <View style={styles.stack}>
        {isLandlord && isDraft ? (
          <>
            <Button title="Điều chỉnh khoản / miễn phí" onPress={() => setAdjustOpen(true)} />
            <Button
              title={acting ? 'Đang phát hành…' : 'Phát hành phiếu'}
              disabled={acting || invoice.thieuChiSo}
              onPress={() => setConfirmAction('publish')}
            />
            <DangerButton
              title="Xóa phiếu nháp"
              disabled={acting}
              onPress={() => setConfirmAction('delete')}
            />
          </>
        ) : null}

        {isLandlord && isIssued ? (
          <>
            {invoice.soConThieu > 0 ? (
              <Button title="Thu tiền mặt" onPress={() => setCashOpen(true)} />
            ) : null}
            {invoice.coTheSuaDaPhatHanh ? (
              <Button
                title="Chỉnh sửa phiếu đã phát hành"
                secondary
                onPress={() => setAdjustOpen(true)}
              />
            ) : null}
            {invoice.soConThieu > 0 ? (
              <Button
                title="Nhắc thanh toán"
                secondary
                disabled={acting}
                onPress={() => setConfirmAction('remind')}
              />
            ) : null}
          </>
        ) : null}

        {!isLandlord && isIssued && invoice.soConThieu > 0 ? (
          <>
            <Button
              title={`Thanh toán VietQR (${formatVnd(invoice.soConThieu)})`}
              onPress={() => router.push(`/thu-phi/vietqr/${invoice.maPhieu}`)}
            />
            <Button
              title="Tôi đã chuyển khoản"
              secondary
              onPress={() => setReportOpen(true)}
            />
          </>
        ) : null}

        {isIssued || invoice.trangThai === TrangThaiPhieuBaoPhi.DA_CHUYEN_THANH_LY ? (
          <Button
            title={`Lịch sử thanh toán (${invoice.thanhToan.length})`}
            secondary
            onPress={() => setHistoryOpen(true)}
          />
        ) : null}

        {isLiquidation ? (
          <Button
            title="Xem chi tiết hợp đồng"
            secondary
            onPress={() => router.push(`/hop-dong/${invoice.maHopDong}`)}
          />
        ) : null}

        {invoice.nhatKyThayDoi.length > 0 ? (
          <Button
            title={`Nhật ký chỉnh sửa (${invoice.nhatKyThayDoi.length})`}
            secondary
            onPress={() => setAuditOpen(true)}
          />
        ) : null}
      </View>

      <InvoiceAdjustModal
        visible={adjustOpen}
        invoice={invoice}
        onClose={() => setAdjustOpen(false)}
        onSaved={(updated) => {
          setAdjustOpen(false);
          setInvoice(updated);
          setStatusMessage(
            updated.trangThai === TrangThaiPhieuBaoPhi.NHAP
              ? 'Đã lưu điều chỉnh phiếu nháp.'
              : 'Đã chỉnh sửa phiếu đã phát hành và thông báo tới Khách thuê.',
          );
        }}
      />

      <CashPaymentModal
        visible={cashOpen}
        maPhieu={invoice.maPhieu}
        tenPhong={invoice.tenPhong}
        kyThang={invoice.kyThang}
        soConThieu={invoice.soConThieu}
        defaultPayerName={invoice.nguoiDungTen}
        onClose={() => setCashOpen(false)}
        onSaved={() => {
          setCashOpen(false);
          setStatusMessage('Đã ghi nhận thanh toán tiền mặt.');
          refreshDetail();
        }}
      />

      <PaymentHistoryModal
        visible={historyOpen}
        maPhieu={invoice.maPhieu}
        onClose={() => setHistoryOpen(false)}
      />

      <AuditLogModal
        visible={auditOpen}
        logs={invoice.nhatKyThayDoi}
        title="Nhật ký chỉnh sửa phiếu báo phí"
        emptyText="Phiếu này chưa có lần chỉnh sửa nào sau phát hành."
        onClose={() => setAuditOpen(false)}
      />

      <ReportTransferModal
        visible={reportOpen}
        maPhieu={invoice.maPhieu}
        tenPhong={invoice.tenPhong}
        kyThang={invoice.kyThang}
        soConThieu={invoice.soConThieu}
        onClose={() => setReportOpen(false)}
        onSaved={() => {
          setReportOpen(false);
          setStatusMessage('Đã gửi báo chuyển khoản tới Chủ trọ chờ xác nhận.');
          refreshDetail();
        }}
      />

      <TransferReviewModal
        visible={reviewReport !== null}
        report={reviewReport}
        onClose={() => setReviewReport(null)}
        onDone={() => {
          setReviewReport(null);
          setStatusMessage('Đã xử lý báo chuyển khoản.');
          refreshDetail();
        }}
      />

      {previewPhoto ? (
        <ImageViewerModal
          uris={[previewPhoto]}
          initialIndex={0}
          onClose={() => setPreviewPhoto(null)}
        />
      ) : null}

      <ConfirmDialog
        visible={confirmAction !== null}
        message={
          confirmAction === 'publish'
            ? isLiquidation
              ? `Phát hành phiếu thanh lý phòng ${invoice.tenPhong}? Hợp đồng sẽ chuyển sang Đã thanh lý, phòng chuyển về Trống và các phiếu cũ chưa thanh toán đủ sẽ gộp sang thanh lý.`
              : `Phát hành phiếu báo phí phòng ${invoice.tenPhong} tổng ${formatVnd(invoice.tongTien)}? Hệ thống sẽ thông báo tới Khách thuê.`
            : confirmAction === 'delete'
              ? isLiquidation
                ? `Xóa phiếu thanh lý nháp của phòng ${invoice.tenPhong}? Phiếu nháp, chỉ số cuối kỳ và thông tin bàn giao trả phòng sẽ bị xóa hẳn (vẫn giữ ngày chấm dứt hợp đồng).`
                : `Xóa phiếu nháp kỳ ${invoice.kyThang} của phòng ${invoice.tenPhong}? Hệ thống sẽ bỏ qua kỳ này khi lập tự động, nhưng bạn vẫn có thể lập lại thủ công.`
              : `Gửi thông báo nhắc thanh toán ${formatVnd(invoice.soConThieu)} cho phòng ${invoice.tenPhong}?`
        }
        confirmTitle={
          acting
            ? 'Đang xử lý…'
            : confirmAction === 'publish'
              ? 'Phát hành'
              : confirmAction === 'delete'
                ? 'Xóa nháp'
                : 'Gửi nhắc'
        }
        onCancel={() => setConfirmAction(null)}
        onConfirm={handleConfirmedAction}
      />
    </Screen>
  );
}

const { color, space } = theme;
const styles = StyleSheet.create({
  stack: { gap: space.small },
  headerRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
    gap: 10,
  },
  flexOne: { flex: 1, gap: 2 },
  title: { fontSize: 18, fontWeight: '700', color: color.text },
  sub: { fontSize: 14, color: color.muted },
  refRow: { gap: 4, marginTop: 4 },
  copyLink: { fontSize: 14, fontWeight: '700', color: color.primary },
  lineTop: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
    gap: 10,
  },
  lineTitle: { fontSize: 15, fontWeight: '700', color: color.text, flex: 1 },
  lineAmount: { fontSize: 16, fontWeight: '700', color: color.text },
  negativeAmount: { color: '#065F46' },
  mutedAmount: { color: color.muted },
  lineMeta: { fontSize: 13, color: color.muted },
  reasonText: { fontSize: 13, fontWeight: '600', color: color.primary },
  photoRow: { flexDirection: 'row', alignItems: 'center', gap: 10, marginTop: 6 },
  thumbSmall: { width: 44, height: 44, borderRadius: 6, backgroundColor: '#E2E8F0' },
});
