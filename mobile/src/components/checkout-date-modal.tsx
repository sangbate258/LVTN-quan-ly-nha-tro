// SCR-42
import { useState } from 'react';
import {
  KeyboardAvoidingView,
  Modal,
  Platform,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import {
  Body,
  Button,
  FormError,
  theme,
} from '@/components/auth-ui';
import { DateInput } from '@/components/date-input';
import { InfoBanner } from '@/components/property-ui';
import { errorMessage } from '@/lib/api';
import { useAuth } from '@/lib/auth';
import {
  endOfCurrentMonthIso,
  formatDateVi,
  parseDateViToIso,
  setLandlordTerminationDate,
  submitTenantCheckoutRequest,
  todayIsoLocal,
  type HopDongDetailDto,
} from '@/lib/contract-api';
import { formatTenPhongDisplay } from '@/lib/property-api';

function CheckoutDateContent({
  mode,
  maHopDong,
  tenPhong,
  ngayBatDau,
  ngayDuKienTra,
  ngayChamDut,
  onClose,
  onSaved,
}: {
  mode: 'TENANT_REQUEST' | 'LANDLORD_SET';
  maHopDong: number;
  tenPhong: string;
  ngayBatDau: string;
  ngayDuKienTra: string | null;
  ngayChamDut: string | null;
  onClose: () => void;
  onSaved: (updated: HopDongDetailDto) => void;
}) {
  const { request } = useAuth();
  const isTenant = mode === 'TENANT_REQUEST';
  const todayIso = todayIsoLocal();
  const monthEndIso = endOfCurrentMonthIso();

  const initialIso = isTenant
    ? (ngayDuKienTra ?? todayIso)
    : (ngayChamDut ?? ngayDuKienTra ?? todayIso);

  const [dateInput, setDateInput] = useState(formatDateVi(initialIso));
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');

  async function handleSave() {
    if (saving) return;
    setError('');
    const parsedIso = parseDateViToIso(dateInput);
    if (!parsedIso) {
      setError('Vui lòng nhập ngày hợp lệ theo dạng DD/MM/YYYY hoặc YYYY-MM-DD.');
      return;
    }

    if (isTenant && parsedIso < todayIso) {
      setError('Ngày dự kiến trả phòng không được sớm hơn ngày hôm nay.');
      return;
    }
    if (!isTenant && parsedIso < ngayBatDau) {
      setError(
        `Ngày chấm dứt hợp đồng không được trước ngày bắt đầu (${formatDateVi(ngayBatDau)}).`,
      );
      return;
    }

    setSaving(true);
    try {
      const updated = isTenant
        ? await submitTenantCheckoutRequest(request, maHopDong, parsedIso)
        : await setLandlordTerminationDate(request, maHopDong, parsedIso);
      onSaved(updated);
    } catch (err) {
      setError(errorMessage(err));
    } finally {
      setSaving(false);
    }
  }

  const quickOptions = [
    {
      label: `Hôm nay (${formatDateVi(todayIso)})`,
      onSelect: () => setDateInput(formatDateVi(todayIso)),
    },
    {
      label: `Cuối tháng (${formatDateVi(monthEndIso)})`,
      onSelect: () => setDateInput(formatDateVi(monthEndIso)),
    },
    ...(!isTenant && ngayDuKienTra && ngayDuKienTra !== todayIso
      ? [
          {
            label: `Theo ngày khách báo (${formatDateVi(ngayDuKienTra)})`,
            onSelect: () => setDateInput(formatDateVi(ngayDuKienTra)),
          },
        ]
      : []),
  ];

  return (
    <Modal
      visible
      transparent
      onRequestClose={() => {
        if (!saving) onClose();
      }}
    >
      <SafeAreaView style={styles.overlay}>
        <KeyboardAvoidingView
          style={styles.fill}
          behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
        >
          <View style={styles.center}>
            <View accessibilityViewIsModal style={styles.dialog}>
              <Text accessibilityRole="header" style={styles.title}>
                {isTenant ? 'Báo dự kiến trả phòng' : 'Ghi nhận ngày trả phòng'}
              </Text>
              <Body>{formatTenPhongDisplay(tenPhong)}</Body>

              <ScrollView
                style={styles.scroll}
                contentContainerStyle={styles.scrollContent}
                keyboardShouldPersistTaps="handled"
              >
                <InfoBanner
                  message={
                    isTenant
                      ? 'Hợp đồng vẫn còn hiệu lực bình thường cho tới khi Chủ trọ xác nhận và phát hành phiếu thanh lý.'
                      : 'Ghi nhận ngày chấm dứt hợp đồng không làm chấm dứt hợp đồng ngay. Từ ngày này trở đi, bạn mới có thể lập phiếu thanh lý và tất toán phòng.'
                  }
                />

                {!isTenant && ngayDuKienTra ? (
                  <Body>
                    Ngày khách đã báo dự kiến: {formatDateVi(ngayDuKienTra)}
                  </Body>
                ) : null}

                <DateInput
                  label={
                    isTenant
                      ? 'Ngày dự kiến trả phòng (DD/MM/YYYY)'
                      : 'Ngày chấm dứt hợp đồng (DD/MM/YYYY)'
                  }
                  value={dateInput}
                  onChangeText={setDateInput}
                  editable={!saving}
                  quickOptions={quickOptions}
                  minDate={isTenant ? todayIso : ngayBatDau}
                />
              </ScrollView>

              <FormError message={error} />

              <View style={styles.actions}>
                <Button
                  title={
                    saving
                      ? 'Đang lưu…'
                      : isTenant
                        ? 'Gửi báo trả phòng'
                        : 'Xác nhận ngày chấm dứt'
                  }
                  disabled={saving}
                  onPress={handleSave}
                />
                <Button title="Đóng" secondary disabled={saving} onPress={onClose} />
              </View>
            </View>
          </View>
        </KeyboardAvoidingView>
      </SafeAreaView>
    </Modal>
  );
}

export function CheckoutDateModal({
  visible,
  mode,
  maHopDong,
  tenPhong,
  ngayBatDau,
  ngayDuKienTra,
  ngayChamDut,
  onClose,
  onSaved,
}: {
  visible: boolean;
  mode: 'TENANT_REQUEST' | 'LANDLORD_SET';
  maHopDong: number;
  tenPhong: string;
  ngayBatDau: string;
  ngayDuKienTra: string | null;
  ngayChamDut: string | null;
  onClose: () => void;
  onSaved: (updated: HopDongDetailDto) => void;
}) {
  if (!visible) return null;
  return (
    <CheckoutDateContent
      key={`${mode}-${maHopDong}-${ngayDuKienTra ?? ''}-${ngayChamDut ?? ''}`}
      mode={mode}
      maHopDong={maHopDong}
      tenPhong={tenPhong}
      ngayBatDau={ngayBatDau}
      ngayDuKienTra={ngayDuKienTra}
      ngayChamDut={ngayChamDut}
      onClose={onClose}
      onSaved={onSaved}
    />
  );
}

const { color, space } = theme;
const styles = StyleSheet.create({
  overlay: {
    flex: 1,
    backgroundColor: 'rgba(15, 23, 42, 0.45)',
    justifyContent: 'center',
    padding: space.medium,
  },
  fill: { flex: 1 },
  center: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
  },
  dialog: {
    width: '100%',
    maxWidth: 460,
    maxHeight: '88%',
    backgroundColor: color.surface,
    borderRadius: theme.radius.xl,
    padding: space.large,
    gap: space.small,
    ...theme.shadow.modal,
  },
  title: { fontSize: 19, fontWeight: '700', color: color.text },
  scroll: { maxHeight: 360 },
  scrollContent: { gap: space.small, paddingVertical: 4 },
  actions: { gap: space.small, marginTop: 4 },
});
