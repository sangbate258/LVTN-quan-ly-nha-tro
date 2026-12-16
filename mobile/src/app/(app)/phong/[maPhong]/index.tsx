// SCR-22, SCR-64
import {
  LoaiGhiNhanChiSo,
  LoaiPhieu,
  TrangThaiDuyet,
  TrangThaiHopDong,
  TrangThaiPhieuBaoPhi,
  TrangThaiPhong,
} from '@lvtn/shared';
import { Stack, useFocusEffect, useLocalSearchParams, useRouter } from 'expo-router';
import { SymbolView } from 'expo-symbols';
import { useCallback, useEffect, useRef, useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import {
  AccessUnavailableView,
  isAccessUnavailableError,
} from '@/components/access-unavailable-view';
import { Body, Button, FormError, Screen, theme } from '@/components/auth-ui';
import { ConfirmDialog } from '@/components/confirm-dialog';
import { HoldRoomModal } from '@/components/hold-room-modal';
import { MeterHistoryList } from '@/components/meter-history-list';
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
  listChiSoByPhong,
  listPhieuByHopDong,
  shiftKyThang,
  type ChiSoHistoryItemDto,
  type HopDongPhieuListResponse,
} from '@/lib/billing-api';
import { callPhoneNumber } from '@/lib/contact-actions';
import {
  HOP_DONG_STATUS_META,
  formatDateVi,
  listHopDongByNhaTro,
  type HopDongSummaryDto,
} from '@/lib/contract-api';
import { useLiveRefresh } from '@/lib/live-sync';
import { safeBack } from '@/lib/navigation';
import { useNhaTro } from '@/lib/nha-tro-context';
import {
  BEN_CHIU_LABEL,
  getSuCoStatusMeta,
  listSuCoByNhaTro,
  type SuCoDto,
} from '@/lib/operations-api';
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

type RoomDetailTab = 'tong-quan' | 'hoa-don' | 'su-co';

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
  const [activeTab, setActiveTab] = useState<RoomDetailTab>('tong-quan');
  const [pastContracts, setPastContracts] = useState<HopDongSummaryDto[]>([]);
  const [roomBilling, setRoomBilling] = useState<HopDongPhieuListResponse | null>(null);
  const [meterHistory, setMeterHistory] = useState<ChiSoHistoryItemDto[]>([]);
  const [incidents, setIncidents] = useState<SuCoDto[]>([]);
  const [historyError, setHistoryError] = useState('');
  const [billingError, setBillingError] = useState('');
  const [meterError, setMeterError] = useState('');
  const [suCoError, setSuCoError] = useState('');
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState('');
  const [accessDenied, setAccessDenied] = useState(false);
  const [statusMessage, setStatusMessage] = useState('');

  const [holdMode, setHoldMode] = useState<'create' | 'edit' | null>(null);
  const [confirmAction, setConfirmAction] = useState<
    'boGiuCho' | 'tamNgung' | 'moLai' | 'xoaPhong' | null
  >(null);

  const invalidId = !Number.isInteger(maPhong) || maPhong <= 0;
  const reqIdRef = useRef(0);
  const mountedRef = useRef(true);

  useEffect(() => {
    mountedRef.current = true;
    return () => {
      mountedRef.current = false;
      reqIdRef.current += 1;
    };
  }, []);

  const fetchDetail = useCallback(async () => {
    const detail = await getPhongDetail(request, maPhong);
    const [historyResult, billingResult, meterResult, suCoResult] = await Promise.allSettled([
      listHopDongByNhaTro(request, detail.maNhaTro, {
        maPhong: detail.maPhong,
        trangThai: TrangThaiHopDong.DA_THANH_LY,
      }),
      detail.hopDongHienTai
        ? listPhieuByHopDong(request, detail.hopDongHienTai.maHopDong)
        : Promise.resolve(null),
      listChiSoByPhong(request, detail.maPhong),
      listSuCoByNhaTro(request, detail.maNhaTro, { maPhong: detail.maPhong }),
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
      meterHistory: meterResult.status === 'fulfilled' ? meterResult.value.danhSach : [],
      meterError:
        meterResult.status === 'rejected'
          ? `Không thể tải lịch sử chỉ số: ${errorMessage(meterResult.reason)}`
          : '',
      incidents: suCoResult.status === 'fulfilled' ? suCoResult.value.danhSach : [],
      suCoError:
        suCoResult.status === 'rejected'
          ? `Không thể tải danh sách sự cố: ${errorMessage(suCoResult.reason)}`
          : '',
    };
  }, [request, maPhong]);

  useFocusEffect(
    useCallback(() => {
      if (invalidId) return;
      let active = true;
      const reqId = ++reqIdRef.current;
      setStatusMessage('');
      void fetchDetail()
        .then((res) => {
          if (!active || !mountedRef.current || reqId !== reqIdRef.current) return;
          setRoom(res.detail);
          setPastContracts(res.pastContracts);
          setRoomBilling(res.roomBilling);
          setMeterHistory(res.meterHistory);
          setIncidents(res.incidents);
          setHistoryError(res.historyError);
          setBillingError(res.billingError);
          setMeterError(res.meterError);
          setSuCoError(res.suCoError);
          setLoadError('');
          setAccessDenied(false);
        })
        .catch((err) => {
          if (!active || !mountedRef.current || reqId !== reqIdRef.current) return;
          const denied = isAccessUnavailableError(err);
          if (denied) setRoom(null);
          setLoadError(errorMessage(err));
          setAccessDenied(denied);
        })
        .finally(() => {
          if (active && mountedRef.current && reqId === reqIdRef.current) setLoading(false);
        });
      return () => {
        active = false;
        reqIdRef.current += 1;
      };
    }, [fetchDetail, invalidId]),
  );

  useLiveRefresh(
    () => {
      const reqId = ++reqIdRef.current;
      return fetchDetail()
        .then((res) => {
          if (!mountedRef.current || reqId !== reqIdRef.current) return;
          setRoom(res.detail);
          setPastContracts(res.pastContracts);
          setRoomBilling(res.roomBilling);
          setMeterHistory(res.meterHistory);
          setIncidents(res.incidents);
          setHistoryError(res.historyError);
          setBillingError(res.billingError);
          setMeterError(res.meterError);
          setSuCoError(res.suCoError);
          setLoadError('');
          setAccessDenied(false);
        })
        .catch(() => undefined);
    },
    !invalidId && !loading && !busy && holdMode === null && confirmAction === null,
  );

  function retry() {
    if (invalidId) return;
    const reqId = ++reqIdRef.current;
    setLoading(true);
    setLoadError('');
    setHistoryError('');
    setBillingError('');
    setMeterError('');
    setSuCoError('');
    setAccessDenied(false);
    void fetchDetail()
      .then((res) => {
        if (!mountedRef.current || reqId !== reqIdRef.current) return;
        setRoom(res.detail);
        setPastContracts(res.pastContracts);
        setRoomBilling(res.roomBilling);
        setMeterHistory(res.meterHistory);
        setIncidents(res.incidents);
        setHistoryError(res.historyError);
        setBillingError(res.billingError);
        setMeterError(res.meterError);
        setSuCoError(res.suCoError);
        setAccessDenied(false);
      })
      .catch((err) => {
        if (!mountedRef.current || reqId !== reqIdRef.current) return;
        const denied = isAccessUnavailableError(err);
        if (denied) setRoom(null);
        setLoadError(errorMessage(err));
        setAccessDenied(denied);
      })
      .finally(() => {
        if (mountedRef.current && reqId === reqIdRef.current) setLoading(false);
      });
  }

  async function handleCallTenant(phone: string) {
    const mode = await callPhoneNumber(phone);
    if (mode === 'copied') {
      setStatusMessage(`Đã sao chép SĐT ${phone}.`);
    } else if (mode === 'unavailable') {
      setStatusMessage(`Không thể mở trình gọi tự động. SĐT khách: ${phone}`);
    }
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
        safeBack(router, '/phong');
      } else if (mode === 'boGiuCho') {
        const updated = await boGiuChoPhong(request, room.maPhong);
        reqIdRef.current += 1;
        setRoom((prev) => (prev ? mergeRoomUpdate(prev, updated) : prev));
        setStatusMessage('Đã bỏ giữ chỗ; phòng đã trở về trạng thái Trống.');
      } else if (mode === 'tamNgung') {
        const updated = await tamNgungPhong(request, room.maPhong);
        reqIdRef.current += 1;
        setRoom((prev) => (prev ? mergeRoomUpdate(prev, updated) : prev));
        setStatusMessage('Đã chuyển phòng sang trạng thái Tạm ngừng sử dụng.');
      } else {
        const updated = await moLaiPhong(request, room.maPhong);
        reqIdRef.current += 1;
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
  const allInvoices = roomBilling?.danhSach ?? [];

  return (
    <Screen
      title={roomDisplay}
      hideTitle
      floatingStatus={statusMessage}
      onDismissStatus={() => setStatusMessage('')}
    >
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
        {room.ghiChu?.trim() ? (
          <KeyValueRow label="Ghi chú đặc điểm phòng" value={room.ghiChu.trim()} />
        ) : null}
      </Card>

      <View style={styles.tabRow}>
        {(
          [
            { key: 'tong-quan', label: 'Tổng quan' },
            { key: 'hoa-don', label: 'Hóa đơn & Chỉ số' },
            { key: 'su-co', label: 'Sự cố & Lịch sử' },
          ] as { key: RoomDetailTab; label: string }[]
        ).map((tab) => {
          const selected = activeTab === tab.key;
          return (
            <Pressable
              key={tab.key}
              accessibilityRole="tab"
              accessibilityState={{ selected }}
              onPress={() => setActiveTab(tab.key)}
              style={[styles.tabPill, selected && styles.tabPillSelected]}
            >
              <Text style={[styles.tabPillText, selected && styles.tabPillTextSelected]}>
                {tab.label}
              </Text>
            </Pressable>
          );
        })}
      </View>

      {activeTab === 'tong-quan' ? (
        <>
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
              {room.hopDongHienTai.soDienThoaiNguoiDungTen ? (
                <View style={styles.contactRow}>
                  <View style={styles.contactInfo}>
                    <Text style={styles.contactLabel}>Số điện thoại liên hệ</Text>
                    <Text selectable style={styles.contactPhone}>
                      {room.hopDongHienTai.soDienThoaiNguoiDungTen}
                    </Text>
                  </View>
                  <Pressable
                    accessibilityRole="button"
                    accessibilityLabel={`Gọi ${room.hopDongHienTai.nguoiDungTen ?? 'khách thuê'}`}
                    onPress={() => void handleCallTenant(room.hopDongHienTai!.soDienThoaiNguoiDungTen!)}
                    style={({ pressed }) => [styles.callPill, pressed && styles.callPillPressed]}
                  >
                    <SymbolView
                      name={{ ios: 'phone.fill', android: 'call', web: 'call' }}
                      size={14}
                      tintColor={theme.color.primary}
                    />
                    <Text style={styles.callPillText}>Gọi</Text>
                  </Pressable>
                </View>
              ) : null}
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
                value={`${formatDateVi(room.hopDongHienTai.ngayBatDau)} – ${room.hopDongHienTai.ngayKetThuc ? formatDateVi(room.hopDongHienTai.ngayKetThuc) : 'Không thời hạn'}`}
              />
              <Button
                title="Xem chi tiết hợp đồng"
                variant="soft"
                onPress={() => router.push(`/hop-dong/${room.hopDongHienTai!.maHopDong}`)}
              />
            </Card>
          ) : null}

          <FormError message={actionError || loadError} />

          <SectionHeader title="Thao tác" />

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

          <Button
            title="Chỉnh sửa thông tin phòng"
            secondary
            disabled={busy}
            onPress={() => router.push(`/phong/${room.maPhong}/sua`)}
          />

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
        </>
      ) : null}

      {activeTab === 'hoa-don' ? (
        <>
          <FormError message={actionError} />
          {room.hopDongHienTai ? (
            (() => {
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
              const prevKy = shiftKyThang(kyThangHienTai, -1);
              const contractStartMonth = room.hopDongHienTai.ngayBatDau.slice(0, 7);
              const prevMonthApproved = meterHistory.some(
                (m) =>
                  m.loaiGhiNhan === LoaiGhiNhanChiSo.DINH_KY &&
                  m.kyThang === prevKy &&
                  (m.trangThai ?? TrangThaiDuyet.DA_DUYET) === TrangThaiDuyet.DA_DUYET,
              );
              const meterKyThang =
                currentMonthInvoice &&
                currentMonthInvoice.trangThai === TrangThaiPhieuBaoPhi.NHAP &&
                currentMonthInvoice.thieuChiSo
                  ? shiftKyThang(currentMonthInvoice.kyThang, -1)
                  : !currentMonthInvoice &&
                      roomBilling?.coTheLapPhieuKyHienTai &&
                      prevKy >= contractStartMonth &&
                      !prevMonthApproved
                    ? prevKy
                    : kyThangHienTai;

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
                  ) : roomBilling?.coTheLapPhieuKyHienTai && roomBilling.canChotChiSo ? (
                    <>
                      <Button
                        title={`Chốt chỉ số điện nước (${formatKyThangVi(meterKyThang)})`}
                        disabled={busy}
                        onPress={() =>
                          router.push(`/thu-phi/chi-so/${room.maPhong}?kyThang=${meterKyThang}`)
                        }
                      />
                      <Button
                        title={`Lập phiếu báo phí ${formatKyThangVi(kyThangHienTai)}`}
                        variant="soft"
                        disabled={busy}
                        onPress={() => handleCreateCurrentInvoice(kyThangHienTai)}
                      />
                    </>
                  ) : roomBilling?.coTheLapPhieuKyHienTai ? (
                    <Button
                      title={`Lập phiếu báo phí ${formatKyThangVi(kyThangHienTai)}`}
                      disabled={busy}
                      onPress={() => handleCreateCurrentInvoice(kyThangHienTai)}
                    />
                  ) : roomBilling ? (
                    <Body>
                      Kỳ {formatKyThangVi(kyThangHienTai)} chưa đến lịch lập phiếu định kỳ của hợp
                      đồng này.
                    </Body>
                  ) : null}

                  {roomBilling?.canChotChiSo &&
                  (draftLiquidation ||
                    currentMonthInvoice ||
                    !roomBilling.coTheLapPhieuKyHienTai) ? (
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

                  {allInvoices.length > 0 ? (
                    <View style={styles.recentWrap}>
                      <Text style={styles.subHeading}>
                        Danh sách phiếu báo phí ({allInvoices.length})
                      </Text>
                      {allInvoices.map((inv) => {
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
                  ) : (
                    <Body>Hợp đồng hiện tại chưa có phiếu báo phí nào.</Body>
                  )}
                </Card>
              );
            })()
          ) : (
            <Card tone="muted">
              <Body>Phòng hiện chưa có hợp đồng đang hiệu lực.</Body>
            </Card>
          )}

          <SectionHeader title={`Lịch sử chỉ số điện nước (${meterHistory.length})`} />
          {meterError ? (
            <View style={{ gap: 8 }}>
              <FormError message={meterError} />
              <Button title="Thử lại" secondary compact onPress={retry} />
            </View>
          ) : (
            <MeterHistoryList
              items={meterHistory}
              onPressPeriodicItem={(item) => {
                if (item.kyThang) {
                  router.push(`/thu-phi/chi-so/${room.maPhong}?kyThang=${item.kyThang}`);
                }
              }}
            />
          )}
        </>
      ) : null}

      {activeTab === 'su-co' ? (
        <>
          <SectionHeader title={`Sự cố của phòng (${incidents.length})`} />
          {suCoError ? (
            <View style={{ gap: 8 }}>
              <FormError message={suCoError} />
              <Button title="Thử lại" secondary compact onPress={retry} />
            </View>
          ) : incidents.length === 0 ? (
            <Card tone="muted">
              <Body>Phòng này chưa có sự cố nào được ghi nhận.</Body>
            </Card>
          ) : (
            incidents.map((sc) => (
              <Card key={sc.maSuCo} onPress={() => router.push(`/su-co/${sc.maSuCo}`)}>
                <View style={styles.headerRow}>
                  <Text style={styles.historyTitle} numberOfLines={2}>
                    {sc.moTa}
                  </Text>
                  <StatusBadge meta={getSuCoStatusMeta(sc.trangThai)} />
                </View>
                <Body>
                  Ngày báo: {formatDateVi(sc.ngayTao)}
                  {sc.chiPhi !== null
                    ? ` · ${formatVnd(sc.chiPhi)}${
                        sc.benChiuChiPhi ? ` (${BEN_CHIU_LABEL[sc.benChiuChiPhi]})` : ''
                      }`
                    : ''}
                </Body>
              </Card>
            ))
          )}

          <SectionHeader title={`Lịch sử hợp đồng đã thanh lý (${pastContracts.length})`} />
          {historyError ? (
            <View style={{ gap: 8 }}>
              <FormError message={historyError} />
              <Button title="Thử lại" secondary compact onPress={retry} />
            </View>
          ) : pastContracts.length === 0 ? (
            <Card tone="muted">
              <Body>Phòng này chưa có hợp đồng nào đã thanh lý.</Body>
            </Card>
          ) : (
            pastContracts.map((hd) => (
              <Card key={hd.maHopDong} onPress={() => router.push(`/hop-dong/${hd.maHopDong}`)}>
                <View style={styles.headerRow}>
                  <Text style={styles.historyTitle}>
                    {hd.nguoiDungTen || 'Hợp đồng cũ'}
                  </Text>
                  <StatusBadge meta={HOP_DONG_STATUS_META[hd.trangThai]} />
                </View>
                <Body>
                  {formatDateVi(hd.ngayBatDau)} –{' '}
                  {hd.ngayChamDut || hd.ngayKetThuc
                    ? formatDateVi((hd.ngayChamDut ?? hd.ngayKetThuc)!)
                    : 'Không thời hạn'}{' '}
                  · {formatVnd(hd.giaThue)} / tháng
                </Body>
              </Card>
            ))
          )}
        </>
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
          reqIdRef.current += 1;
          setHoldMode(null);
          setRoom((prev) => (prev ? mergeRoomUpdate(prev, updated) : prev));
          setStatusMessage(
            isEdit ? 'Đã cập nhật ghi chú giữ chỗ.' : 'Đã đánh dấu giữ chỗ phòng.',
          );
        }}
      />

      <ConfirmDialog
        visible={confirmAction !== null}
        destructive={confirmAction === 'xoaPhong'}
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
  tabRow: {
    flexDirection: 'row',
    alignItems: 'stretch',
    backgroundColor: theme.color.segmentBg,
    borderRadius: theme.radius.pill,
    padding: 4,
    gap: 4,
  },
  tabPill: {
    flexGrow: 1,
    flexShrink: 1,
    minHeight: 44,
    paddingHorizontal: 8,
    borderRadius: theme.radius.pill,
    alignItems: 'center',
    justifyContent: 'center',
  },
  tabPillSelected: {
    backgroundColor: theme.color.surface,
  },
  tabPillText: {
    fontSize: 12,
    fontWeight: '600',
    color: theme.color.subtle,
    textAlign: 'center',
  },
  tabPillTextSelected: {
    color: theme.color.primary,
  },
  contactRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: theme.space.small,
    paddingVertical: 4,
  },
  contactInfo: {
    flex: 1,
    gap: 2,
  },
  contactLabel: {
    fontSize: 13,
    color: theme.color.subtle,
    fontWeight: '500',
  },
  contactPhone: {
    fontSize: 15,
    fontWeight: '700',
    color: theme.color.text,
    fontVariant: ['tabular-nums'],
  },
  callPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    minHeight: 44,
    paddingHorizontal: 14,
    borderRadius: theme.radius.pill,
    backgroundColor: theme.color.primarySoft,
    borderWidth: 1,
    borderColor: theme.color.primaryBorder,
  },
  callPillPressed: {
    backgroundColor: theme.color.primaryBadgePressed,
  },
  callPillText: {
    fontSize: 13,
    fontWeight: '700',
    color: theme.color.primary,
  },
});
