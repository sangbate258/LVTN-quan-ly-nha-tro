// SCR-17
import { TrangThaiDichVu } from '@lvtn/shared';
import { useFocusEffect, useRouter } from 'expo-router';
import { useCallback, useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';

import { Body, Button, FormError, FormStatus, Screen, theme } from '@/components/auth-ui';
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
  formatVnd,
  listDichVu,
  ngungDichVu,
  type DichVuDto,
} from '@/lib/property-api';

export default function DichVuListScreen() {
  const router = useRouter();
  const { request } = useAuth();
  const { selectedHouse, selectedHouseId } = useNhaTro();
  const { busy, error: actionError, run, setError: setActionError } = useAuthAction();

  const [services, setServices] = useState<DichVuDto[]>([]);
  const [loadedHouseId, setLoadedHouseId] = useState<number | null>(null);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState('');

  const [editingPriceService, setEditingPriceService] = useState<DichVuDto | null>(null);
  const [serviceToStop, setServiceToStop] = useState<DichVuDto | null>(null);
  const [statusMessage, setStatusMessage] = useState('');

  const fetchServices = useCallback(async () => {
    if (selectedHouseId === null) {
      return { houseId: null, danhSach: [] as DichVuDto[] };
    }
    const res = await listDichVu(request, selectedHouseId);
    return { houseId: selectedHouseId, danhSach: res.danhSach };
  }, [request, selectedHouseId]);

  useFocusEffect(
    useCallback(() => {
      let active = true;
      void fetchServices()
        .then((res) => {
          if (!active) return;
          setServices(res.danhSach);
          setLoadedHouseId(res.houseId);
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
    }, [fetchServices]),
  );

  function reloadServices() {
    setLoading(true);
    setLoadError('');
    void fetchServices()
      .then((res) => {
        setServices(res.danhSach);
        setLoadedHouseId(res.houseId);
      })
      .catch((err) => setLoadError(errorMessage(err)))
      .finally(() => setLoading(false));
  }

  function confirmStopService() {
    if (!serviceToStop) return;
    const target = serviceToStop;
    setServiceToStop(null);
    void run(async () => {
      await ngungDichVu(request, target.maDichVu);
      setStatusMessage(`Đã ngừng sử dụng dịch vụ "${target.tenDichVu}".`);
      await reloadServicesPromise();
    });
  }

  async function reloadServicesPromise() {
    const res = await fetchServices();
    setServices(res.danhSach);
    setLoadedHouseId(res.houseId);
  }

  if (!selectedHouse) {
    return (
      <Screen title="Dịch vụ & đơn giá">
        <EmptyBox
          title="Chưa có nhà trọ"
          description="Hãy tạo nhà trọ trước khi khai báo dịch vụ điện, nước và các khoản phí khác."
          actionTitle="Tạo nhà trọ"
          onAction={() => router.push('/nha-tro/them')}
        />
      </Screen>
    );
  }

  const currentServices = loadedHouseId === selectedHouse.maNhaTro ? services : [];
  const activeServices = currentServices.filter((s) => s.trangThai === TrangThaiDichVu.DANG_DUNG);
  const stoppedServices = currentServices.filter((s) => s.trangThai === TrangThaiDichVu.NGUNG);

  return (
    <Screen title="Dịch vụ & đơn giá">
      <Body>Nhà trọ đang làm việc: {selectedHouse.tenNhaTro}</Body>
      <Button title="Thêm dịch vụ" onPress={() => router.push('/dich-vu/them')} />
      <FormStatus message={statusMessage} />
      <FormError message={actionError} />

      {loading && currentServices.length === 0 ? (
        <LoadingBox label="Đang tải danh sách dịch vụ…" />
      ) : null}
      {loadError && currentServices.length === 0 ? (
        <ErrorRetryBox message={loadError} onRetry={reloadServices} />
      ) : null}

      {!loading && !loadError && currentServices.length === 0 ? (
        <EmptyBox
          title="Chưa khai báo dịch vụ nào"
          description="Khai báo dịch vụ điện, nước, wifi, rác... để chọn khi lập hợp đồng thuê phòng."
        />
      ) : null}

      {activeServices.length > 0 ? (
        <>
          <SectionHeader title={`Đang sử dụng (${activeServices.length})`} />
          {activeServices.map((service) => (
            <Card key={service.maDichVu}>
              <View style={styles.rowHeader}>
                <Text style={styles.name}>{service.tenDichVu}</Text>
                <StatusBadge meta={DICH_VU_STATUS_META[service.trangThai]} />
              </View>
              <Text style={styles.meta}>
                {LOAI_DICH_VU_LABEL[service.loaiDichVu]} · {CACH_TINH_LABEL[service.cachTinh]}
              </Text>
              <Text style={styles.price}>
                {formatVnd(service.donGia)} / {service.donViTinh}
              </Text>
              <View style={styles.actions}>
                <Button
                  title="Cập nhật đơn giá"
                  secondary
                  disabled={busy}
                  onPress={() => {
                    setActionError('');
                    setStatusMessage('');
                    setEditingPriceService(service);
                  }}
                />
                <Button
                  title="Ngừng sử dụng"
                  secondary
                  disabled={busy}
                  onPress={() => {
                    setActionError('');
                    setStatusMessage('');
                    setServiceToStop(service);
                  }}
                />
              </View>
            </Card>
          ))}
        </>
      ) : null}

      {stoppedServices.length > 0 ? (
        <>
          <SectionHeader
            title={`Ngừng sử dụng (${stoppedServices.length})`}
            subtitle="Giữ lại để tra cứu các phiếu báo phí cũ, không chọn cho hợp đồng mới."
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
                Đơn giá lưu: {formatVnd(service.donGia)} / {service.donViTinh}
              </Text>
            </Card>
          ))}
        </>
      ) : null}

      <UpdatePriceModal
        service={editingPriceService}
        onCancel={() => setEditingPriceService(null)}
        onSaved={() => {
          const name = editingPriceService?.tenDichVu ?? '';
          setEditingPriceService(null);
          setStatusMessage(`Đã cập nhật đơn giá mới cho "${name}".`);
          void reloadServicesPromise();
        }}
      />

      <ConfirmDialog
        visible={serviceToStop !== null}
        message={
          serviceToStop
            ? `Ngừng sử dụng dịch vụ "${serviceToStop.tenDichVu}"? Dịch vụ sẽ không còn được chọn cho hợp đồng mới và không tính vào phiếu lập sau, nhưng vẫn giữ lại để tra cứu phiếu cũ.`
            : ''
        }
        confirmTitle="Ngừng sử dụng"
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
  actions: {
    gap: theme.space.small,
    marginTop: 4,
  },
});
