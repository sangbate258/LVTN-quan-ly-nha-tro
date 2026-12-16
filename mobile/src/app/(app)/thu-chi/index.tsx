// SCR-48
import { LoaiKhoanThuChi, VaiTro } from '@lvtn/shared';
import { useFocusEffect, useRouter } from 'expo-router';
import { SymbolView } from 'expo-symbols';
import { useCallback, useRef, useState } from 'react';
import { Platform, Pressable, StyleSheet, Text, TextInput, View, type TextStyle } from 'react-native';

import { AccessUnavailableView } from '@/components/access-unavailable-view';
import { AddThuChiModal } from '@/components/add-thu-chi-modal';
import { Button, FormError, Screen, theme } from '@/components/auth-ui';
import { ConfirmDialog } from '@/components/confirm-dialog';
import {
  PeriodFilterBar,
  createDefaultPeriodState,
  resolvePeriodBounds,
  type PeriodState,
} from '@/components/period-filter-bar';
import {
  Card,
  Chip,
  EmptyBox,
  ErrorRetryBox,
  KeyValueRow,
  LoadingBox,
  SectionHeader,
  StatusBadge,
} from '@/components/property-ui';
import { errorMessage } from '@/lib/api';
import { useAuth } from '@/lib/auth';
import { formatDateVi, todayIsoLocal } from '@/lib/contract-api';
import { useNhaTro } from '@/lib/nha-tro-context';
import {
  LOAI_THU_CHI_LABEL,
  deleteThuChi,
  groupCashItemsByDay,
  listThuChiByNhaTro,
  type KhoanThuChiDto,
} from '@/lib/operations-api';
import { formatVnd } from '@/lib/property-api';
import { STATUS_TONES } from '@/lib/theme';

type TypeFilter = 'ALL' | LoaiKhoanThuChi;

const webNoOutline: TextStyle | undefined =
  Platform.OS === 'web'
    ? ({ outlineStyle: 'none', outlineWidth: 0 } as unknown as TextStyle)
    : undefined;

function normalizeViSearch(raw: string): string {
  return raw
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[đĐ]/g, 'd')
    .toLowerCase()
    .trim();
}

export default function ThuChiListScreen() {
  const { session } = useAuth();
  if (session && session.vaiTro !== VaiTro.CHU_TRO) {
    return (
      <Screen title="Thu chi khác" hideTitle>
        <AccessUnavailableView message="Mục Thu chi khác chỉ dành cho tài khoản Chủ trọ." />
      </Screen>
    );
  }
  return <LandlordThuChiList />;
}

function LandlordThuChiList() {
  const router = useRouter();
  const { request } = useAuth();
  const {
    selectedHouse,
    selectedHouseId,
    loading: houseLoading = false,
    error: houseError = '',
    refreshHouses,
  } = useNhaTro();

  const [loaiFilter, setLoaiFilter] = useState<TypeFilter>('ALL');
  const [period, setPeriod] = useState<PeriodState>(() => createDefaultPeriodState());
  const [searchText, setSearchText] = useState('');

  const [items, setItems] = useState<KhoanThuChiDto[]>([]);
  const [loading, setLoading] = useState(false);
  const [refreshing, setRefreshing] = useState(false);
  const [loadError, setLoadError] = useState('');
  const [settledKey, setSettledKey] = useState('');
  const [actionError, setActionError] = useState('');
  const [busy, setBusy] = useState(false);

  const [modalVisible, setModalVisible] = useState(false);
  const [editingItem, setEditingItem] = useState<KhoanThuChiDto | null>(null);
  const [itemToDelete, setItemToDelete] = useState<KhoanThuChiDto | null>(null);
  const reqIdRef = useRef(0);
  const deletingRef = useRef(false);

  const bounds = resolvePeriodBounds(period);
  const scopeKey = `${selectedHouseId ?? 'none'}:${loaiFilter}:${bounds.tuNgay ?? ''}:${bounds.denNgay ?? ''}`;
  const isStale = selectedHouseId !== null && settledKey !== scopeKey;
  const effectiveLoading = houseLoading
    ? true
    : selectedHouseId === null
      ? false
      : (loading || isStale) && !refreshing;
  const visibleError = isStale ? '' : loadError;
  const rawItems = isStale ? [] : items;

  const queryNorm = normalizeViSearch(searchText);
  const visibleItems = queryNorm
    ? rawItems.filter((item) => {
        const hay = normalizeViSearch(`${item.noiDung} ${item.ghiChu ?? ''}`);
        return hay.includes(queryNorm);
      })
    : rawItems;

  let visibleTongThu = 0;
  let visibleTongChi = 0;
  for (const item of visibleItems) {
    if (item.loai === LoaiKhoanThuChi.THU) visibleTongThu += item.soTien;
    else visibleTongChi += item.soTien;
  }
  const visibleChenhLech = visibleTongThu - visibleTongChi;
  const dayGroups = groupCashItemsByDay(visibleItems, (item) => item.ngayPhatSinh);
  const todayIso = todayIsoLocal();

  const fetchItems = useCallback(async () => {
    if (selectedHouseId === null) {
      return {
        danhSach: [] as KhoanThuChiDto[],
        tongThuKhac: 0,
        tongChiKhac: 0,
        chenhLech: 0,
      };
    }
    return listThuChiByNhaTro(request, selectedHouseId, {
      ...(loaiFilter !== 'ALL' ? { loai: loaiFilter } : {}),
      ...(bounds.tuNgay ? { tuNgay: bounds.tuNgay } : {}),
      ...(bounds.denNgay ? { denNgay: bounds.denNgay } : {}),
    });
  }, [bounds.denNgay, bounds.tuNgay, loaiFilter, request, selectedHouseId]);

  const reload = useCallback(
    async (opts?: { showRefreshing?: boolean }) => {
      if (houseLoading || selectedHouseId === null) return;
      const reqId = ++reqIdRef.current;
      const targetKey = scopeKey;
      setLoadError('');
      if (opts?.showRefreshing) setRefreshing(true);
      else setLoading(true);
      try {
        const res = await fetchItems();
        if (reqId !== reqIdRef.current) return;
        setItems(res.danhSach);
        setSettledKey(targetKey);
      } catch (err) {
        if (reqId !== reqIdRef.current) return;
        setLoadError(errorMessage(err));
        setSettledKey(targetKey);
      } finally {
        if (reqId === reqIdRef.current) {
          setLoading(false);
          setRefreshing(false);
        }
      }
    },
    [fetchItems, houseLoading, scopeKey, selectedHouseId],
  );

  useFocusEffect(
    useCallback(() => {
      if (houseLoading || selectedHouseId === null) return;
      let active = true;
      const reqId = ++reqIdRef.current;
      const targetKey = scopeKey;
      void fetchItems()
        .then((res) => {
          if (!active || reqId !== reqIdRef.current) return;
          setItems(res.danhSach);
          setLoadError('');
          setSettledKey(targetKey);
        })
        .catch((err) => {
          if (!active || reqId !== reqIdRef.current) return;
          setLoadError(errorMessage(err));
          setSettledKey(targetKey);
        })
        .finally(() => {
          if (active && reqId === reqIdRef.current) setLoading(false);
        });
      return () => {
        active = false;
      };
    }, [fetchItems, houseLoading, scopeKey, selectedHouseId]),
  );

  async function handleConfirmDelete() {
    if (!itemToDelete || deletingRef.current || busy) return;
    deletingRef.current = true;
    const targetId = itemToDelete.maKhoanThuChi;
    setActionError('');
    setBusy(true);
    try {
      await deleteThuChi(request, targetId);
      setItemToDelete(null);
      await reload();
    } catch (err) {
      setItemToDelete(null);
      setActionError(errorMessage(err));
    } finally {
      deletingRef.current = false;
      setBusy(false);
    }
  }

  return (
    <Screen
      title="Thu chi khác"
      hideTitle
      refreshing={refreshing}
      onRefresh={selectedHouse !== null ? () => void reload({ showRefreshing: true }) : undefined}
    >
      {selectedHouse ? (
        <Button
          title="+ Thêm khoản thu / chi"
          onPress={() => {
            setEditingItem(null);
            setModalVisible(true);
          }}
        />
      ) : null}

      {selectedHouse === null && !houseLoading && houseError ? (
        <ErrorRetryBox message={houseError} onRetry={() => void refreshHouses?.()} />
      ) : null}

      {selectedHouse === null && !houseLoading && !houseError ? (
        <EmptyBox
          title="Chưa có nhà trọ"
          actionTitle="Tạo nhà trọ"
          onAction={() => router.push('/nha-tro/them')}
        />
      ) : null}

      {selectedHouse === null && houseLoading ? (
        <LoadingBox label="Đang tải danh sách nhà trọ…" />
      ) : null}

      {selectedHouse !== null ? (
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

          <Card>
            <SectionHeader title="Tìm kiếm & bộ lọc" />
            <View style={styles.searchWrap}>
              <SymbolView
                name={{ ios: 'magnifyingglass', android: 'search', web: 'search' }}
                size={16}
                tintColor={color.subtle}
              />
              <TextInput
                accessibilityLabel="Tìm kiếm khoản thu chi"
                placeholder="Tìm theo nội dung hoặc ghi chú…"
                placeholderTextColor={color.subtle}
                value={searchText}
                onChangeText={setSearchText}
                style={[styles.searchInput, webNoOutline]}
              />
              {searchText ? (
                <Pressable
                  accessibilityRole="button"
                  accessibilityLabel="Xóa từ khóa"
                  hitSlop={8}
                  onPress={() => setSearchText('')}
                  style={styles.clearBtn}
                >
                  <Text style={styles.clearBtnText}>×</Text>
                </Pressable>
              ) : null}
            </View>

            <View style={styles.chipRow}>
              <Chip
                label="Tất cả"
                selected={loaiFilter === 'ALL'}
                onPress={() => setLoaiFilter('ALL')}
              />
              <Chip
                label="Khoản thu"
                selected={loaiFilter === LoaiKhoanThuChi.THU}
                onPress={() => setLoaiFilter(LoaiKhoanThuChi.THU)}
              />
              <Chip
                label="Khoản chi"
                selected={loaiFilter === LoaiKhoanThuChi.CHI}
                onPress={() => setLoaiFilter(LoaiKhoanThuChi.CHI)}
              />
            </View>

            <PeriodFilterBar value={period} onChange={setPeriod} />
          </Card>

          <FormError message={actionError} />

          {effectiveLoading ? <LoadingBox /> : null}
          {!effectiveLoading && visibleError ? (
            <ErrorRetryBox message={visibleError} onRetry={() => void reload()} />
          ) : null}

          {!effectiveLoading && !visibleError ? (
            <>
              <Card>
                <SectionHeader title="Tổng hợp thu chi khác" />
                <KeyValueRow label="Tổng thu khác" value={formatVnd(visibleTongThu)} />
                <KeyValueRow label="Tổng chi khác" value={formatVnd(visibleTongChi)} />
                <KeyValueRow label="Chênh lệch" value={formatVnd(visibleChenhLech)} highlight />
              </Card>

              {dayGroups.length === 0 ? (
                <EmptyBox
                  icon={{ ios: 'creditcard', android: 'payments' }}
                  title={queryNorm ? 'Không tìm thấy khoản thu chi khớp từ khóa' : 'Chưa có khoản thu chi nào'}
                  description={
                    queryNorm
                      ? 'Thử nhập từ khóa khác hoặc bấm xóa tìm kiếm.'
                      : 'Ghi nhận các khoản thu chi ngoài phiếu báo phí và chi phí sửa chữa tại đây.'
                  }
                />
              ) : (
                dayGroups.map((group) => (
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
                      <Card key={item.maKhoanThuChi}>
                        <View style={styles.itemHeader}>
                          <Text style={styles.itemTitle}>{item.noiDung}</Text>
                          <StatusBadge
                            meta={
                              item.loai === LoaiKhoanThuChi.THU
                                ? { label: LOAI_THU_CHI_LABEL[item.loai], ...STATUS_TONES.success }
                                : { label: LOAI_THU_CHI_LABEL[item.loai], ...STATUS_TONES.error }
                            }
                          />
                        </View>

                        <KeyValueRow label="Số tiền" value={formatVnd(item.soTien)} />
                        {item.ghiChu ? <KeyValueRow label="Ghi chú" value={item.ghiChu} /> : null}

                        <View style={styles.actionRow}>
                          <View style={styles.actionBtnWrap}>
                            <Button
                              title="Sửa"
                              secondary
                              disabled={busy}
                              onPress={() => {
                                setEditingItem(item);
                                setModalVisible(true);
                              }}
                            />
                          </View>
                          <View style={styles.actionBtnWrap}>
                            <Button
                              title="Xóa"
                              variant="danger"
                              disabled={busy}
                              onPress={() => setItemToDelete(item)}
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

          <AddThuChiModal
            visible={modalVisible}
            maNhaTro={selectedHouse.maNhaTro}
            editingItem={editingItem}
            onClose={() => {
              setModalVisible(false);
              setEditingItem(null);
            }}
            onSaved={() => {
              setModalVisible(false);
              setEditingItem(null);
              void reload();
            }}
          />

          <ConfirmDialog
            visible={itemToDelete !== null}
            message={
              itemToDelete
                ? `Xác nhận xóa "${itemToDelete.noiDung}" (${formatVnd(itemToDelete.soTien)})?`
                : ''
            }
            confirmTitle={busy ? 'Đang xóa…' : 'Xóa khoản này'}
            busy={busy}
            onCancel={() => {
              if (!busy) setItemToDelete(null);
            }}
            onConfirm={() => void handleConfirmDelete()}
          />
        </>
      ) : null}
    </Screen>
  );
}

const { color, radius, space } = theme;
const styles = StyleSheet.create({
  searchWrap: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    minHeight: 46,
    borderRadius: radius.md,
    borderWidth: 1,
    borderColor: color.inputBorder,
    backgroundColor: color.surfaceMuted,
    paddingHorizontal: 12,
  },
  searchInput: {
    flex: 1,
    fontSize: 15,
    color: color.text,
    paddingVertical: 10,
  },
  clearBtn: {
    width: 32,
    height: 32,
    borderRadius: 16,
    justifyContent: 'center',
    alignItems: 'center',
  },
  clearBtnText: {
    fontSize: 20,
    fontWeight: '600',
    color: color.subtle,
    lineHeight: 22,
  },
  chipRow: { flexDirection: 'row', flexWrap: 'wrap', gap: space.small },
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
  itemHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
    gap: space.small,
  },
  itemTitle: { flex: 1, fontSize: 16, fontWeight: '700', color: color.text },
  actionRow: { flexDirection: 'row', gap: space.small, paddingTop: 4 },
  actionBtnWrap: { flex: 1 },
});
