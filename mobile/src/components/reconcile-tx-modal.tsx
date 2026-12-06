// SCR-41
import { useEffect, useState } from 'react';
import { KeyboardAvoidingView, Modal, Platform, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import {
  Button,
  FormError,
  TextField,
  theme,
} from '@/components/auth-ui';
import {
  Card,
  Chip,
  EmptyBox,
  ErrorRetryBox,
  InfoBanner,
  KeyValueRow,
  LoadingBox,
} from '@/components/property-ui';
import { errorMessage } from '@/lib/api';
import { useAuth } from '@/lib/auth';
import {
  formatVnd,
  getReconcileSuggestions,
  reconcileBankTransaction,
  type BankTransactionDto,
  type ReconcileSuggestionsDto,
} from '@/lib/billing-api';
import { formatDateTimeVi } from '@/lib/contract-api';
import { formatTenPhongDisplay } from '@/lib/property-api';

type ReconcileMode = 'KHOP_DA_XAC_NHAN' | 'XAC_NHAN_VAO_PHIEU' | 'KHONG_GHI_NHAN';

function ReconcileTxContent({
  tx,
  onClose,
  onDone,
}: {
  tx: BankTransactionDto;
  onClose: () => void;
  onDone: () => void;
}) {
  const { request } = useAuth();
  const [reloadKey, setReloadKey] = useState(0);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState('');
  const [suggestions, setSuggestions] = useState<ReconcileSuggestionsDto | null>(null);

  const [mode, setMode] = useState<ReconcileMode>('XAC_NHAN_VAO_PHIEU');
  const [selectedPaymentId, setSelectedPaymentId] = useState<number | null>(null);
  const [selectedInvoiceId, setSelectedInvoiceId] = useState<number | null>(null);
  const [lyDoKhongGhiNhan, setLyDoKhongGhiNhan] = useState('');
  const [saving, setSaving] = useState(false);
  const [submitError, setSubmitError] = useState('');

  useEffect(() => {
    let active = true;
    getReconcileSuggestions(request, tx.maGiaoDich)
      .then((res) => {
        if (!active) return;
        setSuggestions(res);
        if (res.thanhToanHopLe.some((p) => p.khopGoiY)) {
          setMode('KHOP_DA_XAC_NHAN');
          setSelectedPaymentId(res.thanhToanHopLe.find((p) => p.khopGoiY)?.maThanhToan ?? null);
        } else if (res.phieuHopLe.length > 0) {
          setMode('XAC_NHAN_VAO_PHIEU');
          setSelectedInvoiceId(
            res.phieuHopLe.find((i) => i.khopMaThamChieu)?.maPhieu ?? res.phieuHopLe[0]!.maPhieu,
          );
        }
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
  }, [reloadKey, request, tx.maGiaoDich]);

  async function handleSubmit() {
    setSubmitError('');
    if (mode === 'KHONG_GHI_NHAN') {
      if (!lyDoKhongGhiNhan.trim()) {
        setSubmitError('Vui lòng nhập lý do không ghi nhận giao dịch này.');
        return;
      }
      setSaving(true);
      try {
        await reconcileBankTransaction(request, tx.maGiaoDich, {
          huongXuLy: 'KHONG_GHI_NHAN',
          lyDo: lyDoKhongGhiNhan.trim(),
        });
        onDone();
      } catch (err) {
        setSubmitError(errorMessage(err));
      } finally {
        setSaving(false);
      }
      return;
    }

    if (mode === 'KHOP_DA_XAC_NHAN') {
      if (!selectedPaymentId) {
        setSubmitError('Vui lòng chọn khoản chuyển khoản đã xác nhận tương ứng.');
        return;
      }
      setSaving(true);
      try {
        await reconcileBankTransaction(request, tx.maGiaoDich, {
          huongXuLy: 'KHOP_DA_XAC_NHAN',
          maThanhToan: selectedPaymentId,
        });
        onDone();
      } catch (err) {
        setSubmitError(errorMessage(err));
      } finally {
        setSaving(false);
      }
      return;
    }

    if (!selectedInvoiceId) {
      setSubmitError('Vui lòng chọn phiếu báo phí cần ghi nhận thanh toán.');
      return;
    }
    setSaving(true);
    try {
      await reconcileBankTransaction(request, tx.maGiaoDich, {
        huongXuLy: 'XAC_NHAN_VAO_PHIEU',
        maPhieu: selectedInvoiceId,
      });
      onDone();
    } catch (err) {
      setSubmitError(errorMessage(err));
    } finally {
      setSaving(false);
    }
  }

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
                Đối chiếu giao dịch ngân hàng
              </Text>

              <ScrollView
                style={styles.scroll}
                contentContainerStyle={styles.scrollContent}
                keyboardShouldPersistTaps="handled"
              >
                <Card>
                  <KeyValueRow label="Số tiền nhận" value={formatVnd(tx.soTien)} />
                  <KeyValueRow label="Thời điểm NH" value={formatDateTimeVi(tx.thoiDiemGiaoDich)} />
                  <KeyValueRow label="Mã giao dịch" value={tx.maGiaoDichNganHang} />
                  <Text style={styles.memoLabel}>Nội dung chuyển khoản:</Text>
                  <Text selectable style={styles.memoText}>
                    {tx.noiDungChuyenKhoan}
                  </Text>
                  {tx.lyDo ? <InfoBanner tone="warning" message={tx.lyDo} /> : null}
                </Card>

                <Text style={styles.modeTitle}>Chọn hướng xử lý</Text>
                <View style={styles.chipRow}>
                  <Chip
                    label="Xác nhận vào phiếu"
                    selected={mode === 'XAC_NHAN_VAO_PHIEU'}
                    disabled={loading || saving}
                    onPress={() => {
                      setSubmitError('');
                      setMode('XAC_NHAN_VAO_PHIEU');
                    }}
                  />
                  <Chip
                    label="Khớp khoản đã duyệt"
                    selected={mode === 'KHOP_DA_XAC_NHAN'}
                    disabled={loading || saving}
                    onPress={() => {
                      setSubmitError('');
                      setMode('KHOP_DA_XAC_NHAN');
                    }}
                  />
                  <Chip
                    label="Không ghi nhận"
                    selected={mode === 'KHONG_GHI_NHAN'}
                    disabled={loading || saving}
                    onPress={() => {
                      setSubmitError('');
                      setMode('KHONG_GHI_NHAN');
                    }}
                  />
                </View>

                {loading ? (
                  <LoadingBox label="Đang tìm gợi ý đối chiếu…" />
                ) : loadError ? (
                  <ErrorRetryBox
                    message={loadError}
                    onRetry={() => {
                      setLoadError('');
                      setLoading(true);
                      setReloadKey((k) => k + 1);
                    }}
                  />
                ) : suggestions ? (
                  mode === 'KHONG_GHI_NHAN' ? (
                    <TextField
                      label="Lý do không ghi nhận (bắt buộc)"
                      value={lyDoKhongGhiNhan}
                      onChangeText={setLyDoKhongGhiNhan}
                      placeholder="Ví dụ: Tiền người thân chuyển nhầm, không phải tiền trọ"
                      autoCapitalize="sentences"
                      editable={!saving}
                      maxLength={255}
                    />
                  ) : mode === 'KHOP_DA_XAC_NHAN' ? (
                    <View style={styles.pickList}>
                      {suggestions.thanhToanHopLe.length === 0 ? (
                        <EmptyBox
                          title="Không có khoản chờ khớp"
                          description="Chưa có khoản chuyển khoản đã xác nhận nào chưa gắn giao dịch ngân hàng."
                        />
                      ) : (
                        suggestions.thanhToanHopLe.map((item) => {
                          const active = selectedPaymentId === item.maThanhToan;
                          return (
                            <Pressable
                              key={item.maThanhToan}
                              accessibilityRole="button"
                              disabled={saving}
                              onPress={() => setSelectedPaymentId(item.maThanhToan)}
                              style={[styles.pickCard, active && styles.pickCardActive]}
                            >
                              <Text style={styles.pickTitle}>
                                {formatTenPhongDisplay(item.tenPhong)} ({item.maThamChieu}) • {formatVnd(item.soTien)}
                              </Text>
                              <Text style={styles.pickSub}>
                                {item.tenNhaTro} • Kỳ {item.kyThang}
                                {item.tenNguoiTra ? ` • ${item.tenNguoiTra}` : ''}
                                {item.khopGoiY ? ' • Gợi ý khớp' : ''}
                              </Text>
                            </Pressable>
                          );
                        })
                      )}
                    </View>
                  ) : (
                    <View style={styles.pickList}>
                      {suggestions.phieuHopLe.length === 0 ? (
                        <EmptyBox
                          title="Không có phiếu đang phát hành"
                          description="Hiện chưa có phiếu báo phí Đã phát hành thuộc nhà trọ của bạn."
                        />
                      ) : (
                        suggestions.phieuHopLe.map((inv) => {
                          const active = selectedInvoiceId === inv.maPhieu;
                          return (
                            <Pressable
                              key={inv.maPhieu}
                              accessibilityRole="button"
                              disabled={saving}
                              onPress={() => setSelectedInvoiceId(inv.maPhieu)}
                              style={[styles.pickCard, active && styles.pickCardActive]}
                            >
                              <Text style={styles.pickTitle}>
                                {formatTenPhongDisplay(inv.tenPhong)} • {inv.maThamChieu} ({inv.kyThang})
                              </Text>
                              <Text style={styles.pickSub}>
                                {inv.tenNhaTro}
                                {inv.nguoiDungTen ? ` • ${inv.nguoiDungTen}` : ''} • Còn thiếu:{' '}
                                {formatVnd(inv.soConThieu)}
                                {inv.khopMaThamChieu ? ' • Trùng mã tham chiếu' : ''}
                              </Text>
                            </Pressable>
                          );
                        })
                      )}
                    </View>
                  )
                ) : null}
              </ScrollView>

              <FormError message={submitError} />

              <Button
                title={saving ? 'Đang xử lý…' : 'Xác nhận đối chiếu'}
                disabled={saving || loading || Boolean(loadError)}
                onPress={handleSubmit}
              />
              <Button title="Đóng" secondary disabled={saving} onPress={onClose} />
            </View>
          </View>
        </KeyboardAvoidingView>
      </SafeAreaView>
    </Modal>
  );
}

export function ReconcileTxModal({
  visible,
  tx,
  onClose,
  onDone,
}: {
  visible: boolean;
  tx: BankTransactionDto | null;
  onClose: () => void;
  onDone: () => void;
}) {
  if (!visible || !tx) return null;
  return <ReconcileTxContent key={tx.maGiaoDich} tx={tx} onClose={onClose} onDone={onDone} />;
}

const { color, space } = theme;
const styles = StyleSheet.create({
  overlay: { flex: 1, backgroundColor: 'rgba(15, 23, 42, 0.45)' },
  fill: { flex: 1 },
  center: { flex: 1, justifyContent: 'center', alignItems: 'center', padding: space.medium },
  dialog: {
    width: '100%',
    maxWidth: 500,
    maxHeight: '90%',
    borderRadius: theme.radius.xl,
    backgroundColor: color.surface,
    padding: space.large,
    gap: space.small,
    ...theme.shadow.modal,
  },
  title: { fontSize: 22, fontWeight: '700', color: color.text },
  scroll: { flexGrow: 0, maxHeight: 430 },
  scrollContent: { gap: space.small, paddingVertical: 4 },
  memoLabel: { fontSize: 13, color: color.muted, marginTop: 4 },
  memoText: { fontSize: 14, color: color.text, fontWeight: '600' },
  modeTitle: { fontSize: 15, fontWeight: '700', color: color.text, marginTop: 4 },
  chipRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  pickList: { gap: 8 },
  pickCard: {
    padding: 12,
    borderRadius: 10,
    borderWidth: 1,
    borderColor: color.border,
    backgroundColor: color.white,
    gap: 4,
  },
  pickCardActive: {
    borderColor: color.primary,
    borderWidth: 2,
    backgroundColor: color.primarySoft,
  },
  pickTitle: { fontSize: 15, fontWeight: '700', color: color.text },
  pickSub: { fontSize: 13, color: color.muted },
});
