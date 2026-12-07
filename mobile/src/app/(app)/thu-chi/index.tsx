// SCR-48
import { LoaiKhoanThuChi, VaiTro } from '@lvtn/shared';
import { useFocusEffect, useRouter } from 'expo-router';
import { useCallback, useRef, useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';

import { AccessUnavailableView } from '@/components/access-unavailable-view';
import { Button, FormError, Screen, theme } from '@/components/auth-ui';
import { DateInput } from '@/components/date-input';
import { AddThuChiModal } from '@/components/add-thu-chi-modal';
import { ConfirmDialog } from '@/components/confirm-dialog';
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
import { formatDateVi, parseDateViToIso } from '@/lib/contract-api';
import { useNhaTro } from '@/lib/nha-tro-context';
import {
  LOAI_THU_CHI_LABEL,
  deleteThuChi,
  listThuChiByNhaTro,
  type KhoanThuChiDto,
} from '@/lib/operations-api';
import { formatVnd } from '@/lib/property-api';

type TypeFilter = 'ALL' | LoaiKhoanThuChi;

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
  const [tuNgayInput, setTuNgayInput] = useState('');
  const [denNgayInput, setDenNgayInput] = useState('');
  const [appliedRange, setAppliedRange] = useState<{ tuNgay?: string; denNgay?: string }>({});

  const [items, setItems] = useState<KhoanThuChiDto[]>([]);
  const [tongThuKhac, setTongThuKhac] = useState(0);
  const [tongChiKhac, setTongChiKhac] = useState(0);
  const [chenhLech, setChenhLech] = useState(0);

  const [loading, setLoading] = useState(false);
  const [loadError, setLoadError] = useState('');
  const [settledKey, setSettledKey] = useState('');
  const [actionError, setActionError] = useState('');
  const [busy, setBusy] = useState(false);

  const [modalVisible, setModalVisible] = useState(false);
  const [editingItem, setEditingItem] = useState<KhoanThuChiDto | null>(null);
  const [itemToDelete, setItemToDelete] = useState<KhoanThuChiDto | null>(null);
  const reqIdRef = useRef(0);

  const scopeKey = `${selectedHouseId ?? 'none'}:${loaiFilter}:${appliedRange.tuNgay ?? ''}:${appliedRange.denNgay ?? ''}`;
  const isStale = selectedHouseId !== null && settledKey !== scopeKey;
  const effectiveLoading = houseLoading
    ? true
    : selectedHouseId === null
      ? false
      : loading || isStale;
  const visibleError = isStale ? '' : loadError;
  const visibleItems = isStale ? [] : items;
  const visibleTongThu = isStale ? 0 : tongThuKhac;
  const visibleTongChi = isStale ? 0 : tongChiKhac;
  const visibleChenhLech = isStale ? 0 : chenhLech;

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
      ...(appliedRange.tuNgay ? { tuNgay: appliedRange.tuNgay } : {}),
      ...(appliedRange.denNgay ? { denNgay: appliedRange.denNgay } : {}),
    });
  }, [appliedRange, loaiFilter, request, selectedHouseId]);

  const reload = useCallback(async () => {
    if (houseLoading || selectedHouseId === null) return;
    const reqId = ++reqIdRef.current;
    const targetKey = scopeKey;
    setLoadError('');
    setLoading(true);
    try {
      const res = await fetchItems();
      if (reqId !== reqIdRef.current) return;
      setItems(res.danhSach);
      setTongThuKhac(res.tongThuKhac);
      setTongChiKhac(res.tongChiKhac);
      setChenhLech(res.chenhLech);
      setSettledKey(targetKey);
    } catch (err) {
      if (reqId !== reqIdRef.current) return;
      setLoadError(errorMessage(err));
      setSettledKey(targetKey);
    } finally {
      if (reqId === reqIdRef.current) setLoading(false);
    }
  }, [fetchItems, houseLoading, scopeKey, selectedHouseId]);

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
          setTongThuKhac(res.tongThuKhac);
          setTongChiKhac(res.tongChiKhac);
          setChenhLech(res.chenhLech);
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

  function handleApplyDateFilter() {
    setActionError('');
    let tuNgay: string | undefined;
    let denNgay: string | undefined;

    if (tuNgayInput.trim()) {
      const parsed = parseDateViToIso(tuNgayInput);
      if (!parsed) {
        setActionError('Từ ngày không hợp lệ (định dạng DD/MM/YYYY).');
        return;
      }
      tuNgay = parsed;
    }
    if (denNgayInput.trim()) {
      const parsed = parseDateViToIso(denNgayInput);
      if (!parsed) {
        setActionError('Đến ngày không hợp lệ (định dạng DD/MM/YYYY).');
        return;
      }
      denNgay = parsed;
    }
    if (tuNgay && denNgay && tuNgay > denNgay) {
      setActionError('Từ ngày không được sau đến ngày.');
      return;
    }

    setAppliedRange({ tuNgay, denNgay });
  }

  async function handleConfirmDelete() {
    if (!itemToDelete || busy) return;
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
      setBusy(false);
    }
  }

  return (
    <Screen title="Thu chi khác" hideTitle>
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
          description="Vui lòng tạo nhà trọ trước."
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
            <SectionHeader title="Bộ lọc" />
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

            <View style={styles.dateRow}>
              <View style={styles.dateCol}>
                <DateInput
                  label="Từ ngày"
                  value={tuNgayInput}
                  onChangeText={setTuNgayInput}
                  clearable
                  maxDate={parseDateViToIso(denNgayInput) ?? undefined}
                />
              </View>
              <View style={styles.dateCol}>
                <DateInput
                  label="Đến ngày"
                  value={denNgayInput}
                  onChangeText={setDenNgayInput}
                  clearable
                  minDate={parseDateViToIso(tuNgayInput) ?? undefined}
                />
              </View>
            </View>

            <View style={styles.chipRow}>
              <Button title="Lọc theo ngày" secondary onPress={handleApplyDateFilter} />
              {(appliedRange.tuNgay || appliedRange.denNgay) ? (
                <Button
                  title="Xóa lọc ngày"
                  secondary
                  onPress={() => {
                    setTuNgayInput('');
                    setDenNgayInput('');
                    setAppliedRange({});
                  }}
                />
              ) : null}
            </View>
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
                <KeyValueRow label="Chênh lệch" value={formatVnd(visibleChenhLech)} />
              </Card>

              {visibleItems.length === 0 ? (
                <EmptyBox
                  icon={{ ios: 'creditcard', android: 'payments' }}
                  title="Chưa có khoản thu chi nào"
                  description="Ghi nhận các khoản thu chi ngoài phiếu báo phí và chi phí sửa chữa tại đây."
                />
              ) : (
                visibleItems.map((item) => (
                  <Card key={item.maKhoanThuChi}>
                    <View style={styles.itemHeader}>
                      <Text style={styles.itemTitle}>{item.noiDung}</Text>
                      <StatusBadge
                        meta={
                          item.loai === LoaiKhoanThuChi.THU
                            ? {
                                label: LOAI_THU_CHI_LABEL[item.loai],
                                bg: color.successSoft,
                                border: color.successBorder,
                                text: color.success,
                              }
                            : {
                                label: LOAI_THU_CHI_LABEL[item.loai],
                                bg: color.errorSoft,
                                border: color.errorBorder,
                                text: color.error,
                              }
                        }
                      />
                    </View>

                    <KeyValueRow label="Số tiền" value={formatVnd(item.soTien)} />
                    <KeyValueRow label="Ngày phát sinh" value={formatDateVi(item.ngayPhatSinh)} />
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

const { color, space } = theme;
const styles = StyleSheet.create({
  chipRow: { flexDirection: 'row', flexWrap: 'wrap', gap: space.small },
  dateRow: { flexDirection: 'row', flexWrap: 'wrap', gap: space.small },
  dateCol: { flexBasis: 224, flexGrow: 1 },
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
