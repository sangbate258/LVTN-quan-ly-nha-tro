// SCR-30, SCR-31, SCR-33, SCR-38, SCR-40
import { TrangThaiDoiChieu, VaiTro } from '@lvtn/shared';
import { useFocusEffect, useLocalSearchParams, useRouter } from 'expo-router';
import { useCallback, useRef, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';

import { AccessUnavailableView } from '@/components/access-unavailable-view';
import {
  Body,
  Button,
  DialogModal,
  FormError,
  FormStatus,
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
  currentKyThangVN,
  formatKyThangVi,
  formatVnd,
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
import { useNhaTro } from '@/lib/nha-tro-context';
import { formatTenPhongDisplay } from '@/lib/property-api';

type ThuPhiTab = 'chi-so' | 'phieu-phi' | 'cong-no' | 'doi-soat';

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

  const currentKy = currentKyThangVN();
  const maxKy = activeTab === 'chi-so' ? currentKy : shiftKyThang(currentKy, 1);
  const effectiveKyThang = kyThang > maxKy ? maxKy : kyThang;

  const scopeKey = `${selectedHouseId ?? 'none'}:${activeTab}:${effectiveKyThang}:${doiChieuFilter}`;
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
        listChiSo(request, selectedHouseId, effectiveKyThang),
        listCongNo(request, selectedHouseId).catch(() => null),
      ]);
      return { houseId: selectedHouseId, tab: 'chi-so' as const, chiSo: res.danhSach, congNo };
    }
    if (activeTab === 'phieu-phi') {
      const [res, congNo] = await Promise.all([
        listPhieuByNhaTro(request, selectedHouseId, { kyThang: effectiveKyThang }),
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
  }, [activeTab, doiChieuFilter, effectiveKyThang, request, selectedHouseId]);

  const runTabLoad = useCallback(
    async (options?: {
      showLoading?: boolean;
      notice?: string;
      resetReminded?: boolean;
      isActive?: () => boolean;
    }) => {
      if (selectedHouseId === null) return;
      const targetKey = scopeKey;
      const reqId = ++reqIdRef.current;
      if (options?.notice) setStatusMessage(options.notice);
      setError('');
      if (options?.showLoading) {
        setActionError('');
        setLoading(true);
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
        }
      } catch (err) {
        if ((options?.isActive && !options.isActive()) || reqId !== reqIdRef.current) return;
        setError(errorMessage(err));
        setSettledKey(targetKey);
      } finally {
        if ((!options?.isActive || options.isActive()) && reqId === reqIdRef.current) {
          setLoading(false);
        }
      }
    },
    [loadTabData, scopeKey, selectedHouseId],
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
    if (creatingContractId !== null) return;
    setCreateError('');
    setCreatingContractId(maHopDong);
    try {
      const created = await createManualPhieu(request, maHopDong, effectiveKyThang);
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

      <FormStatus message={statusMessage} />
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
        />
      ) : null}

      {activeTab === 'cong-no' && !effectiveLoading && !visibleError ? (
        <CongNoTabView
          congNo={visibleCongNo}
          remindedIds={remindedIds}
          onOpenInvoice={(maPhieu) => router.push(`/thu-phi/phieu/${maPhieu}`)}
          onPressCash={setCashTarget}
          onPressRemind={setRemindTarget}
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
          if (creatingContractId === null) setCreateModalOpen(false);
        }}
      >
        <Text accessibilityRole="header" style={styles.modalTitle}>
          Lập phiếu báo phí ({formatKyThangVi(effectiveKyThang)})
        </Text>
        <Body>Chọn hợp đồng đang hiệu lực chưa có phiếu trong kỳ này:</Body>
        <FormError message={createError} />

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
                  creatingContractId === null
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
          disabled={creatingContractId !== null}
          onPress={() => setCreateModalOpen(false)}
        />
      </DialogModal>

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
  modalDialog: {
    maxHeight: '85%',
    gap: theme.space.small,
  },
  modalTitle: { fontSize: 21, fontWeight: '700', color: color.text },
  modalList: { flexGrow: 0, maxHeight: 360 },
});
