// SCR-42
import { useState } from 'react';
import {
  Modal,
  Pressable,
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
  TextField,
  theme,
} from '@/components/auth-ui';
import { DangerButton, InfoBanner } from '@/components/property-ui';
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

  const [dateInput, setDateInput] = useState(initialIso);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');

  async function handleSave() {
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

  return (
    <SafeAreaView style={styles.overlay}>
      <View style={styles.center}>
        <View accessibilityViewIsModal style={styles.dialog}>
          <Text accessibilityRole="header" style={styles.title}>
            {isTenant ? 'Báo dự kiến trả phòng' : 'Ghi nhận ngày trả phòng'}
          </Text>
          <Body>Phòng {tenPhong}</Body>

          <ScrollView style={styles.scroll} contentContainerStyle={styles.scrollContent}>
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

            <TextField
              label={
                isTenant
                  ? 'Ngày dự kiến trả phòng (YYYY-MM-DD hoặc DD/MM/YYYY)'
                  : 'Ngày chấm dứt hợp đồng (YYYY-MM-DD hoặc DD/MM/YYYY)'
              }
              value={dateInput}
              onChangeText={setDateInput}
              placeholder="Ví dụ: 30/11/2026"
            />

            <View style={styles.chipRow}>
              <Pressable
                accessibilityRole="button"
                onPress={() => setDateInput(todayIso)}
                style={styles.quickChip}
              >
                <Text style={styles.quickChipText}>
                  Hôm nay ({formatDateVi(todayIso)})
                </Text>
              </Pressable>
              <Pressable
                accessibilityRole="button"
                onPress={() => setDateInput(monthEndIso)}
                style={styles.quickChip}
              >
                <Text style={styles.quickChipText}>
                  Cuối tháng ({formatDateVi(monthEndIso)})
                </Text>
              </Pressable>
              {!isTenant && ngayDuKienTra && ngayDuKienTra !== todayIso ? (
                <Pressable
                  accessibilityRole="button"
                  onPress={() => setDateInput(ngayDuKienTra)}
                  style={styles.quickChip}
                >
                  <Text style={styles.quickChipText}>
                    Theo ngày khách báo ({formatDateVi(ngayDuKienTra)})
                  </Text>
                </Pressable>
              ) : null}
            </View>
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
            <DangerButton title="Đóng" disabled={saving} onPress={onClose} />
          </View>
        </View>
      </View>
    </SafeAreaView>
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
    <Modal visible transparent onRequestClose={onClose}>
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
    </Modal>
  );
}

const { color, space } = theme;
const styles = StyleSheet.create({
  overlay: {
    flex: 1,
    backgroundColor: 'rgba(15, 23, 42, 0.55)',
    justifyContent: 'center',
    padding: space.medium,
  },
  center: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
  },
  dialog: {
    width: '100%',
    maxWidth: 460,
    maxHeight: '88%',
    backgroundColor: color.white,
    borderRadius: 14,
    padding: space.medium,
    gap: space.small,
  },
  title: { fontSize: 19, fontWeight: '700', color: color.text },
  scroll: { maxHeight: 360 },
  scrollContent: { gap: space.small, paddingVertical: 4 },
  chipRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginTop: 4 },
  quickChip: {
    borderRadius: 999,
    borderWidth: 1,
    borderColor: color.primary,
    backgroundColor: '#EFF6FF',
    paddingHorizontal: 12,
    paddingVertical: 7,
  },
  quickChipText: { fontSize: 13, fontWeight: '600', color: color.primary },
  actions: { gap: space.small, marginTop: 4 },
});
