// SCR-29
import { TrangThaiHopDong, VaiTro } from '@lvtn/shared';
import { Stack, useLocalSearchParams, useRouter } from 'expo-router';
import { useCallback, useEffect, useState } from 'react';
import { StyleSheet, View } from 'react-native';

import { AccessUnavailableView } from '@/components/access-unavailable-view';
import { Button, FormError, Screen, TextField, theme } from '@/components/auth-ui';
import { ImageAttachmentList } from '@/components/image-attachment-list';
import {
  Card,
  ErrorRetryBox,
  InfoBanner,
  LoadingBox,
} from '@/components/property-ui';
import { useAuthAction } from '@/hooks/use-auth-action';
import { errorMessage } from '@/lib/api';
import { useAuth } from '@/lib/auth';
import { safeBack } from '@/lib/navigation';
import {
  getHopDongDetail,
  updateBanGiaoNhan,
  type HopDongDetailDto,
} from '@/lib/contract-api';
import { formatTenPhongDisplay } from '@/lib/property-api';

export default function BanGiaoNhanScreen() {
  const router = useRouter();
  const params = useLocalSearchParams<{ maHopDong: string }>();
  const maHopDong = Number(params.maHopDong);
  const { request, session } = useAuth();

  const [contract, setContract] = useState<HopDongDetailDto | null>(null);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState('');

  const invalidId = !Number.isInteger(maHopDong) || maHopDong <= 0;

  const fetchDetail = useCallback(async () => {
    return getHopDongDetail(request, maHopDong);
  }, [request, maHopDong]);

  useEffect(() => {
    if (invalidId || session?.vaiTro !== VaiTro.CHU_TRO) return;
    let active = true;
    void fetchDetail()
      .then((res) => {
        if (!active) return;
        setContract(res);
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
  }, [fetchDetail, invalidId, session?.vaiTro]);

  function retry() {
    if (invalidId) return;
    setLoading(true);
    setLoadError('');
    void fetchDetail()
      .then(setContract)
      .catch((err) => setLoadError(errorMessage(err)))
      .finally(() => setLoading(false));
  }

  if (session?.vaiTro !== VaiTro.CHU_TRO) {
    return (
      <Screen title="Bàn giao nhận phòng" hideTitle>
        <AccessUnavailableView
          title="Chỉ dành cho chủ trọ"
          message="Tài khoản khách thuê không có quyền chỉnh sửa biên bản bàn giao nhận phòng."
        />
      </Screen>
    );
  }

  if (invalidId) {
    return (
      <Screen title="Bàn giao nhận phòng" hideTitle>
        <FormError message="Mã hợp đồng không hợp lệ." />
      </Screen>
    );
  }

  if (loading) {
    return (
      <Screen title="Bàn giao nhận phòng" hideTitle>
        <LoadingBox label="Đang tải biên bản bàn giao…" />
      </Screen>
    );
  }

  if (loadError || !contract) {
    return (
      <Screen title="Bàn giao nhận phòng" hideTitle>
        <ErrorRetryBox message={loadError || 'Không tìm thấy hợp đồng.'} onRetry={retry} />
      </Screen>
    );
  }

  if (contract.trangThai !== TrangThaiHopDong.DANG_HIEU_LUC) {
    return (
      <Screen title="Bàn giao nhận phòng" hideTitle>
        <InfoBanner
          tone="warning"
          message="Hợp đồng đã thanh lý nên không thể chỉnh sửa biên bản bàn giao nhận phòng."
        />
        <Button
          title="Quay lại"
          secondary
          onPress={() => safeBack(router, invalidId ? '/phong' : `/hop-dong/${maHopDong}`)}
        />
      </Screen>
    );
  }

  const screenTitle = `Bàn giao · ${formatTenPhongDisplay(contract.phong.tenPhong)}`;
  return (
    <Screen title={screenTitle} hideTitle>
      <Stack.Screen options={{ title: screenTitle }} />
      <BanGiaoForm
        key={`${contract.maHopDong}-${contract.ngayCapNhat}`}
        contract={contract}
        onCancel={() => safeBack(router, `/hop-dong/${maHopDong}`)}
        onSaved={() => safeBack(router, `/hop-dong/${maHopDong}`)}
      />
    </Screen>
  );
}

function BanGiaoForm({
  contract,
  onCancel,
  onSaved,
}: {
  contract: HopDongDetailDto;
  onCancel: () => void;
  onSaved: () => void;
}) {
  const { request } = useAuth();
  const { busy, error, run } = useAuthAction();

  const [ghiChuBanGiaoNhan, setGhiChuBanGiaoNhan] = useState(
    () => contract.ghiChuBanGiaoNhan ?? '',
  );
  const [hinhAnhBanGiaoNhan, setHinhAnhBanGiaoNhan] = useState<string[]>(() =>
    contract.hinhAnhBanGiaoNhan.map((img) => img.duongDan),
  );
  const [lyDo, setLyDo] = useState('');
  const [uploading, setUploading] = useState(false);

  function handleSave() {
    void run(async () => {
      await updateBanGiaoNhan(request, contract.maHopDong, {
        ghiChuBanGiaoNhan: ghiChuBanGiaoNhan.trim() || null,
        hinhAnhBanGiaoNhan,
        lyDo: lyDo.trim() || null,
      });
      onSaved();
    });
  }

  return (
    <View style={styles.wrap}>
      <InfoBanner message="Khách thuê có thể xem biên bản này trên ứng dụng." />
      <Card>
        <TextField
          label="Ghi chú hiện trạng & tài sản khi nhận phòng"
          autoCapitalize="sentences"
          multiline
          numberOfLines={4}
          placeholder="Ví dụ: 2 chìa khóa cổng, 1 điều hòa Daikin, 1 bình nóng lạnh, tường sạch"
          value={ghiChuBanGiaoNhan}
          onChangeText={setGhiChuBanGiaoNhan}
          editable={!busy}
        />
        <ImageAttachmentList
          label="Hình ảnh bàn giao nhận phòng"
          folder="hop-dong"
          paths={hinhAnhBanGiaoNhan}
          onUploadingChange={setUploading}
          onChange={setHinhAnhBanGiaoNhan}
          disabled={busy}
        />
        <TextField
          label="Lý do chỉnh sửa (tùy chọn)"
          autoCapitalize="sentences"
          maxLength={255}
          placeholder="Ví dụ: Bổ sung tủ lạnh mới bàn giao"
          value={lyDo}
          onChangeText={setLyDo}
          editable={!busy}
        />
      </Card>
      <FormError message={error} />
      <Button
        title={uploading ? 'Đang tải ảnh lên…' : busy ? 'Đang lưu…' : 'Lưu biên bản bàn giao'}
        disabled={busy || uploading}
        onPress={handleSave}
      />
      <Button title="Hủy" secondary disabled={busy || uploading} onPress={onCancel} />
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { gap: theme.space.medium },
});
