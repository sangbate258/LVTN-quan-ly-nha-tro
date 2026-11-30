// SCR-30, SCR-31, SCR-33, SCR-38, SCR-40
import {
  LoaiPhieu,
  TrangThaiDoiChieu,
  TrangThaiPhieuBaoPhi,
  VaiTro,
} from '@lvtn/shared';
import { useFocusEffect, useLocalSearchParams, useRouter } from 'expo-router';
import { useCallback, useState } from 'react';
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
  FormStatus,
  Screen,
  theme,
} from '@/components/auth-ui';
import {
  AccessUnavailableView,
} from '@/components/access-unavailable-view';
import { CashPaymentModal } from '@/components/cash-payment-modal';
import { ConfirmDialog } from '@/components/confirm-dialog';
import { HouseSwitcherDrawer } from '@/components/house-switcher-drawer';
import { PaymentHistoryModal } from '@/components/payment-history-modal';
import {
  Card,
  Chip,
  EmptyBox,
  ErrorRetryBox,
  InfoBanner,
  LoadingBox,
  SectionHeader,
  StatusBadge,
} from '@/components/property-ui';
import { ReconcileTxModal } from '@/components/reconcile-tx-modal';
import { TransferReviewModal } from '@/components/transfer-review-modal';
import { errorMessage } from '@/lib/api';
import { useAuth } from '@/lib/auth';
import {
  createManualPhieu,
  currentKyThangVN,
  formatKyThangVi,
  formatVnd,
  getDoiChieuStatusMeta,
  getPhieuStatusMeta,
  listBankTransactions,
  listChiSo,
  listCongNo,
  listPendingTransferReports,
  listPhieuByNhaTro,
  sendDebtReminder,
  shiftKyThang,
  type BankTransactionDto,
  type BankTxListResponse,
  type ChiSoListItemDto,
  type CongNoItemDto,
  type CongNoResponse,
  type HopDongChuaCoPhieuDto,
  type PendingTransferReportDto,
  type PhieuSummaryDto,
} from '@/lib/billing-api';
import { formatDateTimeVi, formatDateVi } from '@/lib/contract-api';
import { useNhaTro } from '@/lib/nha-tro-context';

type ThuPhiTab = 'chi-so' | 'phieu-phi' | 'cong-no' | 'doi-soat';
type PhieuFilter = 'ALL' | 'NHAP' | 'DA_PHAT_HANH' | 'THIEU_CHI_SO' | 'THANH_LY';

function normalizeTab(raw?: string): ThuPhiTab {
  if (raw === 'phieu-phi' || raw === 'cong-no' || raw === 'doi-soat') {
    return raw;
  }
  return 'chi-so';
}

export default function ThuPhiHubScreen() {
  const { session } = useAuth();
  if (!session) return null;

  if (session.vaiTro !== VaiTro.CHU_TRO) {
    return (
      <Screen title="Thu phí">
        <AccessUnavailableView message="Mục Thu phí chỉ dành cho tài khoản Chủ trọ." />
      </Screen>
    );
  }

  return <LandlordBillingHub />;
}

function LandlordBillingHub() {
  const router = useRouter();
  const params = useLocalSearchParams<{ tab?: string }>();
  const { request } = useAuth();
  const { selectedHouse, selectedHouseId, houses, loading: houseLoading } = useNhaTro();

  const activeTab = normalizeTab(params.tab);
  const [kyThang, setKyThang] = useState(currentKyThangVN);
  const [phieuFilter, setPhieuFilter] = useState<PhieuFilter>('ALL');
  const [doiChieuFilter, setDoiChieuFilter] = useState<TrangThaiDoiChieu>(
    TrangThaiDoiChieu.CAN_DOI_CHIEU,
  );

  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [statusMessage, setStatusMessage] = useState('');
  const [switcherVisible, setSwitcherVisible] = useState(false);

  const [chiSoItems, setChiSoItems] = useState<ChiSoListItemDto[]>([]);
  const [phieuItems, setPhieuItems] = useState<PhieuSummaryDto[]>([]);
  const [eligibleContracts, setEligibleContracts] = useState<HopDongChuaCoPhieuDto[]>([]);
  const [congNoData, setCongNoData] = useState<CongNoResponse | null>(null);
  const [pendingReports, setPendingReports] = useState<PendingTransferReportDto[]>([]);
  const [bankTxData, setBankTxData] = useState<BankTxListResponse | null>(null);

  // Modals
  const [createModalOpen, setCreateModalOpen] = useState(false);
  const [creatingContractId, setCreatingContractId] = useState<number | null>(null);
  const [createError, setCreateError] = useState('');

  const [cashTarget, setCashTarget] = useState<CongNoItemDto | null>(null);
  const [historyMaPhieu, setHistoryMaPhieu] = useState<number | null>(null);
  const [remindTarget, setRemindTarget] = useState<CongNoItemDto | null>(null);
  const [reminding, setReminding] = useState(false);

  const [reviewTarget, setReviewTarget] = useState<PendingTransferReportDto | null>(null);
  const [reconcileTarget, setReconcileTarget] = useState<BankTransactionDto | null>(null);

  const loadTabData = useCallback(async () => {
    if (selectedHouseId === null) return;
    if (activeTab === 'chi-so') {
      const res = await listChiSo(request, selectedHouseId, kyThang);
      return { tab: 'chi-so' as const, chiSo: res.danhSach };
    }
    if (activeTab === 'phieu-phi') {
      const res = await listPhieuByNhaTro(request, selectedHouseId, { kyThang });
      return {
        tab: 'phieu-phi' as const,
        phieu: res.danhSach,
        hopDongChuaCoPhieu: res.hopDongChuaCoPhieu,
      };
    }
    if (activeTab === 'cong-no') {
      const res = await listCongNo(request, selectedHouseId);
      return { tab: 'cong-no' as const, congNo: res };
    }
    const [pendingRes, bankRes] = await Promise.all([
      listPendingTransferReports(request, selectedHouseId),
      listBankTransactions(request, doiChieuFilter),
    ]);
    return {
      tab: 'doi-soat' as const,
      pending: pendingRes.danhSach,
      bank: bankRes,
    };
  }, [activeTab, doiChieuFilter, kyThang, request, selectedHouseId]);

  useFocusEffect(
    useCallback(() => {
      if (selectedHouseId === null) return;
      let active = true;
      loadTabData()
        .then((res) => {
          if (!active || !res) return;
          setError('');
          if (res.tab === 'chi-so') {
            setChiSoItems(res.chiSo);
          } else if (res.tab === 'phieu-phi') {
            setPhieuItems(res.phieu);
            setEligibleContracts(res.hopDongChuaCoPhieu);
          } else if (res.tab === 'cong-no') {
            setCongNoData(res.congNo);
          } else {
            setPendingReports(res.pending);
            setBankTxData(res.bank);
          }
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
    }, [loadTabData, selectedHouseId]),
  );

  function triggerRefresh(notice = '') {
    if (notice) setStatusMessage(notice);
    setError('');
    setLoading(true);
    void loadTabData()
      .then((res) => {
        if (!res) return;
        if (res.tab === 'chi-so') {
          setChiSoItems(res.chiSo);
        } else if (res.tab === 'phieu-phi') {
          setPhieuItems(res.phieu);
          setEligibleContracts(res.hopDongChuaCoPhieu);
        } else if (res.tab === 'cong-no') {
          setCongNoData(res.congNo);
        } else {
          setPendingReports(res.pending);
          setBankTxData(res.bank);
        }
      })
      .catch((err) => setError(errorMessage(err)))
      .finally(() => setLoading(false));
  }

  function switchTab(nextTab: ThuPhiTab) {
    if (nextTab === activeTab) return;
    setStatusMessage('');
    setError('');
    setLoading(true);
    router.setParams({ tab: nextTab });
  }

  function selectDoiChieuFilter(next: TrangThaiDoiChieu) {
    if (next === doiChieuFilter) return;
    setLoading(true);
    setDoiChieuFilter(next);
  }

  function stepMonth(delta: number) {
    setStatusMessage('');
    setLoading(true);
    setKyThang((prev) => shiftKyThang(prev, delta));
  }

  async function handleCreateManualPhieu(maHopDong: number) {
    setCreateError('');
    setCreatingContractId(maHopDong);
    try {
      const created = await createManualPhieu(request, maHopDong, kyThang);
      setCreateModalOpen(false);
      router.push(`/thu-phi/phieu/${created.maPhieu}`);
    } catch (err) {
      setCreateError(errorMessage(err));
    } finally {
      setCreatingContractId(null);
    }
  }

  async function handleSendReminder() {
    if (!remindTarget) return;
    setReminding(true);
    setError('');
    try {
      const res = await sendDebtReminder(request, remindTarget.maPhieu);
      setRemindTarget(null);
      setStatusMessage(
        `Đã gửi nhắc thanh toán phòng ${remindTarget.tenPhong} (${res.soNguoiNhan} thành viên).`,
      );
    } catch (err) {
      setRemindTarget(null);
      setError(errorMessage(err));
    } finally {
      setReminding(false);
    }
  }

  if (houseLoading && houses.length === 0) {
    return (
      <Screen title="Thu phí">
        <LoadingBox label="Đang tải danh sách nhà trọ…" />
      </Screen>
    );
  }

  if (!selectedHouse) {
    return (
      <Screen title="Thu phí">
        <EmptyBox
          title="Chưa có nhà trọ"
          description="Hãy tạo nhà trọ đầu tiên trước khi ghi chỉ số, lập phiếu báo phí và thu tiền."
          actionTitle="Thêm nhà trọ"
          onAction={() => router.push('/nha-tro/them')}
        />
      </Screen>
    );
  }

  const filteredPhieu = phieuItems.filter((item) => {
    if (phieuFilter === 'NHAP') return item.trangThai === TrangThaiPhieuBaoPhi.NHAP;
    if (phieuFilter === 'DA_PHAT_HANH') return item.trangThai === TrangThaiPhieuBaoPhi.DA_PHAT_HANH;
    if (phieuFilter === 'THIEU_CHI_SO') return item.thieuChiSo;
    if (phieuFilter === 'THANH_LY') return item.loaiPhieu === LoaiPhieu.THANH_LY;
    return true;
  });

  const closedMeterCount = chiSoItems.filter((i) => i.daChot).length;
  const openMeterCount = chiSoItems.length - closedMeterCount;
  const draftCount = phieuItems.filter((p) => p.trangThai === TrangThaiPhieuBaoPhi.NHAP).length;
  const issuedCount = phieuItems.filter(
    (p) => p.trangThai === TrangThaiPhieuBaoPhi.DA_PHAT_HANH,
  ).length;
  const liquidationCount = phieuItems.filter((p) => p.loaiPhieu === LoaiPhieu.THANH_LY).length;

  return (
    <Screen title="Thu phí & đối soát">
      <Card>
        <View style={styles.houseHeader}>
          <View style={styles.houseInfo}>
            <Text style={styles.houseLabel}>Nhà trọ đang làm việc</Text>
            <Text style={styles.houseName}>{selectedHouse.tenNhaTro}</Text>
          </View>
          {houses.length > 1 ? (
            <Pressable
              accessibilityRole="button"
              onPress={() => setSwitcherVisible(true)}
              style={styles.switchBtn}
            >
              <Text style={styles.switchBtnText}>Đổi nhà trọ</Text>
            </Pressable>
          ) : null}
        </View>

        <View style={styles.tabRow}>
          <Chip
            label="Chỉ số"
            selected={activeTab === 'chi-so'}
            onPress={() => switchTab('chi-so')}
          />
          <Chip
            label="Phiếu phí"
            selected={activeTab === 'phieu-phi'}
            onPress={() => switchTab('phieu-phi')}
          />
          <Chip
            label={`Công nợ${congNoData ? ` (${congNoData.soPhieuConNo})` : ''}`}
            selected={activeTab === 'cong-no'}
            onPress={() => switchTab('cong-no')}
          />
          <Chip
            label="Đối soát"
            selected={activeTab === 'doi-soat'}
            onPress={() => switchTab('doi-soat')}
          />
        </View>
      </Card>

      {activeTab === 'chi-so' || activeTab === 'phieu-phi' ? (
        <Card>
          <View style={styles.monthBar}>
            <Pressable
              accessibilityRole="button"
              accessibilityLabel="Tháng trước"
              onPress={() => stepMonth(-1)}
              style={styles.monthBtn}
            >
              <Text style={styles.monthBtnText}>‹ Trước</Text>
            </Pressable>
            <Text style={styles.monthText}>{formatKyThangVi(kyThang)}</Text>
            <Pressable
              accessibilityRole="button"
              accessibilityLabel="Tháng sau"
              onPress={() => stepMonth(1)}
              style={styles.monthBtn}
            >
              <Text style={styles.monthBtnText}>Sau ›</Text>
            </Pressable>
          </View>
        </Card>
      ) : null}

      <FormStatus message={statusMessage} />
      <FormError message={error} />

      {loading ? <LoadingBox label="Đang tải dữ liệu…" /> : null}
      {error && !loading ? <ErrorRetryBox message={error} onRetry={() => triggerRefresh()} /> : null}

      {activeTab === 'chi-so' && !loading ? (
        <View style={styles.sectionStack}>
          <SectionHeader
            title={`Chốt chỉ số ${formatKyThangVi(kyThang)}`}
            subtitle={`Đã chốt ${closedMeterCount}/${chiSoItems.length} phòng dùng công tơ · Còn ${openMeterCount} phòng chưa chốt`}
          />

          {chiSoItems.length === 0 ? (
            <EmptyBox
              title="Chưa có phòng nào dùng dịch vụ công tơ"
              description="Các phòng có hợp đồng áp dụng điện hoặc nước tính theo chỉ số công tơ sẽ hiển thị tại đây."
            />
          ) : (
            chiSoItems.map((item) => (
              <Card
                key={item.maPhong}
                onPress={() =>
                  router.push({
                    pathname: '/thu-phi/chi-so/[maPhong]',
                    params: {
                      maPhong: item.maPhong,
                      kyThang,
                      ...(item.banGhi ? { maChiSo: String(item.banGhi.maChiSo) } : {}),
                    },
                  })
                }
              >
                <View style={styles.rowBetween}>
                  <View style={styles.flexOne}>
                    <Text style={styles.cardTitle}>
                      {item.tenPhong}
                      {item.khuDay ? ` (${item.khuDay})` : ''}
                    </Text>
                    <Text style={styles.cardSub}>
                      {item.nguoiDungTen ?? 'Chưa có hợp đồng hiệu lực'}
                    </Text>
                  </View>
                  <StatusBadge
                    meta={
                      item.daChot
                        ? {
                            label: 'Đã chốt',
                            bg: '#ECFDF5',
                            border: '#047857',
                            text: '#065F46',
                          }
                        : {
                            label: 'Chưa chốt',
                            bg: '#FFFBEB',
                            border: '#B45309',
                            text: '#92400E',
                          }
                    }
                  />
                </View>

                {item.canDien ? (
                  <Text style={styles.meterLine}>
                    Điện: kỳ trước {item.chiSoDienTruoc ?? '—'} → kỳ này{' '}
                    {item.banGhi?.chiSoDien ?? 'chưa chốt'}
                  </Text>
                ) : null}
                {item.canNuoc ? (
                  <Text style={styles.meterLine}>
                    Nước: kỳ trước {item.chiSoNuocTruoc ?? '—'} → kỳ này{' '}
                    {item.banGhi?.chiSoNuoc ?? 'chưa chốt'}
                  </Text>
                ) : null}
                {item.banGhi && !item.banGhi.coTheSua ? (
                  <Text style={styles.lockHint}>Đã dùng để phát hành phiếu báo phí</Text>
                ) : null}
              </Card>
            ))
          )}
        </View>
      ) : null}

      {activeTab === 'phieu-phi' && !loading ? (
        <View style={styles.sectionStack}>
          <SectionHeader
            title={`Phiếu báo phí ${formatKyThangVi(kyThang)}`}
            subtitle={`Tổng ${phieuItems.length} phiếu (${draftCount} nháp · ${issuedCount} đã phát hành)`}
          />

          <Button
            title={
              eligibleContracts.length > 0
                ? `+ Lập phiếu báo phí (${eligibleContracts.length} phòng chưa có)`
                : 'Lập phiếu báo phí'
            }
            onPress={() => {
              setCreateError('');
              setCreateModalOpen(true);
            }}
          />

          <View style={styles.tabRow}>
            <Chip
              label={`Tất cả (${phieuItems.length})`}
              selected={phieuFilter === 'ALL'}
              onPress={() => setPhieuFilter('ALL')}
            />
            <Chip
              label={`Nháp (${draftCount})`}
              selected={phieuFilter === 'NHAP'}
              onPress={() => setPhieuFilter('NHAP')}
            />
            <Chip
              label={`Đã phát hành (${issuedCount})`}
              selected={phieuFilter === 'DA_PHAT_HANH'}
              onPress={() => setPhieuFilter('DA_PHAT_HANH')}
            />
            <Chip
              label="Thiếu chỉ số"
              selected={phieuFilter === 'THIEU_CHI_SO'}
              onPress={() => setPhieuFilter('THIEU_CHI_SO')}
            />
            <Chip
              label={`Thanh lý (${liquidationCount})`}
              selected={phieuFilter === 'THANH_LY'}
              onPress={() => setPhieuFilter('THANH_LY')}
            />
          </View>

          {filteredPhieu.length === 0 ? (
            <EmptyBox
              title="Chưa có phiếu báo phí phù hợp"
              description="Bạn có thể bấm Lập phiếu báo phí để tạo nháp cho hợp đồng trong kỳ này."
            />
          ) : (
            filteredPhieu.map((item) => (
              <Card
                key={item.maPhieu}
                onPress={() => router.push(`/thu-phi/phieu/${item.maPhieu}`)}
              >
                <View style={styles.rowBetween}>
                  <View style={styles.flexOne}>
                    <Text style={styles.cardTitle}>
                      {item.tenPhong} · {item.maThamChieu}
                      {item.loaiPhieu === LoaiPhieu.THANH_LY ? ' · Thanh lý' : ''}
                    </Text>
                    <Text style={styles.cardSub}>
                      {item.nguoiDungTen ?? 'Chưa có tên người đứng'}
                      {item.hanThanhToan ? ` · Hạn ${formatDateVi(item.hanThanhToan)}` : ''}
                    </Text>
                  </View>
                  <StatusBadge meta={getPhieuStatusMeta(item)} />
                </View>

                <View style={styles.amountRow}>
                  <Text style={styles.amountStrong}>Tổng: {formatVnd(item.tongTien)}</Text>
                  {item.soConThieu > 0 ? (
                    <Text style={item.daQuaHan ? styles.overdueText : styles.dueText}>
                      Còn thiếu: {formatVnd(item.soConThieu)}
                    </Text>
                  ) : null}
                  {item.soTienDu > 0 ? (
                    <Text style={styles.overpayText}>
                      {item.loaiPhieu === LoaiPhieu.THANH_LY && item.tongTien < 0
                        ? `Hoàn khách: ${formatVnd(Math.abs(item.tongTien))}`
                        : `Dư – cần hoàn: ${formatVnd(item.soTienDu)}`}
                    </Text>
                  ) : null}
                </View>

                {item.thieuChiSo ? (
                  <Text style={styles.warningHint}>
                    Thiếu chỉ số: {item.khoanThieuChiSo.join(', ')}
                  </Text>
                ) : null}
                {item.daDieuChinh ? (
                  <Text style={styles.infoHint}>Đã điều chỉnh sau phát hành</Text>
                ) : null}
              </Card>
            ))
          )}
        </View>
      ) : null}

      {activeTab === 'cong-no' && !loading ? (
        <View style={styles.sectionStack}>
          {congNoData ? (
            <Card>
              <View style={styles.debtStatsRow}>
                <View style={styles.debtStat}>
                  <Text style={styles.debtStatLabel}>Tổng còn phải thu</Text>
                  <Text style={styles.debtStatValue}>{formatVnd(congNoData.tongCongNo)}</Text>
                </View>
                <View style={styles.debtStat}>
                  <Text style={styles.debtStatLabel}>Phiếu quá hạn ({congNoData.soPhieuQuaHan})</Text>
                  <Text style={styles.debtOverdueValue}>{formatVnd(congNoData.tongQuaHan)}</Text>
                </View>
              </View>
            </Card>
          ) : null}

          {!congNoData || congNoData.danhSach.length === 0 ? (
            <EmptyBox
              title="Không có công nợ tồn đọng"
              description="Tất cả phiếu báo phí đã phát hành của nhà trọ này đều đã thanh toán đủ."
            />
          ) : (
            congNoData.danhSach.map((item) => (
              <Card key={item.maPhieu}>
                <View style={styles.rowBetween}>
                  <View style={styles.flexOne}>
                    <Text style={styles.cardTitle}>
                      {item.tenPhong} · Kỳ {item.kyThang} ({item.maThamChieu})
                    </Text>
                    <Text style={styles.cardSub}>
                      {item.nguoiDungTen ?? 'Khách thuê'}
                      {item.hanThanhToan ? ` · Hạn ${formatDateVi(item.hanThanhToan)}` : ''}
                    </Text>
                  </View>
                  <StatusBadge
                    meta={
                      item.daQuaHan
                        ? {
                            label: 'Quá hạn',
                            bg: '#FEF2F2',
                            border: '#B91C1C',
                            text: '#991B1B',
                          }
                        : {
                            label: 'Còn thiếu',
                            bg: '#FFFBEB',
                            border: '#B45309',
                            text: '#92400E',
                          }
                    }
                  />
                </View>

                <Text style={styles.debtLine}>
                  Tổng: {formatVnd(item.tongTien)} · Đã trả: {formatVnd(item.soDaTra)} · Còn thiếu:{' '}
                  <Text style={item.daQuaHan ? styles.overdueText : styles.dueText}>
                    {formatVnd(item.soConThieu)}
                  </Text>
                </Text>

                <View style={styles.actionChipRow}>
                  <Chip
                    label="Thu tiền mặt"
                    selected={false}
                    onPress={() => setCashTarget(item)}
                  />
                  <Chip
                    label="Nhắc thanh toán"
                    selected={false}
                    disabled={!item.coTaiKhoanNhanNhacNo}
                    onPress={() => setRemindTarget(item)}
                  />
                  <Chip
                    label="Lịch sử TT"
                    selected={false}
                    onPress={() => setHistoryMaPhieu(item.maPhieu)}
                  />
                  <Chip
                    label="Xem phiếu"
                    selected={false}
                    onPress={() => router.push(`/thu-phi/phieu/${item.maPhieu}`)}
                  />
                </View>
              </Card>
            ))
          )}
        </View>
      ) : null}

      {activeTab === 'doi-soat' && !loading ? (
        <View style={styles.sectionStack}>
          <SectionHeader
            title={`Báo chuyển khoản chờ duyệt (${pendingReports.length})`}
            subtitle={`Thuộc ${selectedHouse.tenNhaTro}`}
          />

          {pendingReports.length === 0 ? (
            <EmptyBox
              title="Không có báo chuyển khoản chờ duyệt"
              description="Khi Khách thuê gửi ảnh chứng từ báo đã chuyển khoản, yêu cầu sẽ hiển thị tại đây."
            />
          ) : (
            pendingReports.map((rep) => (
              <Card key={rep.maThanhToan} onPress={() => setReviewTarget(rep)}>
                <View style={styles.rowBetween}>
                  <View style={styles.flexOne}>
                    <Text style={styles.cardTitle}>
                      {rep.tenPhong} · {rep.maThamChieu} ({rep.kyThang})
                    </Text>
                    <Text style={styles.cardSub}>
                      {rep.tenNguoiTra ?? 'Khách thuê'} báo {formatVnd(rep.soTien)} ·{' '}
                      {formatDateTimeVi(rep.thoiDiemTao)}
                    </Text>
                  </View>
                  <StatusBadge
                    meta={{
                      label: 'Chờ duyệt',
                      bg: '#FFFBEB',
                      border: '#B45309',
                      text: '#92400E',
                    }}
                  />
                </View>
              </Card>
            ))
          )}

          <SectionHeader
            title="Giao dịch ngân hàng (tài khoản Chủ trọ)"
            subtitle="Dùng chung cho mọi nhà trọ bạn quản lý"
          />

          <View style={styles.tabRow}>
            <Chip
              label={`Cần đối chiếu (${bankTxData?.demTrangThai.CAN_DOI_CHIEU ?? 0})`}
              selected={doiChieuFilter === TrangThaiDoiChieu.CAN_DOI_CHIEU}
              onPress={() => selectDoiChieuFilter(TrangThaiDoiChieu.CAN_DOI_CHIEU)}
            />
            <Chip
              label={`Đã khớp (${bankTxData?.demTrangThai.DA_KHOP ?? 0})`}
              selected={doiChieuFilter === TrangThaiDoiChieu.DA_KHOP}
              onPress={() => selectDoiChieuFilter(TrangThaiDoiChieu.DA_KHOP)}
            />
            <Chip
              label={`Không ghi nhận (${bankTxData?.demTrangThai.KHONG_GHI_NHAN ?? 0})`}
              selected={doiChieuFilter === TrangThaiDoiChieu.KHONG_GHI_NHAN}
              onPress={() => selectDoiChieuFilter(TrangThaiDoiChieu.KHONG_GHI_NHAN)}
            />
          </View>

          {!bankTxData || bankTxData.danhSach.length === 0 ? (
            <EmptyBox
              title="Chưa có giao dịch trong nhóm này"
              description="Các giao dịch tiền vào từ Webhook SePay sẽ được phân loại tự động tại đây."
            />
          ) : (
            bankTxData.danhSach.map((gd) => (
              <Card
                key={gd.maGiaoDich}
                onPress={
                  gd.trangThaiDoiChieu === TrangThaiDoiChieu.CAN_DOI_CHIEU
                    ? () => setReconcileTarget(gd)
                    : undefined
                }
              >
                <View style={styles.rowBetween}>
                  <View style={styles.flexOne}>
                    <Text style={styles.cardTitle}>{formatVnd(gd.soTien)}</Text>
                    <Text style={styles.cardSub}>
                      {formatDateTimeVi(gd.thoiDiemGiaoDich)} · Mã {gd.maGiaoDichNganHang}
                    </Text>
                  </View>
                  <StatusBadge meta={getDoiChieuStatusMeta(gd.trangThaiDoiChieu)} />
                </View>

                <Text style={styles.txMemo}>Nội dung: {gd.noiDungChuyenKhoan}</Text>
                {gd.lyDo ? <Text style={styles.warningHint}>{gd.lyDo}</Text> : null}
                {gd.thanhToanLienKet ? (
                  <Text style={styles.infoHint}>
                    Khớp vào {gd.thanhToanLienKet.tenPhong} ({gd.thanhToanLienKet.maThamChieu} ·{' '}
                    {gd.thanhToanLienKet.tenNhaTro})
                  </Text>
                ) : null}
                {gd.trangThaiDoiChieu === TrangThaiDoiChieu.CAN_DOI_CHIEU ? (
                  <Text style={styles.primaryAction}>Nhấn để đối chiếu thủ công ›</Text>
                ) : null}
              </Card>
            ))
          )}
        </View>
      ) : null}

      {/* Modal lập phiếu báo phí thủ công */}
      <Modal
        visible={createModalOpen}
        transparent
        onRequestClose={() => setCreateModalOpen(false)}
      >
        <SafeAreaView style={styles.modalOverlay}>
          <View style={styles.modalCenter}>
            <View accessibilityViewIsModal style={styles.modalDialog}>
              <Text accessibilityRole="header" style={styles.modalTitle}>
                Lập phiếu báo phí ({formatKyThangVi(kyThang)})
              </Text>
              <Body>Chọn hợp đồng đang hiệu lực chưa có phiếu trong kỳ này:</Body>
              <FormError message={createError} />

              <ScrollView style={styles.modalList} contentContainerStyle={styles.sectionStack}>
                {eligibleContracts.length === 0 ? (
                  <InfoBanner message="Tất cả hợp đồng đủ điều kiện đều đã có phiếu nháp hoặc đã phát hành trong kỳ này." />
                ) : (
                  eligibleContracts.map((hd) => (
                    <Card
                      key={hd.maHopDong}
                      onPress={
                        creatingContractId === null
                          ? () => handleCreateManualPhieu(hd.maHopDong)
                          : undefined
                      }
                    >
                      <Text style={styles.cardTitle}>
                        {hd.tenPhong}
                        {hd.khuDay ? ` (${hd.khuDay})` : ''}
                      </Text>
                      <Text style={styles.cardSub}>
                        {hd.nguoiDungTen ?? 'Khách thuê'} ·{' '}
                        {creatingContractId === hd.maHopDong ? 'Đang lập nháp…' : 'Nhấn để lập nháp'}
                      </Text>
                    </Card>
                  ))
                )}
              </ScrollView>

              <Button
                title="Đóng"
                secondary
                disabled={creatingContractId !== null}
                onPress={() => setCreateModalOpen(false)}
              />
            </View>
          </View>
        </SafeAreaView>
      </Modal>

      <CashPaymentModal
        visible={cashTarget !== null}
        maPhieu={cashTarget?.maPhieu ?? null}
        tenPhong={cashTarget?.tenPhong ?? ''}
        kyThang={cashTarget?.kyThang ?? ''}
        soConThieu={cashTarget?.soConThieu ?? 0}
        defaultPayerName={cashTarget?.nguoiDungTen}
        onClose={() => setCashTarget(null)}
        onSaved={() => {
          setCashTarget(null);
          triggerRefresh('Đã ghi nhận thu tiền mặt.');
        }}
      />

      <PaymentHistoryModal
        visible={historyMaPhieu !== null}
        maPhieu={historyMaPhieu}
        onClose={() => setHistoryMaPhieu(null)}
      />

      <ConfirmDialog
        visible={remindTarget !== null}
        message={
          remindTarget
            ? `Gửi thông báo nhắc thanh toán ${formatVnd(remindTarget.soConThieu)} cho phòng ${remindTarget.tenPhong} (kỳ ${remindTarget.kyThang})?`
            : ''
        }
        confirmTitle={reminding ? 'Đang gửi…' : 'Gửi nhắc'}
        onCancel={() => setRemindTarget(null)}
        onConfirm={handleSendReminder}
      />

      <TransferReviewModal
        visible={reviewTarget !== null}
        report={reviewTarget}
        onClose={() => setReviewTarget(null)}
        onDone={() => {
          setReviewTarget(null);
          triggerRefresh('Đã cập nhật trạng thái báo chuyển khoản.');
        }}
      />

      <ReconcileTxModal
        visible={reconcileTarget !== null}
        tx={reconcileTarget}
        onClose={() => setReconcileTarget(null)}
        onDone={() => {
          setReconcileTarget(null);
          triggerRefresh('Đã đối chiếu giao dịch ngân hàng.');
        }}
      />

      <HouseSwitcherDrawer
        visible={switcherVisible}
        onClose={() => setSwitcherVisible(false)}
        onManageHouses={() => router.push('/nha-tro')}
      />
    </Screen>
  );
}

const { color, space } = theme;
const styles = StyleSheet.create({
  houseHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    gap: 12,
  },
  houseInfo: { flex: 1, gap: 2 },
  houseLabel: { fontSize: 13, color: color.muted },
  houseName: { fontSize: 17, fontWeight: '700', color: color.text },
  switchBtn: {
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: 10,
    borderWidth: 1,
    borderColor: color.primary,
    backgroundColor: '#EFF6FF',
  },
  switchBtnText: { fontSize: 13, fontWeight: '700', color: color.primary },
  tabRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginTop: 4 },
  monthBar: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  monthBtn: {
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderRadius: 10,
    backgroundColor: '#EFF6FF',
  },
  monthBtnText: { fontSize: 14, fontWeight: '700', color: color.primary },
  monthText: { fontSize: 16, fontWeight: '700', color: color.text },
  sectionStack: { gap: space.small },
  rowBetween: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
    gap: 10,
  },
  flexOne: { flex: 1, gap: 2 },
  cardTitle: { fontSize: 16, fontWeight: '700', color: color.text },
  cardSub: { fontSize: 14, color: color.muted },
  meterLine: { fontSize: 14, color: color.text },
  lockHint: { fontSize: 13, color: color.muted, fontStyle: 'italic' },
  amountRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 12, alignItems: 'center' },
  amountStrong: { fontSize: 15, fontWeight: '700', color: color.text },
  dueText: { fontSize: 14, fontWeight: '700', color: '#B45309' },
  overdueText: { fontSize: 14, fontWeight: '700', color: color.error },
  overpayText: { fontSize: 14, fontWeight: '700', color: color.primary },
  warningHint: { fontSize: 13, fontWeight: '600', color: '#B45309' },
  infoHint: { fontSize: 13, fontWeight: '600', color: color.primary },
  debtStatsRow: { flexDirection: 'row', gap: 12 },
  debtStat: { flex: 1, gap: 4 },
  debtStatLabel: { fontSize: 13, color: color.muted },
  debtStatValue: { fontSize: 18, fontWeight: '700', color: color.text },
  debtOverdueValue: { fontSize: 18, fontWeight: '700', color: color.error },
  debtLine: { fontSize: 14, color: color.text },
  actionChipRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginTop: 4 },
  txMemo: { fontSize: 14, color: color.text },
  primaryAction: { fontSize: 14, fontWeight: '700', color: color.primary, marginTop: 2 },
  modalOverlay: { flex: 1, backgroundColor: 'rgba(25, 36, 55, 0.55)' },
  modalCenter: { flex: 1, justifyContent: 'center', alignItems: 'center', padding: space.medium },
  modalDialog: {
    width: '100%',
    maxWidth: 460,
    maxHeight: '85%',
    borderRadius: 12,
    backgroundColor: color.background,
    padding: space.large,
    gap: space.small,
  },
  modalTitle: { fontSize: 21, fontWeight: '700', color: color.text },
  modalList: { flexGrow: 0, maxHeight: 360 },
});
