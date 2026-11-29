// SCR-16
import { useFocusEffect, useRouter } from 'expo-router';
import { useCallback, useState } from 'react';
import { StyleSheet, View } from 'react-native';

import { Body, Button, FormError, FormStatus, Screen } from '@/components/auth-ui';
import { ConfirmDialog } from '@/components/confirm-dialog';
import {
  Card,
  DangerButton,
  ErrorRetryBox,
  InfoBanner,
  KeyValueRow,
  LoadingBox,
  StatusBadge,
  copyText,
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
        setStatusMessage(
          'Đã tạo và kích hoạt kết nối Webhook. Hãy sao chép thông tin dưới đây rồi bấm Hoàn tất.',
        );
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

  async function handleCopy(label: string, text: string) {
    const outcome = await copyText(text);
    if (outcome === 'copied') {
      setStatusMessage(`Đã sao chép ${label}.`);
    } else if (outcome === 'manual') {
      setStatusMessage(`Vui lòng chạm giữ vào ${label} để sao chép thủ công.`);
    }
  }

  if (loading) {
    return (
      <Screen title="Biến động số dư">
        <LoadingBox label="Đang tải cấu hình Webhook…" />
      </Screen>
    );
  }

  if (loadError || !config) {
    return (
      <Screen title="Biến động số dư">
        <ErrorRetryBox
          message={loadError || 'Không tải được cấu hình Webhook.'}
          onRetry={retryLoad}
        />
      </Screen>
    );
  }

  return (
    <Screen title="Kết nối biến động số dư">
      <InfoBanner message="Khi kết nối với dịch vụ thông báo biến động số dư bên ngoài, giao dịch chuyển khoản đúng mã tham chiếu sẽ được tự động khớp cho mọi nhà trọ của bạn. Ứng dụng không đăng nhập tài khoản ngân hàng của bạn." />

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
          <Card>
            <StatusBadge
              meta={
                config.daKetNoi
                  ? {
                      label: 'Đã kết nối',
                      bg: '#ECFDF5',
                      border: '#047857',
                      text: '#065F46',
                    }
                  : {
                      label: 'Chưa kết nối',
                      bg: '#F1F5F9',
                      border: '#475569',
                      text: '#334155',
                    }
              }
            />
            {config.daKetNoi && config.webhookUrl && !createdSecret ? (
              <View style={styles.gap}>
                <KeyValueRow
                  label="Địa chỉ tiếp nhận (Webhook URL)"
                  value={config.webhookUrl}
                  selectable
                />
                <Body>
                  Vì lý do bảo mật, khóa xác thực không hiển thị lại sau khi rời màn hình này. Nếu bạn làm mất khóa, hãy tạo lại khóa mới.
                </Body>
              </View>
            ) : !config.daKetNoi ? (
              <Body>
                Hiện các khoản chuyển khoản của Khách thuê sẽ cần bạn xác nhận thủ công trên ứng dụng.
              </Body>
            ) : null}
          </Card>

          <FormStatus message={statusMessage} />
          <FormError message={actionError} />

          {createdSecret ? (
            <Card>
              <InfoBanner
                tone="warning"
                message="Cấu hình đã được lưu ngay khi tạo khóa. Hãy sao chép cả Địa chỉ tiếp nhận và Khóa xác thực sang dịch vụ thông báo biến động số dư — khóa chỉ hiển thị một lần này."
              />
              <KeyValueRow
                label="Địa chỉ tiếp nhận (Webhook URL)"
                value={createdSecret.webhookUrl}
                selectable
              />
              <Button
                title="Sao chép địa chỉ Webhook"
                secondary
                onPress={() => void handleCopy('địa chỉ Webhook', createdSecret.webhookUrl)}
              />
              <KeyValueRow
                label="Khóa xác thực Webhook"
                value={createdSecret.khoaXacThucWebhook}
                selectable
              />
              <Button
                title="Sao chép khóa xác thực"
                secondary
                onPress={() =>
                  void handleCopy('khóa xác thực', createdSecret.khoaXacThucWebhook)
                }
              />
              <Button title="Hoàn tất" onPress={() => router.back()} />
            </Card>
          ) : null}

          <Button
            title={
              config.daKetNoi
                ? 'Tạo lại khóa xác thực Webhook'
                : 'Kết nối thông báo biến động số dư'
            }
            disabled={busy}
            onPress={() => {
              setActionError('');
              setReAuthMode('connect');
            }}
          />

          {config.daKetNoi ? (
            <DangerButton
              title="Ngắt kết nối"
              disabled={busy}
              onPress={() => {
                setActionError('');
                setConfirmDisconnect(true);
              }}
            />
          ) : null}
        </View>
      )}

      <ConfirmDialog
        visible={confirmDisconnect}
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
        onCancel={() => setReAuthMode(null)}
        onVerified={handleReAuthVerified}
      />
    </Screen>
  );
}

const styles = StyleSheet.create({
  gap: { gap: 12 },
});
