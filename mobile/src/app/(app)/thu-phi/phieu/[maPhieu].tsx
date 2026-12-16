// SCR-34, SCR-55
import {
  LoaiKhoan,
  LoaiPhieu,
  TrangThaiPhieuBaoPhi,
  TrangThaiThanhToan,
  VaiTro,
} from '@lvtn/shared';
import { Image } from 'expo-image';
import { Stack, useFocusEffect, useLocalSearchParams, useRouter } from 'expo-router';
import { useCallback, useEffect, useRef, useState } from 'react';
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
  ErrorRetryBox,
  InfoBanner,
  KeyValueRow,
  LoadingBox,
  SectionHeader,
  SettingGroup,
  SettingRow,
  StatusBadge,
  copyText,
} from '@/components/property-ui';
import { ReportTransferModal } from '@/components/report-transfer-modal';
import { TransferReviewModal } from '@/components/transfer-review-modal';
import { errorMessage, resolveUploadUrl } from '@/lib/api';
import { useAuth } from '@/lib/auth';
import { safeBack } from '@/lib/navigation';
import {
  classifyInvoicePollChange,
  deleteDraftPhieu,
  formatKyThangVi,
  formatVnd,
  getInvoiceRefundAmount,
  getPhieuDetail,
  getPhieuStatusMeta,
  isLiquidationRefundInvoice,
  isLiquidationZeroSettlement,
  publishPhieu,
  sendDebtReminder,
  shiftKyThang,
  type PendingTransferReportDto,
  type PhieuDetailDto,
  type ThanhToanDto,
} from '@/lib/billing-api';
import { formatDateTimeVi, formatDateVi } from '@/lib/contract-api';
import { formatInvoiceShareText, shareTextMessage } from '@/lib/contact-actions';
import { useLiveRefresh } from '@/lib/live-sync';
import { formatTenPhongDisplay, formatUnitDisplay } from '@/lib/property-api';

export default function InvoiceDetailScreen() {
  const router = useRouter();
  const params = useLocalSearchParams<{ maPhieu: string }>();
  const { request, session } = useAuth();
  const maPhieu = Number(params.maPhieu);

  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState('');
  const [accessDenied, setAccessDenied] = useState(false);
  const [statusMessage, setStatusMessage] = useState('');
  const [invoice, setInvoice] = useState<PhieuDetailDto | null>(null);

  const [adjustOpen, setAdjustOpen] = useState(false);
  const [adjustPreset, setAdjustPreset] = useState<'FORFEIT_DEPOSIT' | null>(null);
  const [cashOpen, setCashOpen] = useState(false);
  const [reportOpen, setReportOpen] = useState(false);
  const [historyOpen, setHistoryOpen] = useState(false);
  const [auditOpen, setAuditOpen] = useState(false);
  const [reviewReport, setReviewReport] = useState<PendingTransferReportDto | null>(null);
  const [previewPhoto, setPreviewPhoto] = useState<{ uris: string[]; index: number } | null>(null);

  const [confirmAction, setConfirmAction] = useState<
    'publish' | 'delete' | 'remind' | null
  >(null);
  const [acting, setActing] = useState(false);
  const [remindedPhieuId, setRemindedPhieuId] = useState<number | null>(null);
  const actingRef = useRef(false);
  const pollingRef = useRef(false);
  const invoiceRef = useRef<PhieuDetailDto | null>(null);
  const reqIdRef = useRef(0);
  const mountedRef = useRef(true);

  useEffect(() => {
    mountedRef.current = true;
    return () => {
      mountedRef.current = false;
      reqIdRef.current += 1;
    };
  }, []);

  useEffect(() => {
    invoiceRef.current = invoice;
  }, [invoice]);

  const shouldPollTenantPayment = Boolean(
    invoice &&
    session?.vaiTro !== VaiTro.CHU_TRO &&
    invoice.vaiTroXem === 'KHACH_THUE' &&
    invoice.trangThai === TrangThaiPhieuBaoPhi.DA_PHAT_HANH &&
    invoice.soConThieu > 0 &&
    !reportOpen &&
    !historyOpen &&
    !auditOpen &&
    !previewPhoto,
  );

  useFocusEffect(
    useCallback(() => {
      if (!shouldPollTenantPayment || !Number.isInteger(maPhieu) || maPhieu <= 0) return;
      let active = true;

      async function pollTenantInvoice() {
        const current = invoiceRef.current;
        if (pollingRef.current || !current) return;
        const reqId = ++reqIdRef.current;
        pollingRef.current = true;
        try {
          const next = await getPhieuDetail(request, maPhieu);
          if (!active || !mountedRef.current || reqId !== reqIdRef.current || !invoiceRef.current) {
            return;
          }
          if (next.trangThai !== invoiceRef.current.trangThai) {
            invoiceRef.current = next;
            setInvoice(next);
            setStatusMessage(
              next.trangThai === TrangThaiPhieuBaoPhi.DA_CHUYEN_THANH_LY
                ? 'Phiếu này đã được chuyển vào phiếu thanh lý, vui lòng thanh toán tại phiếu thanh lý.'
                : 'Trạng thái phiếu báo phí vừa được cập nhật.',
            );
            return;
          }
          const change = classifyInvoicePollChange(invoiceRef.current, next);
          if (change.kind === 'paid_full') {
            invoiceRef.current = next;
            setInvoice(next);
            setStatusMessage('Đã thanh toán thành công!');
          } else if (change.kind === 'adjusted_settled') {
            invoiceRef.current = next;
            setInvoice(next);
            setStatusMessage('Phiếu báo phí vừa được Chủ trọ điều chỉnh và đã tất toán.');
          } else if (change.kind === 'partial_payment') {
            invoiceRef.current = next;
            setInvoice(next);
            setStatusMessage(
              `Đã nhận thêm ${formatVnd(change.receivedAmount)}. Còn thiếu ${formatVnd(next.soConThieu)}.`,
            );
          } else if (change.kind === 'amount_changed') {
            invoiceRef.current = next;
            setInvoice(next);
            setStatusMessage(
              `Phiếu báo phí vừa được Chủ trọ cập nhật. Còn thiếu ${formatVnd(next.soConThieu)}.`,
            );
          }
        } catch {
          // Bỏ qua lỗi mạng thoáng qua khi tự kiểm tra thanh toán
        } finally {
          pollingRef.current = false;
        }
      }

      const timer = setInterval(() => {
        void pollTenantInvoice();
      }, 4000);

      return () => {
        active = false;
        clearInterval(timer);
      };
    }, [maPhieu, request, shouldPollTenantPayment]),
  );

  const loadDetail = useCallback(async () => {
    if (!Number.isInteger(maPhieu) || maPhieu <= 0) {
      throw new Error('Mã phiếu báo phí không hợp lệ.');
    }
    return getPhieuDetail(request, maPhieu);
  }, [maPhieu, request]);

  function refreshDetail() {
    const reqId = ++reqIdRef.current;
    setError('');
    setAccessDenied(false);
    setLoading(true);
    void loadDetail()
      .then((res) => {
        if (!mountedRef.current || reqId !== reqIdRef.current) return;
        invoiceRef.current = res;
        setInvoice(res);
        setError('');
        setAccessDenied(false);
      })
      .catch((err) => {
        if (!mountedRef.current || reqId !== reqIdRef.current) return;
        const denied = isAccessUnavailableError(err);
        setAccessDenied(denied);
        if (denied) {
          invoiceRef.current = null;
          setInvoice(null);
        }
        setError(errorMessage(err));
      })
      .finally(() => {
        if (mountedRef.current && reqId === reqIdRef.current) setLoading(false);
      });
  }

  const handleRefresh = useCallback(() => {
    const reqId = ++reqIdRef.current;
    setError('');
    setAccessDenied(false);
    setRefreshing(true);
    void loadDetail()
      .then((res) => {
        if (!mountedRef.current || reqId !== reqIdRef.current) return;
        invoiceRef.current = res;
        setInvoice(res);
        setError('');
        setAccessDenied(false);
      })
      .catch((err) => {
        if (!mountedRef.current || reqId !== reqIdRef.current) return;
        const denied = isAccessUnavailableError(err);
        setAccessDenied(denied);
        if (denied) {
          invoiceRef.current = null;
          setInvoice(null);
        }
        setError(errorMessage(err));
      })
      .finally(() => {
        if (mountedRef.current && reqId === reqIdRef.current) setRefreshing(false);
      });
  }, [loadDetail]);

  useFocusEffect(
    useCallback(() => {
      let active = true;
      const reqId = ++reqIdRef.current;
      loadDetail()
        .then((res) => {
          if (!active || !mountedRef.current || reqId !== reqIdRef.current) return;
          invoiceRef.current = res;
          setInvoice(res);
          setRemindedPhieuId(null);
          setError('');
          setAccessDenied(false);
        })
        .catch((err) => {
          if (!active || !mountedRef.current || reqId !== reqIdRef.current) return;
          const denied = isAccessUnavailableError(err);
          setAccessDenied(denied);
          if (denied) {
            invoiceRef.current = null;
            setInvoice(null);
          }
          setError(errorMessage(err));
        })
        .finally(() => {
          if (active && mountedRef.current && reqId === reqIdRef.current) setLoading(false);
        });

      return () => {
        active = false;
        reqIdRef.current += 1;
      };
    }, [loadDetail]),
  );

  useLiveRefresh(
    () => {
      const reqId = ++reqIdRef.current;
      return loadDetail()
        .then((next) => {
          if (!mountedRef.current || reqId !== reqIdRef.current) return;
          invoiceRef.current = next;
          setInvoice(next);
          setError('');
          setAccessDenied(false);
        })
        .catch(() => undefined);
    },
    !loading &&
      !refreshing &&
      !acting &&
      !shouldPollTenantPayment &&
      !adjustOpen &&
      !cashOpen &&
      !reportOpen &&
      !historyOpen &&
      !auditOpen &&
      reviewReport === null &&
      previewPhoto === null &&
      confirmAction === null,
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
        : outcome === 'shared'
          ? `Đã mở bảng chia sẻ mã tham chiếu ${invoice.maThamChieu}.`
          : `Mã tham chiếu của phiếu: ${invoice.maThamChieu}`,
    );
  }

  async function handleShareInvoice() {
    if (!invoice) return;
    const titleText = `${formatTenPhongDisplay(invoice.tenPhong)} · ${formatKyThangVi(invoice.kyThang)}`;
    const outcome = await shareTextMessage(formatInvoiceShareText(invoice), titleText);
    setStatusMessage(
      outcome === 'copied'
        ? 'Đã sao chép bảng kê phiếu — có thể dán vào Zalo/Messenger.'
        : outcome === 'shared'
          ? 'Đã mở bảng chia sẻ bảng kê phiếu.'
          : 'Không thể chia sẻ bảng kê phiếu tự động trên thiết bị này.',
    );
  }

  async function handleConfirmedAction() {
    if (!invoice || !confirmAction || actingRef.current || acting) return;
    actingRef.current = true;
    setActing(true);
    setError('');
    try {
      if (confirmAction === 'publish') {
        const updated = await publishPhieu(request, invoice.maPhieu);
        reqIdRef.current += 1;
        invoiceRef.current = updated;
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
        reqIdRef.current += 1;
        setConfirmAction(null);
        if (wasLiquidation) {
          router.dismissTo(`/hop-dong/${contractId}`);
        } else {
          safeBack(router, '/thu-phi?tab=phieu-phi');
        }
        return;
      } else {
        const res = await sendDebtReminder(request, invoice.maPhieu);
        const sentAt = res.thoiDiemGui ?? new Date().toISOString();
        reqIdRef.current += 1;
        setRemindedPhieuId(invoice.maPhieu);
        setInvoice((prev) => {
          const next = prev ? { ...prev, lanNhacNoGanNhat: sentAt } : prev;
          invoiceRef.current = next;
          return next;
        });
        setStatusMessage(`Đã gửi lời nhắc thanh toán tới ${res.soNguoiNhan} thành viên.`);
      }
      setConfirmAction(null);
    } catch (err) {
      setConfirmAction(null);
      setError(errorMessage(err));
    } finally {
      actingRef.current = false;
      setActing(false);
    }
  }

  if (loading && !invoice) {
    return (
      <Screen title="Chi tiết phiếu báo phí" hideTitle>
        <LoadingBox label="Đang tải phiếu báo phí…" />
      </Screen>
    );
  }

  if (accessDenied) {
    return (
      <Screen title="Chi tiết phiếu báo phí" hideTitle>
        <AccessUnavailableView message={error || 'Bạn không có quyền truy cập phiếu báo phí này.'} />
      </Screen>
    );
  }

  if (error && !invoice) {
    return (
      <Screen title="Chi tiết phiếu báo phí" hideTitle>
        <ErrorRetryBox
          message={error}
          onRetry={refreshDetail}
        />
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

  const roomDisplay = formatTenPhongDisplay(invoice.tenPhong);
  const screenTitle = isLiquidation
    ? `Phiếu thanh lý · ${roomDisplay}`
    : `${roomDisplay} · ${formatKyThangVi(invoice.kyThang)}`;

  return (
    <Screen
      title={screenTitle}
      hideTitle
      refreshing={refreshing}
      onRefresh={handleRefresh}
      floatingStatus={statusMessage}
      onDismissStatus={() => setStatusMessage('')}
    >
      <Stack.Screen options={{ title: screenTitle }} />

      <Card>
        <View style={styles.headerRow}>
          <View style={styles.flexOne}>
            <Text style={styles.title}>
              {isLiquidation ? 'Thanh lý hợp đồng' : roomDisplay}
            </Text>
            <Text style={styles.sub}>
              {formatKyThangVi(invoice.kyThang)} · Người đứng tên:{' '}
              {invoice.nguoiDungTen ?? 'Chưa có'}
            </Text>
          </View>
          <StatusBadge meta={getPhieuStatusMeta(invoice)} />
        </View>

        {!isDraft ? (
          <View style={styles.refRow}>
            <KeyValueRow label="Mã tham chiếu VietQR" value={invoice.maThamChieu} selectable />
            <Pressable
              accessibilityRole="button"
              hitSlop={8}
              onPress={handleCopyRef}
              style={styles.copyBtn}
            >
              <Text style={styles.copyLink}>Sao chép mã</Text>
            </Pressable>
          </View>
        ) : null}

        {invoice.ngayPhatHanh ? (
          <KeyValueRow label="Ngày phát hành" value={formatDateVi(invoice.ngayPhatHanh)} />
        ) : null}
        {invoice.hanThanhToan ? (
          <KeyValueRow label="Hạn thanh toán" value={formatDateVi(invoice.hanThanhToan)} />
        ) : null}
        {invoice.ghiChu ? <KeyValueRow label="Ghi chú" value={invoice.ghiChu} /> : null}

        <View style={styles.totalDivider} />
        {isLiquidationRefundInvoice(invoice) ? (
          <View style={styles.balanceRow}>
            <Text style={styles.balanceLabel}>
              {isLandlord ? 'Chủ trọ cần hoàn lại cho khách' : 'Chủ trọ cần hoàn lại cho bạn'}
            </Text>
            <Text style={[styles.balanceValue, styles.balanceRefund]}>
              {formatVnd(getInvoiceRefundAmount(invoice))}
            </Text>
          </View>
        ) : isLiquidationZeroSettlement(invoice) ? (
          <View style={styles.balanceRow}>
            <Text style={styles.balanceLabel}>Tổng quyết toán sau khấu trừ cọc</Text>
            <Text style={[styles.balanceValue, styles.balanceSettled]}>0 đ</Text>
          </View>
        ) : (
          <View style={styles.balanceRow}>
            <Text style={styles.balanceLabel}>Còn thiếu</Text>
            <Text
              style={[
                styles.balanceValue,
                invoice.soConThieu > 0 ? styles.balanceDue : styles.balanceSettled,
              ]}
            >
              {invoice.soConThieu === 0 ? '0 đ · Đã đủ' : formatVnd(invoice.soConThieu)}
            </Text>
          </View>
        )}

        {isIssued && invoice.soConThieu > 0 ? (
          isLandlord ? (
            <Button title="Thu tiền mặt" onPress={() => setCashOpen(true)} />
          ) : (
            <Button
              title={`Thanh toán VietQR (${formatVnd(invoice.soConThieu)})`}
              onPress={() => router.push(`/thu-phi/vietqr/${invoice.maPhieu}`)}
            />
          )
        ) : null}
      </Card>

      {isLiquidationRefundInvoice(invoice) || isLiquidationZeroSettlement(invoice) ? (
        (() => {
          const refundAmount = getInvoiceRefundAmount(invoice);
          return (
            <InfoBanner
              message={
                isDraft
                  ? refundAmount > 0
                    ? isLandlord
                      ? `Dự kiến hoàn lại cho Khách thuê ${formatVnd(refundAmount)} sau khi phát hành phiếu thanh lý.`
                      : `Dự kiến Chủ trọ hoàn lại cho bạn ${formatVnd(refundAmount)} sau khi phát hành phiếu thanh lý.`
                    : 'Dự kiến tất toán 0 đ sau khi khấu trừ tiền cọc.'
                  : refundAmount > 0
                    ? isLandlord
                      ? `Phiếu thanh lý đã chốt. Chủ trọ cần hoàn lại cho Khách thuê ${formatVnd(refundAmount)} ngoài ứng dụng (khách không cần đóng thêm; khoản này không ghi vào Thu chi).`
                      : `Phiếu thanh lý đã chốt. Chủ trọ cần hoàn lại cho bạn ${formatVnd(refundAmount)} ngoài ứng dụng (bạn không cần đóng thêm).`
                    : 'Phiếu thanh lý đã tất toán (tổng công nợ sau khấu trừ cọc bằng 0 đ).'
              }
            />
          );
        })()
      ) : null}

      {invoice.thieuChiSo ? (
        <View style={styles.stack}>
          <InfoBanner
            tone="warning"
            message={`Chưa có chỉ số chốt cho: ${invoice.khoanThieuChiSo.join(', ')}. Hãy vào Chốt chỉ số trước khi phát hành phiếu.`}
          />
          {isLandlord && isDraft ? (
            <Button
              title={`Chốt chỉ số cho phiếu này (${formatKyThangVi(shiftKyThang(invoice.kyThang, -1))})`}
              secondary
              onPress={() =>
                router.push(
                  `/thu-phi/chi-so/${invoice.maPhong}?kyThang=${shiftKyThang(invoice.kyThang, -1)}`,
                )
              }
            />
          ) : null}
        </View>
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
      {invoice.soTienDu > 0 && !isLiquidationRefundInvoice(invoice) ? (
        <InfoBanner
          message={
            isLandlord
              ? `Khách đã thanh toán dư ${formatVnd(invoice.soTienDu)} (Dư – cần hoàn cho khách ngoài ứng dụng).`
              : `Bạn đã thanh toán dư ${formatVnd(invoice.soTienDu)} (Chủ trọ cần hoàn lại ngoài ứng dụng).`
          }
        />
      ) : null}
      {invoice.daDieuChinh ? (
        <InfoBanner message="Phiếu này đã được điều chỉnh sau phát hành (xem chi tiết trong Nhật ký chỉnh sửa)." />
      ) : null}

      {!isLiquidation && (invoice.dichVuCongToKySau?.length ?? 0) > 0 ? (
        <InfoBanner
          message={`Phiếu tháng đầu hợp đồng chỉ thu trước tiền phòng và các khoản cố định/theo suất. ${invoice.dichVuCongToKySau!.join(', ')} (tính theo công tơ) sẽ chốt cuối ${formatKyThangVi(invoice.kyThang).toLowerCase()} và tính vào phiếu ${formatKyThangVi(shiftKyThang(invoice.kyThang, 1)).toLowerCase()} (hoặc khi thanh lý).`}
        />
      ) : null}

      <SectionHeader title="Chi tiết các khoản" />
      <Card>
        {invoice.chiTietPhieu.map((ct, idx) => (
          <View
            key={ct.maChiTiet}
            style={[styles.lineItem, idx > 0 && styles.lineItemDivider]}
          >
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
                {ct.chiSoMoi === null
                  ? `Chỉ số trước: ${ct.chiSoCu} · Kỳ này chưa chốt`
                  : `Chỉ số: ${ct.chiSoCu} → ${ct.chiSoMoi} (${ct.soLuong} ${formatUnitDisplay(ct.donViTinh ?? '')} × ${formatVnd(ct.donGia)})`}
              </Text>
            ) : ct.soLuong !== 1 || ct.donGia !== ct.soTien ? (
              <Text style={styles.lineMeta}>
                {ct.soLuong} {ct.donViTinh ? `${formatUnitDisplay(ct.donViTinh)} ` : ''}×{' '}
                {formatVnd(ct.donGia)}
              </Text>
            ) : null}

            {ct.lyDoDieuChinh ? (
              <Text style={styles.reasonText}>Lý do: {ct.lyDoDieuChinh}</Text>
            ) : null}

            {ct.hinhAnhCongTo.length > 0 ? (
              <View style={styles.photoRow}>
                {ct.hinhAnhCongTo.map((uri, photoIdx) => (
                  <Pressable
                    key={`${uri}-${photoIdx}`}
                    accessibilityRole="button"
                    accessibilityLabel={`Xem ảnh công tơ ${photoIdx + 1}`}
                    onPress={() => setPreviewPhoto({ uris: ct.hinhAnhCongTo, index: photoIdx })}
                  >
                    <Image
                      source={{ uri: resolveUploadUrl(uri) }}
                      contentFit="cover"
                      style={styles.thumbSmall}
                      accessibilityLabel={`Ảnh công tơ ${photoIdx + 1}`}
                    />
                  </Pressable>
                ))}
                <Pressable
                  accessibilityRole="button"
                  onPress={() => setPreviewPhoto({ uris: ct.hinhAnhCongTo, index: 0 })}
                >
                  <Text style={styles.copyLink}>
                    Xem ảnh công tơ ({ct.hinhAnhCongTo.length})
                  </Text>
                </Pressable>
              </View>
            ) : null}
          </View>
        ))}
      </Card>

      <Card>
        {isLiquidationRefundInvoice(invoice) ? (
          <>
            <View style={styles.balanceRow}>
              <Text style={styles.balanceLabel}>
                {isLandlord ? 'Chủ trọ cần hoàn lại cho khách' : 'Chủ trọ cần hoàn lại cho bạn'}
              </Text>
              <Text style={[styles.balanceValue, styles.balanceRefund]}>
                {formatVnd(getInvoiceRefundAmount(invoice))}
              </Text>
            </View>
            <KeyValueRow
              label={isLandlord ? 'Khách cần đóng thêm' : 'Bạn cần đóng thêm'}
              value="0 đ"
            />
          </>
        ) : isLiquidationZeroSettlement(invoice) ? (
          <>
            <KeyValueRow label="Tổng quyết toán sau khấu trừ cọc" value="0 đ (Đã tất toán)" />
            <KeyValueRow
              label={isLandlord ? 'Khách cần đóng thêm' : 'Bạn cần đóng thêm'}
              value="0 đ"
            />
          </>
        ) : (
          <>
            <KeyValueRow label="Tổng cộng phiếu" value={formatVnd(invoice.tongTien)} />
            <KeyValueRow label="Đã xác nhận thanh toán" value={formatVnd(invoice.soDaTra)} />
            <View style={styles.totalDivider} />
            <View style={styles.balanceRow}>
              <Text style={styles.balanceLabel}>Còn thiếu</Text>
              <Text
                style={[
                  styles.balanceValue,
                  invoice.soConThieu > 0 ? styles.balanceDue : styles.balanceSettled,
                ]}
              >
                {invoice.soConThieu === 0 ? '0 đ · Đã đủ' : formatVnd(invoice.soConThieu)}
              </Text>
            </View>
            {invoice.soTienDu > 0 ? (
              <KeyValueRow label="Tiền dư cần hoàn" value={formatVnd(invoice.soTienDu)} />
            ) : null}
          </>
        )}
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

      <FormError message={error} />

      <View style={styles.stack}>
        {isLandlord && isDraft ? (
          <>
            <Button
              title={acting ? 'Đang phát hành…' : 'Phát hành phiếu'}
              disabled={acting || invoice.thieuChiSo}
              onPress={() => setConfirmAction('publish')}
            />
            <Button
              title="Điều chỉnh khoản / miễn phí"
              variant="soft"
              disabled={acting}
              onPress={() => {
                setAdjustPreset(null);
                setAdjustOpen(true);
              }}
            />
            {isLiquidation &&
            Math.abs(
              invoice.chiTietPhieu.find((ct) => ct.loaiKhoan === LoaiKhoan.KHAU_TRU_COC)?.soTien ??
                0,
            ) > 0 &&
            !invoice.chiTietPhieu.some(
              (ct) =>
                ct.loaiKhoan === LoaiKhoan.DIEU_CHINH &&
                ct.noiDung.toLowerCase().includes('phạt mất cọc'),
            ) ? (
              <Button
                title="Phạt mất cọc"
                secondary
                disabled={acting}
                onPress={() => {
                  setAdjustPreset('FORFEIT_DEPOSIT');
                  setAdjustOpen(true);
                }}
              />
            ) : null}
            <Button
              title="Xóa phiếu nháp"
              variant="danger"
              disabled={acting}
              onPress={() => setConfirmAction('delete')}
            />
          </>
        ) : null}

        {isLandlord && isIssued ? (
          <>
            {invoice.soConThieu > 0 ? (
              <Button
                title="Xem / Chia sẻ mã VietQR"
                variant="soft"
                onPress={() => router.push(`/thu-phi/vietqr/${invoice.maPhieu}`)}
              />
            ) : null}
            {invoice.coTheSuaDaPhatHanh ? (
              <Button
                title="Chỉnh sửa phiếu đã phát hành"
                secondary
                onPress={() => {
                  setAdjustPreset(null);
                  setAdjustOpen(true);
                }}
              />
            ) : null}
            {invoice.soConThieu > 0 ? (
              (() => {
                const justReminded = remindedPhieuId === invoice.maPhieu;
                return (
                  <View style={styles.stack}>
                    <View style={styles.secondaryActionRow}>
                      <View style={styles.secondaryActionCol}>
                        <Button
                          title={
                            justReminded
                              ? 'Đã gửi lời nhắc'
                              : invoice.lanNhacNoGanNhat
                                ? 'Nhắc lại thanh toán'
                                : 'Nhắc thanh toán'
                          }
                          secondary
                          disabled={acting || justReminded || !invoice.coTaiKhoanNhanNhacNo}
                          onPress={() => setConfirmAction('remind')}
                        />
                      </View>
                      <View style={styles.secondaryActionCol}>
                        <Button
                          title="Chia sẻ bảng kê phiếu"
                          variant="soft"
                          disabled={acting}
                          onPress={() => void handleShareInvoice()}
                        />
                      </View>
                    </View>
                    {invoice.lanNhacNoGanNhat ? (
                      <Text style={styles.lineMeta}>
                        {justReminded
                          ? `Đã gửi lời nhắc lúc ${formatDateTimeVi(invoice.lanNhacNoGanNhat)}.`
                          : `Đã gửi lời nhắc gần nhất: ${formatDateTimeVi(invoice.lanNhacNoGanNhat)}.`}
                      </Text>
                    ) : !invoice.coTaiKhoanNhanNhacNo ? (
                      <Text style={styles.lineMeta}>
                        Phòng chưa có tài khoản khách thuê để nhận thông báo nhắc nợ.
                      </Text>
                    ) : null}
                  </View>
                );
              })()
            ) : (
              <Button
                title="Chia sẻ bảng kê phiếu"
                variant="soft"
                disabled={acting}
                onPress={() => void handleShareInvoice()}
              />
            )}
          </>
        ) : null}

        {!isLandlord && isIssued && invoice.soConThieu > 0 ? (
          <Button
            title="Tôi đã chuyển khoản"
            secondary
            onPress={() => setReportOpen(true)}
          />
        ) : null}

        {!(isLandlord && isIssued) ? (
          <Button
            title="Chia sẻ bảng kê phiếu"
            variant="soft"
            disabled={acting}
            onPress={() => void handleShareInvoice()}
          />
        ) : null}

        {(() => {
          const secondaryRows: {
            key: string;
            label: string;
            icon: { ios: 'clock' | 'doc.text' | 'list.bullet'; android: 'history' | 'description' | 'fact_check' };
            onPress: () => void;
          }[] = [];
          if (isIssued || invoice.trangThai === TrangThaiPhieuBaoPhi.DA_CHUYEN_THANH_LY) {
            secondaryRows.push({
              key: 'history',
              label: `Lịch sử thanh toán (${invoice.thanhToan.length})`,
              icon: { ios: 'clock', android: 'history' },
              onPress: () => setHistoryOpen(true),
            });
          }
          if (isLiquidation) {
            secondaryRows.push({
              key: 'contract',
              label: 'Xem chi tiết hợp đồng',
              icon: { ios: 'doc.text', android: 'description' },
              onPress: () => router.push(`/hop-dong/${invoice.maHopDong}`),
            });
          }
          if (invoice.nhatKyThayDoi.length > 0) {
            secondaryRows.push({
              key: 'audit',
              label: `Nhật ký chỉnh sửa (${invoice.nhatKyThayDoi.length})`,
              icon: { ios: 'list.bullet', android: 'fact_check' },
              onPress: () => setAuditOpen(true),
            });
          }
          if (secondaryRows.length === 0) return null;
          return (
            <SettingGroup>
              {secondaryRows.map((row, idx) => (
                <SettingRow
                  key={row.key}
                  grouped
                  isLast={idx === secondaryRows.length - 1}
                  icon={row.icon}
                  label={row.label}
                  onPress={row.onPress}
                />
              ))}
            </SettingGroup>
          );
        })()}
      </View>

      <InvoiceAdjustModal
        visible={adjustOpen}
        invoice={invoice}
        initialPreset={adjustPreset}
        onClose={() => {
          setAdjustOpen(false);
          setAdjustPreset(null);
        }}
        onSaved={(updated) => {
          reqIdRef.current += 1;
          invoiceRef.current = updated;
          setAdjustOpen(false);
          setAdjustPreset(null);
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
          uris={previewPhoto.uris}
          initialIndex={previewPhoto.index}
          onClose={() => setPreviewPhoto(null)}
        />
      ) : null}

      <ConfirmDialog
        visible={confirmAction !== null}
        destructive={confirmAction === 'delete'}
        message={
          confirmAction === 'publish'
            ? isLiquidation
              ? invoice.tongTien < 0
                ? `Kết quả quyết toán: Chủ trọ cần hoàn lại cho khách ${formatVnd(Math.abs(invoice.tongTien))}\n\nKhi phát hành, phiếu thanh lý ${roomDisplay} sẽ tất toán ngay (không thể sửa sau phát hành), hợp đồng chuyển sang Đã thanh lý và phòng về Trống. Khoản hoàn cọc trao ngoài ứng dụng.`
                : invoice.tongTien === 0
                  ? `Kết quả quyết toán: 0 đ (đã khấu trừ vừa đủ tiền cọc, không bên nào cần thanh toán thêm).\n\nKhi phát hành, phiếu thanh lý ${roomDisplay} sẽ tất toán ngay (không thể sửa sau phát hành), hợp đồng chuyển sang Đã thanh lý và phòng về Trống.`
                  : `Kết quả quyết toán: Khách cần đóng thêm ${formatVnd(invoice.tongTien)} sau khi khấu trừ cọc.\n\nKhi phát hành, hợp đồng ${roomDisplay} chuyển sang Đã thanh lý, phòng về Trống và các phiếu cũ chưa thanh toán đủ sẽ gộp sang thanh lý.`
              : `Phát hành phiếu báo phí ${roomDisplay} tổng ${formatVnd(invoice.tongTien)}? Hệ thống sẽ thông báo tới Khách thuê.`
            : confirmAction === 'delete'
              ? isLiquidation
                ? `Xóa phiếu thanh lý nháp của ${roomDisplay}? Phiếu nháp, chỉ số cuối kỳ và thông tin bàn giao trả phòng sẽ bị xóa hẳn (vẫn giữ ngày chấm dứt hợp đồng).`
                : `Xóa phiếu nháp ${formatKyThangVi(invoice.kyThang)} của ${roomDisplay}? Hệ thống sẽ bỏ qua kỳ này khi lập tự động, nhưng bạn vẫn có thể lập lại thủ công.`
              : `Gửi thông báo nhắc thanh toán ${formatVnd(invoice.soConThieu)} cho ${roomDisplay}?`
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
        busy={acting}
        onCancel={() => {
          if (!acting) setConfirmAction(null);
        }}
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
  copyBtn: { minHeight: 44, justifyContent: 'center', alignSelf: 'flex-start' },
  copyLink: { fontSize: 14, fontWeight: '700', color: color.primary },
  lineItem: { gap: 4 },
  lineItemDivider: {
    borderTopWidth: 1,
    borderTopColor: color.divider,
    paddingTop: space.md,
  },
  secondaryActionRow: { flexDirection: 'row', gap: space.small },
  secondaryActionCol: { flex: 1 },
  totalDivider: { height: 1, backgroundColor: color.divider, marginVertical: 2 },
  balanceRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    gap: 10,
    paddingVertical: 2,
  },
  balanceLabel: { fontSize: 15, fontWeight: '700', color: color.text, flex: 1 },
  balanceValue: { fontSize: 18, fontWeight: '700', fontVariant: ['tabular-nums'] },
  balanceDue: { color: color.error },
  balanceSettled: { color: color.success },
  balanceRefund: { color: color.primary },
  lineTop: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
    gap: 10,
  },
  lineTitle: { fontSize: 15, fontWeight: '700', color: color.text, flex: 1 },
  lineAmount: { fontSize: 16, fontWeight: '700', color: color.text },
  negativeAmount: { color: color.successStrong },
  mutedAmount: { color: color.muted },
  lineMeta: { fontSize: 13, color: color.muted },
  reasonText: { fontSize: 13, fontWeight: '600', color: color.primary },
  photoRow: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: 10, marginTop: 6 },
  thumbSmall: { width: 44, height: 44, borderRadius: 6, backgroundColor: color.disabled },
});
