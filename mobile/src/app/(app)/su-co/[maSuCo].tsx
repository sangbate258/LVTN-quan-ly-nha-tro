// SCR-46, SCR-59
import {
  BenChiuChiPhi,
  OPERATIONS_CONFIG,
  TrangThaiHopDong,
  TrangThaiSuCo,
  VaiTro,
} from '@lvtn/shared';
import { useFocusEffect, useLocalSearchParams, useRouter } from 'expo-router';
import { useCallback, useRef, useState } from 'react';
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
import { useLiveRefresh } from '@/lib/live-sync';
import {
  BEN_CHIU_LABEL,
  cancelSuCo,
  getSuCoDetail,
  getSuCoStatusMeta,
  type SuCoDto,
  updateSuCo,
} from '@/lib/operations-api';
import { formatTenPhongDisplay, formatVnd, parseNonNegativeInt } from '@/lib/property-api';

type CostPayerChoice = 'NONE' | BenChiuChiPhi;

export default function SuCoDetailScreen() {
  const router = useRouter();
  const { maSuCo: rawId } = useLocalSearchParams<{ maSuCo: string }>();
  const maSuCo = Number(rawId);
  const { request, session } = useAuth();
  const invalidId = !Number.isInteger(maSuCo) || maSuCo <= 0;

  const [detail, setDetail] = useState<SuCoDto | null>(null);
  const [loadedId, setLoadedId] = useState<number | null>(null);
  const [loading, setLoading] = useState(false);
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
  const [completeConfirmOpen, setCompleteConfirmOpen] = useState(false);
  const [editingCompleted, setEditingCompleted] = useState(false);

  const hydratedForIdRef = useRef<number | null>(null);
  const reqIdRef = useRef(0);
  const actingRef = useRef(false);

  const isWrongItem = !invalidId && loadedId !== maSuCo;
  const visibleDetail = isWrongItem ? null : detail;
  const effectiveLoading = !invalidId && (isWrongItem || loading);
  const visibleError = isWrongItem ? '' : loadError;
  const visibleAccessDenied = !isWrongItem && accessDenied;
  const visibleActionError = isWrongItem ? '' : actionError;
  const visibleStatusMessage = isWrongItem ? '' : statusMessage;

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
    const reqId = ++reqIdRef.current;
    const targetId = maSuCo;
    setLoading(true);
    setLoadError('');
    setAccessDenied(false);
    void fetchDetail()
      .then((row) => {
        if (reqId !== reqIdRef.current) return;
        setDetail(row);
        setLoadedId(targetId);
        hydrateForm(row);
        setEditingCompleted(false);
        hydratedForIdRef.current = row.maSuCo;
        setAccessDenied(false);
      })
      .catch((err) => {
        if (reqId !== reqIdRef.current) return;
        const denied = isAccessUnavailableError(err);
        setAccessDenied(denied);
        if (denied) setDetail(null);
        setLoadError(errorMessage(err));
        setLoadedId(targetId);
      })
      .finally(() => {
        if (reqId === reqIdRef.current) setLoading(false);
      });
  }, [fetchDetail, hydrateForm, invalidId, maSuCo]);

  useFocusEffect(
    useCallback(() => {
      if (invalidId) return;
      let active = true;
      const reqId = ++reqIdRef.current;
      const targetId = maSuCo;
      void fetchDetail()
        .then((row) => {
          if (!active || reqId !== reqIdRef.current) return;
          setDetail(row);
          if (hydratedForIdRef.current !== row.maSuCo) {
            hydrateForm(row);
            setEditingCompleted(false);
            hydratedForIdRef.current = row.maSuCo;
            setActionError('');
            setStatusMessage('');
            setCancelConfirmOpen(false);
            setCompleteConfirmOpen(false);
          }
          setLoadedId(targetId);
          setLoadError('');
          setAccessDenied(false);
        })
        .catch((err) => {
          if (!active || reqId !== reqIdRef.current) return;
          const denied = isAccessUnavailableError(err);
          setAccessDenied(denied);
          if (denied) setDetail(null);
          setLoadError(errorMessage(err));
          setLoadedId(targetId);
        })
        .finally(() => {
          if (active && reqId === reqIdRef.current) setLoading(false);
        });
      return () => {
        active = false;
      };
    }, [fetchDetail, hydrateForm, invalidId, maSuCo]),
  );

  useLiveRefresh(
    () => {
      const reqId = ++reqIdRef.current;
      const targetId = maSuCo;
      return fetchDetail()
        .then((row) => {
          if (reqId !== reqIdRef.current) return;
          setDetail(row);
          setLoadedId(targetId);
          setLoadError('');
          setAccessDenied(false);
        })
        .catch(() => undefined);
    },
    session?.vaiTro === VaiTro.KHACH_THUE &&
      !invalidId &&
      !loading &&
      !busy &&
      !cancelConfirmOpen,
  );

  async function handleSave(targetStatus?: TrangThaiSuCo) {
    if (!visibleDetail || actingRef.current || busy) return;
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

    if (!visibleDetail.daTinhVaoPhieu) {
      if (payerChoice === 'NONE') {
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

    actingRef.current = true;
    setBusy(true);
    try {
      const updated = await updateSuCo(request, visibleDetail.maSuCo, body);
      setDetail(updated);
      hydrateForm(updated);
      setEditingCompleted(false);
      hydratedForIdRef.current = updated.maSuCo;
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
      actingRef.current = false;
      setBusy(false);
    }
  }

  async function handleCancel() {
    if (!visibleDetail || actingRef.current || busy) return;
    actingRef.current = true;
    setActionError('');
    setStatusMessage('');
    setBusy(true);
    try {
      const canceled = await cancelSuCo(request, visibleDetail.maSuCo);
      setCancelConfirmOpen(false);
      setDetail(canceled);
      hydrateForm(canceled);
      hydratedForIdRef.current = canceled.maSuCo;
      setStatusMessage('Đã hủy yêu cầu sự cố.');
    } catch (err) {
      setCancelConfirmOpen(false);
      setActionError(errorMessage(err));
    } finally {
      actingRef.current = false;
      setBusy(false);
    }
  }

  const canChargeTenant =
    visibleDetail !== null &&
    visibleDetail.maHopDong !== null &&
    visibleDetail.hopDongTrangThai === TrangThaiHopDong.DANG_HIEU_LUC;
  const showLandlordForm =
    visibleDetail !== null && session?.vaiTro === VaiTro.CHU_TRO && visibleDetail.coTheCapNhat;

  if (invalidId) {
    return (
      <Screen title="Chi tiết sự cố" hideTitle>
        <AccessUnavailableView message="Mã sự cố không hợp lệ." />
      </Screen>
    );
  }

  return (
    <Screen title="Chi tiết sự cố" hideTitle>
      {effectiveLoading && !visibleDetail ? <LoadingBox /> : null}
      {visibleAccessDenied ? (
        <AccessUnavailableView
          message={visibleError || 'Bạn không có quyền xem sự cố này hoặc sự cố không tồn tại.'}
        />
      ) : null}
      {!effectiveLoading && visibleError && !visibleDetail && !visibleAccessDenied ? (
        <ErrorRetryBox message={visibleError} onRetry={reload} />
      ) : null}

      {visibleDetail ? (
        <>
          {!effectiveLoading && visibleError ? (
            <View style={{ gap: 8 }}>
              <FormError message={visibleError} />
              <Button title="Thử lại tải lại sự cố" secondary compact onPress={reload} />
            </View>
          ) : null}
          <Card>
            <View style={styles.headerRow}>
              <Text style={styles.roomTitle}>
                {formatTenPhongDisplay(visibleDetail.tenPhong)}
              </Text>
              <StatusBadge meta={getSuCoStatusMeta(visibleDetail.trangThai)} />
            </View>
            <KeyValueRow label="Người báo" value={visibleDetail.nguoiBaoHoTen} />
            <KeyValueRow label="Thời điểm báo" value={formatDateTimeVi(visibleDetail.ngayTao)} />
            {visibleDetail.ngayHoanTat ? (
              <KeyValueRow label="Hoàn tất lúc" value={formatDateTimeVi(visibleDetail.ngayHoanTat)} />
            ) : null}
            <View style={styles.descBox}>
              <Text style={styles.descLabel}>Mô tả sự cố</Text>
              <Text style={styles.descText}>{visibleDetail.moTa}</Text>
            </View>
            {visibleDetail.hinhAnh.length > 0 ? (
              <ImageAttachmentList
                label="Ảnh đính kèm"
                paths={visibleDetail.hinhAnh.map((img) => img.duongDan)}
                editable={false}
              />
            ) : null}
          </Card>

          {visibleDetail.nguyenNhan ||
          visibleDetail.ketQua ||
          visibleDetail.chiPhi !== null ||
          visibleDetail.daTinhVaoPhieu ? (
            <Card>
              <SectionHeader title="Kết quả & chi phí" />
              {visibleDetail.nguyenNhan ? (
                <KeyValueRow label="Nguyên nhân" value={visibleDetail.nguyenNhan} />
              ) : null}
              {visibleDetail.ketQua ? <KeyValueRow label="Kết quả" value={visibleDetail.ketQua} /> : null}
              <KeyValueRow
                label="Chi phí"
                value={visibleDetail.chiPhi !== null ? formatVnd(visibleDetail.chiPhi) : 'Không phát sinh'}
              />
              {visibleDetail.benChiuChiPhi ? (
                <KeyValueRow
                  label="Bên chịu"
                  value={BEN_CHIU_LABEL[visibleDetail.benChiuChiPhi]}
                />
              ) : null}
              {visibleDetail.daTinhVaoPhieu && visibleDetail.maPhieuLienQuan ? (
                <Button
                  title="Xem phiếu báo phí liên quan"
                  secondary
                  onPress={() => router.push(`/thu-phi/phieu/${visibleDetail.maPhieuLienQuan}`)}
                />
              ) : null}
            </Card>
          ) : null}

          <FormStatus message={visibleStatusMessage} />
          <FormError message={visibleActionError} />

          {showLandlordForm && visibleDetail.trangThai === TrangThaiSuCo.HOAN_TAT && !editingCompleted ? (
            <Button
              title="Chỉnh sửa kết quả xử lý"
              secondary
              disabled={busy}
              onPress={() => setEditingCompleted(true)}
            />
          ) : null}

          {showLandlordForm &&
          (visibleDetail.trangThai !== TrangThaiSuCo.HOAN_TAT || editingCompleted) ? (
            <Card>
              <SectionHeader title="Xử lý sự cố (Chủ trọ)" />

              {visibleDetail.trangThai === TrangThaiSuCo.MOI ? (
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

              {visibleDetail.daTinhVaoPhieu ? (
                <InfoBanner
                  message="Chi phí sự cố đã được đưa vào phiếu báo phí, không thể chỉnh sửa chi phí hoặc bên chịu chi phí."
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
                        {visibleDetail.maHopDong === null
                          ? 'Phòng chưa có hợp đồng hiệu lực lúc tạo sự cố nên không thể gán chi phí cho Khách thuê.'
                          : 'Hợp đồng của sự cố đã thanh lý nên không thể gán chi phí cho Khách thuê.'}
                      </Text>
                    ) : null}
                  </View>

                  {payerChoice !== 'NONE' ? (
                    <TextField
                      label="Chi phí sửa chữa (đồng) *"
                      money
                      value={chiPhiText}
                      onChangeText={setChiPhiText}
                      placeholder="Ví dụ: 250.000"
                      editable={!busy}
                    />
                  ) : null}
                </>
              )}

              <View style={styles.buttonStack}>
                <Button
                  title={busy ? 'Đang lưu…' : 'Lưu cập nhật'}
                  secondary={visibleDetail.trangThai !== TrangThaiSuCo.HOAN_TAT}
                  disabled={busy}
                  onPress={() => void handleSave()}
                />
                {visibleDetail.trangThai !== TrangThaiSuCo.HOAN_TAT ? (
                  <Button
                    title={busy ? 'Đang xử lý…' : 'Hoàn tất xử lý'}
                    disabled={busy}
                    onPress={() => {
                      if (visibleDetail.trangThai === TrangThaiSuCo.MOI) {
                        setCompleteConfirmOpen(true);
                      } else {
                        void handleSave(TrangThaiSuCo.HOAN_TAT);
                      }
                    }}
                  />
                ) : (
                  <Button
                    title="Hủy chỉnh sửa"
                    variant="ghost"
                    disabled={busy}
                    onPress={() => {
                      hydrateForm(visibleDetail);
                      setActionError('');
                      setEditingCompleted(false);
                    }}
                  />
                )}
              </View>
            </Card>
          ) : null}

          {visibleDetail.coTheHuy ? (
            <Button
              title="Hủy yêu cầu sự cố"
              variant="danger"
              disabled={busy}
              onPress={() => setCancelConfirmOpen(true)}
            />
          ) : null}

          <ConfirmDialog
            visible={cancelConfirmOpen}
            destructive
            message="Xác nhận hủy yêu cầu sự cố này? Sự cố đã hủy không thể mở lại."
            confirmTitle={busy ? 'Đang hủy…' : 'Xác nhận hủy'}
            busy={busy}
            onCancel={() => {
              if (!busy) setCancelConfirmOpen(false);
            }}
            onConfirm={() => void handleCancel()}
          />

          <ConfirmDialog
            visible={completeConfirmOpen}
            title="Hoàn tất sự cố ngay?"
            message="Sự cố này vẫn đang ở trạng thái Mới (chưa chuyển qua Đang xử lý). Xác nhận chuyển thẳng sang Hoàn tất xử lý?"
            confirmTitle={busy ? 'Đang xử lý…' : 'Xác nhận hoàn tất'}
            busy={busy}
            onCancel={() => {
              if (!busy) setCompleteConfirmOpen(false);
            }}
            onConfirm={() => {
              setCompleteConfirmOpen(false);
              void handleSave(TrangThaiSuCo.HOAN_TAT);
            }}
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
