// SCR-15
import { findVietQrBankByBin, type VietQrBank } from '@lvtn/shared';
import { useCallback, useEffect, useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';

import { Body, Button, FormError, FormStatus, Screen, TextField, theme } from '@/components/auth-ui';
import { BankPickerModal } from '@/components/bank-picker-modal';
import {
  Card,
  ErrorRetryBox,
  InfoBanner,
  KeyValueRow,
  LoadingBox,
} from '@/components/property-ui';
import { ReAuthModal } from '@/components/re-auth-modal';
import { useAuthAction } from '@/hooks/use-auth-action';
import { errorMessage, isApiError } from '@/lib/api';
import { useAuth } from '@/lib/auth';
import {
  getBankAccount,
  normalizeCardHolderPreview,
  sanitizeCardHolderInput,
  updateBankAccount,
  type BankAccountDto,
} from '@/lib/property-api';

export default function BankAccountScreen() {
  const { request } = useAuth();
  const { busy, error: actionError, run, setError: setActionError } = useAuthAction();

  const [bankData, setBankData] = useState<BankAccountDto | null>(null);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState('');

  const [step, setStep] = useState<'view' | 'edit' | 'confirm'>('view');
  const [reAuthVisible, setReAuthVisible] = useState(false);
  const [reAuthToken, setReAuthToken] = useState('');
  const [bankPickerVisible, setBankPickerVisible] = useState(false);

  const [selectedBin, setSelectedBin] = useState('');
  const [soTaiKhoan, setSoTaiKhoan] = useState('');
  const [tenChuTaiKhoan, setTenChuTaiKhoan] = useState('');
  const [formError, setFormError] = useState('');
  const [statusMessage, setStatusMessage] = useState('');

  const fetchBank = useCallback(async () => {
    return getBankAccount(request);
  }, [request]);

  useEffect(() => {
    let active = true;
    void fetchBank()
      .then((res) => {
        if (!active) return;
        setBankData(res);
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
  }, [fetchBank]);

  function retryLoad() {
    setLoading(true);
    setLoadError('');
    void fetchBank()
      .then(setBankData)
      .catch((err) => setLoadError(errorMessage(err)))
      .finally(() => setLoading(false));
  }

  function startSetupOrEdit() {
    setStatusMessage('');
    setFormError('');
    setActionError('');
    setReAuthVisible(true);
  }

  function handleReAuthSuccess(token: string) {
    setReAuthVisible(false);
    setActionError('');
    setReAuthToken(token);
    if (step === 'view') {
      setSelectedBin(bankData?.maNganHang ?? '');
      setSoTaiKhoan(bankData?.soTaiKhoan ?? '');
      setTenChuTaiKhoan(bankData?.tenChuTaiKhoan ?? '');
      setStep('edit');
      return;
    }
    if (step === 'confirm') {
      submitSave(token);
    }
  }

  function handleSelectBank(bank: VietQrBank) {
    setSelectedBin(bank.bin);
    setBankPickerVisible(false);
  }

  function proceedToConfirm() {
    const cleanStk = soTaiKhoan.trim();
    const cleanHolder = normalizeCardHolderPreview(tenChuTaiKhoan);
    if (!selectedBin) {
      setFormError('Vui lòng chọn ngân hàng nhận tiền từ danh sách.');
      return;
    }
    if (!/^\d{4,30}$/.test(cleanStk)) {
      setFormError('Số tài khoản chỉ được gồm chữ số (từ 4 đến 30 chữ số).');
      return;
    }
    if (!/^[A-Z]+(?: [A-Z]+)*$/.test(cleanHolder) || cleanHolder.length < 2) {
      setFormError('Vui lòng nhập tên chủ tài khoản như trên thẻ ngân hàng.');
      return;
    }

    setFormError('');
    setActionError('');
    setSoTaiKhoan(cleanStk);
    setTenChuTaiKhoan(cleanHolder);
    setStep('confirm');
  }

  function submitSave(tokenOverride?: string) {
    const token = tokenOverride ?? reAuthToken;
    if (!token) {
      setReAuthVisible(true);
      return;
    }
    void run(async () => {
      try {
        const saved = await updateBankAccount(request, {
          reAuthToken: token,
          maNganHang: selectedBin,
          soTaiKhoan,
          tenChuTaiKhoan,
        });
        setBankData(saved);
        setReAuthToken('');
        setStep('view');
        setStatusMessage(
          'Đã lưu tài khoản ngân hàng nhận tiền. Thông tin này dùng chung cho tất cả nhà trọ của bạn.',
        );
      } catch (err) {
        if (isApiError(err) && err.code === 'REAUTH_TOKEN_KHONG_HOP_LE') {
          setReAuthToken('');
          setReAuthVisible(true);
          return;
        }
        throw err;
      }
    });
  }

  if (loading) {
    return (
      <Screen title="Tài khoản nhận tiền" hideTitle>
        <LoadingBox label="Đang tải thông tin ngân hàng…" />
      </Screen>
    );
  }

  if (loadError || !bankData) {
    return (
      <Screen title="Tài khoản nhận tiền" hideTitle>
        <ErrorRetryBox
          message={loadError || 'Không tải được thông tin ngân hàng.'}
          onRetry={retryLoad}
        />
      </Screen>
    );
  }

  const chosenBank = selectedBin ? findVietQrBankByBin(selectedBin) : undefined;

  return (
    <Screen title="Tài khoản nhận tiền" hideTitle>
      <InfoBanner message="Mỗi Chủ trọ dùng chung một tài khoản nhận tiền cho mọi nhà trọ. Tiền thuê do Khách thuê chuyển trực tiếp vào tài khoản này qua mã VietQR." />
      <FormStatus message={statusMessage} />

      {step === 'view' ? (
        <>
          {bankData.daThietLap ? (
            <Card>
              <KeyValueRow
                label="Ngân hàng"
                stacked
                value={
                  bankData.nganHang
                    ? `${bankData.nganHang.shortName} (${bankData.nganHang.code})`
                    : (bankData.maNganHang ?? '')
                }
              />
              <KeyValueRow label="Số tài khoản" value={bankData.soTaiKhoan ?? ''} selectable />
              <KeyValueRow label="Tên chủ tài khoản" stacked value={bankData.tenChuTaiKhoan ?? ''} />
            </Card>
          ) : (
            <Card>
              <Text style={styles.emptyTitle}>Chưa thiết lập tài khoản nhận tiền</Text>
              <Body>
                Thiết lập ngay để Khách thuê thanh toán trực tiếp qua mã VietQR trên phiếu báo phí.
              </Body>
            </Card>
          )}
          <Button
            title={
              bankData.daThietLap
                ? 'Cập nhật tài khoản nhận tiền'
                : 'Thiết lập tài khoản nhận tiền'
            }
            onPress={startSetupOrEdit}
          />
        </>
      ) : null}

      {step === 'edit' ? (
        <View style={styles.section}>
          <Text style={styles.fieldLabel}>Ngân hàng nhận tiền (chọn từ danh sách VietQR)</Text>
          <Card onPress={() => setBankPickerVisible(true)}>
            <Text style={styles.pickerValue}>
              {chosenBank
                ? `${chosenBank.shortName} (${chosenBank.code})`
                : 'Chạm để chọn ngân hàng…'}
            </Text>
            {chosenBank ? <Text style={styles.pickerSub}>{chosenBank.name}</Text> : null}
          </Card>

          <TextField
            label="Số tài khoản (chỉ nhập chữ số)"
            keyboardType="number-pad"
            maxLength={30}
            placeholder="Ví dụ: 0123456789"
            value={soTaiKhoan}
            onChangeText={(val) => setSoTaiKhoan(val.replace(/[^\d]/g, ''))}
            editable={!busy}
          />

          <TextField
            label="Tên chủ tài khoản"
            autoCapitalize="characters"
            autoCorrect={false}
            maxLength={100}
            placeholder="Ví dụ: NGUYEN VAN AN"
            value={tenChuTaiKhoan}
            onChangeText={(value) => setTenChuTaiKhoan(sanitizeCardHolderInput(value))}
            editable={!busy}
          />

          <FormError message={formError} />
          <Button title="Tiếp tục đối chiếu" onPress={proceedToConfirm} />
          <Button
            title="Hủy"
            secondary
            onPress={() => {
              setStep('view');
              setFormError('');
            }}
          />
        </View>
      ) : null}

      {step === 'confirm' ? (
        <View style={styles.section}>
          <InfoBanner
            tone="warning"
            message="Ứng dụng không tự kết nối ngân hàng để kiểm tra tên chủ tài khoản. Vui lòng đối chiếu thật kỹ từng ký tự trước khi xác nhận lưu."
          />
          <Card>
            <KeyValueRow
              label="Ngân hàng"
              value={
                chosenBank
                  ? `${chosenBank.shortName} (${chosenBank.code})`
                  : selectedBin
              }
              stacked
            />
            <KeyValueRow label="Số tài khoản" stacked value={soTaiKhoan} />
            <KeyValueRow label="Tên chủ tài khoản" stacked value={tenChuTaiKhoan} />
          </Card>
          <FormError message={actionError} />
          <Button
            title={busy ? 'Đang lưu…' : 'Xác nhận lưu'}
            disabled={busy}
            onPress={() => submitSave()}
          />
          <Button
            title="Quay lại sửa"
            secondary
            disabled={busy}
            onPress={() => {
              setActionError('');
              setStep('edit');
            }}
          />
        </View>
      ) : null}

      <BankPickerModal
        visible={bankPickerVisible}
        selectedBin={selectedBin}
        onSelect={handleSelectBank}
        onClose={() => setBankPickerVisible(false)}
      />

      <ReAuthModal
        visible={reAuthVisible}
        description="Nhập mật khẩu hiện tại để xác nhận cập nhật tài khoản nhận tiền."
        onCancel={() => setReAuthVisible(false)}
        onVerified={handleReAuthSuccess}
      />
    </Screen>
  );
}

const styles = StyleSheet.create({
  emptyTitle: { fontSize: 18, fontWeight: '700', color: theme.color.text },
  section: { gap: theme.space.medium },
  fieldLabel: { fontSize: theme.font.body, fontWeight: '600', color: theme.color.text },
  pickerValue: { fontSize: theme.font.body, fontWeight: '700', color: theme.color.primary },
  pickerSub: { fontSize: 14, color: theme.color.muted },
});
