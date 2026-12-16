// SCR-56
import { TrangThaiPhieuBaoPhi, VaiTro } from '@lvtn/shared';
import { Image } from 'expo-image';
import { useFocusEffect, useLocalSearchParams, useRouter } from 'expo-router';
import { SymbolView } from 'expo-symbols';
import { useCallback, useEffect, useRef, useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import {
  AccessUnavailableView,
  isAccessUnavailableError,
} from '@/components/access-unavailable-view';
import { Body, Button, FormError, FormStatus, Screen, theme } from '@/components/auth-ui';
import {
  Card,
  ErrorRetryBox,
  InfoBanner,
  KeyValueRow,
  LoadingBox,
  SectionHeader,
  copyText,
} from '@/components/property-ui';
import { ReportTransferModal } from '@/components/report-transfer-modal';
import { ApiError, errorMessage, isApiError } from '@/lib/api';
import { useAuth } from '@/lib/auth';
import {
  classifyInvoicePollChange,
  formatVnd,
  getPhieuDetail,
  getPhieuVietQr,
  type VietQrDto,
} from '@/lib/billing-api';
import { saveOrOpenQrImage, shareTextMessage } from '@/lib/contact-actions';
import { safeBack } from '@/lib/navigation';

export default function VietQrPaymentScreen() {
  const router = useRouter();
  const params = useLocalSearchParams<{ maPhieu: string }>();
  const maPhieu = Number(params.maPhieu);
  const { request, session } = useAuth();
  const isLandlord = session?.vaiTro === VaiTro.CHU_TRO;

  const [qr, setQr] = useState<VietQrDto | null>(null);
  const [loading, setLoading] = useState(true);
  const [loadErrorObj, setLoadErrorObj] = useState<unknown>(null);
  const [copyFeedback, setCopyFeedback] = useState('');
  const [partialNotice, setPartialNotice] = useState('');
  const [paidResult, setPaidResult] = useState<{
    maThamChieu: string;
    tongTien: number;
    soDaTra: number;
    soTienDu: number;
    adjustedOnly?: boolean;
  } | null>(null);
  const [reportOpen, setReportOpen] = useState(false);

  const qrRef = useRef<VietQrDto | null>(null);
  const pollingRef = useRef(false);

  useEffect(() => {
    qrRef.current = qr;
  }, [qr]);

  const invalidId = !Number.isInteger(maPhieu) || maPhieu <= 0;

  const fetchQr = useCallback(async () => {
    return getPhieuVietQr(request, maPhieu);
  }, [maPhieu, request]);

  const handleLoadError = useCallback((err: unknown) => {
    setLoadErrorObj(err);
    const shouldClear =
      isAccessUnavailableError(err) ||
      (isApiError(err) &&
        (err.code === 'CHUA_CO_TAI_KHOAN_NGAN_HANG' || err.status === 409));
    if (shouldClear) {
      setQr(null);
    }
  }, []);

  const reload = useCallback(() => {
    if (invalidId) return;
    setLoading(true);
    setLoadErrorObj(null);
    void fetchQr()
      .then((res) => {
        setQr(res);
      })
      .catch(handleLoadError)
      .finally(() => {
        setLoading(false);
      });
  }, [fetchQr, handleLoadError, invalidId]);

  const hasLoadedQr = qr !== null;
  const isAlreadyPaid = paidResult !== null;

  useFocusEffect(
    useCallback(() => {
      if (invalidId || isAlreadyPaid) return;
      let active = true;
      void fetchQr()
        .then((res) => {
          if (!active) return;
          setQr(res);
          setLoadErrorObj(null);
        })
        .catch((err) => {
          if (active) handleLoadError(err);
        })
        .finally(() => {
          if (active) setLoading(false);
        });
      return () => {
        active = false;
      };
    }, [fetchQr, handleLoadError, invalidId, isAlreadyPaid]),
  );

  useFocusEffect(
    useCallback(() => {
      if (invalidId || !hasLoadedQr || isAlreadyPaid || reportOpen) return;
      let active = true;

      async function pollPaymentStatus() {
        const currentQr = qrRef.current;
        if (pollingRef.current || !currentQr) return;
        pollingRef.current = true;
        try {
          const detail = await getPhieuDetail(request, maPhieu);
          if (!active || !qrRef.current) return;

          if (detail.trangThai !== TrangThaiPhieuBaoPhi.DA_PHAT_HANH) {
            setReportOpen(false);
            setPartialNotice('');
            const isTransferred = detail.trangThai === TrangThaiPhieuBaoPhi.DA_CHUYEN_THANH_LY;
            handleLoadError(
              new ApiError(
                409,
                isTransferred ? 'PHIEU_DA_CHUYEN_THANH_LY' : 'PHIEU_KHONG_THE_THANH_TOAN',
                isTransferred
                  ? 'Phiếu này đã được chuyển vào phiếu thanh lý, vui lòng thanh toán tại phiếu thanh lý.'
                  : 'Phiếu này không còn ở trạng thái chờ thanh toán.',
              ),
            );
            return;
          }

          const change = classifyInvoicePollChange(qrRef.current, detail);
          if (change.kind === 'paid_full' || change.kind === 'adjusted_settled') {
            setPaidResult({
              maThamChieu: detail.maThamChieu,
              tongTien: detail.tongTien,
              soDaTra: detail.soDaTra,
              soTienDu: detail.soTienDu,
              adjustedOnly: change.kind === 'adjusted_settled',
            });
            setReportOpen(false);
            setPartialNotice('');
            return;
          }

          if (change.kind === 'partial_payment' || change.kind === 'amount_changed') {
            const freshQr = await getPhieuVietQr(request, maPhieu);
            if (!active) return;
            qrRef.current = freshQr;
            setQr(freshQr);
            setPartialNotice(
              change.kind === 'partial_payment'
                ? `Đã nhận ${formatVnd(change.receivedAmount)}! Mã QR và số tiền đã cập nhật theo số còn thiếu mới (${formatVnd(freshQr.soConThieu)}).`
                : `Phiếu vừa được Chủ trọ điều chỉnh. Mã QR và số tiền đã cập nhật theo số còn thiếu mới (${formatVnd(freshQr.soConThieu)}).`,
            );
          }
        } catch {
          // Bỏ qua lỗi mạng thoáng qua khi tự kiểm tra trạng thái thanh toán
        } finally {
          pollingRef.current = false;
        }
      }

      const timer = setInterval(() => {
        void pollPaymentStatus();
      }, 4000);

      return () => {
        active = false;
        clearInterval(timer);
      };
    }, [handleLoadError, hasLoadedQr, invalidId, isAlreadyPaid, maPhieu, reportOpen, request]),
  );

  async function handleCopy(label: string, value: string) {
    const mode = await copyText(value);
    setCopyFeedback(
      mode === 'copied'
        ? `Đã sao chép ${label.toLowerCase()}.`
        : mode === 'shared'
          ? `Đã mở bảng chia sẻ ${label.toLowerCase()}.`
          : `Vui lòng tự sao chép ${label.toLowerCase()}: ${value}`,
    );
  }

  async function handleSaveQr() {
    if (!qr) return;
    const outcome = await saveOrOpenQrImage(qr.qrUrl, qr.maThamChieu);
    setCopyFeedback(
      outcome === 'saved'
        ? `Đã tải ảnh VietQR (${qr.maThamChieu}).`
        : outcome === 'opened'
          ? 'Đã mở ảnh VietQR để bạn lưu về máy.'
          : 'Không thể tải hoặc mở ảnh mã QR trên thiết bị này.',
    );
  }

  async function handleShareQr() {
    if (!qr) return;
    const bankLabel = qr.nganHang ? `${qr.nganHang.shortName} (${qr.nganHang.code})` : qr.maNganHang;
    const shareMsg = [
      `Thanh toán VietQR · ${formatVnd(qr.soConThieu)}`,
      `Ngân hàng: ${bankLabel}`,
      `Số tài khoản: ${qr.soTaiKhoan}`,
      `Chủ tài khoản: ${qr.tenChuTaiKhoan}`,
      `Nội dung CK: ${qr.maThamChieu}`,
      `Ảnh QR: ${qr.qrUrl}`,
    ].join('\n');
    const mode = await shareTextMessage(shareMsg, `Thanh toán VietQR ${qr.maThamChieu}`);
    setCopyFeedback(
      mode === 'copied'
        ? 'Đã sao chép thông tin & liên kết mã QR.'
        : mode === 'shared'
          ? 'Đã mở bảng chia sẻ thông tin mã QR.'
          : 'Không thể chia sẻ thông tin mã QR tự động.',
    );
  }

  if (invalidId) {
    return (
      <Screen title="Thanh toán VietQR" hideTitle>
        <AccessUnavailableView message="Mã phiếu báo phí không hợp lệ." />
      </Screen>
    );
  }

  if (paidResult) {
    return (
      <Screen title="Thanh toán VietQR" hideTitle>
        <Card>
          <View style={styles.successWrap}>
            <SymbolView
              name={{
                ios: 'checkmark.circle.fill',
                android: 'check_circle',
                web: 'check_circle',
              }}
              size={48}
              tintColor={color.success}
            />
            <Text style={styles.successTitle}>
              {paidResult.adjustedOnly
                ? 'Phiếu đã được điều chỉnh tất toán'
                : 'Đã thanh toán thành công!'}
            </Text>
            <Text style={styles.successBody}>
              {paidResult.adjustedOnly
                ? `Phiếu ${paidResult.maThamChieu} đã được Chủ trọ điều chỉnh giảm nên không còn số tiền cần chuyển.`
                : `Phiếu ${paidResult.maThamChieu} đã được xác nhận thanh toán đủ (${formatVnd(paidResult.soDaTra)}).`}
            </Text>
            {paidResult.soTienDu > 0 ? (
              <InfoBanner
                message={
                  isLandlord
                    ? `Khách thuê đã chuyển dư ${formatVnd(paidResult.soTienDu)} — vui lòng hoàn lại phần dư ngoài ứng dụng.`
                    : `Bạn đã chuyển dư ${formatVnd(paidResult.soTienDu)} — Chủ trọ sẽ hoàn lại phần dư ngoài ứng dụng.`
                }
              />
            ) : null}
          </View>
        </Card>
        <Button
          title="Xem chi tiết phiếu"
          onPress={() => safeBack(router, `/thu-phi/phieu/${maPhieu}`)}
        />
      </Screen>
    );
  }

  if (loading && !qr) {
    return (
      <Screen title="Thanh toán VietQR" hideTitle>
        <LoadingBox label="Đang tải mã thanh toán VietQR…" />
      </Screen>
    );
  }

  if (loadErrorObj && !qr) {
    if (isAccessUnavailableError(loadErrorObj)) {
      return (
        <Screen title="Thanh toán VietQR" hideTitle>
          <AccessUnavailableView message={errorMessage(loadErrorObj)} />
        </Screen>
      );
    }

    const isMissingBankAccount =
      isApiError(loadErrorObj) && loadErrorObj.code === 'CHUA_CO_TAI_KHOAN_NGAN_HANG';
    const isBusinessBlocked =
      isMissingBankAccount || (isApiError(loadErrorObj) && loadErrorObj.status === 409);

    return (
      <Screen title="Thanh toán VietQR" hideTitle>
        {isBusinessBlocked ? (
          <View style={styles.stack}>
            <InfoBanner tone="warning" message={errorMessage(loadErrorObj)} />
            {isLandlord && isMissingBankAccount ? (
              <Button
                title="Thiết lập tài khoản nhận tiền"
                onPress={() => router.push('/tai-khoan-ngan-hang')}
              />
            ) : null}
            <Button
              title="Quay lại phiếu báo phí"
              secondary={isLandlord && isMissingBankAccount}
              onPress={() => safeBack(router, `/thu-phi/phieu/${maPhieu}`)}
            />
          </View>
        ) : (
          <ErrorRetryBox message={errorMessage(loadErrorObj)} onRetry={reload} />
        )}
      </Screen>
    );
  }

  if (!qr) return null;

  const bankName = qr.nganHang
    ? `${qr.nganHang.shortName} (${qr.nganHang.code})`
    : qr.maNganHang;

  return (
    <Screen
      title="Thanh toán VietQR"
      hideTitle
      floatingStatus={copyFeedback}
      onDismissStatus={() => setCopyFeedback('')}
    >
      <Card>
        <View style={styles.qrCardHeader}>
          <SymbolView
            name={{ ios: 'qrcode', android: 'qr_code_2', web: 'qr_code_2' }}
            size={18}
            tintColor={color.primary}
          />
          <Text style={styles.qrHeaderLabel}>Quét mã bằng ứng dụng ngân hàng</Text>
        </View>
        <View style={styles.qrFrame}>
          <Image
            source={{ uri: qr.qrUrl }}
            contentFit="contain"
            style={styles.qrImage}
            accessibilityLabel="Mã QR chuyển khoản VietQR"
          />
        </View>
        <View style={styles.amountWrap}>
          <Text style={styles.amountCaption}>Số tiền cần chuyển</Text>
          <Text style={styles.amountHighlight}>{formatVnd(qr.soConThieu)}</Text>
        </View>
        <Text style={styles.autoPollHint}>
          {isLandlord
            ? 'Nếu đã kết nối biến động số dư, phiếu sẽ tự cập nhật khi tiền về tài khoản.'
            : 'Nếu Chủ trọ đã kết nối đối soát tự động, phiếu sẽ cập nhật sau khi chuyển khoản; nếu chưa, hãy bấm "Tôi đã chuyển khoản" bên dưới.'}
        </Text>
        <Body>
          {isLandlord
            ? `Mã QR đã điền sẵn số tài khoản, số tiền và mã tham chiếu ${qr.maThamChieu} để gửi Khách thuê quét chuyển khoản.`
            : `Hệ thống điền sẵn số tài khoản, số tiền và mã tham chiếu ${qr.maThamChieu} để bạn kiểm tra lại trước khi chuyển.`}
        </Body>
        <View style={styles.qrActionsRow}>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Lưu ảnh mã QR"
            onPress={() => void handleSaveQr()}
            style={({ pressed }) => [styles.qrActionBtn, pressed && styles.copyPillPressed]}
          >
            <SymbolView
              name={{ ios: 'arrow.down.circle', android: 'download', web: 'download' }}
              size={16}
              tintColor={color.primary}
            />
            <Text style={styles.qrActionText}>Lưu ảnh QR</Text>
          </Pressable>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Chia sẻ mã QR"
            onPress={() => void handleShareQr()}
            style={({ pressed }) => [styles.qrActionBtn, pressed && styles.copyPillPressed]}
          >
            <SymbolView
              name={{ ios: 'square.and.arrow.up', android: 'share', web: 'share' }}
              size={16}
              tintColor={color.primary}
            />
            <Text style={styles.qrActionText}>Chia sẻ mã QR</Text>
          </Pressable>
        </View>
      </Card>

      <FormError message={loadErrorObj ? errorMessage(loadErrorObj) : ''} />
      <FormStatus message={partialNotice} />

      <Card>
        <SectionHeader title="Thông tin chuyển khoản" />
        <KeyValueRow label="Ngân hàng" value={bankName} />
        <KeyValueRow label="Chủ tài khoản" value={qr.tenChuTaiKhoan} />

        <View style={styles.divider} />

        <View style={styles.copyRow}>
          <View style={styles.copyMeta}>
            <Text style={styles.copyLabel}>Số tài khoản</Text>
            <Text selectable style={styles.copyValue}>
              {qr.soTaiKhoan}
            </Text>
          </View>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Sao chép số tài khoản"
            hitSlop={8}
            onPress={() => void handleCopy('Số tài khoản', qr.soTaiKhoan)}
            style={({ pressed }) => [styles.copyPill, pressed && styles.copyPillPressed]}
          >
            <SymbolView
              name={{ ios: 'doc.on.doc', android: 'content_copy', web: 'content_copy' }}
              size={14}
              tintColor={color.primary}
            />
            <Text style={styles.copyPillText}>Sao chép</Text>
          </Pressable>
        </View>

        <View style={styles.copyRow}>
          <View style={styles.copyMeta}>
            <Text style={styles.copyLabel}>Số tiền còn thiếu</Text>
            <Text style={styles.copyValue}>{formatVnd(qr.soConThieu)}</Text>
          </View>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Sao chép số tiền"
            hitSlop={8}
            onPress={() => void handleCopy('Số tiền', String(qr.soConThieu))}
            style={({ pressed }) => [styles.copyPill, pressed && styles.copyPillPressed]}
          >
            <SymbolView
              name={{ ios: 'doc.on.doc', android: 'content_copy', web: 'content_copy' }}
              size={14}
              tintColor={color.primary}
            />
            <Text style={styles.copyPillText}>Sao chép</Text>
          </Pressable>
        </View>

        <View style={styles.copyRow}>
          <View style={styles.copyMeta}>
            <Text style={styles.copyLabel}>Nội dung chuyển khoản</Text>
            <Text selectable style={styles.copyValueHighlight}>
              {qr.maThamChieu}
            </Text>
          </View>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Sao chép nội dung chuyển khoản"
            hitSlop={8}
            onPress={() => void handleCopy('Nội dung chuyển khoản', qr.maThamChieu)}
            style={({ pressed }) => [styles.copyPill, pressed && styles.copyPillPressed]}
          >
            <SymbolView
              name={{ ios: 'doc.on.doc', android: 'content_copy', web: 'content_copy' }}
              size={14}
              tintColor={color.primary}
            />
            <Text style={styles.copyPillText}>Sao chép</Text>
          </Pressable>
        </View>
      </Card>

      <InfoBanner
        message={
          isLandlord
            ? 'Lưu hoặc chia sẻ mã VietQR này cho Khách thuê quét chuyển khoản đúng số tiền và mã tham chiếu. Xem mã không làm giảm công nợ cho đến khi khoản chuyển được xác nhận.'
            : 'Bạn có thể chuyển một phần, toàn bộ hoặc nhiều lần bằng cùng mã tham chiếu này. Xem mã không làm giảm công nợ cho đến khi khoản chuyển được xác nhận.'
        }
      />

      <View style={styles.stack}>
        {!isLandlord ? (
          <Button title="Tôi đã chuyển khoản" onPress={() => setReportOpen(true)} />
        ) : null}
        <Button
          title="Quay lại chi tiết phiếu"
          secondary
          onPress={() => safeBack(router, `/thu-phi/phieu/${maPhieu}`)}
        />
      </View>

      <ReportTransferModal
        visible={reportOpen}
        maPhieu={qr.maPhieu}
        subtitle={`Mã tham chiếu ${qr.maThamChieu}`}
        soConThieu={qr.soConThieu}
        onClose={() => setReportOpen(false)}
        onSaved={() => {
          setReportOpen(false);
          safeBack(router, `/thu-phi/phieu/${maPhieu}`);
        }}
      />
    </Screen>
  );
}

const { color, space, radius } = theme;
const styles = StyleSheet.create({
  qrCardHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
  },
  qrHeaderLabel: {
    fontSize: 14,
    fontWeight: '600',
    color: color.primary,
  },
  qrFrame: {
    alignSelf: 'center',
    width: 248,
    height: 248,
    borderRadius: radius.lg,
    backgroundColor: color.surface,
    borderWidth: 1,
    borderColor: color.border,
    padding: 10,
    alignItems: 'center',
    justifyContent: 'center',
  },
  qrImage: { width: '100%', height: '100%' },
  amountWrap: {
    alignItems: 'center',
    gap: 2,
  },
  amountCaption: {
    fontSize: 13,
    color: color.subtle,
    fontWeight: '500',
  },
  amountHighlight: {
    fontSize: 26,
    fontWeight: '700',
    color: color.primary,
    textAlign: 'center',
    fontVariant: ['tabular-nums'],
  },
  divider: {
    height: 1,
    backgroundColor: color.divider,
  },
  copyRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: space.md,
  },
  copyMeta: {
    flex: 1,
    gap: 2,
  },
  copyLabel: {
    fontSize: 13,
    color: color.subtle,
    fontWeight: '500',
  },
  copyValue: {
    fontSize: 16,
    fontWeight: '700',
    color: color.text,
    fontVariant: ['tabular-nums'],
  },
  copyValueHighlight: {
    fontSize: 16,
    fontWeight: '700',
    color: color.primary,
    fontVariant: ['tabular-nums'],
  },
  copyPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    minHeight: 44,
    paddingHorizontal: 12,
    borderRadius: radius.pill,
    backgroundColor: color.primarySoft,
    borderWidth: 1,
    borderColor: color.primaryBorder,
  },
  copyPillPressed: {
    backgroundColor: color.primaryBadgePressed,
  },
  copyPillText: {
    fontSize: 13,
    fontWeight: '600',
    color: color.primary,
  },
  stack: { gap: space.small },
  autoPollHint: {
    fontSize: 12,
    color: color.muted,
    textAlign: 'center',
  },
  successWrap: {
    alignItems: 'center',
    gap: space.small,
    paddingVertical: space.md,
  },
  successTitle: {
    fontSize: 20,
    fontWeight: '700',
    color: color.success,
    textAlign: 'center',
  },
  successBody: {
    fontSize: 15,
    lineHeight: 22,
    color: color.muted,
    textAlign: 'center',
  },
  qrActionsRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: space.small,
  },
  qrActionBtn: {
    flex: 1,
    minWidth: 140,
    minHeight: 44,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    paddingHorizontal: 12,
    borderRadius: radius.pill,
    backgroundColor: color.primarySoft,
    borderWidth: 1,
    borderColor: color.primaryBorder,
  },
  qrActionText: {
    fontSize: 13,
    fontWeight: '700',
    color: color.primary,
  },
});
