// SCR-47
import { LoaiKhoanThuChi, VaiTro } from '@lvtn/shared';
import { useFocusEffect, useRouter } from 'expo-router';
import { SymbolView } from 'expo-symbols';
import { useCallback, useRef, useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { AccessUnavailableView } from '@/components/access-unavailable-view';
import { Button, DialogModal, FormError, Screen, theme } from '@/components/auth-ui';
import {
  PeriodFilterBar,
  createDefaultPeriodState,
  formatPeriodLabel,
  resolvePeriodBounds,
  type PeriodState,
} from '@/components/period-filter-bar';
import {
  Card,
  Chip,
  EmptyBox,
  ErrorRetryBox,
  InfoBanner,
  KeyValueRow,
  LoadingBox,
  SectionHeader,
  StatusBadge,
} from '@/components/property-ui';
import { RevenueMixCard } from '@/components/thong-ke/revenue-mix-card';
import { RevenueTrendChart } from '@/components/thong-ke/revenue-trend-chart';
import { errorMessage } from '@/lib/api';
import { useAuth } from '@/lib/auth';
import { formatDateVi, todayIsoLocal } from '@/lib/contract-api';
import { useLiveRefresh } from '@/lib/live-sync';
import { useNhaTro } from '@/lib/nha-tro-context';
import {
  getDongTien,
  getThongKe,
  groupCashItemsByDay,
  type DongTienItemDto,
  type DongTienResponseDto,
  type ThongKeResponseDto,
} from '@/lib/operations-api';
import { formatVnd } from '@/lib/property-api';
import { STATUS_TONES } from '@/lib/theme';

type StatsTab = 'tong-quan' | 'dong-tien';
type LedgerFilter = 'ALL' | LoaiKhoanThuChi;

export default function ThongKeScreen() {
  const { session } = useAuth();
  if (session && session.vaiTro !== VaiTro.CHU_TRO) {
    return (
      <Screen title="Thống kê thu chi" inTab>
        <AccessUnavailableView message="Mục Thống kê thu chi chỉ dành cho tài khoản Chủ trọ." />
      </Screen>
    );
  }
  return <LandlordThongKeScreen />;
}

function LandlordThongKeScreen() {
  const router = useRouter();
  const { request } = useAuth();
  const {
    houses = [],
    selectedHouseId,
    loading: houseLoading = false,
    error: houseError = '',
    refreshHouses,
    selectHouse,
  } = useNhaTro();

  const [activeTab, setActiveTab] = useState<StatsTab>('tong-quan');
  const [scopeState, setScopeState] = useState<{
    syncedTopbarId: number | null;
    override: 'ALL' | number | null;
  }>(() => ({
    syncedTopbarId: selectedHouseId,
    override: null,
  }));
  if (selectedHouseId !== scopeState.syncedTopbarId) {
    setScopeState({ syncedTopbarId: selectedHouseId, override: null });
  }
  const [debtPickerOpen, setDebtPickerOpen] = useState(false);
  const [period, setPeriod] = useState<PeriodState>(() => createDefaultPeriodState());
  const [ledgerFilter, setLedgerFilter] = useState<LedgerFilter>('ALL');

  const [data, setData] = useState<ThongKeResponseDto | null>(null);
  const [loading, setLoading] = useState(false);
  const [refreshing, setRefreshing] = useState(false);
  const [loadError, setLoadError] = useState('');
  const [settledKey, setSettledKey] = useState('');

  const [ledgerData, setLedgerData] = useState<DongTienResponseDto | null>(null);
  const [ledgerLoading, setLedgerLoading] = useState(false);
  const [ledgerError, setLedgerError] = useState('');
  const [ledgerSettledKey, setLedgerSettledKey] = useState('');

  const overviewReqIdRef = useRef(0);
  const ledgerReqIdRef = useRef(0);

  const bounds = resolvePeriodBounds(period);
  const hasValidTopbarHouse =
    selectedHouseId !== null && houses.some((h) => h.maNhaTro === selectedHouseId);
  const effectiveHouseId =
    scopeState.override === 'ALL'
      ? null
      : typeof scopeState.override === 'number' &&
          houses.some((h) => h.maNhaTro === scopeState.override)
        ? scopeState.override
        : hasValidTopbarHouse
          ? selectedHouseId
          : houses.length === 1
            ? houses[0]!.maNhaTro
            : null;
  const overviewScopeKey = `${effectiveHouseId ?? 'ALL'}:${bounds.tuNgay ?? ''}:${bounds.denNgay ?? ''}`;
  const ledgerScopeKey = `${overviewScopeKey}:${ledgerFilter}`;

  const isOverviewStale = houses.length > 0 && settledKey !== overviewScopeKey;
  const effectiveOverviewLoading =
    houseLoading && houses.length === 0
      ? true
      : houses.length === 0
        ? false
        : (loading || isOverviewStale) && !refreshing;
  const visibleData = isOverviewStale ? null : data;
  const visibleError = isOverviewStale ? '' : loadError;

  const isLedgerStale = houses.length > 0 && ledgerSettledKey !== ledgerScopeKey;
  const effectiveLedgerLoading =
    houseLoading && houses.length === 0
      ? true
      : houses.length === 0
        ? false
        : (ledgerLoading || isLedgerStale) && !refreshing;
  const visibleLedger = isLedgerStale ? null : ledgerData;
  const visibleLedgerError = isLedgerStale ? '' : ledgerError;

  const loadOverview = useCallback(
    async (opts?: { showRefreshing?: boolean; silent?: boolean }) => {
      if (houses.length === 0) return;
      const reqId = ++overviewReqIdRef.current;
      const targetKey = overviewScopeKey;
      if (!opts?.silent) setLoadError('');
      if (opts?.showRefreshing) setRefreshing(true);
      else if (!opts?.silent) setLoading(true);
      try {
        const res = await getThongKe(request, {
          maNhaTro: effectiveHouseId,
          tuNgay: bounds.tuNgay,
          denNgay: bounds.denNgay,
        });
        if (reqId !== overviewReqIdRef.current) return;
        setData(res);
        setLoadError('');
        setSettledKey(targetKey);
      } catch (err) {
        if (reqId !== overviewReqIdRef.current) return;
        if (!opts?.silent) {
          setLoadError(errorMessage(err));
          setSettledKey(targetKey);
        }
      } finally {
        if (!opts?.silent && reqId === overviewReqIdRef.current) {
          setLoading(false);
          setRefreshing(false);
        }
      }
    },
    [bounds.denNgay, bounds.tuNgay, effectiveHouseId, houses.length, overviewScopeKey, request],
  );

  const loadLedger = useCallback(
    async (opts?: { showRefreshing?: boolean; silent?: boolean }) => {
      if (houses.length === 0) return;
      const reqId = ++ledgerReqIdRef.current;
      const targetKey = ledgerScopeKey;
      if (!opts?.silent) setLedgerError('');
      if (opts?.showRefreshing) setRefreshing(true);
      else if (!opts?.silent) setLedgerLoading(true);
      try {
        const res = await getDongTien(request, {
          maNhaTro: effectiveHouseId,
          tuNgay: bounds.tuNgay,
          denNgay: bounds.denNgay,
          loai: ledgerFilter === 'ALL' ? null : ledgerFilter,
        });
        if (reqId !== ledgerReqIdRef.current) return;
        setLedgerData(res);
        setLedgerError('');
        setLedgerSettledKey(targetKey);
      } catch (err) {
        if (reqId !== ledgerReqIdRef.current) return;
        if (!opts?.silent) {
          setLedgerError(errorMessage(err));
          setLedgerSettledKey(targetKey);
        }
      } finally {
        if (!opts?.silent && reqId === ledgerReqIdRef.current) {
          setLedgerLoading(false);
          setRefreshing(false);
        }
      }
    },
    [
      bounds.denNgay,
      bounds.tuNgay,
      effectiveHouseId,
      houses.length,
      ledgerFilter,
      ledgerScopeKey,
      request,
    ],
  );

  useFocusEffect(
    useCallback(() => {
      if (houseLoading || houses.length === 0) return;
      if (activeTab === 'tong-quan') {
        void loadOverview();
      } else {
        void loadLedger();
      }
    }, [activeTab, houseLoading, houses.length, loadLedger, loadOverview]),
  );

  const handleRefresh = useCallback(() => {
    if (houseLoading || houses.length === 0) return;
    if (activeTab === 'tong-quan') {
      void loadOverview({ showRefreshing: true });
    } else {
      void loadLedger({ showRefreshing: true });
    }
  }, [activeTab, houseLoading, houses.length, loadLedger, loadOverview]);

  useLiveRefresh(
    () => (activeTab === 'tong-quan' ? loadOverview({ silent: true }) : loadLedger({ silent: true })),
    !houseLoading && houses.length > 0 && !loading && !ledgerLoading && !refreshing,
  );

  async function handleOpenLedgerItem(item: DongTienItemDto) {
    if (item.nguon === 'THANH_TOAN' || item.nguon === 'THANH_LY_COC') {
      router.push(`/thu-phi/phieu/${item.maDoiTuong}`);
      return;
    }
    if (item.nguon === 'SU_CO') {
      router.push(`/su-co/${item.maDoiTuong}`);
      return;
    }
    if (item.maNhaTro !== selectedHouseId && selectHouse) {
      await selectHouse(item.maNhaTro);
    }
    router.push('/thu-chi');
  }

  async function navigateInScope(target: Parameters<typeof router.push>[0]) {
    if (effectiveHouseId !== null && effectiveHouseId !== selectedHouseId && selectHouse) {
      await selectHouse(effectiveHouseId);
    }
    router.push(target);
  }

  function handleOpenDebt() {
    if (effectiveHouseId === null && houses.length >= 2) {
      setDebtPickerOpen(true);
      return;
    }
    void navigateInScope({ pathname: '/thu-phi', params: { tab: 'cong-no' } });
  }

  async function handlePickHouseForDebt(maNhaTro: number) {
    setDebtPickerOpen(false);
    if (maNhaTro !== selectedHouseId && selectHouse) {
      await selectHouse(maNhaTro);
    }
    router.push({ pathname: '/thu-phi', params: { tab: 'cong-no' } });
  }

  const periodLabel = formatPeriodLabel(period);
  const todayIso = todayIsoLocal();
  const ledgerGroups = visibleLedger
    ? groupCashItemsByDay(visibleLedger.danhSach, (item) => item.ngay)
    : [];

  return (
    <Screen
      title="Thống kê thu chi"
      inTab
      refreshing={refreshing}
      onRefresh={houses.length > 0 ? handleRefresh : undefined}
    >
      {houseLoading && houses.length === 0 ? (
        <LoadingBox label="Đang tải danh sách nhà trọ…" />
      ) : null}
      {!houseLoading && houseError && houses.length === 0 ? (
        <ErrorRetryBox message={houseError} onRetry={() => void refreshHouses?.()} />
      ) : null}
      {!houseLoading && !houseError && houses.length === 0 ? (
        <EmptyBox
          title="Chưa có nhà trọ"
          description="Tạo nhà trọ đầu tiên để theo dõi doanh thu và tình trạng phòng."
          actionTitle="Tạo nhà trọ"
          onAction={() => router.push('/nha-tro/them')}
        />
      ) : null}

      {houses.length > 0 ? (
        <>
          {houseError ? (
            <View style={{ gap: 8 }}>
              <FormError message={houseError} />
              <Button
                title="Thử lại tải nhà trọ"
                secondary
                compact
                onPress={() => void refreshHouses?.()}
              />
            </View>
          ) : null}

          <View style={styles.segmentTrack} accessibilityRole="tablist">
            {(
              [
                { key: 'tong-quan', label: 'Tổng quan' },
                { key: 'dong-tien', label: 'Dòng tiền' },
              ] as const
            ).map((tab) => {
              const selected = activeTab === tab.key;
              return (
                <Pressable
                  key={tab.key}
                  accessibilityRole="tab"
                  accessibilityState={{ selected }}
                  onPress={() => setActiveTab(tab.key)}
                  style={({ pressed }) => [
                    styles.segmentBtn,
                    selected && styles.segmentBtnActive,
                    pressed && !selected && styles.segmentBtnPressed,
                  ]}
                >
                  <Text style={[styles.segmentText, selected && styles.segmentTextActive]}>
                    {tab.label}
                  </Text>
                </Pressable>
              );
            })}
          </View>

          <Card>
            <SectionHeader title="Phạm vi & thời gian" />
            {houses.length >= 2 ? (
              <View style={styles.chipRow}>
                <Chip
                  label="Tất cả nhà trọ"
                  selected={effectiveHouseId === null}
                  onPress={() => setScopeState({ syncedTopbarId: selectedHouseId, override: 'ALL' })}
                />
                {houses.map((house) => (
                  <Chip
                    key={house.maNhaTro}
                    label={house.tenNhaTro}
                    selected={effectiveHouseId === house.maNhaTro}
                    onPress={() =>
                      setScopeState({ syncedTopbarId: selectedHouseId, override: house.maNhaTro })
                    }
                  />
                ))}
              </View>
            ) : null}

            <PeriodFilterBar value={period} onChange={setPeriod} />
          </Card>

          {activeTab === 'tong-quan' ? (
            <>
              {effectiveOverviewLoading ? <LoadingBox /> : null}
              {!effectiveOverviewLoading && visibleError ? (
                <ErrorRetryBox message={visibleError} onRetry={() => void loadOverview()} />
              ) : null}

              {!effectiveOverviewLoading && !visibleError && visibleData ? (
                <>
                  <View style={styles.kpiGrid}>
                    <View style={styles.kpiTile}>
                      <Text style={styles.kpiLabel}>Tổng thu</Text>
                      <Text style={[styles.kpiValue, { color: color.success }]}>
                        {formatVnd(visibleData.trongKy.tongThu)}
                      </Text>
                    </View>
                    <View style={styles.kpiTile}>
                      <Text style={styles.kpiLabel}>Tổng chi</Text>
                      <Text style={[styles.kpiValue, { color: color.warning }]}>
                        {formatVnd(visibleData.trongKy.tongChi)}
                      </Text>
                    </View>
                    <View style={styles.kpiTile}>
                      <Text style={styles.kpiLabel}>Chênh lệch</Text>
                      <Text
                        style={[
                          styles.kpiValue,
                          {
                            color:
                              visibleData.trongKy.chenhLech >= 0 ? color.primary : color.error,
                          },
                        ]}
                      >
                        {formatVnd(visibleData.trongKy.chenhLech)}
                      </Text>
                    </View>
                    <Pressable
                      accessibilityRole="button"
                      accessibilityLabel="Xem công nợ phải thu"
                      onPress={handleOpenDebt}
                      style={({ pressed }) => [styles.kpiTile, pressed && styles.tilePressed]}
                    >
                      <View style={styles.kpiTopRow}>
                        <Text style={styles.kpiLabel}>Công nợ phải thu</Text>
                        <SymbolView
                          name={{ ios: 'chevron.right', android: 'chevron_right', web: 'chevron_right' }}
                          size={14}
                          tintColor={color.subtle}
                        />
                      </View>
                      <Text
                        style={[
                          styles.kpiValue,
                          {
                            color:
                              visibleData.hienTai.tongCongNo > 0 ? color.error : color.text,
                          },
                        ]}
                      >
                        {formatVnd(visibleData.hienTai.tongCongNo)}
                      </Text>
                    </Pressable>
                  </View>

                  <RevenueTrendChart items={visibleData.xuHuong6Thang} />
                  <RevenueMixCard
                    mix={visibleData.coCauThu}
                    hoanTienThanhLy={visibleData.trongKy.hoanTienThanhLy}
                  />

                  <Card>
                    <SectionHeader
                      title="Thu chi trong kỳ"
                      subtitle={`${visibleData.boLoc.tenNhaTro ?? 'Tất cả nhà trọ'} · ${periodLabel}`}
                      right={
                        <Button
                          title="Sổ thu chi khác"
                          variant="soft"
                          compact
                          onPress={() => void navigateInScope('/thu-chi')}
                        />
                      }
                    />
                    <KeyValueRow
                      label="Thực thu phiếu báo phí"
                      value={formatVnd(visibleData.trongKy.thucThuPhieu)}
                    />
                    <KeyValueRow
                      label="Tiền mặt / Chuyển khoản"
                      value={`${formatVnd(visibleData.trongKy.thucThuTienMat)} / ${formatVnd(visibleData.trongKy.thucThuChuyenKhoan)}`}
                    />
                    <KeyValueRow
                      label="Tiền cọc giữ lại (thanh lý)"
                      value={formatVnd(visibleData.coCauThu.tienCocDaDung)}
                    />
                    <KeyValueRow label="Thu khác" value={formatVnd(visibleData.trongKy.thuKhac)} />
                    <KeyValueRow label="Chi khác" value={formatVnd(visibleData.trongKy.chiKhac)} />
                    <KeyValueRow
                      label="Chi phí sự cố (Chủ trọ chịu)"
                      value={formatVnd(visibleData.trongKy.chiPhiSuCo)}
                    />
                    {visibleData.trongKy.hoanTienThanhLy > 0 ? (
                      <KeyValueRow
                        label="Hoàn tiền thanh lý (vượt cọc)"
                        value={formatVnd(visibleData.trongKy.hoanTienThanhLy)}
                      />
                    ) : null}
                  </Card>

                  <Card>
                    <SectionHeader
                      title="Tình hình hiện tại"
                      subtitle="Số liệu tức thời, chạm để mở danh sách"
                    />
                    <Pressable
                      accessibilityRole="button"
                      onPress={handleOpenDebt}
                      style={({ pressed }) => [styles.drillRow, pressed && styles.tilePressed]}
                    >
                      <View style={styles.drillText}>
                        <KeyValueRow
                          label="Phiếu còn nợ / Quá hạn"
                          value={`${visibleData.hienTai.soPhieuConNo} phiếu (${visibleData.hienTai.soPhieuQuaHan} quá hạn)`}
                        />
                      </View>
                      <SymbolView
                        name={{ ios: 'chevron.right', android: 'chevron_right', web: 'chevron_right' }}
                        size={16}
                        tintColor={color.subtle}
                      />
                    </Pressable>

                    <KeyValueRow
                      label="Tiền cọc đang giữ"
                      value={formatVnd(visibleData.hienTai.tienCocDangGiu)}
                    />

                    <Pressable
                      accessibilityRole="button"
                      onPress={() => void navigateInScope('/su-co')}
                      style={({ pressed }) => [styles.drillRow, pressed && styles.tilePressed]}
                    >
                      <View style={styles.drillText}>
                        <KeyValueRow
                          label="Sự cố đang mở"
                          value={`${visibleData.hienTai.soSuCoDangMo} yêu cầu`}
                        />
                      </View>
                      <SymbolView
                        name={{ ios: 'chevron.right', android: 'chevron_right', web: 'chevron_right' }}
                        size={16}
                        tintColor={color.subtle}
                      />
                    </Pressable>

                    <Pressable
                      accessibilityRole="button"
                      onPress={() => void navigateInScope('/phong')}
                      style={({ pressed }) => [styles.drillRow, pressed && styles.tilePressed]}
                    >
                      <View style={styles.drillText}>
                        <KeyValueRow
                          label="Tình trạng phòng"
                          value={`${visibleData.hienTai.thongKePhong.dangThue}/${visibleData.hienTai.thongKePhong.tongSoPhong} đang thuê (${visibleData.hienTai.thongKePhong.tyLeLapDay}%)`}
                        />
                      </View>
                      <SymbolView
                        name={{ ios: 'chevron.right', android: 'chevron_right', web: 'chevron_right' }}
                        size={16}
                        tintColor={color.subtle}
                      />
                    </Pressable>
                    <Text style={styles.roomBreakdown}>
                      Trống: {visibleData.hienTai.thongKePhong.trong} · Giữ chỗ:{' '}
                      {visibleData.hienTai.thongKePhong.daGiuCho} · Đang thuê:{' '}
                      {visibleData.hienTai.thongKePhong.dangThue} · Tạm ngừng:{' '}
                      {visibleData.hienTai.thongKePhong.tamNgung}
                    </Text>
                  </Card>

                  {visibleData.theoNhaTro.length > 1 ? (
                    <>
                      <SectionHeader title="Chi tiết theo từng nhà trọ" />
                      {visibleData.theoNhaTro.map((h) => (
                        <Card key={h.maNhaTro}>
                          <Text style={styles.houseName}>{h.tenNhaTro}</Text>
                          <KeyValueRow
                            label="Thu / Chi trong kỳ"
                            value={`${formatVnd(h.tongThu)} / ${formatVnd(h.tongChi)}`}
                          />
                          <KeyValueRow label="Chênh lệch" value={formatVnd(h.chenhLech)} />
                          <KeyValueRow label="Công nợ hiện tại" value={formatVnd(h.tongCongNo)} />
                          <KeyValueRow
                            label="Phòng đang thuê"
                            value={`${h.soPhongDangThue}/${h.soPhong}`}
                          />
                        </Card>
                      ))}
                    </>
                  ) : null}
                </>
              ) : null}
            </>
          ) : (
            <>
              <View style={styles.chipRow}>
                <Chip
                  label="Tất cả"
                  selected={ledgerFilter === 'ALL'}
                  onPress={() => setLedgerFilter('ALL')}
                />
                <Chip
                  label="Khoản thu"
                  selected={ledgerFilter === LoaiKhoanThuChi.THU}
                  onPress={() => setLedgerFilter(LoaiKhoanThuChi.THU)}
                />
                <Chip
                  label="Khoản chi"
                  selected={ledgerFilter === LoaiKhoanThuChi.CHI}
                  onPress={() => setLedgerFilter(LoaiKhoanThuChi.CHI)}
                />
              </View>

              {effectiveLedgerLoading ? <LoadingBox /> : null}
              {!effectiveLedgerLoading && visibleLedgerError ? (
                <ErrorRetryBox message={visibleLedgerError} onRetry={() => void loadLedger()} />
              ) : null}

              {!effectiveLedgerLoading && !visibleLedgerError && visibleLedger ? (
                <>
                  <Card>
                    <SectionHeader
                      title={`Sổ dòng tiền · ${visibleLedger.tongGiaoDich} giao dịch`}
                      subtitle={`${visibleLedger.boLoc.tenNhaTro ?? 'Tất cả nhà trọ'} · ${periodLabel}`}
                    />
                    <KeyValueRow label="Tổng thu" value={formatVnd(visibleLedger.tongThu)} />
                    <KeyValueRow label="Tổng chi" value={formatVnd(visibleLedger.tongChi)} />
                    <KeyValueRow
                      label="Chênh lệch"
                      value={formatVnd(visibleLedger.chenhLech)}
                      highlight
                    />
                  </Card>

                  {visibleLedger.biCatGioiHan ? (
                    <InfoBanner
                      message={`Đang hiển thị ${visibleLedger.danhSach.length}/${visibleLedger.tongGiaoDich} giao dịch gần nhất. Hãy thu hẹp khoảng thời gian để xem đầy đủ.`}
                    />
                  ) : null}

                  {ledgerGroups.length === 0 ? (
                    <EmptyBox
                      icon={{ ios: 'creditcard', android: 'payments' }}
                      title="Chưa có giao dịch phát sinh"
                      description="Các khoản thanh toán, thanh lý, sự cố và thu chi khác trong kỳ sẽ tự động hiển thị tại đây."
                    />
                  ) : (
                    ledgerGroups.map((group) => (
                      <View key={group.ngay} style={styles.dayGroup}>
                        <View style={styles.dayHeader}>
                          <Text style={styles.dayTitle}>
                            {group.ngay === todayIso
                              ? `Hôm nay · ${formatDateVi(group.ngay)}`
                              : formatDateVi(group.ngay)}
                          </Text>
                          <Text style={styles.dayTotals}>
                            {group.thu > 0 ? `+${formatVnd(group.thu)}` : ''}
                            {group.thu > 0 && group.chi > 0 ? ' · ' : ''}
                            {group.chi > 0 ? `-${formatVnd(group.chi)}` : ''}
                          </Text>
                        </View>

                        {group.items.map((item) => (
                          <Card
                            key={item.id}
                            onPress={() => void handleOpenLedgerItem(item)}
                          >
                            <View style={styles.ledgerRow}>
                              <View style={styles.ledgerMain}>
                                <Text style={styles.ledgerTitle}>{item.tieuDe}</Text>
                                <Text style={styles.ledgerSub}>
                                  {effectiveHouseId === null && houses.length >= 2
                                    ? `${item.tenNhaTro} · ${item.phuDe}`
                                    : item.phuDe}
                                </Text>
                              </View>
                              <View style={styles.ledgerRight}>
                                <Text
                                  style={[
                                    styles.ledgerAmount,
                                    {
                                      color:
                                        item.loai === LoaiKhoanThuChi.THU
                                          ? color.success
                                          : color.error,
                                    },
                                  ]}
                                >
                                  {item.loai === LoaiKhoanThuChi.THU ? '+' : '-'}
                                  {formatVnd(item.soTien)}
                                </Text>
                                <StatusBadge
                                  meta={
                                    item.loai === LoaiKhoanThuChi.THU
                                      ? { label: 'Thu', ...STATUS_TONES.success }
                                      : { label: 'Chi', ...STATUS_TONES.error }
                                  }
                                />
                              </View>
                            </View>
                          </Card>
                        ))}
                      </View>
                    ))
                  )}
                </>
              ) : null}
            </>
          )}
          <DialogModal
            visible={debtPickerOpen}
            onRequestClose={() => setDebtPickerOpen(false)}
          >
            <Text accessibilityRole="header" style={styles.modalTitle}>
              Chọn nhà trọ để xem công nợ
            </Text>
            <Text style={styles.modalDesc}>
              Đang xem số liệu gộp tất cả nhà trọ. Chọn một nhà trọ để mở đúng danh sách công nợ:
            </Text>
            <View style={styles.modalList}>
              {houses.map((house) => (
                <Pressable
                  key={house.maNhaTro}
                  accessibilityRole="button"
                  onPress={() => void handlePickHouseForDebt(house.maNhaTro)}
                  style={({ pressed }) => [styles.modalItem, pressed && styles.tilePressed]}
                >
                  <View style={styles.drillText}>
                    <Text style={styles.modalItemTitle}>{house.tenNhaTro}</Text>
                    <Text style={styles.modalItemSub}>{house.diaChi}</Text>
                  </View>
                  <SymbolView
                    name={{ ios: 'chevron.right', android: 'chevron_right', web: 'chevron_right' }}
                    size={16}
                    tintColor={color.subtle}
                  />
                </Pressable>
              ))}
            </View>
            <Button title="Đóng" secondary onPress={() => setDebtPickerOpen(false)} />
          </DialogModal>
        </>
      ) : null}
    </Screen>
  );
}

const { color, space, radius } = theme;
const styles = StyleSheet.create({
  segmentTrack: {
    flexDirection: 'row',
    backgroundColor: color.segmentBg,
    borderRadius: radius.md,
    padding: 4,
    gap: 4,
  },
  segmentBtn: {
    flex: 1,
    minHeight: 44,
    borderRadius: radius.sm,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 12,
  },
  segmentBtnActive: {
    backgroundColor: color.surface,
    borderWidth: 1,
    borderColor: color.cardBorder,
  },
  segmentBtnPressed: {
    backgroundColor: color.divider,
  },
  segmentText: {
    fontSize: 14,
    fontWeight: '600',
    color: color.muted,
  },
  segmentTextActive: {
    color: color.primary,
    fontWeight: '700',
  },
  modalTitle: {
    fontSize: 20,
    fontWeight: '700',
    color: color.text,
  },
  modalDesc: {
    fontSize: 14,
    lineHeight: 20,
    color: color.subtle,
  },
  modalList: {
    gap: space.small,
  },
  modalItem: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: space.small,
    minHeight: 52,
    paddingHorizontal: 14,
    paddingVertical: 10,
    borderRadius: radius.md,
    borderWidth: 1,
    borderColor: color.border,
    backgroundColor: color.surfaceMuted,
  },
  modalItemTitle: {
    fontSize: 15,
    fontWeight: '700',
    color: color.text,
  },
  modalItemSub: {
    fontSize: 13,
    color: color.subtle,
  },
  kpiGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 10,
  },
  kpiTile: {
    flexBasis: '48%',
    flexGrow: 1,
    backgroundColor: color.surface,
    borderWidth: 1,
    borderColor: color.border,
    borderRadius: radius.lg,
    padding: 14,
    gap: 4,
  },
  tilePressed: {
    backgroundColor: color.surfaceMuted,
  },
  kpiTopRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 4,
  },
  kpiLabel: {
    fontSize: 13,
    fontWeight: '500',
    color: color.subtle,
  },
  kpiValue: {
    fontSize: 18,
    fontWeight: '700',
    fontVariant: ['tabular-nums'],
  },
  drillRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    minHeight: 44,
    borderRadius: radius.sm,
  },
  drillText: {
    flex: 1,
  },
  chipRow: { flexDirection: 'row', flexWrap: 'wrap', gap: space.small },
  roomBreakdown: { fontSize: 14, color: color.muted, lineHeight: 20 },
  houseName: { fontSize: 17, fontWeight: '700', color: color.text },
  dayGroup: {
    gap: space.small,
  },
  dayHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: 4,
    paddingTop: 4,
  },
  dayTitle: {
    fontSize: 14,
    fontWeight: '700',
    color: color.muted,
  },
  dayTotals: {
    fontSize: 13,
    fontWeight: '600',
    color: color.subtle,
    fontVariant: ['tabular-nums'],
  },
  ledgerRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
    gap: space.small,
  },
  ledgerMain: {
    flex: 1,
    gap: 3,
  },
  ledgerTitle: {
    fontSize: 15,
    fontWeight: '700',
    color: color.text,
  },
  ledgerSub: {
    fontSize: 13,
    color: color.muted,
    lineHeight: 18,
  },
  ledgerRight: {
    alignItems: 'flex-end',
    gap: 4,
  },
  ledgerAmount: {
    fontSize: 15,
    fontWeight: '700',
    fontVariant: ['tabular-nums'],
  },
});
