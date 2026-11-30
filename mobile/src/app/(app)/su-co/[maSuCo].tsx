// SCR-46, SCR-59
import {
  BenChiuChiPhi,
  OPERATIONS_CONFIG,
  TrangThaiHopDong,
  TrangThaiSuCo,
  VaiTro,
} from '@lvtn/shared';
import { useFocusEffect, useLocalSearchParams, useRouter } from 'expo-router';
import { useCallback, useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';

import {
  AccessUnavailableView,
  isAccessUnavailableError,
} from '@/components/access-unavailable-view';
import { Button, FormError, FormStatus, Screen, TextField, theme } from '@/components/auth-ui';
import { ConfirmDialog } from '@/components/confirm-dialog';
import { ImageAttachmentList } from '@/components/image-attachment-list';
import {
  Card,
  Chip,
  DangerButton,
  ErrorRetryBox,
  InfoBanner,
  KeyValueRow,
  LoadingBox,
  SectionHeader,
  StatusBadge,
} from '@/components/property-ui';
import { errorMessage } from '@/lib/api';
import { useAuth } from '@/lib/auth';
import { formatDateTimeVi } from '@/lib/contract-api';
import {
  BEN_CHIU_LABEL,
  cancelSuCo,
  getSuCoDetail,
  getSuCoStatusMeta,
  type SuCoDto,
  updateSuCo,
} from '@/lib/operations-api';
import { formatVnd, parseNonNegativeInt } from '@/lib/property-api';

type CostPayerChoice = 'NONE' | BenChiuChiPhi;

export default function SuCoDetailScreen() {
  const router = useRouter();
  const { maSuCo: rawId } = useLocalSearchParams<{ maSuCo: string }>();
  const maSuCo = Number(rawId);
  const { request, session } = useAuth();
  const invalidId = !Number.isInteger(maSuCo) || maSuCo <= 0;

  const [detail, setDetail] = useState<SuCoDto | null>(null);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState('');
  const [accessDenied, setAccessDenied] = useState(false);

  const [nguyenNhan, setNguyenNhan] = useState('');
  const [ketQua, setKetQua] = useState('');
  const [chiPhiText, setChiPhiText] = useState('');
  const [payerChoice, setPayerChoice] = useState<CostPayerChoice>('NONE');

  const [busy, setBusy] = useState(false);
  const [actionError, setActionError] = useState('');
  const [statusMessage, setStatusMessage] = useState('');
  const [cancelConfirmOpen, setCancelConfirmOpen] = useState(false);

  const hydrateForm = useCallback((row: SuCoDto) => {
    setNguyenNhan(row.nguyenNhan ?? '');
    setKetQua(row.ketQua ?? '');
    setChiPhiText(row.chiPhi !== null ? String(row.chiPhi) : '');
    setPayerChoice(row.benChiuChiPhi ?? 'NONE');
  }, []);

  const fetchDetail = useCallback(async () => {
    const row = await getSuCoDetail(request, maSuCo);
    return row;
  }, [maSuCo, request]);

  const reload = useCallback(() => {
    if (invalidId) return;
    setLoading(true);
    setLoadError('');
    setAccessDenied(false);
    void fetchDetail()
      .then((row) => {
        setDetail(row);
        hydrateForm(row);
        setAccessDenied(false);
      })
      .catch((err) => {
        setLoadError(errorMessage(err));
        setAccessDenied(isAccessUnavailableError(err));
      })
      .finally(() => setLoading(false));
  }, [fetchDetail, hydrateForm, invalidId]);

  useFocusEffect(
    useCallback(() => {
      if (invalidId) return;
      let active = true;
      void fetchDetail()
        .then((row) => {
          if (!active) return;
          setDetail(row);
          hydrateForm(row);
          setLoadError('');
          setAccessDenied(false);
        })
        .catch((err) => {
          if (!active) return;
          setLoadError(errorMessage(err));
          setAccessDenied(isAccessUnavailableError(err));
        })
        .finally(() => {
          if (active) setLoading(false);
        });
      return () => {
        active = false;
      };
    }, [fetchDetail, hydrateForm, invalidId]),
  );

  async function handleSave(targetStatus?: TrangThaiSuCo) {
    if (!detail || busy) return;
    setActionError('');
    setStatusMessage('');

    const body: {
      trangThai?: TrangThaiSuCo;
      nguyenNhan: string | null;
      ketQua: string | null;
      chiPhi?: number | null;
      benChiuChiPhi?: BenChiuChiPhi | null;
    } = {
      ...(targetStatus ? { trangThai: targetStatus } : {}),
      nguyenNhan: nguyenNhan.trim() || null,
      ketQua: ketQua.trim() || null,
    };

    if (!detail.daTinhVaoPhieu) {
      if (payerChoice === 'NONE') {
        if (chiPhiText.trim() !== '') {
          const parsed = parseNonNegativeInt(chiPhiText);
          if (parsed !== null && parsed > 0) {
            setActionError('Vui lòng chọn bên chịu chi phí (Chủ trọ hoặc Khách thuê).');
            return;
          }
        }
        body.chiPhi = null;
        body.benChiuChiPhi = null;
      } else {
        const parsed = parseNonNegativeInt(chiPhiText);
        if (parsed === null || parsed <= 0) {
          setActionError('Vui lòng nhập chi phí lớn hơn 0 đồng.');
          return;
        }
        body.chiPhi = parsed;
        body.benChiuChiPhi = payerChoice;
      }
    }

    setBusy(true);
    try {
      const updated = await updateSuCo(request, detail.maSuCo, body);
      setDetail(updated);
      hydrateForm(updated);
      setStatusMessage(
        targetStatus === TrangThaiSuCo.HOAN_TAT
          ? 'Đã hoàn tất xử lý sự cố.'
          : targetStatus === TrangThaiSuCo.DANG_XU_LY
            ? 'Đã tiếp nhận xử lý sự cố.'
            : 'Đã lưu cập nhật sự cố.',
      );
    } catch (err) {
      setActionError(errorMessage(err));
    } finally {
      setBusy(false);
    }
  }

  async function handleCancel() {
    if (!detail || busy) return;
    setCancelConfirmOpen(false);
    setActionError('');
    setBusy(true);
    try {
      const canceled = await cancelSuCo(request, detail.maSuCo);
      setDetail(canceled);
      hydrateForm(canceled);
      setStatusMessage('Đã hủy yêu cầu sự cố.');
    } catch (err) {
      setActionError(errorMessage(err));
    } finally {
      setBusy(false);
    }
  }

  const canChargeTenant =
    detail !== null &&
    detail.maHopDong !== null &&
    detail.hopDongTrangThai === TrangThaiHopDong.DANG_HIEU_LUC;
  const showLandlordForm =
    detail !== null && session?.vaiTro === VaiTro.CHU_TRO && detail.coTheCapNhat;

  if (invalidId) {
    return (
      <Screen title="Chi tiết sự cố">
        <AccessUnavailableView message="Mã sự cố không hợp lệ." />
      </Screen>
    );
  }

  return (
    <Screen title="Chi tiết sự cố">
      {loading && !detail ? <LoadingBox /> : null}
      {!loading && loadError && !detail ? (
        accessDenied ? (
          <AccessUnavailableView message={loadError} />
        ) : (
          <ErrorRetryBox message={loadError} onRetry={reload} />
        )
      ) : null}

      {detail ? (
        <>
          <Card>
            <View style={styles.headerRow}>
              <Text style={styles.roomTitle}>
                Phòng {detail.tenPhong} • {detail.tenNhaTro}
              </Text>
              <StatusBadge meta={getSuCoStatusMeta(detail.trangThai)} />
            </View>
            <KeyValueRow label="Người báo" value={detail.nguoiBaoHoTen} />
            <KeyValueRow label="Thời điểm báo" value={formatDateTimeVi(detail.ngayTao)} />
            {detail.ngayHoanTat ? (
              <KeyValueRow label="Hoàn tất lúc" value={formatDateTimeVi(detail.ngayHoanTat)} />
            ) : null}
            <View style={styles.descBox}>
              <Text style={styles.descLabel}>Mô tả sự cố</Text>
              <Text style={styles.descText}>{detail.moTa}</Text>
            </View>
            {detail.hinhAnh.length > 0 ? (
              <ImageAttachmentList
                label="Ảnh đính kèm"
                paths={detail.hinhAnh.map((img) => img.duongDan)}
                editable={false}
              />
            ) : null}
          </Card>

          {detail.nguyenNhan ||
          detail.ketQua ||
          detail.chiPhi !== null ||
          detail.daTinhVaoPhieu ? (
            <Card>
              <SectionHeader title="Kết quả & chi phí" />
              {detail.nguyenNhan ? (
                <KeyValueRow label="Nguyên nhân" value={detail.nguyenNhan} />
              ) : null}
              {detail.ketQua ? <KeyValueRow label="Kết quả" value={detail.ketQua} /> : null}
              <KeyValueRow
                label="Chi phí"
                value={detail.chiPhi !== null ? formatVnd(detail.chiPhi) : 'Không phát sinh'}
              />
              {detail.benChiuChiPhi ? (
                <KeyValueRow
                  label="Bên chịu"
                  value={BEN_CHIU_LABEL[detail.benChiuChiPhi]}
                />
              ) : null}
              {detail.daTinhVaoPhieu && detail.maPhieuLienQuan ? (
                <Button
                  title={`Xem phiếu báo phí #${detail.maPhieuLienQuan}`}
                  secondary
                  onPress={() => router.push(`/thu-phi/phieu/${detail.maPhieuLienQuan}`)}
                />
              ) : null}
            </Card>
          ) : null}

          <FormStatus message={statusMessage} />
          <FormError message={actionError} />

          {showLandlordForm ? (
            <Card>
              <SectionHeader title="Xử lý sự cố (Chủ trọ)" />

              {detail.trangThai === TrangThaiSuCo.MOI ? (
                <Button
                  title={busy ? 'Đang cập nhật…' : 'Tiếp nhận xử lý'}
                  disabled={busy}
                  onPress={() => void handleSave(TrangThaiSuCo.DANG_XU_LY)}
                />
              ) : null}

              <TextField
                label="Nguyên nhân"
                value={nguyenNhan}
                onChangeText={setNguyenNhan}
                placeholder="Ghi nhận nguyên nhân sự cố"
                autoCapitalize="sentences"
                maxLength={OPERATIONS_CONFIG.SU_CO_TEXT_MAX_LENGTH}
                editable={!busy}
              />

              <TextField
                label="Kết quả xử lý"
                value={ketQua}
                onChangeText={setKetQua}
                placeholder="Ví dụ: Đã thay mới thiết bị"
                autoCapitalize="sentences"
                maxLength={OPERATIONS_CONFIG.SU_CO_TEXT_MAX_LENGTH}
                editable={!busy}
              />

              {detail.daTinhVaoPhieu ? (
                <InfoBanner
                  message={`Chi phí sự cố đã được đưa vào phiếu #${detail.maPhieuLienQuan}, không thể chỉnh sửa chi phí hoặc bên chịu chi phí.`}
                />
              ) : (
                <>
                  <View style={styles.fieldGroup}>
                    <Text style={styles.label}>Bên chịu chi phí</Text>
                    <View style={styles.chipRow}>
                      <Chip
                        label="Không phát sinh"
                        selected={payerChoice === 'NONE'}
                        disabled={busy}
                        onPress={() => {
                          setPayerChoice('NONE');
                          setChiPhiText('');
                        }}
                      />
                      <Chip
                        label="Chủ trọ chịu"
                        selected={payerChoice === BenChiuChiPhi.CHU_TRO}
                        disabled={busy}
                        onPress={() => setPayerChoice(BenChiuChiPhi.CHU_TRO)}
                      />
                      <Chip
                        label="Khách thuê chịu"
                        selected={payerChoice === BenChiuChiPhi.KHACH_THUE}
                        disabled={busy || !canChargeTenant}
                        onPress={() => setPayerChoice(BenChiuChiPhi.KHACH_THUE)}
                      />
                    </View>
                    {!canChargeTenant ? (
                      <Text style={styles.helperHint}>
                        {detail.maHopDong === null
                          ? 'Phòng chưa có hợp đồng hiệu lực lúc tạo sự cố nên không thể gán chi phí cho Khách thuê.'
                          : 'Hợp đồng của sự cố đã thanh lý nên không thể gán chi phí cho Khách thuê.'}
                      </Text>
                    ) : null}
                  </View>

                  {payerChoice !== 'NONE' ? (
                    <TextField
                      label="Chi phí sửa chữa (đồng) *"
                      value={chiPhiText}
                      onChangeText={setChiPhiText}
                      placeholder="Ví dụ: 250000"
                      keyboardType="numeric"
                      editable={!busy}
                    />
                  ) : null}
                </>
              )}

              <View style={styles.buttonStack}>
                <Button
                  title={busy ? 'Đang lưu…' : 'Lưu cập nhật'}
                  secondary={detail.trangThai !== TrangThaiSuCo.HOAN_TAT}
                  disabled={busy}
                  onPress={() => void handleSave()}
                />
                {detail.trangThai !== TrangThaiSuCo.HOAN_TAT ? (
                  <Button
                    title={busy ? 'Đang xử lý…' : 'Hoàn tất xử lý'}
                    disabled={busy}
                    onPress={() => void handleSave(TrangThaiSuCo.HOAN_TAT)}
                  />
                ) : null}
              </View>
            </Card>
          ) : null}

          {detail.coTheHuy ? (
            <DangerButton
              title="Hủy yêu cầu sự cố"
              disabled={busy}
              onPress={() => setCancelConfirmOpen(true)}
            />
          ) : null}

          <ConfirmDialog
            visible={cancelConfirmOpen}
            message="Xác nhận hủy yêu cầu sự cố này? Sự cố đã hủy không thể mở lại."
            confirmTitle="Xác nhận hủy"
            onCancel={() => setCancelConfirmOpen(false)}
            onConfirm={() => void handleCancel()}
          />
        </>
      ) : null}
    </Screen>
  );
}

const { color, font, space } = theme;
const styles = StyleSheet.create({
  headerRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    gap: space.small,
  },
  roomTitle: { flex: 1, fontSize: 17, fontWeight: '700', color: color.text },
  descBox: { gap: 4, paddingTop: 4 },
  descLabel: { fontSize: 14, fontWeight: '600', color: color.muted },
  descText: { fontSize: font.body, color: color.text, lineHeight: 23 },
  fieldGroup: { gap: space.small },
  label: { fontSize: font.body, fontWeight: '600', color: color.text },
  chipRow: { flexDirection: 'row', flexWrap: 'wrap', gap: space.small },
  helperHint: { fontSize: 14, color: color.muted, lineHeight: 20 },
  buttonStack: { gap: space.small },
});
