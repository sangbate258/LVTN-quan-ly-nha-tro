// SCR-32
import { BILLING_CONFIG, TrangThaiDuyet } from '@lvtn/shared';
import { Stack, useFocusEffect, useLocalSearchParams } from 'expo-router';
import { useCallback, useRef, useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';

import { AuditLogModal } from '@/components/audit-log-modal';
import {
  Body,
  Button,
  DialogModal,
  FormError,
  FormStatus,
  Screen,
  TextField,
  theme,
} from '@/components/auth-ui';
import { ImageAttachmentList } from '@/components/image-attachment-list';
import {
  Card,
  ErrorRetryBox,
  InfoBanner,
  KeyValueRow,
  LoadingBox,
} from '@/components/property-ui';
import { errorMessage } from '@/lib/api';
import { useAuth } from '@/lib/auth';
import {
  approveChiSo,
  createChiSo,
  currentKyThangVN,
  formatKyThangVi,
  getChiSoDetail,
  listChiSo,
  rejectChiSo,
  updateChiSo,
  type ChiSoDetailDto,
  type ChiSoListItemDto,
} from '@/lib/billing-api';
import { formatDateVi } from '@/lib/contract-api';
import { useNhaTro } from '@/lib/nha-tro-context';
import { formatTenPhongDisplay, getPhongDetail, parseStrictNonNegativeInt } from '@/lib/property-api';

export default function MeterRecordScreen() {
  const params = useLocalSearchParams<{
    maPhong: string;
    kyThang?: string;
    maChiSo?: string;
  }>();
  const { request } = useAuth();
  const { selectedHouseId, loading: houseLoading } = useNhaTro();

  const maPhong = Number(params.maPhong);
  const kyThang =
    typeof params.kyThang === 'string' && /^\d{4}-(0[1-9]|1[0-2])$/.test(params.kyThang)
      ? params.kyThang
      : currentKyThangVN();
  const maChiSoParam = params.maChiSo ? Number(params.maChiSo) : null;

  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [statusMessage, setStatusMessage] = useState('');

  const [roomItem, setRoomItem] = useState<ChiSoListItemDto | null>(null);
  const [fallbackRoomName, setFallbackRoomName] = useState<string | null>(null);
  const [detail, setDetail] = useState<ChiSoDetailDto | null>(null);
  const [chiSoDienText, setChiSoDienText] = useState('');
  const [chiSoNuocText, setChiSoNuocText] = useState('');
  const [hinhAnhDienList, setHinhAnhDienList] = useState<string[]>([]);
  const [hinhAnhNuocList, setHinhAnhNuocList] = useState<string[]>([]);
  const [lyDo, setLyDo] = useState('');
  const [saving, setSaving] = useState(false);
  const [uploadingDien, setUploadingDien] = useState(false);
  const [uploadingNuoc, setUploadingNuoc] = useState(false);
  const [auditOpen, setAuditOpen] = useState(false);
  const [rejectModalOpen, setRejectModalOpen] = useState(false);
  const [rejectReason, setRejectReason] = useState('');
  const [rejectError, setRejectError] = useState('');
  const [rejecting, setRejecting] = useState(false);
  const [createdPendingReloadId, setCreatedPendingReloadId] = useState<number | null>(null);
  const createdPendingReloadIdRef = useRef<number | null>(null);
  const savingRef = useRef(false);
  const rejectingRef = useRef(false);
  const uploadingImage = uploadingDien || uploadingNuoc;

  const setPendingReloadId = useCallback((id: number | null) => {
    createdPendingReloadIdRef.current = id;
    setCreatedPendingReloadId(id);
  }, []);

  const loadData = useCallback(async () => {
    if (!Number.isInteger(maPhong) || maPhong <= 0) {
      throw new Error('Mã phòng không hợp lệ.');
    }
    let foundItem: ChiSoListItemDto | null = null;
    let roomNameFallback: string | null = null;
    if (selectedHouseId !== null) {
      const listRes = await listChiSo(request, selectedHouseId, kyThang);
      foundItem = listRes.danhSach.find((r) => r.maPhong === maPhong) ?? null;
    }
    if (!foundItem) {
      const roomDetail = await getPhongDetail(request, maPhong);
      roomNameFallback = roomDetail.tenPhong;
      if (roomDetail.maNhaTro !== selectedHouseId) {
        const listRes = await listChiSo(request, roomDetail.maNhaTro, kyThang);
        foundItem = listRes.danhSach.find((r) => r.maPhong === maPhong) ?? null;
      }
    }
    const targetChiSoId =
      maChiSoParam && Number.isInteger(maChiSoParam) && maChiSoParam > 0
        ? maChiSoParam
        : (createdPendingReloadIdRef.current ?? foundItem?.banGhi?.maChiSo ?? null);
    const chiSoDetail = targetChiSoId ? await getChiSoDetail(request, targetChiSoId) : null;
    return { foundItem, chiSoDetail, roomNameFallback };
  }, [kyThang, maChiSoParam, maPhong, request, selectedHouseId]);

  const applyMeterData = useCallback(
    (
      foundItem: ChiSoListItemDto | null,
      chiSoDetail: ChiSoDetailDto | null,
      roomNameFallback: string | null = null,
    ) => {
      if (chiSoDetail) setPendingReloadId(null);
      setRoomItem(foundItem);
      setFallbackRoomName(roomNameFallback);
      setDetail(chiSoDetail);
      const isRejectedDetail = chiSoDetail?.trangThai === TrangThaiDuyet.TU_CHOI;
      setChiSoDienText(
        !isRejectedDetail && chiSoDetail?.chiSoDien !== null && chiSoDetail?.chiSoDien !== undefined
          ? String(chiSoDetail.chiSoDien)
          : '',
      );
      setChiSoNuocText(
        !isRejectedDetail && chiSoDetail?.chiSoNuoc !== null && chiSoDetail?.chiSoNuoc !== undefined
          ? String(chiSoDetail.chiSoNuoc)
          : '',
      );
      setHinhAnhDienList(isRejectedDetail ? [] : (chiSoDetail?.hinhAnhDien ?? []));
      setHinhAnhNuocList(isRejectedDetail ? [] : (chiSoDetail?.hinhAnhNuoc ?? []));
      setLyDo('');
      setError('');
    },
    [setPendingReloadId],
  );

  function refreshData() {
    setError('');
    setLoading(true);
    void loadData()
      .then(({ foundItem, chiSoDetail, roomNameFallback }) =>
        applyMeterData(foundItem, chiSoDetail, roomNameFallback),
      )
      .catch((err) => setError(errorMessage(err)))
      .finally(() => setLoading(false));
  }

  useFocusEffect(
    useCallback(() => {
      let active = true;
      loadData()
        .then(({ foundItem, chiSoDetail, roomNameFallback }) => {
          if (!active) return;
          applyMeterData(foundItem, chiSoDetail, roomNameFallback);
        })
        .catch((err) => {
          if (active) setError(errorMessage(err));
        })
        .finally(() => {
          if (active) setLoading(false);
        });

      return () => {
        active = false;
      };
    }, [applyMeterData, loadData]),
  );

  const detailStatus = detail?.trangThai ?? TrangThaiDuyet.DA_DUYET;
  const isPendingApproval = detail !== null && detailStatus === TrangThaiDuyet.CHO_DUYET;
  const isRejectedSubmission = detail !== null && detailStatus === TrangThaiDuyet.TU_CHOI;
  const canDien =
    (roomItem?.canDien ?? false) || (!isRejectedSubmission && detail?.chiSoDien != null);
  const canNuoc =
    (roomItem?.canNuoc ?? false) || (!isRejectedSubmission && detail?.chiSoNuoc != null);
  const prevDien = detail ? detail.chiSoDienTruoc : (roomItem?.chiSoDienTruoc ?? null);
  const prevNuoc = detail ? detail.chiSoNuocTruoc : (roomItem?.chiSoNuocTruoc ?? null);
  const coTheSua = detail ? detail.coTheSua : true;

  const parsedDienPreview = chiSoDienText.trim() ? parseStrictNonNegativeInt(chiSoDienText) : null;
  const dienDelta =
    parsedDienPreview !== null && prevDien !== null && parsedDienPreview >= prevDien
      ? parsedDienPreview - prevDien
      : null;
  const parsedNuocPreview = chiSoNuocText.trim() ? parseStrictNonNegativeInt(chiSoNuocText) : null;
  const nuocDelta =
    parsedNuocPreview !== null && prevNuoc !== null && parsedNuocPreview >= prevNuoc
      ? parsedNuocPreview - prevNuoc
      : null;

  async function handleSubmit() {
    if (savingRef.current) return;
    setError('');
    setStatusMessage('');

    let nextDien: number | null = null;
    if (canDien) {
      nextDien = parseStrictNonNegativeInt(chiSoDienText);
      if (nextDien === null || nextDien > 99_999_999) {
        setError('Vui lòng nhập chỉ số điện là số nguyên từ 0 đến 99.999.999.');
        return;
      }
      if (prevDien !== null && nextDien < prevDien) {
        setError(
          `Chỉ số điện mới (${nextDien}) không được nhỏ hơn chỉ số kỳ trước (${prevDien}).`,
        );
        return;
      }
    }

    let nextNuoc: number | null = null;
    if (canNuoc) {
      nextNuoc = parseStrictNonNegativeInt(chiSoNuocText);
      if (nextNuoc === null || nextNuoc > 99_999_999) {
        setError('Vui lòng nhập chỉ số nước là số nguyên từ 0 đến 99.999.999.');
        return;
      }
      if (prevNuoc !== null && nextNuoc < prevNuoc) {
        setError(
          `Chỉ số nước mới (${nextNuoc}) không được nhỏ hơn chỉ số kỳ trước (${prevNuoc}).`,
        );
        return;
      }
    }

    savingRef.current = true;
    setSaving(true);
    try {
      if (detail && isPendingApproval) {
        await approveChiSo(request, detail.maChiSo, {
          ...(canDien ? { chiSoDien: nextDien, hinhAnhDien: hinhAnhDienList } : {}),
          ...(canNuoc ? { chiSoNuoc: nextNuoc, hinhAnhNuoc: hinhAnhNuocList } : {}),
        });
        try {
          const { foundItem, chiSoDetail } = await loadData();
          applyMeterData(foundItem, chiSoDetail);
          setStatusMessage('Đã duyệt và chốt chỉ số điện nước thành công.');
        } catch (reloadErr) {
          setStatusMessage('Đã duyệt và chốt chỉ số điện nước thành công.');
          setError('Không thể tải lại thông tin mới nhất: ' + errorMessage(reloadErr));
        }
      } else if (detail && !isRejectedSubmission) {
        const trimmedLyDo = lyDo.trim();
        await updateChiSo(request, detail.maChiSo, {
          ...(canDien ? { chiSoDien: nextDien, hinhAnhDien: hinhAnhDienList } : {}),
          ...(canNuoc ? { chiSoNuoc: nextNuoc, hinhAnhNuoc: hinhAnhNuocList } : {}),
          ...(trimmedLyDo ? { lyDo: trimmedLyDo } : {}),
        });
        try {
          const { foundItem, chiSoDetail } = await loadData();
          applyMeterData(foundItem, chiSoDetail);
          setStatusMessage('Đã cập nhật chỉ số điện nước và ghi nhật ký thay đổi.');
        } catch (reloadErr) {
          setStatusMessage('Đã cập nhật chỉ số điện nước và ghi nhật ký thay đổi.');
          setError('Không thể tải lại thông tin mới nhất: ' + errorMessage(reloadErr));
        }
      } else if (createdPendingReloadIdRef.current !== null) {
        const fullDetail = await getChiSoDetail(request, createdPendingReloadIdRef.current);
        setPendingReloadId(null);
        applyMeterData(roomItem, fullDetail);
        setStatusMessage('Đã chốt chỉ số điện nước thành công.');
      } else {
        const created = await createChiSo(request, maPhong, {
          kyThang,
          chiSoDien: canDien ? nextDien : null,
          chiSoNuoc: canNuoc ? nextNuoc : null,
          hinhAnhDien: canDien ? hinhAnhDienList : [],
          hinhAnhNuoc: canNuoc ? hinhAnhNuocList : [],
        });
        try {
          const fullDetail = await getChiSoDetail(request, created.maChiSo);
          setPendingReloadId(null);
          applyMeterData(roomItem, fullDetail);
          setStatusMessage('Đã chốt chỉ số điện nước thành công.');
        } catch (reloadErr) {
          setPendingReloadId(created.maChiSo);
          setStatusMessage('Đã chốt chỉ số điện nước thành công.');
          setError('Không thể tải chi tiết chỉ số vừa chốt: ' + errorMessage(reloadErr));
        }
      }
    } catch (err) {
      setError(errorMessage(err));
    } finally {
      savingRef.current = false;
      setSaving(false);
    }
  }

  async function handleConfirmReject() {
    if (!detail || rejectingRef.current || rejecting) return;
    const reason = rejectReason.trim();
    if (!reason) {
      setRejectError('Vui lòng nhập lý do từ chối chỉ số.');
      return;
    }
    rejectingRef.current = true;
    setRejectError('');
    setRejecting(true);
    try {
      await rejectChiSo(request, detail.maChiSo, reason);
      setRejectModalOpen(false);
      setRejectReason('');
      const { foundItem, chiSoDetail } = await loadData();
      applyMeterData(foundItem, chiSoDetail);
      setStatusMessage('Đã từ chối chỉ số khách gửi và gửi thông báo tới khách thuê.');
    } catch (err) {
      setRejectError(errorMessage(err));
    } finally {
      rejectingRef.current = false;
      setRejecting(false);
    }
  }

  const screenTitle = isPendingApproval
    ? 'Duyệt chỉ số khách gửi'
    : detail && !isRejectedSubmission
      ? 'Chi tiết & sửa chỉ số'
      : 'Chốt chỉ số điện nước';
  return (
    <Screen title={screenTitle} hideTitle>
      <Stack.Screen options={{ title: screenTitle }} />
      {loading || (houseLoading && !roomItem && !detail) ? (
        <LoadingBox label="Đang tải thông tin công tơ…" />
      ) : error && !roomItem && !detail ? (
        <ErrorRetryBox
          message={error}
          onRetry={refreshData}
        />
      ) : (
        <View style={styles.stack}>
          <Card>
            <KeyValueRow
              label="Phòng"
              value={
                detail?.tenPhong ?? roomItem?.tenPhong ?? fallbackRoomName
                  ? formatTenPhongDisplay(
                      (detail?.tenPhong ?? roomItem?.tenPhong ?? fallbackRoomName)!,
                    )
                  : '—'
              }
            />
            <KeyValueRow label="Kỳ ghi" value={formatKyThangVi(kyThang)} />
            {roomItem?.nguoiDungTen ? (
              <KeyValueRow label="Người đại diện" value={roomItem.nguoiDungTen} />
            ) : null}
            {detail ? <KeyValueRow label="Ngày ghi" value={formatDateVi(detail.ngayGhi)} /> : null}
          </Card>

          {isPendingApproval ? (
            <InfoBanner
              message={`Khách thuê ${detail.tenNguoiGui ?? 'của phòng'} vừa gửi chỉ số này, đang chờ bạn duyệt. Bạn có thể kiểm tra/sửa số rồi bấm Duyệt & chốt.`}
            />
          ) : isRejectedSubmission ? (
            <InfoBanner
              tone="warning"
              message={`Chỉ số khách gửi trước đó đã bị từ chối${detail.lyDoTuChoi ? `: ${detail.lyDoTuChoi}` : ''}. Nhập chỉ số mới bên dưới để chốt chính thức.`}
            />
          ) : !coTheSua ? (
            <InfoBanner
              tone="warning"
              message="Chỉ số này đã được tính vào phiếu báo phí Đã phát hành nên không thể chỉnh sửa."
            />
          ) : null}

          {!canDien && !canNuoc ? (
            <InfoBanner
              tone="warning"
              message="Phòng này hiện chưa có dịch vụ điện hoặc nước tính theo chỉ số công tơ trên hợp đồng."
            />
          ) : (
            <Card>
              {canDien ? (
                <View style={styles.group}>
                  <Text style={styles.groupTitle}>Công tơ điện</Text>
                  <Body>Chỉ số chốt lần trước: {prevDien ?? 'Chưa có'}</Body>
                  <TextField
                    label="Chỉ số điện mới"
                    value={chiSoDienText}
                    onChangeText={setChiSoDienText}
                    keyboardType="number-pad"
                    editable={coTheSua && !saving}
                    placeholder="Nhập số công tơ điện"
                  />
                  {dienDelta !== null ? (
                    <Body>Tiêu thụ dự kiến: {dienDelta} kWh</Body>
                  ) : null}
                  <ImageAttachmentList
                    label="Ảnh công tơ điện (tùy chọn)"
                    paths={hinhAnhDienList}
                    folder="chi-so"
                    maxImages={BILLING_CONFIG.METER_MAX_IMAGES}
                    editable={coTheSua}
                    disabled={saving}
                    emptyText="Chưa đính kèm ảnh công tơ điện."
                    onUploadingChange={setUploadingDien}
                    onChange={setHinhAnhDienList}
                  />
                </View>
              ) : null}

              {canNuoc ? (
                <View style={styles.group}>
                  <Text style={styles.groupTitle}>Công tơ nước</Text>
                  <Body>Chỉ số chốt lần trước: {prevNuoc ?? 'Chưa có'}</Body>
                  <TextField
                    label="Chỉ số nước mới"
                    value={chiSoNuocText}
                    onChangeText={setChiSoNuocText}
                    keyboardType="number-pad"
                    editable={coTheSua && !saving}
                    placeholder="Nhập số đồng hồ nước"
                  />
                  {nuocDelta !== null ? (
                    <Body>Tiêu thụ dự kiến: {nuocDelta} m³</Body>
                  ) : null}
                  <ImageAttachmentList
                    label="Ảnh đồng hồ nước (tùy chọn)"
                    paths={hinhAnhNuocList}
                    folder="chi-so"
                    maxImages={BILLING_CONFIG.METER_MAX_IMAGES}
                    editable={coTheSua}
                    disabled={saving}
                    emptyText="Chưa đính kèm ảnh đồng hồ nước."
                    onUploadingChange={setUploadingNuoc}
                    onChange={setHinhAnhNuocList}
                  />
                </View>
              ) : null}

              {detail && !isPendingApproval && !isRejectedSubmission && coTheSua ? (
                <TextField
                  label="Lý do chỉnh sửa (tùy chọn)"
                  value={lyDo}
                  onChangeText={setLyDo}
                  editable={!saving}
                  autoCapitalize="sentences"
                  maxLength={255}
                  placeholder="Ví dụ: Nhập nhầm một chữ số"
                />
              ) : null}
            </Card>
          )}

          <FormStatus message={statusMessage} />
          <FormError message={error} />

          {coTheSua && (canDien || canNuoc) ? (
            <Button
              title={
                saving
                  ? 'Đang lưu…'
                  : uploadingImage
                    ? 'Đang tải ảnh lên…'
                    : createdPendingReloadId !== null
                      ? 'Tải lại chi tiết chỉ số'
                      : isPendingApproval
                        ? 'Duyệt & chốt chỉ số'
                        : detail && !isRejectedSubmission
                          ? 'Lưu thay đổi chỉ số'
                          : 'Chốt chỉ số'
              }
              disabled={saving || uploadingImage || rejecting}
              onPress={handleSubmit}
            />
          ) : null}

          {isPendingApproval && !saving ? (
            <Button
              title="Từ chối chỉ số khách gửi"
              variant="danger"
              disabled={uploadingImage || rejecting}
              onPress={() => {
                setRejectReason('');
                setRejectError('');
                setRejectModalOpen(true);
              }}
            />
          ) : null}

          {detail && detail.nhatKyThayDoi.length > 0 ? (
            <Button
              title={`Xem nhật ký sửa chỉ số (${detail.nhatKyThayDoi.length})`}
              secondary
              onPress={() => setAuditOpen(true)}
            />
          ) : null}

          <AuditLogModal
            visible={auditOpen}
            logs={detail?.nhatKyThayDoi ?? []}
            title="Nhật ký sửa chỉ số điện nước"
            emptyText="Chỉ số này chưa có lần chỉnh sửa nào."
            onClose={() => setAuditOpen(false)}
          />

          {rejectModalOpen ? (
            <DialogModal
              maxWidth={420}
              onRequestClose={() => {
                if (!rejecting) setRejectModalOpen(false);
              }}
            >
              <View style={styles.rejectModalBox}>
                <Text accessibilityRole="header" style={styles.groupTitle}>
                  Từ chối chỉ số khách gửi
                </Text>
                <Body>
                  Khách thuê sẽ nhận được thông báo và có thể chụp ảnh / gửi lại chỉ số mới.
                </Body>
                <TextField
                  label="Lý do từ chối *"
                  value={rejectReason}
                  onChangeText={setRejectReason}
                  editable={!rejecting}
                  maxLength={BILLING_CONFIG.LY_DO_MAX_LENGTH}
                  placeholder="Ví dụ: Ảnh đồng hồ bị mờ / số chưa khớp"
                />
                <FormError message={rejectError} />
                <Button
                  title={rejecting ? 'Đang gửi…' : 'Xác nhận từ chối'}
                  variant="danger"
                  disabled={rejecting}
                  onPress={() => void handleConfirmReject()}
                />
                <Button
                  title="Hủy"
                  variant="secondary"
                  disabled={rejecting}
                  onPress={() => setRejectModalOpen(false)}
                />
              </View>
            </DialogModal>
          ) : null}
        </View>
      )}
    </Screen>
  );
}

const { color, space } = theme;
const styles = StyleSheet.create({
  stack: { gap: space.medium },
  group: { gap: space.small, marginBottom: space.small },
  groupTitle: { fontSize: 17, fontWeight: '700', color: color.text },
  rejectModalBox: { gap: space.small },
});
