// SCR-30, SCR-31, SCR-33, SCR-38, SCR-40
import {
  LoaiPhieu,
  TrangThaiDoiChieu,
  TrangThaiPhieuBaoPhi,
  VaiTro,
} from '@lvtn/shared';
import { useFocusEffect, useLocalSearchParams, useRouter } from 'expo-router';
import { useCallback, useRef, useState } from 'react';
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
  getInvoiceRefundAmount,
  getPhieuStatusMeta,
  isLiquidationRefundInvoice,
  isLiquidationZeroSettlement,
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
import { formatTenPhongDisplay } from '@/lib/property-api';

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
      <Screen title="Thu phí" inTab>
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
  const [actionError, setActionError] = useState('');
  const [statusMessage, setStatusMessage] = useState('');

  const [chiSoItems, setChiSoItems] = useState<ChiSoListItemDto[]>([]);
  const [phieuItems, setPhieuItems] = useState<PhieuSummaryDto[]>([]);
  const [eligibleContracts, setEligibleContracts] = useState<HopDongChuaCoPhieuDto[]>([]);
  const [congNoData, setCongNoData] = useState<CongNoResponse | null>(null);
  const [congNoHouseId, setCongNoHouseId] = useState<number | null>(null);
  const [pendingReports, setPendingReports] = useState<PendingTransferReportDto[]>([]);
  const [bankTxData, setBankTxData] = useState<BankTxListResponse | null>(null);
  const [settledKey, setSettledKey] = useState('');
  const reqIdRef = useRef(0);

  // Modals
  const [createModalOpen, setCreateModalOpen] = useState(false);
  const [creatingContractId, setCreatingContractId] = useState<number | null>(null);
  const [createError, setCreateError] = useState('');

  const [cashTarget, setCashTarget] = useState<CongNoItemDto | null>(null);
  const [remindTarget, setRemindTarget] = useState<CongNoItemDto | null>(null);
  const [reminding, setReminding] = useState(false);
  const [remindedIds, setRemindedIds] = useState<number[]>([]);

  const [reviewTarget, setReviewTarget] = useState<PendingTransferReportDto | null>(null);
  const [reconcileTarget, setReconcileTarget] = useState<BankTransactionDto | null>(null);

  const scopeKey = `${selectedHouseId ?? 'none'}:${activeTab}:${kyThang}:${doiChieuFilter}`;
  const isStale = selectedHouseId !== null && settledKey !== scopeKey;
  const effectiveLoading =
    houseLoading && houses.length === 0
      ? true
      : selectedHouseId === null
        ? false
        : loading || isStale;
  const visibleError = isStale ? '' : error;
  const visibleCongNo = congNoHouseId === selectedHouseId ? congNoData : null;
  const visibleChiSoItems = isStale ? [] : chiSoItems;
  const visiblePhieuItems = isStale ? [] : phieuItems;
  const visibleEligibleContracts = isStale ? [] : eligibleContracts;
  const visiblePendingReports = isStale ? [] : pendingReports;
  const visibleBankTxData = isStale ? null : bankTxData;

  const loadTabData = useCallback(async () => {
    if (selectedHouseId === null) return;
    if (activeTab === 'chi-so') {
      const [res, congNo] = await Promise.all([
        listChiSo(request, selectedHouseId, kyThang),
        listCongNo(request, selectedHouseId).catch(() => null),
      ]);
      return { houseId: selectedHouseId, tab: 'chi-so' as const, chiSo: res.danhSach, congNo };
    }
    if (activeTab === 'phieu-phi') {
      const [res, congNo] = await Promise.all([
        listPhieuByNhaTro(request, selectedHouseId, { kyThang }),
        listCongNo(request, selectedHouseId).catch(() => null),
      ]);
      return {
        houseId: selectedHouseId,
        tab: 'phieu-phi' as const,
        phieu: res.danhSach,
        hopDongChuaCoPhieu: res.hopDongChuaCoPhieu,
        congNo,
      };
    }
    if (activeTab === 'cong-no') {
      const res = await listCongNo(request, selectedHouseId);
      return { houseId: selectedHouseId, tab: 'cong-no' as const, congNo: res };
    }
    const [pendingRes, bankRes, congNo] = await Promise.all([
      listPendingTransferReports(request, selectedHouseId),
      listBankTransactions(request, doiChieuFilter),
      listCongNo(request, selectedHouseId).catch(() => null),
    ]);
    return {
      houseId: selectedHouseId,
      tab: 'doi-soat' as const,
      pending: pendingRes.danhSach,
      bank: bankRes,
      congNo,
    };
  }, [activeTab, doiChieuFilter, kyThang, request, selectedHouseId]);

  useFocusEffect(
    useCallback(() => {
      if (selectedHouseId === null) return;
      let active = true;
      const reqId = ++reqIdRef.current;
      const targetKey = scopeKey;
      loadTabData()
        .then((res) => {
          if (!active || reqId !== reqIdRef.current || !res) return;
          setError('');
          setSettledKey(targetKey);
          if (res.congNo) {
            setCongNoData(res.congNo);
            setCongNoHouseId(res.houseId);
          }
          if (res.tab === 'chi-so') {
            setChiSoItems(res.chiSo);
          } else if (res.tab === 'phieu-phi') {
            setPhieuItems(res.phieu);
            setEligibleContracts(res.hopDongChuaCoPhieu);
          } else if (res.tab === 'cong-no') {
            setCongNoData(res.congNo);
            setCongNoHouseId(res.houseId);
            setRemindedIds([]);
          } else {
            setPendingReports(res.pending);
            setBankTxData(res.bank);
          }
        })
        .catch((err) => {
          if (!active || reqId !== reqIdRef.current) return;
          setError(errorMessage(err));
          setSettledKey(targetKey);
        })
        .finally(() => {
          if (active && reqId === reqIdRef.current) setLoading(false);
        });

      return () => {
        active = false;
      };
    }, [loadTabData, scopeKey, selectedHouseId]),
  );

  function triggerRefresh(notice = '') {
    if (notice) setStatusMessage(notice);
    setError('');
    setActionError('');
    setLoading(true);
    const reqId = ++reqIdRef.current;
    const targetKey = scopeKey;
    void loadTabData()
      .then((res) => {
        if (reqId !== reqIdRef.current || !res) return;
        setSettledKey(targetKey);
        if (res.congNo) {
          setCongNoData(res.congNo);
          setCongNoHouseId(res.houseId);
        }
        if (res.tab === 'chi-so') {
          setChiSoItems(res.chiSo);
        } else if (res.tab === 'phieu-phi') {
          setPhieuItems(res.phieu);
          setEligibleContracts(res.hopDongChuaCoPhieu);
        } else if (res.tab === 'cong-no') {
          setCongNoData(res.congNo);
          setCongNoHouseId(res.houseId);
        } else {
          setPendingReports(res.pending);
          setBankTxData(res.bank);
        }
      })
      .catch((err) => {
        if (reqId !== reqIdRef.current) return;
        setError(errorMessage(err));
        setSettledKey(targetKey);
      })
      .finally(() => {
        if (reqId === reqIdRef.current) setLoading(false);
      });
  }

  const currentKy = currentKyThangVN();
  const maxKy = activeTab === 'chi-so' ? currentKy : shiftKyThang(currentKy, 1);

  function switchTab(nextTab: ThuPhiTab) {
    if (nextTab === activeTab) return;
    setStatusMessage('');
    setError('');
    setActionError('');
    if (nextTab === 'chi-so' && kyThang > currentKy) {
      setKyThang(currentKy);
    }
    router.setParams({ tab: nextTab });
  }

  function selectDoiChieuFilter(next: TrangThaiDoiChieu) {
    if (next === doiChieuFilter) return;
    setError('');
    setActionError('');
    setStatusMessage('');
    setDoiChieuFilter(next);
  }

  function stepMonth(delta: number) {
    setStatusMessage('');
    setError('');
    setActionError('');
    setKyThang((prev) => {
      const next = shiftKyThang(prev, delta);
      return next > maxKy ? prev : next;
    });
  }

  async function handleCreateManualPhieu(maHopDong: number) {
    if (creatingContractId !== null) return;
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
    if (!remindTarget || reminding) return;
    setReminding(true);
    setActionError('');
    try {
      const sentId = remindTarget.maPhieu;
      const roomTitle = formatTenPhongDisplay(remindTarget.tenPhong);
      const res = await sendDebtReminder(request, sentId);
      const sentAt = res.thoiDiemGui ?? new Date().toISOString();
      setRemindedIds((prev) => (prev.includes(sentId) ? prev : [...prev, sentId]));
      setCongNoData((prev) =>
        prev
          ? {
              ...prev,
              danhSach: prev.danhSach.map((it) =>
                it.maPhieu === sentId ? { ...it, lanNhacNoGanNhat: sentAt } : it,
              ),
            }
          : prev,
      );
      setRemindTarget(null);
      setStatusMessage(
        `Đã gửi lời nhắc thanh toán ${roomTitle} (${res.soNguoiNhan} thành viên).`,
      );
    } catch (err) {
      setRemindTarget(null);
      setActionError(errorMessage(err));
    } finally {
      setReminding(false);
    }
  }

  if (houseLoading && houses.length === 0) {
    return (
      <Screen title="Thu phí" inTab>
        <LoadingBox label="Đang tải danh sách nhà trọ…" />
      </Screen>
    );
  }

  if (!selectedHouse) {
    return (
      <Screen title="Thu phí" inTab>
        <EmptyBox
          title="Chưa có nhà trọ"
          description="Hãy tạo nhà trọ đầu tiên trước khi ghi chỉ số, lập phiếu báo phí và thu tiền."
          actionTitle="Thêm nhà trọ"
          onAction={() => router.push('/nha-tro/them')}
        />
      </Screen>
    );
  }

  const filteredPhieu = visiblePhieuItems.filter((item) => {
    if (phieuFilter === 'NHAP') return item.trangThai === TrangThaiPhieuBaoPhi.NHAP;
    if (phieuFilter === 'DA_PHAT_HANH') return item.trangThai === TrangThaiPhieuBaoPhi.DA_PHAT_HANH;
    if (phieuFilter === 'THIEU_CHI_SO') return item.thieuChiSo;
    if (phieuFilter === 'THANH_LY') return item.loaiPhieu === LoaiPhieu.THANH_LY;
    return true;
  });

  const closedMeterCount = visibleChiSoItems.filter((i) => i.daChot).length;
  const draftCount = visiblePhieuItems.filter((p) => p.trangThai === TrangThaiPhieuBaoPhi.NHAP).length;
  const issuedCount = visiblePhieuItems.filter(
    (p) => p.trangThai === TrangThaiPhieuBaoPhi.DA_PHAT_HANH,
  ).length;
  const liquidationCount = visiblePhieuItems.filter((p) => p.loaiPhieu === LoaiPhieu.THANH_LY).length;
  const canStepForward = kyThang < maxKy;

  return (
    <Screen title="Thu phí & đối soát" inTab>
      <Card>
        <View style={styles.segmentBar}>
          {(
            [
              { key: 'chi-so', label: 'Chỉ số' },
              { key: 'phieu-phi', label: 'Phiếu phí' },
              {
                key: 'cong-no',
                label: `Công nợ${visibleCongNo ? ` (${visibleCongNo.soPhieuConNo})` : ''}`,
              },
              { key: 'doi-soat', label: 'Đối soát' },
            ] as const
          ).map((item) => {
            const active = activeTab === item.key;
            return (
              <Pressable
                key={item.key}
                accessibilityRole="button"
                accessibilityState={{ selected: active }}
                onPress={() => switchTab(item.key)}
                style={({ pressed }) => [
                  styles.segmentItem,
                  active && styles.segmentItemActive,
                  pressed && !active && styles.segmentItemPressed,
                ]}
              >
                <Text
                  numberOfLines={1}
                  style={[styles.segmentText, active && styles.segmentTextActive]}
                >
                  {item.label}
                </Text>
              </Pressable>
            );
          })}
        </View>
      </Card>

      {activeTab === 'chi-so' || activeTab === 'phieu-phi' ? (
        <Card>
          <View style={styles.monthBar}>
            <Pressable
              accessibilityRole="button"
              accessibilityLabel="Tháng trước"
              onPress={() => stepMonth(-1)}
              style={({ pressed }) => [styles.monthBtn, pressed && styles.monthBtnPressed]}
            >
              <Text style={styles.monthBtnText}>‹ Trước</Text>
            </Pressable>
            <Text style={styles.monthText}>{formatKyThangVi(kyThang)}</Text>
            <Pressable
              accessibilityRole="button"
              accessibilityLabel="Tháng sau"
              accessibilityState={{ disabled: !canStepForward }}
              disabled={!canStepForward}
              onPress={() => stepMonth(1)}
              style={({ pressed }) => [
                styles.monthBtn,
                !canStepForward && styles.monthBtnDisabled,
                canStepForward && pressed && styles.monthBtnPressed,
              ]}
            >
              <Text style={[styles.monthBtnText, !canStepForward && styles.monthBtnTextDisabled]}>
                Sau ›
              </Text>
            </Pressable>
          </View>
          {kyThang !== currentKy ? (
            <View style={styles.todayMonthRow}>
              <Button
                title={`Về tháng này (${formatKyThangVi(currentKy)})`}
                variant="soft"
                compact
                onPress={() => {
                  setStatusMessage('');
                  setError('');
                  setActionError('');
                  setKyThang(currentKy);
                }}
              />
            </View>
          ) : null}
        </Card>
      ) : null}

      <FormStatus message={statusMessage} />
      <FormError message={actionError} />

      {effectiveLoading ? <LoadingBox label="Đang tải dữ liệu…" /> : null}
      {visibleError && !effectiveLoading ? (
        <ErrorRetryBox message={visibleError} onRetry={() => triggerRefresh()} />
      ) : null}

      {activeTab === 'chi-so' && !effectiveLoading && !visibleError ? (
        <View style={styles.sectionStack}>
          <SectionHeader
            title={`Chốt chỉ số ${formatKyThangVi(kyThang)}`}
            subtitle={`Đã chốt ${closedMeterCount}/${visibleChiSoItems.length} phòng dùng công tơ`}
          />

          {visibleChiSoItems.length === 0 ? (
            <EmptyBox
              icon={{ ios: 'speedometer', android: 'speed' }}
              title="Không có phòng cần chốt chỉ số kỳ này"
              description="Chỉ các phòng có hợp đồng đang hiệu lực áp dụng điện hoặc nước theo công tơ trong kỳ hợp lệ mới hiển thị tại đây."
            />
          ) : (
            visibleChiSoItems.map((item) => (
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
                      {formatTenPhongDisplay(item.tenPhong)}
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
                            border: '#A7F3D0',
                            text: '#047857',
                          }
                        : {
                            label: 'Chưa chốt',
                            bg: '#FFFBEB',
                            border: '#FDE68A',
                            text: '#B45309',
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

      {activeTab === 'phieu-phi' && !effectiveLoading && !visibleError ? (
        <View style={styles.sectionStack}>
          <SectionHeader
            title={`Phiếu báo phí ${formatKyThangVi(kyThang)}`}
            subtitle={`Tổng ${visiblePhieuItems.length} phiếu (${draftCount} nháp · ${issuedCount} đã phát hành)`}
          />

          <Button
            title={
              visibleEligibleContracts.length > 0
                ? `+ Lập phiếu báo phí (${visibleEligibleContracts.length} phòng chưa có)`
                : 'Lập phiếu báo phí'
            }
            onPress={() => {
              setCreateError('');
              setCreateModalOpen(true);
            }}
          />

          {visiblePhieuItems.length > 0 ? (
            <ScrollView
              horizontal
              showsHorizontalScrollIndicator={false}
              contentContainerStyle={styles.filterScrollRow}
            >
              <Chip
                label={`Tất cả (${visiblePhieuItems.length})`}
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
            </ScrollView>
          ) : null}

          {filteredPhieu.length === 0 ? (
            <EmptyBox
              icon={{ ios: 'doc.text', android: 'receipt_long' }}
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
                      {formatTenPhongDisplay(item.tenPhong)} · {item.maThamChieu}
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
                  {isLiquidationRefundInvoice(item) ? (
                    <Text style={styles.overpayText}>
                      Hoàn lại cho khách: {formatVnd(getInvoiceRefundAmount(item))}
                    </Text>
                  ) : isLiquidationZeroSettlement(item) ? (
                    <Text style={styles.amountStrong}>Quyết toán: 0 đ (Bù trừ cọc)</Text>
                  ) : (
                    <>
                      <Text style={styles.amountStrong}>Tổng: {formatVnd(item.tongTien)}</Text>
                      {item.soConThieu > 0 ? (
                        <Text style={item.daQuaHan ? styles.overdueText : styles.dueText}>
                          Còn thiếu: {formatVnd(item.soConThieu)}
                        </Text>
                      ) : null}
                      {item.soTienDu > 0 ? (
                        <Text style={styles.overpayText}>
                          Dư – cần hoàn: {formatVnd(item.soTienDu)}
                        </Text>
                      ) : null}
                    </>
                  )}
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

      {activeTab === 'cong-no' && !effectiveLoading && !visibleError ? (
        <View style={styles.sectionStack}>
          {visibleCongNo ? (
            <Card>
              <View style={styles.debtStatsRow}>
                <View style={styles.debtStat}>
                  <Text style={styles.debtStatLabel}>Tổng còn phải thu</Text>
                  <Text style={styles.debtStatValue}>{formatVnd(visibleCongNo.tongCongNo)}</Text>
                </View>
                <View style={styles.debtStat}>
                  <Text style={styles.debtStatLabel}>Phiếu quá hạn ({visibleCongNo.soPhieuQuaHan})</Text>
                  <Text style={styles.debtOverdueValue}>{formatVnd(visibleCongNo.tongQuaHan)}</Text>
                </View>
              </View>
            </Card>
          ) : null}

          {!visibleCongNo || visibleCongNo.danhSach.length === 0 ? (
            <EmptyBox
              title="Không có công nợ tồn đọng"
              description="Tất cả phiếu báo phí đã phát hành của nhà trọ này đều đã thanh toán đủ."
            />
          ) : (
            visibleCongNo.danhSach.map((item) => (
              <Card key={item.maPhieu}>
                <Pressable
                  accessibilityRole="button"
                  onPress={() => router.push(`/thu-phi/phieu/${item.maPhieu}`)}
                  style={({ pressed }) => [styles.debtBodyPress, pressed && styles.debtBodyPressed]}
                >
                  <View style={styles.rowBetween}>
                    <View style={styles.flexOne}>
                      <Text style={styles.cardTitle}>
                        {formatTenPhongDisplay(item.tenPhong)} · {formatKyThangVi(item.kyThang)} ({item.maThamChieu})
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
                              border: '#FECACA',
                              text: '#B91C1C',
                            }
                          : {
                              label: 'Còn thiếu',
                              bg: '#FFFBEB',
                              border: '#FDE68A',
                              text: '#B45309',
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
                  {item.lanNhacNoGanNhat ? (
                    <Text style={styles.cardSub}>
                      Đã gửi lời nhắc: {formatDateTimeVi(item.lanNhacNoGanNhat)}
                    </Text>
                  ) : null}
                </Pressable>

                <View style={styles.debtActionRow}>
                  <View style={styles.debtActionWrap}>
                    <Button
                      title="Thu tiền mặt"
                      variant="soft"
                      compact
                      onPress={() => setCashTarget(item)}
                    />
                  </View>
                  <View style={styles.debtActionWrap}>
                    {(() => {
                      const justRemindedItem = remindedIds.includes(item.maPhieu);
                      return (
                        <Button
                          title={
                            justRemindedItem
                              ? 'Đã gửi lời nhắc'
                              : item.lanNhacNoGanNhat
                                ? 'Nhắc lại'
                                : 'Nhắc thanh toán'
                          }
                          secondary
                          compact
                          disabled={justRemindedItem || !item.coTaiKhoanNhanNhacNo}
                          onPress={() => setRemindTarget(item)}
                        />
                      );
                    })()}
                  </View>
                </View>
              </Card>
            ))
          )}
        </View>
      ) : null}

      {activeTab === 'doi-soat' && !effectiveLoading && !visibleError ? (
        <View style={styles.sectionStack}>
          <SectionHeader title={`Báo chuyển khoản chờ duyệt (${visiblePendingReports.length})`} />

          {visiblePendingReports.length === 0 ? (
            <EmptyBox
              title="Không có báo chuyển khoản chờ duyệt"
              description="Khi Khách thuê gửi ảnh chứng từ báo đã chuyển khoản, yêu cầu sẽ hiển thị tại đây."
            />
          ) : (
            visiblePendingReports.map((rep) => (
              <Card key={rep.maThanhToan} onPress={() => setReviewTarget(rep)}>
                <View style={styles.rowBetween}>
                  <View style={styles.flexOne}>
                    <Text style={styles.cardTitle}>
                      {formatTenPhongDisplay(rep.tenPhong)} · {rep.maThamChieu} ({formatKyThangVi(rep.kyThang)})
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
                      border: '#FDE68A',
                      text: '#B45309',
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

          <ScrollView
            horizontal
            showsHorizontalScrollIndicator={false}
            contentContainerStyle={styles.filterScrollRow}
          >
            <Chip
              label={`Cần đối chiếu (${visibleBankTxData?.demTrangThai.CAN_DOI_CHIEU ?? 0})`}
              selected={doiChieuFilter === TrangThaiDoiChieu.CAN_DOI_CHIEU}
              onPress={() => selectDoiChieuFilter(TrangThaiDoiChieu.CAN_DOI_CHIEU)}
            />
            <Chip
              label={`Đã thanh toán (${visibleBankTxData?.demTrangThai.DA_KHOP ?? 0})`}
              selected={doiChieuFilter === TrangThaiDoiChieu.DA_KHOP}
              onPress={() => selectDoiChieuFilter(TrangThaiDoiChieu.DA_KHOP)}
            />
            <Chip
              label={`Không ghi nhận (${visibleBankTxData?.demTrangThai.KHONG_GHI_NHAN ?? 0})`}
              selected={doiChieuFilter === TrangThaiDoiChieu.KHONG_GHI_NHAN}
              onPress={() => selectDoiChieuFilter(TrangThaiDoiChieu.KHONG_GHI_NHAN)}
            />
          </ScrollView>

          {!visibleBankTxData || visibleBankTxData.danhSach.length === 0 ? (
            <EmptyBox
              title="Chưa có giao dịch trong nhóm này"
              description="Các giao dịch tiền vào từ Webhook SePay sẽ được phân loại tự động tại đây."
            />
          ) : (
            visibleBankTxData.danhSach.map((gd) => (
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
                    Khớp vào {formatTenPhongDisplay(gd.thanhToanLienKet.tenPhong)} ({gd.thanhToanLienKet.maThamChieu}
                    {houses.length >= 2 ? ` · ${gd.thanhToanLienKet.tenNhaTro}` : ''})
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
        onRequestClose={() => {
          if (creatingContractId === null) setCreateModalOpen(false);
        }}
      >
        <SafeAreaView style={styles.modalOverlay}>
          <View style={styles.modalCenter}>
            <View accessibilityViewIsModal style={styles.modalDialog}>
              <Text accessibilityRole="header" style={styles.modalTitle}>
                Lập phiếu báo phí ({formatKyThangVi(kyThang)})
              </Text>
              <Body>Chọn hợp đồng đang hiệu lực chưa có phiếu trong kỳ này:</Body>
              <FormError message={createError} />

              <ScrollView
                style={styles.modalList}
                contentContainerStyle={styles.sectionStack}
                keyboardShouldPersistTaps="handled"
              >
                {visibleEligibleContracts.length === 0 ? (
                  <InfoBanner message="Tất cả hợp đồng đủ điều kiện đều đã có phiếu nháp hoặc đã phát hành trong kỳ này." />
                ) : (
                  visibleEligibleContracts.map((hd) => (
                    <Card
                      key={hd.maHopDong}
                      onPress={
                        creatingContractId === null
                          ? () => handleCreateManualPhieu(hd.maHopDong)
                          : undefined
                      }
                    >
                      <Text style={styles.cardTitle}>
                        {formatTenPhongDisplay(hd.tenPhong)}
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

      <ConfirmDialog
        visible={remindTarget !== null}
        message={
          remindTarget
            ? `Gửi thông báo nhắc thanh toán ${formatVnd(remindTarget.soConThieu)} cho ${formatTenPhongDisplay(remindTarget.tenPhong)} (${formatKyThangVi(remindTarget.kyThang)})?`
            : ''
        }
        confirmTitle={reminding ? 'Đang gửi…' : 'Gửi nhắc'}
        busy={reminding}
        onCancel={() => {
          if (!reminding) setRemindTarget(null);
        }}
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
    </Screen>
  );
}

const { color, space, radius } = theme;
const styles = StyleSheet.create({
  filterScrollRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    paddingVertical: 2,
  },
  todayMonthRow: {
    alignItems: 'center',
  },
  segmentBar: {
    flexDirection: 'row',
    gap: 4,
    padding: 4,
    borderRadius: radius.md,
    backgroundColor: color.segmentBg,
  },
  segmentItem: {
    flex: 1,
    minHeight: 38,
    borderRadius: 9,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 4,
  },
  segmentItemActive: {
    backgroundColor: color.surface,
    borderWidth: 1,
    borderColor: color.border,
  },
  segmentItemPressed: {
    backgroundColor: 'rgba(255, 255, 255, 0.5)',
  },
  segmentText: {
    fontSize: 12,
    fontWeight: '600',
    color: color.muted,
    textAlign: 'center',
  },
  segmentTextActive: {
    color: color.primary,
    fontWeight: '700',
  },
  monthBar: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  monthBtn: {
    minHeight: 38,
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderRadius: radius.sm,
    backgroundColor: color.primarySoft,
    justifyContent: 'center',
  },
  monthBtnDisabled: {
    backgroundColor: color.segmentBg,
    opacity: 0.5,
  },
  monthBtnPressed: {
    backgroundColor: '#D2E3FC',
  },
  monthBtnText: { fontSize: 13, fontWeight: '700', color: color.primary },
  monthBtnTextDisabled: { color: color.subtle },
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
  cardSub: { fontSize: 14, color: color.subtle },
  meterLine: {
    fontSize: 14,
    color: color.text,
    fontVariant: ['tabular-nums'],
  },
  lockHint: { fontSize: 13, color: color.subtle, fontStyle: 'italic' },
  amountRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 12, alignItems: 'center' },
  amountStrong: {
    fontSize: 15,
    fontWeight: '700',
    color: color.text,
    fontVariant: ['tabular-nums'],
  },
  dueText: {
    fontSize: 14,
    fontWeight: '700',
    color: color.warning,
    fontVariant: ['tabular-nums'],
  },
  overdueText: {
    fontSize: 14,
    fontWeight: '700',
    color: color.error,
    fontVariant: ['tabular-nums'],
  },
  overpayText: {
    fontSize: 14,
    fontWeight: '700',
    color: color.primary,
    fontVariant: ['tabular-nums'],
  },
  warningHint: { fontSize: 13, fontWeight: '600', color: color.warning },
  infoHint: { fontSize: 13, fontWeight: '600', color: color.primary },
  debtStatsRow: { flexDirection: 'row', gap: 12 },
  debtStat: { flex: 1, gap: 4 },
  debtStatLabel: { fontSize: 13, color: color.subtle },
  debtStatValue: {
    fontSize: 18,
    fontWeight: '700',
    color: color.text,
    fontVariant: ['tabular-nums'],
  },
  debtOverdueValue: {
    fontSize: 18,
    fontWeight: '700',
    color: color.error,
    fontVariant: ['tabular-nums'],
  },
  debtBodyPress: { gap: space.md, borderRadius: radius.sm },
  debtBodyPressed: { opacity: 0.72 },
  debtLine: { fontSize: 14, color: color.text, fontVariant: ['tabular-nums'] },
  debtActionRow: { flexDirection: 'row', gap: 8, marginTop: 4 },
  debtActionWrap: { flex: 1 },
  txMemo: { fontSize: 14, color: color.text },
  primaryAction: { fontSize: 14, fontWeight: '700', color: color.primary, marginTop: 2 },
  modalOverlay: { flex: 1, backgroundColor: 'rgba(15, 23, 42, 0.45)' },
  modalCenter: { flex: 1, justifyContent: 'center', alignItems: 'center', padding: space.medium },
  modalDialog: {
    width: '100%',
    maxWidth: 460,
    maxHeight: '85%',
    borderRadius: radius.xl,
    backgroundColor: color.surface,
    padding: space.large,
    gap: space.small,
    ...theme.shadow.modal,
  },
  modalTitle: { fontSize: 21, fontWeight: '700', color: color.text },
  modalList: { flexGrow: 0, maxHeight: 360 },
});
