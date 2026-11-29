// SCR-29
import { TrangThaiHopDong } from '@lvtn/shared';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { useCallback, useEffect, useState } from 'react';
import { StyleSheet, View } from 'react-native';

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
import {
  getHopDongDetail,
  updateBanGiaoNhan,
  type HopDongDetailDto,
} from '@/lib/contract-api';

export default function BanGiaoNhanScreen() {
  const router = useRouter();
  const params = useLocalSearchParams<{ maHopDong: string }>();
  const maHopDong = Number(params.maHopDong);
  const { request } = useAuth();

  const [contract, setContract] = useState<HopDongDetailDto | null>(null);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState('');

  const invalidId = !Number.isInteger(maHopDong) || maHopDong <= 0;

  const fetchDetail = useCallback(async () => {
    return getHopDongDetail(request, maHopDong);
  }, [request, maHopDong]);

  useEffect(() => {
    if (invalidId) return;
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
  }, [fetchDetail, invalidId]);

  function retry() {
    if (invalidId) return;
    setLoading(true);
    setLoadError('');
    void fetchDetail()
      .then(setContract)
      .catch((err) => setLoadError(errorMessage(err)))
      .finally(() => setLoading(false));
  }

  if (invalidId) {
    return (
      <Screen title="Bàn giao nhận phòng">
        <FormError message="Mã hợp đồng không hợp lệ." />
      </Screen>
    );
  }

  if (loading) {
    return (
      <Screen title="Bàn giao nhận phòng">
        <LoadingBox label="Đang tải biên bản bàn giao…" />
      </Screen>
    );
  }

  if (loadError || !contract) {
    return (
      <Screen title="Bàn giao nhận phòng">
        <ErrorRetryBox message={loadError || 'Không tìm thấy hợp đồng.'} onRetry={retry} />
      </Screen>
    );
  }

  if (contract.trangThai !== TrangThaiHopDong.DANG_HIEU_LUC) {
    return (
      <Screen title="Bàn giao nhận phòng">
        <InfoBanner
          tone="warning"
          message="Hợp đồng đã thanh lý nên không thể chỉnh sửa biên bản bàn giao nhận phòng."
        />
        <Button title="Quay lại" secondary onPress={() => router.back()} />
      </Screen>
    );
  }

  return (
    <Screen title={`Bàn giao · ${contract.phong.tenPhong}`}>
      <BanGiaoForm
        key={`${contract.maHopDong}-${contract.ngayCapNhat}`}
        contract={contract}
        onCancel={() => router.back()}
        onSaved={() => router.back()}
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
      <InfoBanner message="Biên bản bàn giao nhận phòng (tài sản, nội thất, số chìa khóa, hình ảnh) là thông tin đối chiếu khi trả phòng và Khách thuê có thể xem trên ứng dụng." />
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
        title={busy ? 'Đang lưu…' : 'Lưu biên bản bàn giao'}
        disabled={busy}
        onPress={handleSave}
      />
      <Button title="Hủy" secondary disabled={busy} onPress={onCancel} />
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { gap: theme.space.medium },
});
