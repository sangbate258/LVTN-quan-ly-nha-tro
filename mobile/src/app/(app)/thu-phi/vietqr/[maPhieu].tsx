// SCR-56
import { Image } from 'expo-image';
import { useFocusEffect, useLocalSearchParams, useRouter } from 'expo-router';
import { useCallback, useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import {
  AccessUnavailableView,
  isAccessUnavailableError,
} from '@/components/access-unavailable-view';
import { Body, Button, FormStatus, Screen, theme } from '@/components/auth-ui';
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
import { ApiError, errorMessage } from '@/lib/api';
import { useAuth } from '@/lib/auth';
import { formatVnd, getPhieuVietQr, type VietQrDto } from '@/lib/billing-api';

export default function VietQrPaymentScreen() {
  const router = useRouter();
  const params = useLocalSearchParams<{ maPhieu: string }>();
  const maPhieu = Number(params.maPhieu);
  const { request } = useAuth();

  const [qr, setQr] = useState<VietQrDto | null>(null);
  const [loading, setLoading] = useState(true);
  const [loadErrorObj, setLoadErrorObj] = useState<unknown>(null);
  const [copyFeedback, setCopyFeedback] = useState('');
  const [reportOpen, setReportOpen] = useState(false);

  const invalidId = !Number.isInteger(maPhieu) || maPhieu <= 0;

  const fetchQr = useCallback(async () => {
    return getPhieuVietQr(request, maPhieu);
  }, [maPhieu, request]);

  const reload = useCallback(() => {
    if (invalidId) return;
    setLoading(true);
    setLoadErrorObj(null);
    void fetchQr()
      .then((res) => {
        setQr(res);
      })
      .catch((err) => {
        setLoadErrorObj(err);
      })
      .finally(() => {
        setLoading(false);
      });
  }, [fetchQr, invalidId]);

  useFocusEffect(
    useCallback(() => {
      if (invalidId) return;
      let active = true;
      void fetchQr()
        .then((res) => {
          if (!active) return;
          setQr(res);
          setLoadErrorObj(null);
        })
        .catch((err) => {
          if (active) setLoadErrorObj(err);
        })
        .finally(() => {
          if (active) setLoading(false);
        });
      return () => {
        active = false;
      };
    }, [fetchQr, invalidId]),
  );

  async function handleCopy(label: string, value: string) {
    const mode = await copyText(value);
    setCopyFeedback(
      mode === 'manual'
        ? `Vui lòng tự sao chép ${label.toLowerCase()}: ${value}`
        : `Đã sao chép ${label.toLowerCase()}.`,
    );
  }

  if (invalidId) {
    return (
      <Screen title="Thanh toán VietQR">
        <AccessUnavailableView message="Mã phiếu báo phí không hợp lệ." />
      </Screen>
    );
  }

  if (loading && !qr) {
    return (
      <Screen title="Thanh toán VietQR">
        <LoadingBox label="Đang tải mã thanh toán VietQR…" />
      </Screen>
    );
  }

  if (loadErrorObj && !qr) {
    if (isAccessUnavailableError(loadErrorObj)) {
      return (
        <Screen title="Thanh toán VietQR">
          <AccessUnavailableView message={errorMessage(loadErrorObj)} />
        </Screen>
      );
    }

    const isBusinessBlocked =
      loadErrorObj instanceof ApiError &&
      (loadErrorObj.code === 'CHUA_CO_TAI_KHOAN_NGAN_HANG' || loadErrorObj.status === 409);

    return (
      <Screen title="Thanh toán VietQR">
        {isBusinessBlocked ? (
          <View style={styles.stack}>
            <InfoBanner tone="warning" message={errorMessage(loadErrorObj)} />
            <Button
              title="Quay lại phiếu báo phí"
              onPress={() =>
                router.canGoBack() ? router.back() : router.replace(`/thu-phi/phieu/${maPhieu}`)
              }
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
    <Screen title="Thanh toán VietQR">
      <Card>
        <View style={styles.qrFrame}>
          <Image
            source={{ uri: qr.qrUrl }}
            contentFit="contain"
            style={styles.qrImage}
            accessibilityLabel="Mã QR chuyển khoản VietQR"
          />
        </View>
        <Text style={styles.amountHighlight}>{formatVnd(qr.soConThieu)}</Text>
        <Body>Quét mã bằng ứng dụng ngân hàng để điền sẵn số tiền và nội dung chuyển khoản.</Body>
      </Card>

      <FormStatus message={copyFeedback} />

      <Card>
        <SectionHeader title="Thông tin chuyển khoản" />
        <KeyValueRow label="Ngân hàng" value={bankName} />

        <View style={styles.copyBlock}>
          <KeyValueRow label="Số tài khoản" value={qr.soTaiKhoan} selectable />
          <Pressable
            accessibilityRole="button"
            onPress={() => void handleCopy('Số tài khoản', qr.soTaiKhoan)}
          >
            <Text style={styles.copyLink}>Sao chép STK</Text>
          </Pressable>
        </View>

        <KeyValueRow label="Chủ tài khoản" value={qr.tenChuTaiKhoan} />

        <View style={styles.copyBlock}>
          <KeyValueRow label="Số tiền còn thiếu" value={formatVnd(qr.soConThieu)} />
          <Pressable
            accessibilityRole="button"
            onPress={() => void handleCopy('Số tiền', String(qr.soConThieu))}
          >
            <Text style={styles.copyLink}>Sao chép số tiền</Text>
          </Pressable>
        </View>

        <View style={styles.copyBlock}>
          <KeyValueRow label="Nội dung chuyển khoản" value={qr.maThamChieu} selectable />
          <Pressable
            accessibilityRole="button"
            onPress={() => void handleCopy('Nội dung chuyển khoản', qr.maThamChieu)}
          >
            <Text style={styles.copyLink}>Sao chép nội dung</Text>
          </Pressable>
        </View>
      </Card>

      <InfoBanner message="Bạn có thể chuyển một phần, toàn bộ hoặc nhiều lần bằng cùng mã tham chiếu này. Xem mã không làm giảm công nợ cho đến khi khoản chuyển được xác nhận." />

      <View style={styles.stack}>
        <Button title="Tôi đã chuyển khoản" onPress={() => setReportOpen(true)} />
        <Button
          title="Quay lại chi tiết phiếu"
          secondary
          onPress={() =>
            router.canGoBack() ? router.back() : router.replace(`/thu-phi/phieu/${maPhieu}`)
          }
        />
      </View>

      <ReportTransferModal
        visible={reportOpen}
        maPhieu={qr.maPhieu}
        tenPhong="Phiếu báo phí"
        kyThang={qr.maThamChieu}
        soConThieu={qr.soConThieu}
        onClose={() => setReportOpen(false)}
        onSaved={() => {
          setReportOpen(false);
          router.replace(`/thu-phi/phieu/${maPhieu}`);
        }}
      />
    </Screen>
  );
}

const { color, space } = theme;
const styles = StyleSheet.create({
  qrFrame: {
    alignSelf: 'center',
    width: 240,
    height: 240,
    borderRadius: 12,
    backgroundColor: color.white,
    borderWidth: 1,
    borderColor: color.border,
    padding: space.small,
    alignItems: 'center',
    justifyContent: 'center',
  },
  qrImage: { width: '100%', height: '100%' },
  amountHighlight: {
    fontSize: 22,
    fontWeight: '700',
    color: color.primary,
    textAlign: 'center',
  },
  copyBlock: { gap: 4 },
  copyLink: {
    fontSize: 14,
    fontWeight: '600',
    color: color.primary,
    textAlign: 'right',
  },
  stack: { gap: space.small },
});
