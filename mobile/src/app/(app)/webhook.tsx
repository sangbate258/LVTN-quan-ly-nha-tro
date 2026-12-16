// SCR-16
import { setStringAsync } from 'expo-clipboard';
import { Link, useFocusEffect, useRouter } from 'expo-router';
import { useCallback, useEffect, useState } from 'react';
import { StyleSheet, View } from 'react-native';

import { Body, Button, FormError, FormStatus, Screen, theme } from '@/components/auth-ui';
import { ConfirmDialog } from '@/components/confirm-dialog';
import {
  Card,
  ErrorRetryBox,
  InfoBanner,
  KeyValueRow,
  LoadingBox,
  SectionHeader,
  StatusBadge,
} from '@/components/property-ui';
import { ReAuthModal } from '@/components/re-auth-modal';
import { useAuthAction } from '@/hooks/use-auth-action';
import { errorMessage } from '@/lib/api';
import { useAuth } from '@/lib/auth';
import {
  connectWebhook,
  disconnectWebhook,
  getWebhookConfig,
  type WebhookConfigDto,
  type WebhookConnectDto,
} from '@/lib/property-api';
import { STATUS_TONES } from '@/lib/theme';

function WebhookCopyButton({
  label,
  value,
  sensitive = false,
}: {
  label: string;
  value: string;
  sensitive?: boolean;
}) {
  const [status, setStatus] = useState<'idle' | 'copied' | 'manual'>('idle');

  useEffect(() => {
    if (status !== 'copied') return;
    const timer = setTimeout(() => setStatus('idle'), 1500);
    return () => clearTimeout(timer);
  }, [status]);

  async function handleCopy() {
    if (status === 'copied') return;
    const copied = await setStringAsync(value, {
      android: { isSensitive: sensitive },
    }).catch(() => false);
    setStatus(copied ? 'copied' : 'manual');
  }

  return (
    <>
      <Button
        title={status === 'copied' ? 'Đã sao chép' : `Sao chép ${label}`}
        variant={status === 'copied' ? 'success' : 'secondary'}
        onPress={() => void handleCopy()}
      />
      {status === 'manual' ? (
        <FormError message={`Hãy chọn nội dung ${label} để sao chép thủ công.`} />
      ) : null}
    </>
  );
}

export default function WebhookScreen() {
  const router = useRouter();
  const { request } = useAuth();
  const { busy, error: actionError, run, setError: setActionError } = useAuthAction();

  const [config, setConfig] = useState<WebhookConfigDto | null>(null);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState('');

  const [createdSecret, setCreatedSecret] = useState<WebhookConnectDto | null>(null);
  const [statusMessage, setStatusMessage] = useState('');
  const [confirmDisconnect, setConfirmDisconnect] = useState(false);
  const [reAuthMode, setReAuthMode] = useState<'connect' | 'disconnect' | null>(null);

  const fetchConfig = useCallback(async () => {
    return getWebhookConfig(request);
  }, [request]);

  useFocusEffect(
    useCallback(() => {
      let active = true;
      void fetchConfig()
        .then((res) => {
          if (!active) return;
          setConfig(res);
          setLoadError('');
        })
        .catch((err) => {
          if (active) setLoadError(errorMessage(err));
        })
        .finally(() => {
          if (active) setLoading(false);
        });
      return () => {
        active = false;
      };
    }, [fetchConfig]),
  );

  function retryLoad() {
    setLoading(true);
    setLoadError('');
    void fetchConfig()
      .then(setConfig)
      .catch((err) => setLoadError(errorMessage(err)))
      .finally(() => setLoading(false));
  }

  function handleReAuthVerified(reAuthToken: string) {
    const mode = reAuthMode;
    setReAuthMode(null);
    if (!mode) return;

    void run(async () => {
      setStatusMessage('');
      if (mode === 'connect') {
        const res = await connectWebhook(request, reAuthToken);
        setCreatedSecret(res);
        setConfig({
          daThietLapNganHang: true,
          daKetNoi: true,
          webhookUrl: res.webhookUrl,
        });
      } else {
        await disconnectWebhook(request, reAuthToken);
        setCreatedSecret(null);
        setConfig((prev) =>
          prev ? { ...prev, daKetNoi: false, webhookUrl: null } : prev,
        );
        setStatusMessage('Đã ngắt kết nối thông báo biến động số dư.');
      }
    });
  }

  if (loading) {
    return (
      <Screen title="Biến động số dư" hideTitle>
        <LoadingBox label="Đang tải cấu hình Webhook…" />
      </Screen>
    );
  }

  if (loadError || !config) {
    return (
      <Screen title="Biến động số dư" hideTitle>
        <ErrorRetryBox
          message={loadError || 'Không tải được cấu hình Webhook.'}
          onRetry={retryLoad}
        />
      </Screen>
    );
  }

  return (
    <Screen title="Kết nối biến động số dư" hideTitle>
      <InfoBanner message="Kết nối biến động số dư để tự động gạch nợ khi khách chuyển khoản" />

      {!config.daThietLapNganHang ? (
        <View style={styles.gap}>
          <InfoBanner
            tone="warning"
            message="Bạn cần thiết lập tài khoản ngân hàng nhận tiền trước khi kết nối thông báo biến động số dư."
          />
          <Button
            title="Thiết lập tài khoản nhận tiền"
            onPress={() => router.push('/tai-khoan-ngan-hang')}
          />
        </View>
      ) : (
        <View style={styles.gap}>
          {!createdSecret ? (
            <Card>
              <StatusBadge
                meta={
                  config.daKetNoi
                    ? {
                        label: 'Đã kết nối',
                        ...STATUS_TONES.success,
                      }
                    : {
                        label: 'Chưa kết nối',
                        ...STATUS_TONES.neutral,
                      }
                }
              />
              {config.daKetNoi && config.webhookUrl ? (
                <View style={styles.gap}>
                  <KeyValueRow label="URL nhận Webhook" value={config.webhookUrl} selectable />
                  <WebhookCopyButton label="URL nhận Webhook" value={config.webhookUrl} />
                  <Body>
                    API key Webhook chỉ hiển thị khi tạo khóa. Nếu làm mất khóa, hãy tạo lại khóa mới.
                  </Body>
                </View>
              ) : !config.daKetNoi ? (
                <Body>
                  Hiện các khoản chuyển khoản của Khách thuê sẽ cần bạn xác nhận thủ công trên ứng
                  dụng.
                </Body>
              ) : null}
            </Card>
          ) : null}

          <FormStatus message={statusMessage} />
          <FormError message={actionError} />

          {createdSecret ? (
            <Card>
              <KeyValueRow
                label="URL nhận Webhook"
                value={createdSecret.webhookUrl}
                selectable
              />
              <WebhookCopyButton label="URL nhận Webhook" value={createdSecret.webhookUrl} />
              <KeyValueRow
                label="API key Webhook"
                value={createdSecret.khoaXacThucWebhook}
                selectable
              />
              <WebhookCopyButton
                label="API key Webhook"
                value={createdSecret.khoaXacThucWebhook}
                sensitive
              />
              <Button
                title="Hoàn tất"
                onPress={() => {
                  setCreatedSecret(null);
                  setStatusMessage('');
                }}
              />
            </Card>
          ) : (
            <Button
              title={
                config.daKetNoi
                  ? 'Tạo lại khóa xác thực Webhook'
                  : 'Kết nối thông báo biến động số dư'
              }
              secondary={config.daKetNoi}
              disabled={busy}
              onPress={() => {
                setActionError('');
                setReAuthMode('connect');
              }}
            />
          )}

          {config.daKetNoi ? (
            <Button
              title="Ngắt kết nối"
              variant="danger"
              disabled={busy}
              onPress={() => {
                setActionError('');
                setConfirmDisconnect(true);
              }}
            />
          ) : null}
        </View>
      )}

      <Card>
        <SectionHeader title="Hướng dẫn SePay" />
        <Link
          href="https://docs.sepay.vn/dang-ky-sepay.html"
          target="_blank"
          rel="noopener noreferrer"
          style={styles.guideLink}
        >
          Đăng ký tài khoản SePay
        </Link>
        <Link
          href="https://docs.sepay.vn/tich-hop-webhooks.html"
          target="_blank"
          rel="noopener noreferrer"
          style={styles.guideLink}
        >
          Cài đặt webhook trên SePay
        </Link>
        <Body>
          1. Trong SePay, chọn Tiền vào, định dạng JSON và xác thực bằng API Key. Dán URL nhận
          Webhook và API key Webhook do ứng dụng cấp.
        </Body>
        {createdSecret ? (
          <Body>
            2. Sau khi lưu trên SePay, mở menu ⋮ và chọn Gửi thử. Khi SePay báo thành công, quay
            lại đây và bấm Hoàn tất.
          </Body>
        ) : (
          <Body>
            2. Nếu cần kiểm tra lại trên SePay, bạn có thể sao chép URL nhận Webhook ở trên hoặc tạo
            lại khóa xác thực mới.
          </Body>
        )}
      </Card>

      <ConfirmDialog
        visible={confirmDisconnect}
        destructive
        message="Bạn có chắc muốn ngắt kết nối thông báo biến động số dư? Khóa xác thực hiện tại sẽ bị vô hiệu hóa ngay lập tức."
        confirmTitle="Tiếp tục ngắt kết nối"
        onCancel={() => setConfirmDisconnect(false)}
        onConfirm={() => {
          setConfirmDisconnect(false);
          setReAuthMode('disconnect');
        }}
      />

      <ReAuthModal
        visible={reAuthMode !== null}
        description={
          reAuthMode === 'disconnect'
            ? 'Nhập mật khẩu hiện tại để ngắt kết nối thông báo biến động số dư.'
            : 'Nhập mật khẩu hiện tại để tạo khóa xác thực Webhook mới.'
        }
        onCancel={() => setReAuthMode(null)}
        onVerified={handleReAuthVerified}
      />
    </Screen>
  );
}

const styles = StyleSheet.create({
  gap: { gap: 12 },
  guideLink: {
    color: theme.color.primary,
    fontSize: theme.font.body,
    fontWeight: '600',
    minHeight: 44,
    paddingVertical: 11,
    textDecorationLine: 'underline',
  },
});
