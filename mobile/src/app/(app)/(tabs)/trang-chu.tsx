// SCR-11, SCR-53
import {
  LoaiPhieu,
  TrangThaiDichVu,
  TrangThaiHopDong,
  TrangThaiPhieuBaoPhi,
  TrangThaiPhong,
  VaiTro,
} from '@lvtn/shared';
import { useFocusEffect, useRouter } from 'expo-router';
import { SymbolView } from 'expo-symbols';
import { useCallback, useEffect, useRef, useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { Body, Button, FormError, Screen, theme } from '@/components/auth-ui';
import {
  Card,
  Chip,
  EmptyBox,
  ErrorRetryBox,
  InfoBanner,
  KeyValueRow,
  LoadingBox,
  SectionHeader,
  SettingGroup,
  SettingRow,
  StatusBadge,
  type IconPair,
} from '@/components/property-ui';
import { errorMessage } from '@/lib/api';
import { useAuth } from '@/lib/auth';
import {
  formatKyThangVi,
  getInvoiceRefundAmount,
  getPhieuStatusMeta,
  isLiquidationRefundInvoice,
  isLiquidationZeroSettlement,
  listPhieuKhachThue,
  type PhieuSummaryDto,
} from '@/lib/billing-api';
import {
  HOP_DONG_STATUS_META,
  formatDateVi,
  listHopDongKhachThue,
  type HopDongSummaryDto,
} from '@/lib/contract-api';
import { useNhaTro } from '@/lib/nha-tro-context';
import {
  formatTenPhongDisplay,
  formatVnd,
  getBankAccount,
  listDichVu,
  listPhong,
  type BankAccountDto,
  type PhongListResponse,
} from '@/lib/property-api';

interface HomeSummary {
  houseId: number;
  thongKeTrangThai: PhongListResponse['thongKeTrangThai'];
  activeServiceCount: number;
  stoppedServiceCount: number;
  bank: BankAccountDto;
}

export default function HomeScreen() {
  const { session } = useAuth();
  if (!session) return null;

  if (session.vaiTro !== VaiTro.CHU_TRO) {
    return <TenantHomeScreen />;
  }

  return <LandlordHomeScreen />;
}

interface TenantHomeState {
  contracts: HopDongSummaryDto[];
  invoices: PhieuSummaryDto[];
}

function TenantHomeScreen() {
  const router = useRouter();
  const { request } = useAuth();

  const [state, setState] = useState<TenantHomeState | null>(null);
  const [selectedContractId, setSelectedContractId] = useState<number | null>(null);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState('');

  const fetchData = useCallback(async (): Promise<TenantHomeState> => {
    const [contractsRes, invoicesRes] = await Promise.all([
      listHopDongKhachThue(request),
      listPhieuKhachThue(request),
    ]);
    return {
      contracts: contractsRes.danhSach,
      invoices: invoicesRes.danhSach,
    };
  }, [request]);

  const reload = useCallback(() => {
    setLoading(true);
    setLoadError('');
    void fetchData()
      .then((res) => setState(res))
      .catch((err) => setLoadError(errorMessage(err)))
      .finally(() => setLoading(false));
  }, [fetchData]);

  useFocusEffect(
    useCallback(() => {
      let active = true;
      void fetchData()
        .then((res) => {
          if (!active) return;
          setState(res);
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
    }, [fetchData]),
  );

  const contracts = state?.contracts ?? [];
  const activeContractFallback =
    contracts.find((c) => c.trangThai === TrangThaiHopDong.DANG_HIEU_LUC) ?? contracts[0] ?? null;
  const selectedContract =
    contracts.find((c) => c.maHopDong === selectedContractId) ?? activeContractFallback;

  const contractInvoices = selectedContract
    ? (state?.invoices ?? []).filter((inv) => inv.maHopDong === selectedContract.maHopDong)
    : [];
  const unpaidInvoices = contractInvoices.filter(
    (inv) => inv.trangThai === TrangThaiPhieuBaoPhi.DA_PHAT_HANH && inv.soConThieu > 0,
  );
  const totalUnpaid = unpaidInvoices.reduce((sum, inv) => sum + inv.soConThieu, 0);
  const refundInvoices = contractInvoices.filter(
    (inv) =>
      inv.trangThai === TrangThaiPhieuBaoPhi.DA_PHAT_HANH && getInvoiceRefundAmount(inv) > 0,
  );
  const totalRefund = refundInvoices.reduce((sum, inv) => sum + getInvoiceRefundAmount(inv), 0);
  const hasLiquidationRefund = refundInvoices.some((inv) => isLiquidationRefundInvoice(inv));
  const latestInvoice = contractInvoices[0] ?? null;
  const targetPayInvoice = unpaidInvoices[0] ?? null;

  const hasActiveContract = contracts.some((c) => c.trangThai === TrangThaiHopDong.DANG_HIEU_LUC);
  const hasMultipleTenantHouses = new Set(contracts.map((c) => c.tenNhaTro)).size >= 2;

  return (
    <Screen title="Trang chủ" inTab>
      {loading && !state ? <LoadingBox label="Đang tải thông tin thuê phòng…" /> : null}
      {loadError && !state ? <ErrorRetryBox message={loadError} onRetry={reload} /> : null}
      {loadError && state ? (
        <View style={{ gap: 8 }}>
          <FormError message={loadError} />
          <Button title="Thử lại" variant="secondary" compact onPress={reload} />
        </View>
      ) : null}

      {state && contracts.length === 0 ? (
        <EmptyBox
          title="Chưa có dữ liệu thuê"
          description="Tài khoản của bạn hiện chưa gắn với hợp đồng thuê phòng nào. Hãy liên hệ Chủ trọ để được thêm vào hợp đồng."
        />
      ) : null}

      {state && selectedContract ? (
        <>
          {contracts.length >= 2 ? (
            <View style={styles.tenantChipWrap}>
              {contracts.map((hd) => (
                <Chip
                  key={hd.maHopDong}
                  label={`${formatTenPhongDisplay(hd.tenPhong)}${hasMultipleTenantHouses ? ` · ${hd.tenNhaTro}` : ''}`}
                  selected={hd.maHopDong === selectedContract.maHopDong}
                  onPress={() => setSelectedContractId(hd.maHopDong)}
                />
              ))}
            </View>
          ) : null}

          <Card onPress={() => router.push(`/hop-dong/${selectedContract.maHopDong}`)}>
            <View style={styles.houseHeader}>
              <View style={styles.houseInfo}>
                <Text style={styles.tenantRoomTitle}>
                  {formatTenPhongDisplay(selectedContract.tenPhong)}
                  {selectedContract.khuDay ? ` · ${selectedContract.khuDay}` : ''}
                </Text>
                {hasMultipleTenantHouses ? (
                  <Text style={styles.tenantHouseSub}>{selectedContract.tenNhaTro}</Text>
                ) : null}
              </View>
              <StatusBadge meta={HOP_DONG_STATUS_META[selectedContract.trangThai]} />
            </View>
            <View style={styles.tenantDivider} />
            <KeyValueRow
              label="Thời hạn hợp đồng"
              value={`${formatDateVi(selectedContract.ngayBatDau)} → ${formatDateVi(selectedContract.ngayKetThuc)}`}
            />
            <KeyValueRow label="Giá thuê" value={`${formatVnd(selectedContract.giaThue)} / tháng`} />
            <KeyValueRow label="Tiền cọc" value={formatVnd(selectedContract.tienCoc)} />
            {selectedContract.ngayChamDut ? (
              <InfoBanner
                message={`Hợp đồng có ngày chấm dứt ${formatDateVi(selectedContract.ngayChamDut)}.`}
              />
            ) : selectedContract.ngayDuKienTra ? (
              <InfoBanner
                message={`Bạn đã gửi dự kiến trả phòng ngày ${formatDateVi(selectedContract.ngayDuKienTra)}.`}
              />
            ) : null}
          </Card>

          <Card>
            <SectionHeader title="Tình hình thanh toán" />
            <View
              style={[
                styles.balanceStrip,
                totalUnpaid === 0 && totalRefund > 0 && styles.balanceStripRefund,
              ]}
            >
              <Text style={styles.balanceLabel}>
                {totalUnpaid > 0
                  ? 'Số tiền còn thiếu'
                  : totalRefund > 0
                    ? hasLiquidationRefund
                      ? 'Chủ trọ cần hoàn cọc'
                      : 'Tiền dư chủ trọ cần hoàn'
                    : 'Số tiền còn thiếu'}
              </Text>
              <Text
                style={[
                  styles.balanceAmount,
                  {
                    color:
                      totalUnpaid > 0
                        ? color.error
                        : totalRefund > 0
                          ? color.primary
                          : color.success,
                  },
                ]}
              >
                {totalUnpaid > 0
                  ? formatVnd(totalUnpaid)
                  : totalRefund > 0
                    ? formatVnd(totalRefund)
                    : '0 đ · Đã đủ'}
              </Text>
              {totalUnpaid > 0 && totalRefund > 0 ? (
                <Text style={styles.balanceNote}>Chủ trọ cần hoàn: {formatVnd(totalRefund)}</Text>
              ) : totalUnpaid === 0 && totalRefund > 0 ? (
                <Text style={styles.balanceNote}>
                  {hasLiquidationRefund
                    ? 'Khách không cần đóng thêm · đã khấu trừ tiền cọc khi thanh lý (hoàn trả ngoài ứng dụng)'
                    : 'Khách không cần đóng thêm · nhận hoàn trả ngoài ứng dụng'}
                </Text>
              ) : null}
            </View>
            {latestInvoice ? (
              <>
                <View style={styles.tenantDivider} />
                <Pressable
                  accessibilityRole="button"
                  onPress={() => router.push(`/thu-phi/phieu/${latestInvoice.maPhieu}`)}
                  style={({ pressed }) => [
                    styles.tenantInvoiceRow,
                    pressed && styles.tenantInvoicePressed,
                  ]}
                >
                  <View style={styles.houseInfo}>
                    <Text style={styles.tenantInvoiceTitle}>
                      {latestInvoice.loaiPhieu === LoaiPhieu.THANH_LY
                        ? `Phiếu thanh lý · ${formatKyThangVi(latestInvoice.kyThang)}`
                        : `Phiếu mới nhất · ${formatKyThangVi(latestInvoice.kyThang)}`}
                    </Text>
                    <Text style={styles.tenantHouseSub}>
                      {isLiquidationRefundInvoice(latestInvoice)
                        ? `Hoàn lại cho khách ${formatVnd(getInvoiceRefundAmount(latestInvoice))}`
                        : isLiquidationZeroSettlement(latestInvoice)
                          ? 'Đã bù trừ hết tiền cọc · 0 đ'
                          : `${
                              latestInvoice.hanThanhToan
                                ? `Hạn thanh toán ${formatDateVi(latestInvoice.hanThanhToan)}`
                                : `Tổng ${formatVnd(latestInvoice.tongTien)}`
                            }${
                              latestInvoice.soConThieu > 0 &&
                              (unpaidInvoices.length > 1 || latestInvoice.soConThieu !== totalUnpaid)
                                ? ` · Thiếu ${formatVnd(latestInvoice.soConThieu)}`
                                : ''
                            }`}
                    </Text>
                  </View>
                  <StatusBadge meta={getPhieuStatusMeta(latestInvoice)} />
                </Pressable>
              </>
            ) : (
              <Body>Hợp đồng này chưa có phiếu báo phí nào.</Body>
            )}
            {targetPayInvoice ? (
              <Button
                title={`Thanh toán VietQR (${formatKyThangVi(targetPayInvoice.kyThang)})`}
                onPress={() => router.push(`/thu-phi/vietqr/${targetPayInvoice.maPhieu}`)}
              />
            ) : null}
          </Card>

          <SectionHeader title="Thao tác nhanh" />
          <SettingGroup>
            {hasActiveContract ? (
              <SettingRow
                grouped
                icon={{ ios: 'exclamationmark.circle', android: 'report_problem' }}
                iconTint={color.warning}
                iconBg={color.warningSoft}
                label="Báo sự cố mới"
                hint="Gửi yêu cầu sửa chữa kèm hình ảnh tới Chủ trọ"
                onPress={() => router.push('/su-co/tao')}
              />
            ) : null}
            <SettingRow
              grouped
              isLast
              icon={{ ios: 'building.2', android: 'apartment' }}
              iconTint={color.success}
              iconBg={color.successSoft}
              label="Hợp đồng & thông tin phòng"
              hint="Xem thành viên, dịch vụ, bàn giao và báo trả phòng"
              onPress={() => router.push('/khach-thue/hop-dong')}
            />
          </SettingGroup>
        </>
      ) : null}
    </Screen>
  );
}

function LandlordHomeScreen() {
  const router = useRouter();
  const { request, pendingFirstHouseOnboarding, clearFirstHouseOnboarding } = useAuth();
  const {
    houses,
    selectedHouse,
    loading: houseLoading,
    error: houseError,
    openSwitcher,
    refreshHouses,
  } = useNhaTro();

  const [summary, setSummary] = useState<HomeSummary | null>(null);
  const [loadingSummary, setLoadingSummary] = useState(true);
  const [summaryError, setSummaryError] = useState('');
  const summaryReqRef = useRef(0);

  useEffect(() => {
    if (!pendingFirstHouseOnboarding || houseLoading || houseError) return;
    clearFirstHouseOnboarding();
    if (houses.length === 0) {
      router.replace('/nha-tro/them?firstHouse=1');
    }
  }, [clearFirstHouseOnboarding, houseError, houseLoading, houses.length, pendingFirstHouseOnboarding, router]);

  const selectedHouseId = selectedHouse?.maNhaTro ?? null;

  const fetchSummary = useCallback(
    async (maNhaTro: number): Promise<HomeSummary> => {
      const [roomsRes, servicesRes, bankRes] = await Promise.all([
        listPhong(request, maNhaTro),
        listDichVu(request, maNhaTro),
        getBankAccount(request),
      ]);
      const activeServiceCount = servicesRes.danhSach.filter(
        (d) => d.trangThai === TrangThaiDichVu.DANG_DUNG,
      ).length;
      return {
        houseId: maNhaTro,
        thongKeTrangThai: roomsRes.thongKeTrangThai,
        activeServiceCount,
        stoppedServiceCount: servicesRes.danhSach.length - activeServiceCount,
        bank: bankRes,
      };
    },
    [request],
  );

  useFocusEffect(
    useCallback(() => {
      if (selectedHouseId === null) {
        setLoadingSummary(false);
        return;
      }
      let active = true;
      const reqId = ++summaryReqRef.current;
      setLoadingSummary(true);
      setSummaryError('');
      void fetchSummary(selectedHouseId)
        .then((res) => {
          if (!active || reqId !== summaryReqRef.current) return;
          setSummary(res);
          setSummaryError('');
        })
        .catch((err) => {
          if (active && reqId === summaryReqRef.current) setSummaryError(errorMessage(err));
        })
        .finally(() => {
          if (active && reqId === summaryReqRef.current) setLoadingSummary(false);
        });
      return () => {
        active = false;
        summaryReqRef.current += 1;
      };
    }, [fetchSummary, selectedHouseId]),
  );

  function retrySummary() {
    if (selectedHouseId === null) return;
    const reqId = ++summaryReqRef.current;
    setLoadingSummary(true);
    setSummaryError('');
    void fetchSummary(selectedHouseId)
      .then((res) => {
        if (reqId === summaryReqRef.current) setSummary(res);
      })
      .catch((err) => {
        if (reqId === summaryReqRef.current) setSummaryError(errorMessage(err));
      })
      .finally(() => {
        if (reqId === summaryReqRef.current) setLoadingSummary(false);
      });
  }

  if (houseLoading && houses.length === 0) {
    return (
      <Screen title="Trang chủ" inTab>
        <LoadingBox label="Đang tải danh sách nhà trọ…" />
      </Screen>
    );
  }

  if (houseError && houses.length === 0) {
    return (
      <Screen title="Trang chủ" inTab>
        <ErrorRetryBox message={houseError} onRetry={() => void refreshHouses()} />
      </Screen>
    );
  }

  if (!selectedHouse) {
    return (
      <Screen title="Trang chủ" inTab>
        <EmptyBox
          title="Bạn chưa có nhà trọ nào"
          description="Hãy tạo nhà trọ đầu tiên để bắt đầu khai báo phòng, dịch vụ và quản lý khách thuê."
          actionTitle="Tạo nhà trọ đầu tiên"
          onAction={() => router.push('/nha-tro/them')}
        />
      </Screen>
    );
  }

  const currentSummary = summary?.houseId === selectedHouse.maNhaTro ? summary : null;
  const stats = currentSummary?.thongKeTrangThai;

  const setupItems: {
    key: string;
    icon: IconPair;
    label: string;
    hint: string;
    path: '/phong/them' | '/dich-vu' | '/dich-vu/them' | '/tai-khoan-ngan-hang';
  }[] = [];
  if (stats && stats.tongSo === 0) {
    setupItems.push({
      key: 'rooms',
      icon: { ios: 'plus.circle', android: 'add_circle' },
      label: 'Thêm phòng cho nhà trọ này',
      hint: 'Chưa có phòng nào',
      path: '/phong/them',
    });
  }
  if (currentSummary && currentSummary.activeServiceCount === 0) {
    setupItems.push(
      currentSummary.stoppedServiceCount > 0
        ? {
            key: 'services',
            icon: { ios: 'bolt', android: 'bolt' },
            label: 'Bật lại hoặc quản lý dịch vụ điện, nước',
            hint: `Đang có ${currentSummary.stoppedServiceCount} dịch vụ tạm ngừng`,
            path: '/dich-vu',
          }
        : {
            key: 'services',
            icon: { ios: 'bolt', android: 'bolt' },
            label: 'Khai báo dịch vụ điện, nước',
            hint: 'Chưa có dịch vụ đang dùng',
            path: '/dich-vu/them',
          },
    );
  }
  if (currentSummary && !currentSummary.bank.daThietLap) {
    setupItems.push({
      key: 'bank',
      icon: { ios: 'banknote', android: 'account_balance' },
      label: 'Thiết lập tài khoản nhận tiền',
      hint: 'Cần thiết để tạo mã VietQR cho khách thuê',
      path: '/tai-khoan-ngan-hang',
    });
  }

  return (
    <Screen title="Trang chủ" inTab>
      {houseError ? (
        <View style={{ gap: 8 }}>
          <FormError message={houseError} />
          <Button
            title="Thử lại tải nhà trọ"
            variant="secondary"
            compact
            onPress={() => void refreshHouses()}
          />
        </View>
      ) : null}
      <Card tone="accent">
        <View style={styles.houseHeader}>
          <View style={styles.houseInfo}>
            <Text style={styles.heroHouseName}>{selectedHouse.tenNhaTro}</Text>
            <Text style={styles.heroAddress}>{selectedHouse.diaChi}</Text>
          </View>
        </View>
        <View style={styles.heroSchedulePill}>
          <Text style={styles.heroScheduleText}>
            Lập phiếu ngày {selectedHouse.ngayLapPhieu} hằng tháng · Hạn thanh toán{' '}
            {selectedHouse.soNgayHanThanhToan} ngày
          </Text>
        </View>
        <View style={styles.heroActions}>
          {houses.length >= 2 ? (
            <Pressable
              accessibilityRole="button"
              onPress={openSwitcher}
              style={({ pressed }) => [styles.heroBtn, pressed && styles.heroBtnPressed]}
            >
              <Text style={styles.heroBtnText}>Đổi nhà trọ</Text>
            </Pressable>
          ) : null}
          <Pressable
            accessibilityRole="button"
            onPress={() => router.push(`/nha-tro/${selectedHouse.maNhaTro}`)}
            style={({ pressed }) => [styles.heroBtn, pressed && styles.heroBtnPressed]}
          >
            <Text style={styles.heroBtnText}>Cài đặt nhà trọ</Text>
          </Pressable>
        </View>
      </Card>

      {loadingSummary && !currentSummary ? <LoadingBox /> : null}
      {summaryError && !currentSummary && !loadingSummary ? (
        <ErrorRetryBox message={summaryError} onRetry={retrySummary} />
      ) : null}
      {summaryError && currentSummary && !loadingSummary ? (
        <View style={{ gap: 8 }}>
          <FormError message={summaryError} />
          <Button title="Thử lại" variant="secondary" compact onPress={retrySummary} />
        </View>
      ) : null}

      {currentSummary && stats ? (
        <>
          <SectionHeader
            title="Tình trạng phòng"
            subtitle={`Tổng cộng ${stats.tongSo} phòng`}
          />
          <View style={styles.statGrid}>
            <StatTile
              label="Trống"
              value={stats.TRONG}
              dotColor={color.success}
              numberColor={color.success}
              onPress={() =>
                router.push({ pathname: '/phong', params: { trangThai: TrangThaiPhong.TRONG } })
              }
            />
            <StatTile
              label="Đã giữ chỗ"
              value={stats.DA_GIU_CHO}
              dotColor={color.warning}
              numberColor={color.warning}
              onPress={() =>
                router.push({ pathname: '/phong', params: { trangThai: TrangThaiPhong.DA_GIU_CHO } })
              }
            />
            <StatTile
              label="Đang thuê"
              value={stats.DANG_THUE}
              dotColor={color.primary}
              numberColor={color.primary}
              onPress={() =>
                router.push({ pathname: '/phong', params: { trangThai: TrangThaiPhong.DANG_THUE } })
              }
            />
            <StatTile
              label="Tạm ngừng"
              value={stats.TAM_NGUNG}
              dotColor={color.subtle}
              numberColor={color.secondaryText}
              onPress={() =>
                router.push({ pathname: '/phong', params: { trangThai: TrangThaiPhong.TAM_NGUNG } })
              }
            />
          </View>

          {setupItems.length > 0 ? (
            <>
              <SectionHeader title="Việc cần thiết lập" />
              <SettingGroup>
                {setupItems.map((item, idx) => (
                  <SettingRow
                    key={item.key}
                    grouped
                    isLast={idx === setupItems.length - 1}
                    icon={item.icon}
                    iconTint={color.warning}
                    iconBg={color.warningSoft}
                    label={item.label}
                    hint={item.hint}
                    onPress={() => router.push(item.path)}
                  />
                ))}
              </SettingGroup>
            </>
          ) : null}
        </>
      ) : null}

      <SectionHeader title="Thao tác nhanh" />
      <View style={styles.quickGrid}>
        <QuickTile
          icon={{ ios: 'speedometer', android: 'speed' }}
          iconTint={color.primary}
          iconBg={color.primarySoft}
          title="Chốt chỉ số"
          hint="Ghi điện nước cuối tháng"
          onPress={() => router.push('/thu-phi?tab=chi-so')}
        />
        <QuickTile
          icon={{ ios: 'doc.text', android: 'receipt_long' }}
          iconTint={color.primary}
          iconBg={color.primarySoft}
          title="Phiếu báo phí"
          hint="Phát hành & thu tiền mặt"
          onPress={() => router.push('/thu-phi?tab=phieu-phi')}
        />
        <QuickTile
          icon={{ ios: 'plus.circle', android: 'add_circle' }}
          iconTint={color.primary}
          iconBg={color.primarySoft}
          title="Thêm phòng mới"
          hint="Đơn lẻ hoặc theo dãy"
          onPress={() => router.push('/phong/them')}
        />
        <QuickTile
          icon={{ ios: 'megaphone', android: 'campaign' }}
          iconTint={color.primary}
          iconBg={color.primarySoft}
          title="Gửi thông báo"
          hint="Nhắn tin toàn trọ / phòng"
          onPress={() => router.push('/thong-bao/tao')}
        />
      </View>

      <SectionHeader title="Quản lý & báo cáo" />
      <SettingGroup>
        <SettingRow
          grouped
          icon={{ ios: 'chart.bar', android: 'bar_chart' }}
          label="Thống kê thu chi"
          hint="Doanh thu, công nợ, tiền cọc và tỷ lệ lấp đầy"
          onPress={() => router.push('/thong-ke')}
        />
        <SettingRow
          grouped
          icon={{ ios: 'creditcard', android: 'payments' }}
          iconTint={color.warning}
          iconBg={color.warningSoft}
          label="Quản lý thu chi khác"
          hint="Ghi nhận khoản thu, chi ngoài tiền phòng"
          onPress={() => router.push('/thu-chi')}
        />
        <SettingRow
          grouped
          icon={{ ios: 'wrench.and.screwdriver', android: 'build' }}
          iconTint={color.warning}
          iconBg={color.warningSoft}
          label="Dịch vụ & đơn giá"
          hint={
            currentSummary
              ? `${currentSummary.activeServiceCount} dịch vụ đang dùng`
              : 'Điện, nước, wifi, rác...'
          }
          onPress={() => router.push('/dich-vu')}
        />
        <SettingRow
          grouped
          icon={{ ios: 'house', android: 'home' }}
          label="Nhà trọ của tôi"
          hint={`${houses.length} nhà trọ`}
          onPress={() => router.push('/nha-tro')}
        />
        <SettingRow
          grouped
          icon={{ ios: 'banknote', android: 'account_balance' }}
          iconTint={color.success}
          iconBg={color.successSoft}
          label="Tài khoản nhận tiền"
          hint={
            currentSummary?.bank.daThietLap
              ? `${currentSummary.bank.nganHang?.shortName ?? currentSummary.bank.maNganHang} · ${currentSummary.bank.soTaiKhoan}`
              : 'Chưa thiết lập'
          }
          onPress={() => router.push('/tai-khoan-ngan-hang')}
        />
        <SettingRow
          grouped
          isLast
          icon={{ ios: 'arrow.left.arrow.right', android: 'swap_horiz' }}
          label="Kết nối thông báo biến động số dư"
          hint="Nhận giao dịch ngân hàng tự động qua Webhook"
          onPress={() => router.push('/webhook')}
        />
      </SettingGroup>
    </Screen>
  );
}

function StatTile({
  label,
  value,
  dotColor,
  numberColor,
  onPress,
}: {
  label: string;
  value: number;
  dotColor: string;
  numberColor: string;
  onPress: () => void;
}) {
  return (
    <Pressable
      accessibilityRole="button"
      onPress={onPress}
      style={({ pressed }) => [styles.statTile, pressed && styles.tilePressed]}
    >
      <View style={styles.statTop}>
        <View style={[styles.statDot, { backgroundColor: dotColor }]} />
        <Text style={styles.statLabel}>{label}</Text>
      </View>
      <Text style={[styles.statNumber, { color: numberColor }]}>{value}</Text>
    </Pressable>
  );
}

function QuickTile({
  icon,
  iconTint,
  iconBg,
  title,
  hint,
  onPress,
}: {
  icon: IconPair;
  iconTint: string;
  iconBg: string;
  title: string;
  hint: string;
  onPress: () => void;
}) {
  return (
    <Pressable
      accessibilityRole="button"
      onPress={onPress}
      style={({ pressed }) => [styles.quickTile, pressed && styles.tilePressed]}
    >
      <View style={[styles.quickIconBox, { backgroundColor: iconBg }]}>
        <SymbolView
          name={{ ios: icon.ios, android: icon.android, web: icon.android }}
          size={19}
          tintColor={iconTint}
        />
      </View>
      <Text numberOfLines={1} style={styles.quickTitle}>
        {title}
      </Text>
      <Text numberOfLines={1} style={styles.quickHint}>
        {hint}
      </Text>
    </Pressable>
  );
}

const { color, space, radius } = theme;
const styles = StyleSheet.create({
  houseHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    gap: space.small,
  },
  houseInfo: {
    flex: 1,
    gap: 3,
  },
  heroHouseName: {
    fontSize: 21,
    fontWeight: '700',
    color: color.white,
  },
  heroAddress: {
    fontSize: 14,
    lineHeight: 20,
    color: '#DBEAFE',
  },
  heroSchedulePill: {
    alignSelf: 'flex-start',
    backgroundColor: 'rgba(255, 255, 255, 0.14)',
    borderRadius: radius.sm,
    paddingHorizontal: 10,
    paddingVertical: 6,
  },
  heroScheduleText: {
    fontSize: 12,
    fontWeight: '600',
    color: color.white,
  },
  heroActions: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: space.small,
    marginTop: 2,
  },
  heroBtn: {
    flexGrow: 1,
    minHeight: 42,
    borderRadius: radius.md,
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.28)',
    backgroundColor: 'rgba(255, 255, 255, 0.14)',
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 12,
  },
  heroBtnPressed: {
    backgroundColor: 'rgba(255, 255, 255, 0.24)',
  },
  heroBtnText: {
    fontSize: 14,
    fontWeight: '600',
    color: color.white,
  },
  statGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 10,
  },
  statTile: {
    flexBasis: '48%',
    flexGrow: 1,
    minHeight: 80,
    borderWidth: 1,
    borderColor: color.border,
    borderRadius: 14,
    backgroundColor: color.surface,
    padding: 14,
    justifyContent: 'space-between',
    gap: 6,
  },
  tilePressed: {
    backgroundColor: color.surfaceMuted,
  },
  statTop: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 7,
  },
  statDot: {
    width: 8,
    height: 8,
    borderRadius: 4,
  },
  statNumber: {
    fontSize: 26,
    fontWeight: '700',
    fontVariant: ['tabular-nums'],
  },
  statLabel: {
    fontSize: 13,
    fontWeight: '600',
    color: color.muted,
  },
  quickGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 10,
  },
  quickTile: {
    flexBasis: '48%',
    flexGrow: 1,
    minHeight: 96,
    borderWidth: 1,
    borderColor: color.border,
    borderRadius: 14,
    backgroundColor: color.surface,
    padding: 14,
    gap: 6,
  },
  quickIconBox: {
    width: 36,
    height: 36,
    borderRadius: radius.sm,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 2,
  },
  quickTitle: {
    fontSize: 15,
    fontWeight: '700',
    color: color.text,
  },
  quickHint: {
    fontSize: 12,
    color: color.subtle,
  },
  tenantChipWrap: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: space.small,
  },
  tenantRoomTitle: {
    fontSize: 19,
    fontWeight: '700',
    color: color.text,
  },
  tenantHouseSub: {
    fontSize: 14,
    color: color.subtle,
  },
  tenantDivider: {
    height: 1,
    backgroundColor: color.divider,
  },
  balanceStrip: {
    backgroundColor: color.surfaceMuted,
    borderRadius: radius.md,
    paddingHorizontal: 14,
    paddingVertical: 12,
    gap: 3,
  },
  balanceStripRefund: {
    backgroundColor: '#EEF4FF',
    borderWidth: 1,
    borderColor: '#BFDBFE',
  },
  balanceLabel: {
    fontSize: 13,
    fontWeight: '600',
    color: color.subtle,
  },
  balanceAmount: {
    fontSize: 23,
    fontWeight: '700',
    fontVariant: ['tabular-nums'],
  },
  balanceNote: {
    fontSize: 12,
    color: color.subtle,
    marginTop: 2,
  },
  tenantInvoiceRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    gap: space.small,
    borderRadius: radius.sm,
    paddingVertical: 4,
  },
  tenantInvoicePressed: {
    opacity: 0.7,
  },
  tenantInvoiceTitle: {
    fontSize: 15,
    fontWeight: '700',
    color: color.text,
  },
});
