// SCR-14
import { useLocalSearchParams, useRouter } from 'expo-router';
import { useCallback, useEffect, useState } from 'react';
import { StyleSheet, View } from 'react-native';

import { Button, FormError, Screen, theme } from '@/components/auth-ui';
import { ConfirmDialog } from '@/components/confirm-dialog';
import { NhaTroForm, type NhaTroFormValues } from '@/components/nha-tro-form';
import {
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
  const { houses = [], refreshHouses, upsertHouseCache, removeHouseCache } = useNhaTro();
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
      const updated = await updateNhaTro(request, maNhaTro, values);
      upsertHouseCache?.(updated);
      // Giữ nguyên nhà trọ đang làm việc hiện tại khi chỉ sửa thông tin nhà trọ
      void refreshHouses();
      router.back();
    });
  }

  function handleDelete() {
    setConfirmDelete(false);
    saveAction.setError('');
    void deleteAction.run(async () => {
      await deleteNhaTro(request, maNhaTro);
      removeHouseCache?.(maNhaTro);
      void refreshHouses();
      if (router.canGoBack()) {
        router.back();
      } else {
        router.replace('/nha-tro');
      }
    });
  }

  if (invalidId) {
    return (
      <Screen title="Cập nhật nhà trọ" hideTitle>
        <FormError message="Mã nhà trọ không hợp lệ." />
      </Screen>
    );
  }

  if (loading) {
    return (
      <Screen title="Cập nhật nhà trọ" hideTitle>
        <LoadingBox label="Đang tải thông tin nhà trọ…" />
      </Screen>
    );
  }

  if (loadError || !house) {
    return (
      <Screen title="Cập nhật nhà trọ" hideTitle>
        <ErrorRetryBox
          message={loadError || 'Không tìm thấy nhà trọ.'}
          onRetry={retryLoad}
        />
      </Screen>
    );
  }

  const blockingReasons = [
    house.soPhongDangThue > 0 ? `${house.soPhongDangThue} phòng đang thuê` : '',
    house.soPhongGiuCho > 0 ? `${house.soPhongGiuCho} phòng đang giữ chỗ` : '',
  ].filter(Boolean);

  const dataToWipe = [
    house.soPhong > 0 ? `${house.soPhong} phòng` : '',
    house.soDichVu > 0 ? `${house.soDichVu} dịch vụ` : '',
    house.soKhoanThuChi > 0 ? `${house.soKhoanThuChi} khoản thu chi` : '',
    house.soThongBao > 0 ? `${house.soThongBao} thông báo` : '',
  ].filter(Boolean);

  return (
    <Screen title="Cập nhật nhà trọ" hideTitle>
      <NhaTroForm
        key={house.maNhaTro}
        existingHouseNames={houses
          .filter((h) => h.maNhaTro !== house.maNhaTro)
          .map((h) => h.tenNhaTro)}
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
            !house.coTheXoa
              ? `Nhà trọ này còn ${blockingReasons.join(' và ')}. Hãy thanh lý hợp đồng và bỏ giữ chỗ các phòng đó trước khi xóa nhà trọ.`
              : dataToWipe.length > 0
                ? `Nhà trọ không còn phòng đang thuê hay giữ chỗ. Xóa nhà trọ sẽ xóa vĩnh viễn toàn bộ ${dataToWipe.join(', ')} và lịch sử hợp đồng, phiếu báo phí liên quan.`
                : 'Nhà trọ đang trống, có thể xóa vĩnh viễn.'
          }
        />
        <FormError message={deleteAction.error} />
        <Button
          title="Xóa nhà trọ"
          variant="danger"
          disabled={busy || !house.coTheXoa}
          onPress={() => {
            deleteAction.setError('');
            setConfirmDelete(true);
          }}
        />
      </View>

      <ConfirmDialog
        visible={confirmDelete}
        destructive
        message={
          dataToWipe.length > 0
            ? `Bạn có chắc muốn xóa vĩnh viễn nhà trọ "${house.tenNhaTro}"? Toàn bộ ${dataToWipe.join(', ')} và lịch sử hợp đồng, phiếu báo phí sẽ bị xóa sạch và không thể hoàn tác.`
            : `Bạn có chắc muốn xóa vĩnh viễn nhà trọ "${house.tenNhaTro}"? Thao tác này không thể hoàn tác.`
        }
        confirmTitle="Xóa nhà trọ"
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
    borderTopColor: theme.color.disabled,
  },
});
