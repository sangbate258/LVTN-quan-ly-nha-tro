// SCR-30, SCR-31, SCR-33, SCR-38, SCR-40
import { TrangThaiDoiChieu, TrangThaiPhieuBaoPhi, VaiTro } from '@lvtn/shared';
import { useFocusEffect, useLocalSearchParams, useRouter } from 'expo-router';
import { useCallback, useRef, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';

import { AccessUnavailableView } from '@/components/access-unavailable-view';
import {
  Button,
  DialogModal,
  FormError,
  Screen,
  theme,
} from '@/components/auth-ui';
import { CashPaymentModal } from '@/components/cash-payment-modal';
import { ConfirmDialog } from '@/components/confirm-dialog';
import {
  Card,
  EmptyBox,
  ErrorRetryBox,
  InfoBanner,
  LoadingBox,
} from '@/components/property-ui';
import { ReconcileTxModal } from '@/components/reconcile-tx-modal';
import { ChiSoTabView } from '@/components/thu-phi/chi-so-tab-view';
import { CongNoTabView } from '@/components/thu-phi/cong-no-tab-view';
import { DoiSoatTabView } from '@/components/thu-phi/doi-soat-tab-view';
import { PhieuPhiTabView, type PhieuFilter } from '@/components/thu-phi/phieu-phi-tab-view';
import { thuPhiViewStyles } from '@/components/thu-phi/styles';
import { TransferReviewModal } from '@/components/transfer-review-modal';
import { errorMessage } from '@/lib/api';
import { useAuth } from '@/lib/auth';
import {
  createManualPhieu,
  createPhieuBatch,
  currentKyThangVN,
  formatKyThangVi,
  formatVnd,
  listBankTransactions,
  listChiSo,
  listCongNo,
  listPendingTransferReports,
  listPhieuByNhaTro,
  publishPhieuBatch,
  sendDebtReminder,
  sendDebtReminderBatch,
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
import { useLiveRefresh } from '@/lib/live-sync';
import { useNhaTro } from '@/lib/nha-tro-context';
import { formatTenPhongDisplay } from '@/lib/property-api';

type ThuPhiTab = 'chi-so' | 'phieu-phi' | 'cong-no' | 'doi-soat';

function normalizeTab(raw?: string): ThuPhiTab {
  if (raw === 'phieu-phi' || raw === 'cong-no' || raw === 'doi-soat') {
    return raw;
  }
  return 'chi-so';
}

function countPendingChiSo(items: ChiSoListItemDto[]): number {
  return items.filter((item) => !item.daChot).length;
}

function countPendingPhieuPhi(
  items: PhieuSummaryDto[],
  eligible: HopDongChuaCoPhieuDto[],
): number {
  return (
    items.filter((item) => item.trangThai === TrangThaiPhieuBaoPhi.NHAP).length + eligible.length
  );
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
  const {
    selectedHouse,
    selectedHouseId,
    houses = [],
    loading: houseLoading = false,
    error: houseError = '',
    refreshHouses,
  } = useNhaTro();

  const activeTab = normalizeTab(params.tab);
  const [kyThang, setKyThang] = useState(currentKyThangVN);
  const [phieuFilter, setPhieuFilter] = useState<PhieuFilter>('ALL');
  const [doiChieuFilter, setDoiChieuFilter] = useState<TrangThaiDoiChieu>(
    TrangThaiDoiChieu.CAN_DOI_CHIEU,
  );

  const [loading, setLoading] = useState(false);
  const [refreshing, setRefreshing] = useState(false);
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
  const [chiSoCount, setChiSoCount] = useState<number | null>(null);
  const [chiSoCountScope, setChiSoCountScope] = useState('');
  const [phieuPhiCount, setPhieuPhiCount] = useState<number | null>(null);
  const [phieuPhiCountScope, setPhieuPhiCountScope] = useState('');
  const [doiSoatCount, setDoiSoatCount] = useState<number | null>(null);
  const [doiSoatHouseId, setDoiSoatHouseId] = useState<number | null>(null);
  const [settledKey, setSettledKey] = useState('');
  const reqIdRef = useRef(0);
  const creatingManualRef = useRef(false);
  const creatingBatchRef = useRef(false);
  const publishingBatchRef = useRef(false);
  const remindingAllRef = useRef(false);
  const remindingRef = useRef(false);

  // Modals
  const [createModalOpen, setCreateModalOpen] = useState(false);
  const [creatingContractId, setCreatingContractId] = useState<number | null>(null);
  const [creatingBatch, setCreatingBatch] = useState(false);
  const [createError, setCreateError] = useState('');

  const [publishBatchOpen, setPublishBatchOpen] = useState(false);
  const [publishingBatch, setPublishingBatch] = useState(false);

  const [cashTarget, setCashTarget] = useState<CongNoItemDto | null>(null);
  const [remindTarget, setRemindTarget] = useState<CongNoItemDto | null>(null);
  const [reminding, setReminding] = useState(false);
  const [remindAllOpen, setRemindAllOpen] = useState(false);
  const [remindingAll, setRemindingAll] = useState(false);
  const [remindedIds, setRemindedIds] = useState<number[]>([]);

  const [reviewTarget, setReviewTarget] = useState<PendingTransferReportDto | null>(null);
  const [reconcileTarget, setReconcileTarget] = useState<BankTransactionDto | null>(null);

  const currentKy = currentKyThangVN();
  const maxKy = activeTab === 'chi-so' ? currentKy : shiftKyThang(currentKy, 1);
  const effectiveKyThang = kyThang > maxKy ? maxKy : kyThang;
  const chiSoKyThang = effectiveKyThang > currentKy ? currentKy : effectiveKyThang;
  const chiSoBadgeScope = `${selectedHouseId ?? 'none'}:${chiSoKyThang}`;
  const phieuPhiBadgeScope = `${selectedHouseId ?? 'none'}:${effectiveKyThang}`;

  const scopeKey = `${selectedHouseId ?? 'none'}:${activeTab}:${effectiveKyThang}:${doiChieuFilter}`;
  const isStale = selectedHouseId !== null && settledKey !== scopeKey;
  const effectiveLoading =
    houseLoading && houses.length === 0
      ? true
      : selectedHouseId === null
        ? false
        : loading || isStale;
  const visibleError = isStale ? '' : error;
  const visibleChiSoCount = chiSoCountScope === chiSoBadgeScope ? chiSoCount : null;
  const visiblePhieuPhiCount = phieuPhiCountScope === phieuPhiBadgeScope ? phieuPhiCount : null;
  const visibleCongNo = congNoHouseId === selectedHouseId ? congNoData : null;
  const visibleDoiSoatCount = doiSoatHouseId === selectedHouseId ? doiSoatCount : null;
  const visibleChiSoItems = isStale ? [] : chiSoItems;
  const visiblePhieuItems = isStale ? [] : phieuItems;
  const visibleEligibleContracts = isStale ? [] : eligibleContracts;
  const visiblePendingReports = isStale ? [] : pendingReports;
  const visibleBankTxData = isStale ? null : bankTxData;

  const loadTabData = useCallback(async () => {
    if (selectedHouseId === null) return;
    const fetchChiSoCount = () =>
      listChiSo(request, selectedHouseId, chiSoKyThang)
        .then((r) => countPendingChiSo(r.danhSach))
        .catch(() => null);
    const fetchPhieuPhiCount = () =>
      listPhieuByNhaTro(request, selectedHouseId, { kyThang: effectiveKyThang })
        .then((r) => countPendingPhieuPhi(r.danhSach, r.hopDongChuaCoPhieu))
        .catch(() => null);
    const fetchDoiSoatCount = () =>
      Promise.all([
        listPendingTransferReports(request, selectedHouseId),
        listBankTransactions(request, TrangThaiDoiChieu.CAN_DOI_CHIEU),
      ])
        .then(
          ([pendingSummary, bankSummary]) =>
            pendingSummary.danhSach.length + bankSummary.demTrangThai.CAN_DOI_CHIEU,
        )
        .catch(() => null);

    if (activeTab === 'doi-soat') {
      const [pendingRes, bankRes, congNo, nextChiSoCount, nextPhieuPhiCount] = await Promise.all([
        listPendingTransferReports(request, selectedHouseId),
        listBankTransactions(request, doiChieuFilter),
        listCongNo(request, selectedHouseId).catch(() => null),
        fetchChiSoCount(),
        fetchPhieuPhiCount(),
      ]);
      return {
        houseId: selectedHouseId,
        tab: 'doi-soat' as const,
        pending: pendingRes.danhSach,
        bank: bankRes,
        congNo,
        chiSoCount: nextChiSoCount,
        chiSoBadgeScope,
        phieuPhiCount: nextPhieuPhiCount,
        phieuPhiBadgeScope,
        doiSoatCount: pendingRes.danhSach.length + bankRes.demTrangThai.CAN_DOI_CHIEU,
      };
    }

    if (activeTab === 'chi-so') {
      const [res, congNo, nextPhieuPhiCount, nextDoiSoatCount] = await Promise.all([
        listChiSo(request, selectedHouseId, effectiveKyThang),
        listCongNo(request, selectedHouseId).catch(() => null),
        fetchPhieuPhiCount(),
        fetchDoiSoatCount(),
      ]);
      return {
        houseId: selectedHouseId,
        tab: 'chi-so' as const,
        chiSo: res.danhSach,
        congNo,
        chiSoCount: countPendingChiSo(res.danhSach),
        chiSoBadgeScope,
        phieuPhiCount: nextPhieuPhiCount,
        phieuPhiBadgeScope,
        doiSoatCount: nextDoiSoatCount,
      };
    }
    if (activeTab === 'phieu-phi') {
      const [res, congNo, nextChiSoCount, nextDoiSoatCount] = await Promise.all([
        listPhieuByNhaTro(request, selectedHouseId, { kyThang: effectiveKyThang }),
        listCongNo(request, selectedHouseId).catch(() => null),
        fetchChiSoCount(),
        fetchDoiSoatCount(),
      ]);
      return {
        houseId: selectedHouseId,
        tab: 'phieu-phi' as const,
        phieu: res.danhSach,
        hopDongChuaCoPhieu: res.hopDongChuaCoPhieu,
        congNo,
        chiSoCount: nextChiSoCount,
        chiSoBadgeScope,
        phieuPhiCount: countPendingPhieuPhi(res.danhSach, res.hopDongChuaCoPhieu),
        phieuPhiBadgeScope,
        doiSoatCount: nextDoiSoatCount,
      };
    }
    const [res, nextChiSoCount, nextPhieuPhiCount, nextDoiSoatCount] = await Promise.all([
      listCongNo(request, selectedHouseId),
      fetchChiSoCount(),
      fetchPhieuPhiCount(),
      fetchDoiSoatCount(),
    ]);
    return {
      houseId: selectedHouseId,
      tab: 'cong-no' as const,
      congNo: res,
      chiSoCount: nextChiSoCount,
      chiSoBadgeScope,
      phieuPhiCount: nextPhieuPhiCount,
      phieuPhiBadgeScope,
      doiSoatCount: nextDoiSoatCount,
    };
  }, [
    activeTab,
    chiSoBadgeScope,
    chiSoKyThang,
    doiChieuFilter,
    effectiveKyThang,
    phieuPhiBadgeScope,
    request,
    selectedHouseId,
  ]);

  const runTabLoad = useCallback(
    async (options?: {
      showLoading?: boolean;
      showRefreshing?: boolean;
      silent?: boolean;
      notice?: string;
      resetReminded?: boolean;
      isActive?: () => boolean;
    }) => {
      if (selectedHouseId === null) return;
      const targetKey = scopeKey;
      const reqId = ++reqIdRef.current;
      if (options?.notice) setStatusMessage(options.notice);
      if (!options?.silent) setError('');
      if (options?.showLoading) {
        setActionError('');
        setLoading(true);
      } else if (options?.showRefreshing) {
        setActionError('');
        setRefreshing(true);
      }
      try {
        const res = await loadTabData();
        if ((options?.isActive && !options.isActive()) || reqId !== reqIdRef.current || !res) {
          return;
        }
        setError('');
        setSettledKey(targetKey);
        if (res.congNo) {
          setCongNoData(res.congNo);
          setCongNoHouseId(res.houseId);
        }
        if (res.chiSoCount !== null) {
          setChiSoCount(res.chiSoCount);
          setChiSoCountScope(res.chiSoBadgeScope);
        }
        if (res.phieuPhiCount !== null) {
          setPhieuPhiCount(res.phieuPhiCount);
          setPhieuPhiCountScope(res.phieuPhiBadgeScope);
        }
        if (res.doiSoatCount !== null) {
          setDoiSoatCount(res.doiSoatCount);
          setDoiSoatHouseId(res.houseId);
        }
        if (res.tab === 'chi-so') {
          setChiSoItems(res.chiSo);
        } else if (res.tab === 'phieu-phi') {
          setPhieuItems(res.phieu);
          setEligibleContracts(res.hopDongChuaCoPhieu);
        } else if (res.tab === 'cong-no') {
          setCongNoData(res.congNo);
          setCongNoHouseId(res.houseId);
          if (options?.resetReminded) setRemindedIds([]);
        } else {
          setPendingReports(res.pending);
          setBankTxData(res.bank);
          if (
            doiChieuFilter === TrangThaiDoiChieu.KHONG_GHI_NHAN &&
            res.bank.demTrangThai.KHONG_GHI_NHAN === 0
          ) {
            setDoiChieuFilter(TrangThaiDoiChieu.CAN_DOI_CHIEU);
          }
        }
      } catch (err) {
        if ((options?.isActive && !options.isActive()) || reqId !== reqIdRef.current) return;
        if (!options?.silent) {
          setError(errorMessage(err));
          setSettledKey(targetKey);
        }
      } finally {
        if (
          !options?.silent &&
          (!options?.isActive || options.isActive()) &&
          reqId === reqIdRef.current
        ) {
          setLoading(false);
          setRefreshing(false);
        }
      }
    },
    [doiChieuFilter, loadTabData, scopeKey, selectedHouseId],
  );

  useFocusEffect(
    useCallback(() => {
      let active = true;
      void runTabLoad({ resetReminded: true, isActive: () => active });
      return () => {
        active = false;
      };
    }, [runTabLoad]),
  );

  function triggerRefresh(notice = '') {
    void runTabLoad({ showLoading: true, notice });
  }

  const handleRefresh = useCallback(() => {
    void runTabLoad({ showRefreshing: true, resetReminded: true });
  }, [runTabLoad]);

  useLiveRefresh(
    () => runTabLoad({ silent: true }),
    selectedHouseId !== null &&
      !loading &&
      !refreshing &&
      !createModalOpen &&
      !publishBatchOpen &&
      cashTarget === null &&
      remindTarget === null &&
      !remindAllOpen &&
      reviewTarget === null &&
      reconcileTarget === null,
  );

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
      const clamped = prev > maxKy ? maxKy : prev;
      const next = shiftKyThang(clamped, delta);
      return next > maxKy ? clamped : next;
    });
  }

  async function handleCreateManualPhieu(maHopDong: number) {
    if (
      creatingManualRef.current ||
      creatingBatchRef.current ||
      creatingContractId !== null ||
      creatingBatch
    ) {
      return;
    }
    creatingManualRef.current = true;
    setCreateError('');
    setCreatingContractId(maHopDong);
    try {
      const created = await createManualPhieu(request, maHopDong, effectiveKyThang);
      setCreateModalOpen(false);
      router.push(`/thu-phi/phieu/${created.maPhieu}`);
    } catch (err) {
      setCreateError(errorMessage(err));
    } finally {
      creatingManualRef.current = false;
      setCreatingContractId(null);
    }
  }

  async function handleCreateBatchPhieu() {
    if (
      selectedHouseId === null ||
      creatingBatchRef.current ||
      creatingManualRef.current ||
      creatingBatch ||
      creatingContractId !== null
    ) {
      return;
    }
    creatingBatchRef.current = true;
    setCreateError('');
    setCreatingBatch(true);
    try {
      const res = await createPhieuBatch(request, selectedHouseId, { kyThang: effectiveKyThang });
      setCreateModalOpen(false);
      triggerRefresh(
        res.soDaTao > 0
          ? `Đã lập nháp ${res.soDaTao} phiếu báo phí.`
          : 'Không có phòng mới nào cần lập phiếu kỳ này.',
      );
    } catch (err) {
      setCreateError(errorMessage(err));
    } finally {
      creatingBatchRef.current = false;
      setCreatingBatch(false);
    }
  }

  async function handlePublishBatch() {
    if (selectedHouseId === null || publishingBatchRef.current || publishingBatch) return;
    publishingBatchRef.current = true;
    setPublishingBatch(true);
    setActionError('');
    try {
      const res = await publishPhieuBatch(request, selectedHouseId, { kyThang: effectiveKyThang });
      setPublishBatchOpen(false);
      const skipText =
        res.boQua.length > 0 ? ` (bỏ qua ${res.boQua.length} phiếu chưa đủ điều kiện)` : '';
      triggerRefresh(`Đã phát hành ${res.soDaPhatHanh} phiếu báo phí${skipText}.`);
    } catch (err) {
      setPublishBatchOpen(false);
      setActionError(errorMessage(err));
    } finally {
      publishingBatchRef.current = false;
      setPublishingBatch(false);
    }
  }

  async function handleRemindAll() {
    if (selectedHouseId === null || remindingAllRef.current || remindingAll) return;
    const targetIds = (visibleCongNo?.danhSach ?? [])
      .filter((item) => item.coTaiKhoanNhanNhacNo && !remindedIds.includes(item.maPhieu))
      .map((item) => item.maPhieu);
    if (targetIds.length === 0) {
      setRemindAllOpen(false);
      return;
    }
    remindingAllRef.current = true;
    setRemindingAll(true);
    setActionError('');
    try {
      const res = await sendDebtReminderBatch(request, selectedHouseId, targetIds);
      const sentSet = new Set(res.maPhieuDaNhac);
      setRemindedIds((prev) => Array.from(new Set([...prev, ...res.maPhieuDaNhac])));
      setCongNoData((prev) =>
        prev
          ? {
              ...prev,
              danhSach: prev.danhSach.map((it) =>
                sentSet.has(it.maPhieu) ? { ...it, lanNhacNoGanNhat: res.thoiDiemGui } : it,
              ),
            }
          : prev,
      );
      setRemindAllOpen(false);
      setStatusMessage(`Đã gửi lời nhắc cho ${res.soPhieuDaNhac} phiếu (${res.soNguoiNhan} lượt).`);
    } catch (err) {
      setRemindAllOpen(false);
      setActionError(errorMessage(err));
    } finally {
      remindingAllRef.current = false;
      setRemindingAll(false);
    }
  }

  async function handleSendReminder() {
    if (!remindTarget || remindingRef.current || reminding) return;
    remindingRef.current = true;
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
      remindingRef.current = false;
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

  if (houseError && !selectedHouse) {
    return (
      <Screen title="Thu phí" inTab>
        <ErrorRetryBox message={houseError} onRetry={() => void refreshHouses?.()} />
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

  const canStepForward = effectiveKyThang < maxKy;

  return (
    <Screen
      title="Thu phí & đối soát"
      inTab
      refreshing={refreshing}
      onRefresh={handleRefresh}
      floatingStatus={statusMessage}
      onDismissStatus={() => setStatusMessage('')}
    >
      <ScrollView
        horizontal
        showsHorizontalScrollIndicator={false}
        contentContainerStyle={styles.segmentBar}
      >
        {(
          [
            {
              key: 'chi-so',
              label: `Chỉ số${visibleChiSoCount !== null ? ` (${visibleChiSoCount})` : ''}`,
            },
            {
              key: 'phieu-phi',
              label: `Phiếu phí${visiblePhieuPhiCount !== null ? ` (${visiblePhieuPhiCount})` : ''}`,
            },
            {
              key: 'cong-no',
              label: `Công nợ${visibleCongNo ? ` (${visibleCongNo.soPhieuConNo})` : ''}`,
            },
            {
              key: 'doi-soat',
              label: `Đối soát${visibleDoiSoatCount !== null ? ` (${visibleDoiSoatCount})` : ''}`,
            },
          ] as const
        ).map((item) => {
          const active = activeTab === item.key;
          return (
            <Pressable
              key={item.key}
              accessibilityRole="button"
              accessibilityState={{ selected: active }}
              hitSlop={4}
              onPress={() => switchTab(item.key)}
              style={({ pressed }) => [
                styles.segmentItem,
                active && styles.segmentItemActive,
                pressed && !active && styles.segmentItemPressed,
              ]}
            >
              <Text style={[styles.segmentText, active && styles.segmentTextActive]}>
                {item.label}
              </Text>
            </Pressable>
          );
        })}
      </ScrollView>

      {houseError ? (
        <View style={{ gap: 8 }}>
          <FormError message={houseError} />
          <Button
            title="Thử lại tải nhà trọ"
            variant="secondary"
            compact
            onPress={() => void refreshHouses?.()}
          />
        </View>
      ) : null}

      {activeTab === 'chi-so' || activeTab === 'phieu-phi' ? (
        <Card>
          <View style={styles.monthBar}>
            <Pressable
              accessibilityRole="button"
              accessibilityLabel="Tháng trước"
              hitSlop={4}
              onPress={() => stepMonth(-1)}
              style={({ pressed }) => [styles.monthBtn, pressed && styles.monthBtnPressed]}
            >
              <Text style={styles.monthBtnText}>‹ Trước</Text>
            </Pressable>
            <Text style={styles.monthText}>{formatKyThangVi(effectiveKyThang)}</Text>
            <Pressable
              accessibilityRole="button"
              accessibilityLabel="Tháng sau"
              accessibilityState={{ disabled: !canStepForward }}
              disabled={!canStepForward}
              hitSlop={4}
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
          {effectiveKyThang !== currentKy ? (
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

      <FormError message={actionError} />

      {effectiveLoading ? <LoadingBox label="Đang tải dữ liệu…" /> : null}
      {visibleError && !effectiveLoading ? (
        <ErrorRetryBox message={visibleError} onRetry={() => triggerRefresh()} />
      ) : null}

      {activeTab === 'chi-so' && !effectiveLoading && !visibleError ? (
        <ChiSoTabView
          kyThang={effectiveKyThang}
          items={visibleChiSoItems}
          onOpenRoom={(item) =>
            router.push({
              pathname: '/thu-phi/chi-so/[maPhong]',
              params: {
                maPhong: item.maPhong,
                kyThang: effectiveKyThang,
                ...(item.banGhi ? { maChiSo: String(item.banGhi.maChiSo) } : {}),
              },
            })
          }
          onOpenBatch={() =>
            router.push({
              pathname: '/thu-phi/chi-so/hang-loat',
              params: { kyThang: effectiveKyThang },
            })
          }
        />
      ) : null}

      {activeTab === 'phieu-phi' && !effectiveLoading && !visibleError ? (
        <PhieuPhiTabView
          kyThang={effectiveKyThang}
          items={visiblePhieuItems}
          eligibleCount={visibleEligibleContracts.length}
          filter={phieuFilter}
          onSelectFilter={setPhieuFilter}
          onOpenCreate={() => {
            setCreateError('');
            setCreateModalOpen(true);
          }}
          onOpenInvoice={(maPhieu) => router.push(`/thu-phi/phieu/${maPhieu}`)}
          onPressPublishBatch={() => setPublishBatchOpen(true)}
          onOpenMissingMeterPeriod={() => {
            setStatusMessage('');
            setError('');
            setActionError('');
            setKyThang(shiftKyThang(effectiveKyThang, -1));
            switchTab('chi-so');
          }}
          publishingBatch={publishingBatch}
        />
      ) : null}

      {activeTab === 'cong-no' && !effectiveLoading && !visibleError ? (
        <CongNoTabView
          congNo={visibleCongNo}
          remindedIds={remindedIds}
          onOpenInvoice={(maPhieu) => router.push(`/thu-phi/phieu/${maPhieu}`)}
          onPressCash={setCashTarget}
          onPressRemind={setRemindTarget}
          onPressRemindAll={() => setRemindAllOpen(true)}
          remindingAll={remindingAll}
        />
      ) : null}

      {activeTab === 'doi-soat' && !effectiveLoading && !visibleError ? (
        <DoiSoatTabView
          pendingReports={visiblePendingReports}
          bankTxData={visibleBankTxData}
          doiChieuFilter={doiChieuFilter}
          houseCount={houses.length}
          onSelectFilter={selectDoiChieuFilter}
          onReviewReport={setReviewTarget}
          onReconcileTx={setReconcileTarget}
        />
      ) : null}

      {/* Modal lập phiếu báo phí thủ công */}
      <DialogModal
        visible={createModalOpen}
        maxWidth={460}
        scrollable={false}
        avoidKeyboard={false}
        fixedLayout
        dialogStyle={styles.modalDialog}
        onRequestClose={() => {
          if (creatingContractId === null && !creatingBatch) setCreateModalOpen(false);
        }}
      >
        <Text accessibilityRole="header" style={styles.modalTitle}>
          Lập phiếu báo phí ({formatKyThangVi(effectiveKyThang)})
        </Text>
        <FormError message={createError} />

        {visibleEligibleContracts.length >= 2 ? (
          <Button
            title={
              creatingBatch
                ? 'Đang lập nháp hàng loạt…'
                : `Lập nháp tất cả (${visibleEligibleContracts.length} phòng)`
            }
            disabled={creatingBatch || creatingContractId !== null}
            onPress={() => void handleCreateBatchPhieu()}
          />
        ) : null}

        <ScrollView
          style={styles.modalList}
          contentContainerStyle={thuPhiViewStyles.sectionStack}
          keyboardShouldPersistTaps="handled"
        >
          {visibleEligibleContracts.length === 0 ? (
            <InfoBanner message="Tất cả hợp đồng đủ điều kiện đều đã có phiếu nháp hoặc đã phát hành trong kỳ này." />
          ) : (
            visibleEligibleContracts.map((hd) => (
              <Card
                key={hd.maHopDong}
                onPress={
                  creatingContractId === null && !creatingBatch
                    ? () => handleCreateManualPhieu(hd.maHopDong)
                    : undefined
                }
              >
                <Text style={thuPhiViewStyles.cardTitle}>
                  {formatTenPhongDisplay(hd.tenPhong)}
                  {hd.khuDay ? ` (${hd.khuDay})` : ''}
                </Text>
                <Text style={thuPhiViewStyles.cardSub}>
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
          disabled={creatingContractId !== null || creatingBatch}
          onPress={() => setCreateModalOpen(false)}
        />
      </DialogModal>

      <ConfirmDialog
        visible={publishBatchOpen}
        title="Phát hành nhanh phiếu báo phí"
        message={(() => {
          const ready = visiblePhieuItems.filter(
            (p) => p.trangThai === 'NHAP' && p.loaiPhieu === 'DINH_KY' && !p.thieuChiSo,
          );
          const totalAmount = ready.reduce((sum, item) => sum + item.tongTien, 0);
          const skippedCount = visiblePhieuItems.filter(
            (p) => p.trangThai === 'NHAP' && p.loaiPhieu === 'DINH_KY' && p.thieuChiSo,
          ).length;
          return `Xác nhận phát hành ${ready.length} phiếu nháp đủ chỉ số cho ${formatKyThangVi(effectiveKyThang)} với tổng số tiền ${formatVnd(totalAmount)}?${
            skippedCount > 0
              ? `\n\nSẽ tự động bỏ qua ${skippedCount} phiếu đang còn thiếu chỉ số điện/nước.`
              : ''
          }`;
        })()}
        confirmTitle={publishingBatch ? 'Đang phát hành…' : 'Phát hành tất cả'}
        busy={publishingBatch}
        onCancel={() => {
          if (!publishingBatch) setPublishBatchOpen(false);
        }}
        onConfirm={() => void handlePublishBatch()}
      />

      <ConfirmDialog
        visible={remindAllOpen}
        title="Nhắc thanh toán hàng loạt"
        message={`Gửi thông báo nhắc thanh toán một lượt cho ${
          (visibleCongNo?.danhSach ?? []).filter(
            (item) => item.coTaiKhoanNhanNhacNo && !remindedIds.includes(item.maPhieu),
          ).length
        } phiếu còn nợ có tài khoản Khách thuê trên ứng dụng?`}
        confirmTitle={remindingAll ? 'Đang gửi…' : 'Gửi nhắc tất cả'}
        busy={remindingAll}
        onCancel={() => {
          if (!remindingAll) setRemindAllOpen(false);
        }}
        onConfirm={() => void handleRemindAll()}
      />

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

const { color, radius } = theme;
const styles = StyleSheet.create({
  todayMonthRow: {
    alignItems: 'center',
  },
  segmentBar: {
    flexDirection: 'row',
    gap: 8,
    paddingVertical: 2,
  },
  segmentItem: {
    minHeight: 44,
    paddingHorizontal: 14,
    borderRadius: radius.pill,
    backgroundColor: color.surface,
    borderWidth: 1,
    borderColor: color.border,
    alignItems: 'center',
    justifyContent: 'center',
  },
  segmentItemActive: {
    backgroundColor: color.primary,
    borderColor: color.primary,
  },
  segmentItemPressed: {
    backgroundColor: color.surfaceMuted,
  },
  segmentText: {
    fontSize: 13,
    fontWeight: '600',
    color: color.muted,
    textAlign: 'center',
  },
  segmentTextActive: {
    color: color.white,
  },
  monthBar: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  monthBtn: {
    minHeight: 44,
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
    backgroundColor: color.primarySoftPressed,
  },
  monthBtnText: { fontSize: 13, fontWeight: '700', color: color.primary },
  monthBtnTextDisabled: { color: color.subtle },
  monthText: { fontSize: 16, fontWeight: '700', color: color.text },
  modalDialog: {
    maxHeight: '85%',
    gap: theme.space.small,
  },
  modalTitle: { fontSize: 21, fontWeight: '700', color: color.text },
  modalList: { flexGrow: 0, maxHeight: 360 },
});
