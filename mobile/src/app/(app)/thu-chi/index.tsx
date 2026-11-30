// SCR-48
import { LoaiKhoanThuChi } from '@lvtn/shared';
import { useFocusEffect } from 'expo-router';
import { useCallback, useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';

import { Button, FormError, Screen, TextField, theme } from '@/components/auth-ui';
import { AddThuChiModal } from '@/components/add-thu-chi-modal';
import { ConfirmDialog } from '@/components/confirm-dialog';
import {
  Card,
  Chip,
  DangerButton,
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
  const { request } = useAuth();
  const { selectedHouse, selectedHouseId } = useNhaTro();

  const [loaiFilter, setLoaiFilter] = useState<TypeFilter>('ALL');
  const [tuNgayInput, setTuNgayInput] = useState('');
  const [denNgayInput, setDenNgayInput] = useState('');
  const [appliedRange, setAppliedRange] = useState<{ tuNgay?: string; denNgay?: string }>({});

  const [items, setItems] = useState<KhoanThuChiDto[]>([]);
  const [tongThuKhac, setTongThuKhac] = useState(0);
  const [tongChiKhac, setTongChiKhac] = useState(0);
  const [chenhLech, setChenhLech] = useState(0);

  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState('');
  const [actionError, setActionError] = useState('');
  const [busy, setBusy] = useState(false);

  const [modalVisible, setModalVisible] = useState(false);
  const [editingItem, setEditingItem] = useState<KhoanThuChiDto | null>(null);
  const [itemToDelete, setItemToDelete] = useState<KhoanThuChiDto | null>(null);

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

  const reload = useCallback(() => {
    setLoadError('');
    void fetchItems()
      .then((res) => {
        setItems(res.danhSach);
        setTongThuKhac(res.tongThuKhac);
        setTongChiKhac(res.tongChiKhac);
        setChenhLech(res.chenhLech);
      })
      .catch((err) => setLoadError(errorMessage(err)))
      .finally(() => setLoading(false));
  }, [fetchItems]);

  useFocusEffect(
    useCallback(() => {
      let active = true;
      void fetchItems()
        .then((res) => {
          if (!active) return;
          setItems(res.danhSach);
          setTongThuKhac(res.tongThuKhac);
          setTongChiKhac(res.tongChiKhac);
          setChenhLech(res.chenhLech);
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
    }, [fetchItems]),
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
    setItemToDelete(null);
    setActionError('');
    setBusy(true);
    try {
      await deleteThuChi(request, targetId);
      reload();
    } catch (err) {
      setActionError(errorMessage(err));
    } finally {
      setBusy(false);
    }
  }

  return (
    <Screen title="Thu chi khác">
      {selectedHouse ? (
        <Button
          title={`+ Thêm khoản thu / chi (${selectedHouse.tenNhaTro})`}
          onPress={() => {
            setEditingItem(null);
            setModalVisible(true);
          }}
        />
      ) : null}

      {selectedHouse === null && !loading ? (
        <EmptyBox title="Chưa có nhà trọ" description="Vui lòng tạo nhà trọ trước." />
      ) : null}

      {selectedHouse !== null ? (
        <>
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
                <TextField
                  label="Từ ngày"
                  value={tuNgayInput}
                  onChangeText={setTuNgayInput}
                  placeholder="DD/MM/YYYY"
                />
              </View>
              <View style={styles.dateCol}>
                <TextField
                  label="Đến ngày"
                  value={denNgayInput}
                  onChangeText={setDenNgayInput}
                  placeholder="DD/MM/YYYY"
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

          {loading ? <LoadingBox /> : null}
          {!loading && loadError ? <ErrorRetryBox message={loadError} onRetry={reload} /> : null}

          {!loading && !loadError ? (
            <>
              <Card>
                <SectionHeader title="Tổng hợp thu chi khác" subtitle={selectedHouse.tenNhaTro} />
                <KeyValueRow label="Tổng thu khác" value={formatVnd(tongThuKhac)} />
                <KeyValueRow label="Tổng chi khác" value={formatVnd(tongChiKhac)} />
                <KeyValueRow label="Chênh lệch" value={formatVnd(chenhLech)} />
              </Card>

              {items.length === 0 ? (
                <EmptyBox
                  title="Chưa có khoản thu chi nào"
                  description="Ghi nhận các khoản thu chi ngoài phiếu báo phí và chi phí sửa chữa tại đây."
                />
              ) : (
                items.map((item) => (
                  <Card key={item.maKhoanThuChi}>
                    <View style={styles.itemHeader}>
                      <Text style={styles.itemTitle}>{item.noiDung}</Text>
                      <StatusBadge
                        meta={
                          item.loai === LoaiKhoanThuChi.THU
                            ? { label: LOAI_THU_CHI_LABEL[item.loai], bg: '#ECFDF5', border: '#047857', text: '#065F46' }
                            : { label: LOAI_THU_CHI_LABEL[item.loai], bg: '#FEF2F2', border: '#B91C1C', text: '#991B1B' }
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
                        <DangerButton
                          title="Xóa"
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
              reload();
            }}
          />

          <ConfirmDialog
            visible={itemToDelete !== null}
            message={
              itemToDelete
                ? `Xác nhận xóa "${itemToDelete.noiDung}" (${formatVnd(itemToDelete.soTien)})?`
                : ''
            }
            confirmTitle="Xóa khoản này"
            onCancel={() => setItemToDelete(null)}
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
  dateRow: { flexDirection: 'row', gap: space.small },
  dateCol: { flex: 1 },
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
