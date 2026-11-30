// SCR-11, SCR-53
import {
  TrangThaiDichVu,
  TrangThaiHopDong,
  TrangThaiPhieuBaoPhi,
  TrangThaiSuCo,
  VaiTro,
} from '@lvtn/shared';
import { useFocusEffect, useRouter } from 'expo-router';
import { useCallback, useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { Body, Button, Screen, theme } from '@/components/auth-ui';
import { HouseSwitcherDrawer } from '@/components/house-switcher-drawer';
import {
  Card,
  Chip,
  EmptyBox,
  ErrorRetryBox,
  InfoBanner,
  KeyValueRow,
  LoadingBox,
  SectionHeader,
  SettingRow,
  StatusBadge,
} from '@/components/property-ui';
import { errorMessage } from '@/lib/api';
import { useAuth } from '@/lib/auth';
import {
  formatKyThangVi,
  getPhieuStatusMeta,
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
import { listSuCoKhachThue, type SuCoDto } from '@/lib/operations-api';
import {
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
  incidents: SuCoDto[];
}

function TenantHomeScreen() {
  const router = useRouter();
  const { request } = useAuth();

  const [state, setState] = useState<TenantHomeState | null>(null);
  const [selectedContractId, setSelectedContractId] = useState<number | null>(null);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState('');

  const fetchData = useCallback(async (): Promise<TenantHomeState> => {
    const [contractsRes, invoicesRes, incidentsRes] = await Promise.all([
      listHopDongKhachThue(request),
      listPhieuKhachThue(request),
      listSuCoKhachThue(request),
    ]);
    return {
      contracts: contractsRes.danhSach,
      invoices: invoicesRes.danhSach,
      incidents: incidentsRes.danhSach,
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
  const latestInvoice = contractInvoices[0] ?? null;
  const targetPayInvoice = unpaidInvoices[0] ?? null;

  const hasActiveContract = contracts.some((c) => c.trangThai === TrangThaiHopDong.DANG_HIEU_LUC);
  const openIncidentsCount = (state?.incidents ?? []).filter(
    (sc) => sc.trangThai === TrangThaiSuCo.MOI || sc.trangThai === TrangThaiSuCo.DANG_XU_LY,
  ).length;

  return (
    <Screen title="Trang chủ">
      {loading && !state ? <LoadingBox label="Đang tải thông tin thuê phòng…" /> : null}
      {loadError && !state ? <ErrorRetryBox message={loadError} onRetry={reload} /> : null}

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
                  label={`${hd.tenPhong} · ${hd.tenNhaTro}`}
                  selected={hd.maHopDong === selectedContract.maHopDong}
                  onPress={() => setSelectedContractId(hd.maHopDong)}
                />
              ))}
            </View>
          ) : null}

          <Card onPress={() => router.push(`/hop-dong/${selectedContract.maHopDong}`)}>
            <View style={styles.houseHeader}>
              <View style={styles.houseInfo}>
                <Text style={styles.houseName}>
                  Phòng {selectedContract.tenPhong}
                  {selectedContract.khuDay ? ` · ${selectedContract.khuDay}` : ''}
                </Text>
                <Text style={styles.houseMeta}>{selectedContract.tenNhaTro}</Text>
              </View>
              <StatusBadge meta={HOP_DONG_STATUS_META[selectedContract.trangThai]} />
            </View>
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
            <KeyValueRow
              label="Số tiền còn thiếu"
              value={totalUnpaid > 0 ? formatVnd(totalUnpaid) : '0 đ (Đã thanh toán đủ)'}
            />
            {latestInvoice ? (
              <>
                <View style={styles.tenantDivider} />
                <Pressable
                  accessibilityRole="button"
                  onPress={() => router.push(`/thu-phi/phieu/${latestInvoice.maPhieu}`)}
                  style={styles.tenantInvoiceRow}
                >
                  <View style={styles.houseInfo}>
                    <Text style={styles.tenantInvoiceTitle}>
                      Phiếu mới nhất: {formatKyThangVi(latestInvoice.kyThang)}
                    </Text>
                    <Text style={styles.houseMeta}>
                      Tổng {formatVnd(latestInvoice.tongTien)} · Còn thiếu{' '}
                      {formatVnd(latestInvoice.soConThieu)}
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
                title={`Thanh toán VietQR (${formatVnd(targetPayInvoice.soConThieu)})`}
                onPress={() => router.push(`/thu-phi/vietqr/${targetPayInvoice.maPhieu}`)}
              />
            ) : null}
          </Card>

          <SectionHeader title="Thao tác nhanh" />
          <SettingRow
            label="Tất cả phiếu báo phí"
            hint="Xem chi tiết khoản phí, chỉ số điện nước và lịch sử trả"
            onPress={() => router.push('/phieu-phi')}
          />
          {hasActiveContract ? (
            <SettingRow
              label="Báo sự cố mới"
              hint="Gửi yêu cầu sửa chữa kèm hình ảnh tới Chủ trọ"
              onPress={() => router.push('/su-co/tao')}
            />
          ) : null}
          <SettingRow
            label="Theo dõi sự cố"
            hint={
              openIncidentsCount > 0
                ? `${openIncidentsCount} yêu cầu đang mở`
                : 'Xem trạng thái và kết quả xử lý sự cố'
            }
            onPress={() => router.push('/su-co')}
          />
          <SettingRow
            label="Hợp đồng & thông tin phòng"
            hint="Xem thành viên, dịch vụ, bàn giao và báo trả phòng"
            onPress={() => router.push('/khach-thue/hop-dong')}
          />
        </>
      ) : null}
    </Screen>
  );
}

function LandlordHomeScreen() {
  const router = useRouter();
  const { request } = useAuth();
  const {
    houses,
    selectedHouse,
    loading: houseLoading,
    error: houseError,
    refreshHouses,
  } = useNhaTro();

  const [summary, setSummary] = useState<HomeSummary | null>(null);
  const [loadingSummary, setLoadingSummary] = useState(false);
  const [summaryError, setSummaryError] = useState('');
  const [switcherVisible, setSwitcherVisible] = useState(false);

  const selectedHouseId = selectedHouse?.maNhaTro ?? null;

  const fetchSummary = useCallback(
    async (maNhaTro: number): Promise<HomeSummary> => {
      const [roomsRes, servicesRes, bankRes] = await Promise.all([
        listPhong(request, maNhaTro),
        listDichVu(request, maNhaTro, TrangThaiDichVu.DANG_DUNG),
        getBankAccount(request),
      ]);
      return {
        houseId: maNhaTro,
        thongKeTrangThai: roomsRes.thongKeTrangThai,
        activeServiceCount: servicesRes.danhSach.length,
        bank: bankRes,
      };
    },
    [request],
  );

  useFocusEffect(
    useCallback(() => {
      if (selectedHouseId === null) return;
      let active = true;
      void fetchSummary(selectedHouseId)
        .then((res) => {
          if (!active) return;
          setSummary(res);
          setSummaryError('');
        })
        .catch((err) => {
          if (active) setSummaryError(errorMessage(err));
        })
        .finally(() => {
          if (active) setLoadingSummary(false);
        });
      return () => {
        active = false;
      };
    }, [fetchSummary, selectedHouseId]),
  );

  function retrySummary() {
    if (selectedHouseId === null) return;
    setLoadingSummary(true);
    setSummaryError('');
    void fetchSummary(selectedHouseId)
      .then(setSummary)
      .catch((err) => setSummaryError(errorMessage(err)))
      .finally(() => setLoadingSummary(false));
  }

  if (houseLoading && houses.length === 0) {
    return (
      <Screen title="Trang chủ">
        <LoadingBox label="Đang tải danh sách nhà trọ…" />
      </Screen>
    );
  }

  if (houseError && houses.length === 0) {
    return (
      <Screen title="Trang chủ">
        <ErrorRetryBox message={houseError} onRetry={() => void refreshHouses()} />
      </Screen>
    );
  }

  if (!selectedHouse) {
    return (
      <Screen title="Trang chủ">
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

  return (
    <Screen title="Trang chủ">
      <Card>
        <View style={styles.houseHeader}>
          <View style={styles.houseInfo}>
            <Text style={styles.houseName}>{selectedHouse.tenNhaTro}</Text>
            <Body>{selectedHouse.diaChi}</Body>
          </View>
        </View>
        <Text style={styles.houseMeta}>
          Lập phiếu ngày {selectedHouse.ngayLapPhieu} hằng tháng · Hạn thanh toán{' '}
          {selectedHouse.soNgayHanThanhToan} ngày
        </Text>
        <View style={styles.houseActions}>
          {houses.length >= 2 ? (
            <Button
              title="Đổi nhà trọ"
              secondary
              onPress={() => setSwitcherVisible(true)}
            />
          ) : null}
          <Button
            title="Cài đặt nhà trọ"
            secondary
            onPress={() => router.push(`/nha-tro/${selectedHouse.maNhaTro}`)}
          />
        </View>
      </Card>

      {summaryError && !currentSummary ? (
        <ErrorRetryBox message={summaryError} onRetry={retrySummary} />
      ) : null}
      {loadingSummary && !currentSummary ? <LoadingBox /> : null}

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
              tint="#ECFDF5"
              border="#047857"
              textColor="#065F46"
              onPress={() => router.push('/phong')}
            />
            <StatTile
              label="Đã giữ chỗ"
              value={stats.DA_GIU_CHO}
              tint="#FFFBEB"
              border="#B45309"
              textColor="#92400E"
              onPress={() => router.push('/phong')}
            />
            <StatTile
              label="Đang thuê"
              value={stats.DANG_THUE}
              tint="#EFF6FF"
              border="#1746A2"
              textColor="#1746A2"
              onPress={() => router.push('/phong')}
            />
            <StatTile
              label="Tạm ngừng"
              value={stats.TAM_NGUNG}
              tint="#F1F5F9"
              border="#475569"
              textColor="#334155"
              onPress={() => router.push('/phong')}
            />
          </View>

          {(!currentSummary.bank.daThietLap ||
            stats.tongSo === 0 ||
            currentSummary.activeServiceCount === 0) ? (
            <>
              <SectionHeader title="Việc cần thiết lập" />
              {!currentSummary.bank.daThietLap ? (
                <InfoBanner
                  tone="warning"
                  message="Bạn chưa thiết lập tài khoản ngân hàng nhận tiền. Khách thuê sẽ chưa tạo được mã VietQR khi thanh toán."
                />
              ) : null}
              {stats.tongSo === 0 ? (
                <SettingRow
                  label="Thêm phòng cho nhà trọ này"
                  hint="Chưa có phòng nào"
                  onPress={() => router.push('/phong/them')}
                />
              ) : null}
              {currentSummary.activeServiceCount === 0 ? (
                <SettingRow
                  label="Khai báo dịch vụ điện, nước"
                  hint="Chưa có dịch vụ đang dùng"
                  onPress={() => router.push('/dich-vu/them')}
                />
              ) : null}
              {!currentSummary.bank.daThietLap ? (
                <SettingRow
                  label="Thiết lập tài khoản nhận tiền"
                  hint="Dùng chung cho mọi nhà trọ của bạn"
                  onPress={() => router.push('/tai-khoan-ngan-hang')}
                />
              ) : null}
            </>
          ) : null}
        </>
      ) : null}

      <SectionHeader title="Lối tắt quản lý" />
      <SettingRow
        label="Thêm phòng mới"
        hint="Tạo một phòng hoặc nhiều phòng liên tiếp"
        onPress={() => router.push('/phong/them')}
      />
      <SettingRow
        label="Danh sách phòng"
        hint="Tìm kiếm, giữ chỗ, tạm ngừng phòng"
        onPress={() => router.push('/phong')}
      />
      <SettingRow
        label="Dịch vụ & đơn giá"
        hint={
          currentSummary
            ? `${currentSummary.activeServiceCount} dịch vụ đang dùng`
            : 'Điện, nước, wifi, rác...'
        }
        onPress={() => router.push('/dich-vu')}
      />
      <SettingRow
        label="Nhà trọ của tôi"
        hint={`${houses.length} nhà trọ`}
        onPress={() => router.push('/nha-tro')}
      />
      <SettingRow
        label="Tài khoản nhận tiền"
        hint={
          currentSummary?.bank.daThietLap
            ? `${currentSummary.bank.nganHang?.shortName ?? currentSummary.bank.maNganHang} · ${currentSummary.bank.soTaiKhoan}`
            : 'Chưa thiết lập'
        }
        onPress={() => router.push('/tai-khoan-ngan-hang')}
      />
      <SettingRow
        label="Kết nối thông báo biến động số dư"
        hint="Nhận giao dịch ngân hàng tự động qua Webhook"
        onPress={() => router.push('/webhook')}
      />
      <SettingRow
        label="Chốt chỉ số điện nước"
        hint="Ghi chỉ số công tơ cuối tháng cho các phòng"
        onPress={() => router.push('/thu-phi?tab=chi-so')}
      />
      <SettingRow
        label="Phiếu báo phí & thu tiền"
        hint="Kiểm tra nháp, phát hành phiếu và thu tiền mặt"
        onPress={() => router.push('/thu-phi?tab=phieu-phi')}
      />
      <SettingRow
        label="Theo dõi công nợ"
        hint="Danh sách phòng còn thiếu và nhắc thanh toán"
        onPress={() => router.push('/thu-phi?tab=cong-no')}
      />
      <SettingRow
        label="Đối soát giao dịch ngân hàng"
        hint="Duyệt báo chuyển khoản và giao dịch SePay"
        onPress={() => router.push('/thu-phi?tab=doi-soat')}
      />
      <SettingRow
        label="Thống kê thu chi"
        hint="Doanh thu, công nợ, tiền cọc và tình trạng phòng"
        onPress={() => router.push('/thong-ke')}
      />
      <SettingRow
        label="Quản lý thu chi khác"
        hint="Ghi nhận khoản thu, chi ngoài tiền phòng"
        onPress={() => router.push('/thu-chi')}
      />
      <SettingRow
        label="Gửi thông báo chung"
        hint="Nhắn tin tới toàn bộ khách thuê hoặc từng phòng"
        onPress={() => router.push('/thong-bao/tao')}
      />

      <HouseSwitcherDrawer
        visible={switcherVisible}
        onClose={() => setSwitcherVisible(false)}
        onManageHouses={() => router.push('/nha-tro')}
      />
    </Screen>
  );
}

function StatTile({
  label,
  value,
  tint,
  border,
  textColor,
  onPress,
}: {
  label: string;
  value: number;
  tint: string;
  border: string;
  textColor: string;
  onPress: () => void;
}) {
  return (
    <Pressable
      accessibilityRole="button"
      onPress={onPress}
      style={({ pressed }) => [
        styles.statTile,
        { backgroundColor: tint, borderColor: border },
        pressed && styles.statPressed,
      ]}
    >
      <Text style={[styles.statNumber, { color: textColor }]}>{value}</Text>
      <Text style={[styles.statLabel, { color: textColor }]}>{label}</Text>
    </Pressable>
  );
}

const { color, space } = theme;
const styles = StyleSheet.create({
  houseHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    gap: space.small,
  },
  houseInfo: {
    flex: 1,
    gap: 4,
  },
  houseName: {
    fontSize: 20,
    fontWeight: '700',
    color: color.text,
  },
  houseMeta: {
    fontSize: 14,
    color: color.muted,
  },
  houseActions: {
    gap: space.small,
    marginTop: 4,
  },
  statGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 10,
  },
  statTile: {
    flexBasis: '48%',
    flexGrow: 1,
    minHeight: 78,
    borderWidth: 1,
    borderRadius: 10,
    padding: 12,
    justifyContent: 'center',
    gap: 4,
  },
  statPressed: {
    opacity: 0.8,
  },
  statNumber: {
    fontSize: 24,
    fontWeight: '700',
  },
  statLabel: {
    fontSize: 14,
    fontWeight: '600',
  },
  tenantChipWrap: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: space.small,
  },
  tenantDivider: {
    height: 1,
    backgroundColor: color.disabled,
    marginVertical: 4,
  },
  tenantInvoiceRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    gap: space.small,
  },
  tenantInvoiceTitle: {
    fontSize: 16,
    fontWeight: '700',
    color: color.text,
  },
});
