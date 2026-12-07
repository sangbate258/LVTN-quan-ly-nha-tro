// SCR-22, SCR-64
import { LoaiPhieu, TrangThaiHopDong, TrangThaiPhieuBaoPhi, TrangThaiPhong } from '@lvtn/shared';
import { Stack, useFocusEffect, useLocalSearchParams, useRouter } from 'expo-router';
import { useCallback, useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import {
  AccessUnavailableView,
  isAccessUnavailableError,
} from '@/components/access-unavailable-view';
import { Body, Button, FormError, FormStatus, Screen, theme } from '@/components/auth-ui';
import { ConfirmDialog } from '@/components/confirm-dialog';
import { HoldRoomModal } from '@/components/hold-room-modal';
import {
  Card,
  ErrorRetryBox,
  KeyValueRow,
  LoadingBox,
  SectionHeader,
  StatusBadge,
} from '@/components/property-ui';
import { useAuthAction } from '@/hooks/use-auth-action';
import { errorMessage } from '@/lib/api';
import { useAuth } from '@/lib/auth';
import {
  createManualPhieu,
  currentKyThangVN,
  formatKyThangVi,
  getInvoiceRefundAmount,
  getPhieuStatusMeta,
  isLiquidationRefundInvoice,
  isLiquidationZeroSettlement,
  listPhieuByHopDong,
  shiftKyThang,
  type HopDongPhieuListResponse,
} from '@/lib/billing-api';
import {
  HOP_DONG_STATUS_META,
  formatDateVi,
  listHopDongByNhaTro,
  type HopDongSummaryDto,
} from '@/lib/contract-api';
import { useNhaTro } from '@/lib/nha-tro-context';
import {
  PHONG_STATUS_META,
  boGiuChoPhong,
  deletePhong,
  formatTenPhongDisplay,
  formatVnd,
  getPhongDetail,
  moLaiPhong,
  tamNgungPhong,
  type PhongDetailDto,
  type PhongDto,
} from '@/lib/property-api';

function mergeRoomUpdate(prev: PhongDetailDto, updated: PhongDto): PhongDetailDto {
  return {
    ...prev,
    ...updated,
    coTheXoa:
      (updated.trangThai === TrangThaiPhong.TRONG ||
        updated.trangThai === TrangThaiPhong.TAM_NGUNG) &&
      prev.hopDongHienTai === null,
  };
}

export default function PhongDetailScreen() {
  const router = useRouter();
  const params = useLocalSearchParams<{ maPhong: string }>();
  const maPhong = Number(params.maPhong);
  const { request } = useAuth();
  const { refreshHouses } = useNhaTro();
  const { busy, error: actionError, run, setError: setActionError } = useAuthAction();

  const [room, setRoom] = useState<PhongDetailDto | null>(null);
  const [pastContracts, setPastContracts] = useState<HopDongSummaryDto[]>([]);
  const [roomBilling, setRoomBilling] = useState<HopDongPhieuListResponse | null>(null);
  const [historyError, setHistoryError] = useState('');
  const [billingError, setBillingError] = useState('');
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState('');
  const [accessDenied, setAccessDenied] = useState(false);
  const [statusMessage, setStatusMessage] = useState('');

  const [holdMode, setHoldMode] = useState<'create' | 'edit' | null>(null);
  const [confirmAction, setConfirmAction] = useState<
    'boGiuCho' | 'tamNgung' | 'moLai' | 'xoaPhong' | null
  >(null);

  const invalidId = !Number.isInteger(maPhong) || maPhong <= 0;

  const fetchDetail = useCallback(async () => {
    const detail = await getPhongDetail(request, maPhong);
    const [historyResult, billingResult] = await Promise.allSettled([
      listHopDongByNhaTro(request, detail.maNhaTro, {
        maPhong: detail.maPhong,
        trangThai: TrangThaiHopDong.DA_THANH_LY,
      }),
      detail.hopDongHienTai
        ? listPhieuByHopDong(request, detail.hopDongHienTai.maHopDong)
        : Promise.resolve(null),
    ]);
    return {
      detail,
      pastContracts: historyResult.status === 'fulfilled' ? historyResult.value.danhSach : [],
      historyError:
        historyResult.status === 'rejected'
          ? `Không thể tải lịch sử hợp đồng: ${errorMessage(historyResult.reason)}`
          : '',
      roomBilling: billingResult.status === 'fulfilled' ? billingResult.value : null,
      billingError:
        billingResult.status === 'rejected'
          ? `Không thể tải thông tin thu phí: ${errorMessage(billingResult.reason)}`
          : '',
    };
  }, [request, maPhong]);

  useFocusEffect(
    useCallback(() => {
      if (invalidId) return;
      let active = true;
      setStatusMessage('');
      void fetchDetail()
        .then((res) => {
          if (!active) return;
          setRoom(res.detail);
          setPastContracts(res.pastContracts);
          setRoomBilling(res.roomBilling);
          setHistoryError(res.historyError);
          setBillingError(res.billingError);
          setLoadError('');
          setAccessDenied(false);
        })
        .catch((err) => {
          if (!active) return;
          const denied = isAccessUnavailableError(err);
          if (denied) setRoom(null);
          setLoadError(errorMessage(err));
          setAccessDenied(denied);
        })
        .finally(() => {
          if (active) setLoading(false);
        });
      return () => {
        active = false;
      };
    }, [fetchDetail, invalidId]),
  );

  function retry() {
    if (invalidId) return;
    setLoading(true);
    setLoadError('');
    setHistoryError('');
    setBillingError('');
    setAccessDenied(false);
    void fetchDetail()
      .then((res) => {
        setRoom(res.detail);
        setPastContracts(res.pastContracts);
        setRoomBilling(res.roomBilling);
        setHistoryError(res.historyError);
        setBillingError(res.billingError);
        setAccessDenied(false);
      })
      .catch((err) => {
        const denied = isAccessUnavailableError(err);
        if (denied) setRoom(null);
        setLoadError(errorMessage(err));
        setAccessDenied(denied);
      })
      .finally(() => setLoading(false));
  }

  function handleCreateCurrentInvoice(targetKy: string) {
    if (!room?.hopDongHienTai) return;
    const maHopDong = room.hopDongHienTai.maHopDong;
    void run(async () => {
      setActionError('');
      setStatusMessage('');
      const created = await createManualPhieu(request, maHopDong, targetKy);
      router.push(`/thu-phi/phieu/${created.maPhieu}`);
    });
  }

  function runStatusAction() {
    const mode = confirmAction;
    setConfirmAction(null);
    if (!mode || !room) return;

    void run(async () => {
      setStatusMessage('');
      if (mode === 'xoaPhong') {
        await deletePhong(request, room.maPhong);
        await refreshHouses(room.maNhaTro);
        router.back();
      } else if (mode === 'boGiuCho') {
        const updated = await boGiuChoPhong(request, room.maPhong);
        setRoom((prev) => (prev ? mergeRoomUpdate(prev, updated) : prev));
        setStatusMessage('Đã bỏ giữ chỗ; phòng đã trở về trạng thái Trống.');
      } else if (mode === 'tamNgung') {
        const updated = await tamNgungPhong(request, room.maPhong);
        setRoom((prev) => (prev ? mergeRoomUpdate(prev, updated) : prev));
        setStatusMessage('Đã chuyển phòng sang trạng thái Tạm ngừng sử dụng.');
      } else {
        const updated = await moLaiPhong(request, room.maPhong);
        setRoom((prev) => (prev ? mergeRoomUpdate(prev, updated) : prev));
        setStatusMessage('Đã mở lại phòng về trạng thái Trống.');
      }
    });
  }

  if (invalidId) {
    return (
      <Screen title="Chi tiết phòng" hideTitle>
        <AccessUnavailableView message="Mã phòng không hợp lệ." />
      </Screen>
    );
  }

  if (loading && !room) {
    return (
      <Screen title="Chi tiết phòng" hideTitle>
        <LoadingBox label="Đang tải thông tin phòng…" />
      </Screen>
    );
  }

  if (loadError && !room) {
    return (
      <Screen title="Chi tiết phòng" hideTitle>
        {accessDenied ? (
          <AccessUnavailableView message={loadError} />
        ) : (
          <ErrorRetryBox message={loadError} onRetry={retry} />
        )}
      </Screen>
    );
  }

  if (!room) {
    return (
      <Screen title="Chi tiết phòng" hideTitle>
        <AccessUnavailableView message="Không tìm thấy phòng." />
      </Screen>
    );
  }

  const roomDisplay = formatTenPhongDisplay(room.tenPhong);

  return (
    <Screen title={roomDisplay} hideTitle>
      <Stack.Screen options={{ title: roomDisplay }} />
      <Card>
        <View style={styles.headerRow}>
          <Text style={styles.roomTitle}>{roomDisplay}</Text>
          <StatusBadge meta={PHONG_STATUS_META[room.trangThai]} />
        </View>
        {room.khuDay ? <KeyValueRow label="Khu / dãy" value={room.khuDay} /> : null}
        <KeyValueRow
          label="Giá thuê niêm yết"
          value={`${formatVnd(room.giaThueNiemYet)} / tháng`}
        />
        <KeyValueRow label="Số người ở tối đa" value={`${room.soNguoiToiDa} người`} />
        {room.dienTich !== null ? (
          <KeyValueRow label="Diện tích" value={`${room.dienTich} m²`} />
        ) : null}
        <KeyValueRow
          label="Ghi chú đặc điểm phòng"
          value={room.ghiChu ?? 'Không có'}
        />
      </Card>

      {room.trangThai === TrangThaiPhong.DA_GIU_CHO ? (
        <Card>
          <SectionHeader title="Thông tin giữ chỗ" />
          <Body>
            {room.ghiChuGiuCho || 'Chưa ghi tên hoặc lịch hẹn khách giữ chỗ.'}
          </Body>
        </Card>
      ) : null}

      {room.hopDongHienTai ? (
        <Card>
          <SectionHeader title="Hợp đồng đang hiệu lực" />
          <KeyValueRow
            label="Người đứng tên"
            value={room.hopDongHienTai.nguoiDungTen ?? 'Chưa cập nhật'}
          />
          <KeyValueRow
            label="Số thành viên đang ở"
            value={`${room.hopDongHienTai.soThanhVien} người`}
          />
          <KeyValueRow
            label="Giá thuê theo hợp đồng"
            value={`${formatVnd(room.hopDongHienTai.giaThue)} / tháng`}
          />
          <KeyValueRow
            label="Tiền cọc đang giữ"
            value={formatVnd(room.hopDongHienTai.tienCoc)}
          />
          <KeyValueRow
            label="Thời hạn hợp đồng"
            value={`${formatDateVi(room.hopDongHienTai.ngayBatDau)} – ${formatDateVi(room.hopDongHienTai.ngayKetThuc)}`}
          />
          <Button
            title="Xem chi tiết hợp đồng"
            onPress={() => router.push(`/hop-dong/${room.hopDongHienTai!.maHopDong}`)}
          />
        </Card>
      ) : null}

      {room.hopDongHienTai
        ? (() => {
            const kyThangHienTai = roomBilling?.kyThangHienTai ?? currentKyThangVN();
            const draftLiquidation =
              roomBilling?.danhSach.find(
                (p) =>
                  p.loaiPhieu === LoaiPhieu.THANH_LY &&
                  p.trangThai === TrangThaiPhieuBaoPhi.NHAP,
              ) ?? null;
            const currentMonthInvoice =
              roomBilling?.danhSach.find(
                (p) => p.loaiPhieu === LoaiPhieu.DINH_KY && p.kyThang === kyThangHienTai,
              ) ?? null;
            const meterKyThang =
              currentMonthInvoice &&
              currentMonthInvoice.trangThai === TrangThaiPhieuBaoPhi.NHAP &&
              currentMonthInvoice.thieuChiSo
                ? shiftKyThang(currentMonthInvoice.kyThang, -1)
                : kyThangHienTai;
            const recentInvoices = (roomBilling?.danhSach ?? []).slice(0, 3);

            return (
              <Card>
                <SectionHeader title="Thu phí & chỉ số phòng này" />
                {billingError ? (
                  <View style={{ gap: 8 }}>
                    <FormError message={billingError} />
                    <Button title="Thử lại" secondary compact onPress={retry} />
                  </View>
                ) : null}
                {draftLiquidation ? (
                  <Button
                    title="Mở phiếu thanh lý (Nháp)"
                    disabled={busy}
                    onPress={() => router.push(`/thu-phi/phieu/${draftLiquidation.maPhieu}`)}
                  />
                ) : currentMonthInvoice ? (
                  <Button
                    title={`Mở phiếu ${formatKyThangVi(kyThangHienTai)} (${getPhieuStatusMeta(currentMonthInvoice).label})`}
                    disabled={busy}
                    onPress={() => router.push(`/thu-phi/phieu/${currentMonthInvoice.maPhieu}`)}
                  />
                ) : roomBilling?.coTheLapPhieuKyHienTai ? (
                  <Button
                    title={`Lập phiếu báo phí ${formatKyThangVi(kyThangHienTai)}`}
                    disabled={busy}
                    onPress={() => handleCreateCurrentInvoice(kyThangHienTai)}
                  />
                ) : roomBilling ? (
                  <Body>
                    Kỳ {formatKyThangVi(kyThangHienTai)} chưa đến lịch lập phiếu định kỳ của hợp đồng
                    này.
                  </Body>
                ) : null}

                {roomBilling?.canChotChiSo ? (
                  <Button
                    title={
                      currentMonthInvoice?.thieuChiSo
                        ? `Chốt chỉ số thiếu (${formatKyThangVi(meterKyThang)})`
                        : `Chốt chỉ số điện nước (${formatKyThangVi(meterKyThang)})`
                    }
                    secondary
                    disabled={busy}
                    onPress={() =>
                      router.push(`/thu-phi/chi-so/${room.maPhong}?kyThang=${meterKyThang}`)
                    }
                  />
                ) : null}

                {recentInvoices.length > 0 ? (
                  <View style={styles.recentWrap}>
                    <Text style={styles.subHeading}>Phiếu báo phí gần đây</Text>
                    {recentInvoices.map((inv) => {
                      const amountLine = isLiquidationRefundInvoice(inv)
                        ? `Hoàn lại cho khách ${formatVnd(getInvoiceRefundAmount(inv))}`
                        : isLiquidationZeroSettlement(inv)
                          ? 'Quyết toán 0 đ (bù trừ cọc)'
                          : `Tổng ${formatVnd(inv.tongTien)}${
                              inv.soConThieu > 0 ? ` · Còn thiếu ${formatVnd(inv.soConThieu)}` : ''
                            }`;
                      return (
                        <Pressable
                          key={inv.maPhieu}
                          accessibilityRole="button"
                          onPress={() => router.push(`/thu-phi/phieu/${inv.maPhieu}`)}
                          style={({ pressed }) => [
                            styles.invoiceRow,
                            pressed && styles.invoiceRowPressed,
                          ]}
                        >
                          <View style={styles.invoiceInfo}>
                            <Text style={styles.invoiceTitle}>
                              {inv.loaiPhieu === LoaiPhieu.THANH_LY
                                ? `Phiếu thanh lý · ${formatKyThangVi(inv.kyThang)}`
                                : formatKyThangVi(inv.kyThang)}
                            </Text>
                            <Text style={styles.invoiceMeta}>{amountLine}</Text>
                          </View>
                          <StatusBadge meta={getPhieuStatusMeta(inv)} />
                        </Pressable>
                      );
                    })}
                  </View>
                ) : null}
              </Card>
            );
          })()
        : null}

      {pastContracts.length > 0 || historyError ? (
        <>
          <SectionHeader title={`Lịch sử hợp đồng đã thanh lý (${pastContracts.length})`} />
          {historyError ? (
            <View style={{ gap: 8 }}>
              <FormError message={historyError} />
              <Button title="Thử lại" secondary compact onPress={retry} />
            </View>
          ) : null}
          {pastContracts.map((hd) => (
            <Card key={hd.maHopDong} onPress={() => router.push(`/hop-dong/${hd.maHopDong}`)}>
              <View style={styles.headerRow}>
                <Text style={styles.historyTitle}>
                  {hd.nguoiDungTen || 'Hợp đồng cũ'}
                </Text>
                <StatusBadge meta={HOP_DONG_STATUS_META[hd.trangThai]} />
              </View>
              <Body>
                {formatDateVi(hd.ngayBatDau)} – {formatDateVi(hd.ngayChamDut ?? hd.ngayKetThuc)} ·{' '}
                {formatVnd(hd.giaThue)} / tháng
              </Body>
            </Card>
          ))}
        </>
      ) : null}

      <FormStatus message={statusMessage} />
      <FormError message={actionError || loadError} />

      <SectionHeader title="Thao tác" />
      <Button
        title="Chỉnh sửa thông tin phòng"
        secondary
        disabled={busy}
        onPress={() => router.push(`/phong/${room.maPhong}/sua`)}
      />

      {room.trangThai === TrangThaiPhong.TRONG ? (
        <View style={styles.actions}>
          <Button
            title="Lập hợp đồng"
            disabled={busy}
            onPress={() => router.push(`/phong/${room.maPhong}/lap-hop-dong`)}
          />
          <Button
            title="Đánh dấu giữ chỗ"
            secondary
            disabled={busy}
            onPress={() => {
              setActionError('');
              setStatusMessage('');
              setHoldMode('create');
            }}
          />
          <Button
            title="Tạm ngừng sử dụng"
            secondary
            disabled={busy}
            onPress={() => {
              setActionError('');
              setStatusMessage('');
              setConfirmAction('tamNgung');
            }}
          />
        </View>
      ) : null}

      {room.trangThai === TrangThaiPhong.DA_GIU_CHO ? (
        <View style={styles.actions}>
          <Button
            title="Lập hợp đồng"
            disabled={busy}
            onPress={() => router.push(`/phong/${room.maPhong}/lap-hop-dong`)}
          />
          <Button
            title="Sửa ghi chú giữ chỗ"
            secondary
            disabled={busy}
            onPress={() => {
              setActionError('');
              setStatusMessage('');
              setHoldMode('edit');
            }}
          />
          <Button
            title="Bỏ giữ chỗ"
            secondary
            disabled={busy}
            onPress={() => {
              setActionError('');
              setStatusMessage('');
              setConfirmAction('boGiuCho');
            }}
          />
        </View>
      ) : null}

      {room.trangThai === TrangThaiPhong.TAM_NGUNG ? (
        <Button
          title="Mở lại phòng"
          disabled={busy}
          onPress={() => {
            setActionError('');
            setStatusMessage('');
            setConfirmAction('moLai');
          }}
        />
      ) : null}

      {room.coTheXoa ? (
        <Button
          title="Xóa phòng"
          variant="danger"
          disabled={busy}
          onPress={() => {
            setActionError('');
            setStatusMessage('');
            setConfirmAction('xoaPhong');
          }}
        />
      ) : null}

      <HoldRoomModal
        visible={holdMode !== null}
        mode={holdMode ?? 'create'}
        maPhong={room.maPhong}
        tenPhong={room.tenPhong}
        initialNote={holdMode === 'edit' ? (room.ghiChuGiuCho ?? '') : ''}
        onCancel={() => setHoldMode(null)}
        onSaved={(updated) => {
          const isEdit = holdMode === 'edit';
          setHoldMode(null);
          setRoom((prev) => (prev ? mergeRoomUpdate(prev, updated) : prev));
          setStatusMessage(
            isEdit ? 'Đã cập nhật ghi chú giữ chỗ.' : 'Đã đánh dấu giữ chỗ phòng.',
          );
        }}
      />

      <ConfirmDialog
        visible={confirmAction !== null}
        destructive={confirmAction === 'xoaPhong' || confirmAction === 'tamNgung'}
        message={
          confirmAction === 'xoaPhong'
            ? room.coDuLieuLichSu
              ? (() => {
                  const historyParts = [
                    room.thongKeDuLieuLichSu.hopDong > 0
                      ? `${room.thongKeDuLieuLichSu.hopDong} hợp đồng cũ`
                      : '',
                    room.thongKeDuLieuLichSu.chiSo > 0
                      ? `${room.thongKeDuLieuLichSu.chiSo} bản ghi chỉ số`
                      : '',
                    room.thongKeDuLieuLichSu.suCo > 0
                      ? `${room.thongKeDuLieuLichSu.suCo} sự cố`
                      : '',
                  ].filter(Boolean);
                  return `Cảnh báo: ${roomDisplay} từng có ${historyParts.join(', ')}. Xóa vĩnh viễn sẽ làm mất toàn bộ lịch sử hợp đồng, hóa đơn và doanh thu của phòng này trong báo cáo.\n\nNếu bạn muốn giữ lại lịch sử cũ, hãy chọn Tạm ngừng sử dụng thay vì xóa.`;
                })()
              : `Bạn có chắc muốn xóa vĩnh viễn ${roomDisplay}? Thao tác này không thể hoàn tác.`
            : confirmAction === 'boGiuCho'
              ? `Bỏ giữ chỗ ${roomDisplay}? Ghi chú giữ chỗ sẽ bị xóa, ghi chú phòng được giữ nguyên và phòng trở về trạng thái Trống.`
              : confirmAction === 'tamNgung'
                ? `Tạm ngừng sử dụng ${roomDisplay}? Trong thời gian tạm ngừng, phòng sẽ không nhận hợp đồng mới.`
                : confirmAction === 'moLai'
                  ? `Mở lại ${roomDisplay} về trạng thái Trống?`
                  : ''
        }
        confirmTitle={
          busy
            ? 'Đang xử lý…'
            : confirmAction === 'xoaPhong'
              ? 'Xóa phòng'
              : confirmAction === 'boGiuCho'
                ? 'Xác nhận bỏ giữ chỗ'
                : confirmAction === 'tamNgung'
                  ? 'Xác nhận tạm ngừng'
                  : 'Mở lại phòng'
        }
        busy={busy}
        onCancel={() => setConfirmAction(null)}
        onConfirm={runStatusAction}
      />
    </Screen>
  );
}

const styles = StyleSheet.create({
  headerRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    gap: theme.space.small,
  },
  roomTitle: {
    flex: 1,
    fontSize: 22,
    fontWeight: '700',
    color: theme.color.text,
  },
  historyTitle: {
    flex: 1,
    fontSize: 16,
    fontWeight: '700',
    color: theme.color.text,
  },
  actions: {
    gap: theme.space.medium,
  },
  recentWrap: {
    gap: theme.space.small,
    paddingTop: 4,
    borderTopWidth: 1,
    borderTopColor: theme.color.divider,
  },
  subHeading: {
    fontSize: 14,
    fontWeight: '600',
    color: theme.color.muted,
  },
  invoiceRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: theme.space.small,
    paddingVertical: 8,
    paddingHorizontal: 10,
    borderRadius: theme.radius.sm,
    backgroundColor: theme.color.surfaceMuted,
  },
  invoiceRowPressed: {
    opacity: 0.78,
  },
  invoiceInfo: {
    flex: 1,
    gap: 2,
  },
  invoiceTitle: {
    fontSize: 14,
    fontWeight: '700',
    color: theme.color.text,
  },
  invoiceMeta: {
    fontSize: 13,
    color: theme.color.muted,
    fontVariant: ['tabular-nums'],
  },
});
