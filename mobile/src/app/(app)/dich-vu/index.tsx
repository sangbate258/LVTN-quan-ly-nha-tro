// SCR-17
import { TrangThaiDichVu } from '@lvtn/shared';
import { useFocusEffect, useRouter } from 'expo-router';
import { useCallback, useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';

import { Button, FormError, FormStatus, Screen, theme } from '@/components/auth-ui';
import { ConfirmDialog } from '@/components/confirm-dialog';
import {
  Card,
  EmptyBox,
  ErrorRetryBox,
  LoadingBox,
  SectionHeader,
  StatusBadge,
} from '@/components/property-ui';
import { UpdatePriceModal } from '@/components/update-price-modal';
import { useAuthAction } from '@/hooks/use-auth-action';
import { errorMessage } from '@/lib/api';
import { useAuth } from '@/lib/auth';
import { useNhaTro } from '@/lib/nha-tro-context';
import {
  CACH_TINH_LABEL,
  DICH_VU_STATUS_META,
  LOAI_DICH_VU_LABEL,
  deleteDichVu,
  formatTenPhongDisplay,
  formatUnitDisplay,
  formatVnd,
  listDichVu,
  moLaiDichVu,
  ngungDichVu,
  type ActiveRoomOptionDto,
  type DichVuDto,
  type DichVuRoomRefDto,
} from '@/lib/property-api';

function formatAppliedRoomsSummary(rooms: DichVuRoomRefDto[]): string {
  if (rooms.length === 0) return 'Chưa áp dụng phòng đang thuê nào';
  const preview = rooms.slice(0, 4).map((r) => formatTenPhongDisplay(r.tenPhong, true));
  const extra = rooms.length > 4 ? ` +${rooms.length - 4}` : '';
  return `Áp dụng: ${rooms.length} phòng (${preview.join(', ')}${extra})`;
}

function formatDeleteMessage(service: DichVuDto): string {
  const rooms = service.danhSachPhongDangApDung ?? [];
  const draftCount = service.soPhieuNhapLienQuan ?? 0;
  const draftHint =
    draftCount > 0
      ? `\n\nLưu ý: đang có ${draftCount} phiếu Nháp chưa phát hành có dòng dịch vụ này; bạn nên rà lại các phiếu Nháp đó sau khi xóa.`
      : '';

  if (rooms.length === 0) {
    return `Xóa vĩnh viễn dịch vụ "${service.tenDichVu}"? Các phiếu báo phí đã lập trước đây vẫn giữ nguyên nội dung và số tiền.${draftHint}`;
  }

  const preview = rooms.slice(0, 6).map((r) => formatTenPhongDisplay(r.tenPhong, true)).join(', ');
  const tail = rooms.length > 6 ? ` và ${rooms.length - 6} phòng khác` : '';
  return `Dịch vụ "${service.tenDichVu}" đang áp dụng cho ${rooms.length} phòng đang thuê (${preview}${tail}).\n\nNếu xóa, hệ thống sẽ tự gỡ dịch vụ này khỏi cả ${rooms.length} hợp đồng trên và không tính vào các phiếu lập sau (phiếu đã lập trước đây giữ nguyên). Nếu chỉ tạm ngưng không thu, hãy chọn Tạm ngừng để giữ cài đặt từng phòng.${draftHint}`;
}

export default function DichVuListScreen() {
  const router = useRouter();
  const { request } = useAuth();
  const {
    selectedHouse,
    selectedHouseId,
    houses = [],
    loading: houseLoading = false,
    error: houseError = '',
    refreshHouses,
  } = useNhaTro();
  const { busy, error: actionError, run, setError: setActionError } = useAuthAction();

  const [dataState, setDataState] = useState<{
    houseId: number | null;
    danhSach: DichVuDto[];
    phongDangThue: ActiveRoomOptionDto[];
  }>({
    houseId: null,
    danhSach: [],
    phongDangThue: [],
  });
  const [settledHouseId, setSettledHouseId] = useState<number | null>(null);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState('');

  const [editingService, setEditingService] = useState<DichVuDto | null>(null);
  const [serviceToStop, setServiceToStop] = useState<DichVuDto | null>(null);
  const [serviceToDelete, setServiceToDelete] = useState<DichVuDto | null>(null);
  const [statusMessage, setStatusMessage] = useState('');

  const fetchServices = useCallback(async () => {
    if (selectedHouseId === null) {
      return {
        houseId: null,
        danhSach: [] as DichVuDto[],
        phongDangThue: [] as ActiveRoomOptionDto[],
      };
    }
    const res = await listDichVu(request, selectedHouseId);
    return {
      houseId: selectedHouseId,
      danhSach: res.danhSach,
      phongDangThue: res.phongDangThue ?? [],
    };
  }, [request, selectedHouseId]);

  useFocusEffect(
    useCallback(() => {
      let active = true;
      setStatusMessage('');
      setLoading(true);
      setLoadError('');
      void fetchServices()
        .then((res) => {
          if (!active) return;
          setDataState(res);
          setSettledHouseId(res.houseId);
          setLoadError('');
        })
        .catch((err) => {
          if (!active) return;
          setSettledHouseId(selectedHouseId);
          setLoadError(errorMessage(err));
        })
        .finally(() => {
          if (active) setLoading(false);
        });
      return () => {
        active = false;
      };
    }, [fetchServices, selectedHouseId]),
  );

  function reloadServices() {
    setLoading(true);
    setLoadError('');
    void fetchServices()
      .then((res) => {
        setDataState(res);
        setSettledHouseId(res.houseId);
      })
      .catch((err) => {
        setSettledHouseId(selectedHouseId);
        setLoadError(errorMessage(err));
      })
      .finally(() => setLoading(false));
  }

  async function reloadServicesPromise(): Promise<boolean> {
    try {
      const res = await fetchServices();
      setDataState(res);
      setSettledHouseId(res.houseId);
      setLoadError('');
      return true;
    } catch (err) {
      setSettledHouseId(selectedHouseId);
      setLoadError(errorMessage(err));
      return false;
    }
  }

  function confirmStopService() {
    if (!serviceToStop) return;
    const target = serviceToStop;
    setServiceToStop(null);
    void run(async () => {
      await ngungDichVu(request, target.maDichVu);
      const refreshed = await reloadServicesPromise();
      setStatusMessage(
        refreshed
          ? `Đã tạm ngừng dịch vụ "${target.tenDichVu}".`
          : `Đã tạm ngừng dịch vụ "${target.tenDichVu}", nhưng không thể tải lại danh sách mới nhất.`,
      );
    });
  }

  function handleReopenService(target: DichVuDto) {
    setActionError('');
    setStatusMessage('');
    void run(async () => {
      await moLaiDichVu(request, target.maDichVu);
      const refreshed = await reloadServicesPromise();
      setStatusMessage(
        refreshed
          ? `Đã mở lại dịch vụ "${target.tenDichVu}".`
          : `Đã mở lại dịch vụ "${target.tenDichVu}", nhưng không thể tải lại danh sách mới nhất.`,
      );
    });
  }

  function confirmDeleteService() {
    if (!serviceToDelete) return;
    const target = serviceToDelete;
    setServiceToDelete(null);
    void run(async () => {
      const res = await deleteDichVu(request, target.maDichVu);
      if (selectedHouseId !== null) await refreshHouses?.(selectedHouseId);
      const refreshed = await reloadServicesPromise();
      const baseMsg =
        res.soHopDongDaGo > 0
          ? `Đã xóa dịch vụ "${target.tenDichVu}" và gỡ khỏi ${res.soHopDongDaGo} hợp đồng đang thuê.`
          : `Đã xóa dịch vụ "${target.tenDichVu}".`;
      setStatusMessage(
        refreshed ? baseMsg : `${baseMsg} (Không thể tải lại danh sách mới nhất.)`,
      );
    });
  }

  if (houseLoading && houses.length === 0 && !selectedHouse) {
    return (
      <Screen title="Dịch vụ & đơn giá" hideTitle>
        <LoadingBox label="Đang tải danh sách nhà trọ…" />
      </Screen>
    );
  }

  if (houseError && !selectedHouse) {
    return (
      <Screen title="Dịch vụ & đơn giá" hideTitle>
        <ErrorRetryBox message={houseError} onRetry={() => void refreshHouses?.()} />
      </Screen>
    );
  }

  if (!selectedHouse) {
    return (
      <Screen title="Dịch vụ & đơn giá" hideTitle>
        <EmptyBox
          icon={{ ios: 'wrench.and.screwdriver', android: 'build' }}
          title="Chưa có nhà trọ"
          description="Hãy tạo nhà trọ trước khi khai báo dịch vụ điện, nước và các khoản phí khác."
          actionTitle="Tạo nhà trọ"
          onAction={() => router.push('/nha-tro/them')}
        />
      </Screen>
    );
  }

  const isPendingHouse = settledHouseId !== selectedHouse.maNhaTro;
  const currentServices = dataState.houseId === selectedHouse.maNhaTro ? dataState.danhSach : [];
  const currentRooms = dataState.houseId === selectedHouse.maNhaTro ? dataState.phongDangThue : [];
  const activeServices = currentServices.filter((s) => s.trangThai === TrangThaiDichVu.DANG_DUNG);
  const stoppedServices = currentServices.filter((s) => s.trangThai === TrangThaiDichVu.NGUNG);

  return (
    <Screen title="Dịch vụ & đơn giá" hideTitle>
      <Button title="Thêm dịch vụ" onPress={() => router.push('/dich-vu/them')} />
      <FormStatus message={statusMessage} />
      <FormError message={actionError} />
      {houseError ? (
        <>
          <FormError message={houseError} />
          <Button
            title="Thử lại tải nhà trọ"
            variant="secondary"
            compact
            onPress={() => void refreshHouses?.()}
          />
        </>
      ) : null}

      {(loading || isPendingHouse) && currentServices.length === 0 ? (
        <LoadingBox label="Đang tải danh sách dịch vụ…" />
      ) : null}
      {loadError && !isPendingHouse && currentServices.length === 0 ? (
        <ErrorRetryBox message={loadError} onRetry={reloadServices} />
      ) : null}
      {loadError && !isPendingHouse && currentServices.length > 0 ? (
        <>
          <FormError message={loadError} />
          <Button title="Thử lại tải dịch vụ" variant="secondary" compact onPress={reloadServices} />
        </>
      ) : null}

      {!loading && !isPendingHouse && !loadError && currentServices.length === 0 ? (
        <EmptyBox
          icon={{ ios: 'wrench.and.screwdriver', android: 'build' }}
          title="Chưa khai báo dịch vụ nào"
          description="Khai báo dịch vụ điện, nước, wifi, rác... để chọn khi lập hợp đồng thuê phòng."
        />
      ) : null}

      {activeServices.length > 0 ? (
        <>
          <SectionHeader title={`Đang sử dụng (${activeServices.length})`} />
          {activeServices.map((service) => (
            <Card key={service.maDichVu}>
              <Text style={styles.name}>{service.tenDichVu}</Text>
              <Text style={styles.meta}>
                {LOAI_DICH_VU_LABEL[service.loaiDichVu]} · {CACH_TINH_LABEL[service.cachTinh]}
              </Text>
              <Text style={styles.price}>
                {formatVnd(service.donGia)} / {formatUnitDisplay(service.donViTinh)}
              </Text>
              <Text style={styles.meta}>
                {formatAppliedRoomsSummary(service.danhSachPhongDangApDung ?? [])}
              </Text>
              <View style={styles.actionsRow}>
                <View style={styles.actionEditWrap}>
                  <Button
                    title="Sửa"
                    variant="soft"
                    compact
                    disabled={busy}
                    onPress={() => {
                      setActionError('');
                      setStatusMessage('');
                      setEditingService(service);
                    }}
                  />
                </View>
                <View style={styles.actionStopWrap}>
                  <Button
                    title="Tạm ngừng"
                    secondary
                    compact
                    disabled={busy}
                    onPress={() => {
                      setActionError('');
                      setStatusMessage('');
                      setServiceToStop(service);
                    }}
                  />
                </View>
                <View style={styles.actionDeleteWrap}>
                  <Button
                    title="Xóa"
                    variant="danger"
                    compact
                    disabled={busy}
                    onPress={() => {
                      setActionError('');
                      setStatusMessage('');
                      setServiceToDelete(service);
                    }}
                  />
                </View>
              </View>
            </Card>
          ))}
        </>
      ) : null}

      {stoppedServices.length > 0 ? (
        <>
          <SectionHeader
            title={`Ngừng sử dụng (${stoppedServices.length})`}
            subtitle="Không tính vào phiếu báo phí mới."
          />
          {stoppedServices.map((service) => (
            <Card key={service.maDichVu}>
              <View style={styles.rowHeader}>
                <Text style={styles.name}>{service.tenDichVu}</Text>
                <StatusBadge meta={DICH_VU_STATUS_META[service.trangThai]} />
              </View>
              <Text style={styles.meta}>
                {LOAI_DICH_VU_LABEL[service.loaiDichVu]} · {CACH_TINH_LABEL[service.cachTinh]}
              </Text>
              <Text style={styles.meta}>
                Đơn giá lưu: {formatVnd(service.donGia)} / {formatUnitDisplay(service.donViTinh)}
              </Text>
              <View style={styles.actionsRow}>
                <View style={styles.actionHalfWrap}>
                  <Button
                    title="Dùng lại"
                    variant="soft"
                    compact
                    disabled={busy}
                    onPress={() => handleReopenService(service)}
                  />
                </View>
                <View style={styles.actionHalfWrap}>
                  <Button
                    title="Xóa"
                    variant="danger"
                    compact
                    disabled={busy}
                    onPress={() => {
                      setActionError('');
                      setStatusMessage('');
                      setServiceToDelete(service);
                    }}
                  />
                </View>
              </View>
            </Card>
          ))}
        </>
      ) : null}

      <UpdatePriceModal
        service={editingService}
        activeRooms={currentRooms}
        existingServices={currentServices}
        onCancel={() => setEditingService(null)}
        onSaved={async (updated) => {
          setEditingService(null);
          const missing = updated.phongThieuChiSoBanDau ?? [];
          const refreshed = await reloadServicesPromise();
          const baseMsg =
            missing.length > 0
              ? `Đã cập nhật dịch vụ "${updated.tenDichVu}". Lưu ý: ${missing.join(', ')} chưa có chỉ số ban đầu, hãy bổ sung trong Cập nhật hợp đồng.`
              : `Đã cập nhật dịch vụ "${updated.tenDichVu}".`;
          setStatusMessage(
            refreshed ? baseMsg : `${baseMsg} (Không thể tải lại danh sách mới nhất.)`,
          );
        }}
      />

      <ConfirmDialog
        visible={serviceToDelete !== null}
        destructive
        message={serviceToDelete ? formatDeleteMessage(serviceToDelete) : ''}
        confirmTitle={busy ? 'Đang xóa…' : 'Xóa dịch vụ'}
        busy={busy}
        onCancel={() => setServiceToDelete(null)}
        onConfirm={confirmDeleteService}
      />

      <ConfirmDialog
        visible={serviceToStop !== null}
        message={
          serviceToStop
            ? `${
                serviceToStop.soHopDongDangApDung > 0
                  ? `Hiện có ${serviceToStop.soHopDongDangApDung} hợp đồng đang áp dụng dịch vụ "${serviceToStop.tenDichVu}". `
                  : ''
              }Tạm ngừng dịch vụ này? Danh sách phòng và số suất cũ vẫn được giữ nguyên để bật Dùng lại sau này.`
            : ''
        }
        confirmTitle={busy ? 'Đang xử lý…' : 'Tạm ngừng'}
        busy={busy}
        onCancel={() => setServiceToStop(null)}
        onConfirm={confirmStopService}
      />
    </Screen>
  );
}

const styles = StyleSheet.create({
  rowHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    gap: theme.space.small,
  },
  name: {
    flex: 1,
    fontSize: 18,
    fontWeight: '700',
    color: theme.color.text,
  },
  meta: {
    fontSize: 14,
    color: theme.color.muted,
  },
  price: {
    fontSize: 18,
    fontWeight: '700',
    color: theme.color.primary,
  },
  actionsRow: {
    flexDirection: 'row',
    gap: theme.space.small,
    marginTop: 4,
  },
  actionEditWrap: {
    flex: 1,
  },
  actionStopWrap: {
    flex: 1.4,
  },
  actionDeleteWrap: {
    flex: 1,
  },
  actionHalfWrap: {
    flex: 1,
  },
});
