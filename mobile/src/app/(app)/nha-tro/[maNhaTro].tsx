// SCR-14
import { useLocalSearchParams, useRouter } from 'expo-router';
import { useCallback, useEffect, useState } from 'react';
import { StyleSheet, View } from 'react-native';

import { FormError, Screen } from '@/components/auth-ui';
import { ConfirmDialog } from '@/components/confirm-dialog';
import { NhaTroForm, type NhaTroFormValues } from '@/components/nha-tro-form';
import {
  DangerButton,
  ErrorRetryBox,
  InfoBanner,
  LoadingBox,
  SectionHeader,
} from '@/components/property-ui';
import { useAuthAction } from '@/hooks/use-auth-action';
import { errorMessage } from '@/lib/api';
import { useAuth } from '@/lib/auth';
import { useNhaTro } from '@/lib/nha-tro-context';
import { deleteNhaTro, getNhaTro, updateNhaTro, type NhaTroDto } from '@/lib/property-api';

export default function EditNhaTroScreen() {
  const router = useRouter();
  const params = useLocalSearchParams<{ maNhaTro: string }>();
  const maNhaTro = Number(params.maNhaTro);
  const { request } = useAuth();
  const { refreshHouses } = useNhaTro();
  const saveAction = useAuthAction();
  const deleteAction = useAuthAction();
  const busy = saveAction.busy || deleteAction.busy;

  const [house, setHouse] = useState<NhaTroDto | null>(null);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState('');
  const [confirmDelete, setConfirmDelete] = useState(false);

  const invalidId = !Number.isInteger(maNhaTro) || maNhaTro <= 0;

  const fetchHouse = useCallback(async () => {
    return getNhaTro(request, maNhaTro);
  }, [request, maNhaTro]);

  useEffect(() => {
    if (invalidId) return;
    let active = true;
    void fetchHouse()
      .then((res) => {
        if (!active) return;
        setHouse(res);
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
  }, [fetchHouse, invalidId]);

  function retryLoad() {
    if (invalidId) return;
    setLoading(true);
    setLoadError('');
    void fetchHouse()
      .then(setHouse)
      .catch((err) => setLoadError(errorMessage(err)))
      .finally(() => setLoading(false));
  }

  function handleUpdate(values: NhaTroFormValues) {
    deleteAction.setError('');
    void saveAction.run(async () => {
      await updateNhaTro(request, maNhaTro, values);
      // Giữ nguyên nhà trọ đang làm việc hiện tại khi chỉ sửa thông tin nhà trọ
      await refreshHouses();
      router.back();
    });
  }

  function handleDelete() {
    setConfirmDelete(false);
    saveAction.setError('');
    void deleteAction.run(async () => {
      await deleteNhaTro(request, maNhaTro);
      await refreshHouses();
      router.replace('/nha-tro');
    });
  }

  if (invalidId) {
    return (
      <Screen title="Cập nhật nhà trọ">
        <FormError message="Mã nhà trọ không hợp lệ." />
      </Screen>
    );
  }

  if (loading) {
    return (
      <Screen title="Cập nhật nhà trọ">
        <LoadingBox label="Đang tải thông tin nhà trọ…" />
      </Screen>
    );
  }

  if (loadError || !house) {
    return (
      <Screen title="Cập nhật nhà trọ">
        <ErrorRetryBox
          message={loadError || 'Không tìm thấy nhà trọ.'}
          onRetry={retryLoad}
        />
      </Screen>
    );
  }

  return (
    <Screen title="Cập nhật nhà trọ">
      <NhaTroForm
        initialValues={{
          tenNhaTro: house.tenNhaTro,
          diaChi: house.diaChi,
          ngayLapPhieu: house.ngayLapPhieu,
          soNgayHanThanhToan: house.soNgayHanThanhToan,
        }}
        submitLabel="Lưu thay đổi"
        busy={busy}
        serverError={saveAction.error}
        onSubmit={handleUpdate}
      />

      <View style={styles.dangerZone}>
        <SectionHeader title="Xóa nhà trọ" />
        <InfoBanner
          tone="warning"
          message={
            house.soPhong > 0
              ? `Nhà trọ này đang có ${house.soPhong} phòng. Chỉ có thể xóa khi nhà trọ hoàn toàn trống (không có phòng, dịch vụ, thu chi hay thông báo).`
              : 'Chỉ có thể xóa nhà trọ khi hoàn toàn trống (chưa có phòng, dịch vụ, khoản thu chi hay thông báo nào).'
          }
        />
        <FormError message={deleteAction.error} />
        <DangerButton
          title="Xóa nhà trọ"
          disabled={busy}
          onPress={() => {
            deleteAction.setError('');
            setConfirmDelete(true);
          }}
        />
      </View>

      <ConfirmDialog
        visible={confirmDelete}
        message={`Bạn có chắc muốn xóa nhà trọ "${house.tenNhaTro}"? Thao tác này chỉ thực hiện được khi nhà trọ chưa có dữ liệu và không thể hoàn tác.`}
        confirmTitle="Xác nhận xóa"
        onCancel={() => setConfirmDelete(false)}
        onConfirm={handleDelete}
      />
    </Screen>
  );
}

const styles = StyleSheet.create({
  dangerZone: {
    marginTop: 8,
    gap: 12,
    paddingTop: 12,
    borderTopWidth: 1,
    borderTopColor: '#E2E8F0',
  },
});
