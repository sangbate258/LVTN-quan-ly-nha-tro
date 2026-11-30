// SCR-22, SCR-64
import { TrangThaiPhong } from '@lvtn/shared';
import { useFocusEffect, useLocalSearchParams, useRouter } from 'expo-router';
import { useCallback, useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';

import {
  AccessUnavailableView,
  isAccessUnavailableError,
} from '@/components/access-unavailable-view';
import { Body, Button, FormError, FormStatus, Screen, theme } from '@/components/auth-ui';
import { ConfirmDialog } from '@/components/confirm-dialog';
import { HoldRoomModal } from '@/components/hold-room-modal';
import {
  Card,
  ErrorRetryBox,
  InfoBanner,
  KeyValueRow,
  LoadingBox,
  SectionHeader,
  StatusBadge,
} from '@/components/property-ui';
import { useAuthAction } from '@/hooks/use-auth-action';
import { errorMessage } from '@/lib/api';
import { useAuth } from '@/lib/auth';
import { formatDateVi } from '@/lib/contract-api';
import { useNhaTro } from '@/lib/nha-tro-context';
import {
  PHONG_STATUS_META,
  boGiuChoPhong,
  formatVnd,
  getPhongDetail,
  moLaiPhong,
  tamNgungPhong,
  type PhongDetailDto,
} from '@/lib/property-api';

export default function PhongDetailScreen() {
  const router = useRouter();
  const params = useLocalSearchParams<{ maPhong: string }>();
  const maPhong = Number(params.maPhong);
  const { request } = useAuth();
  const { refreshHouses } = useNhaTro();
  const { busy, error: actionError, run, setError: setActionError } = useAuthAction();

  const [room, setRoom] = useState<PhongDetailDto | null>(null);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState('');
  const [accessDenied, setAccessDenied] = useState(false);
  const [statusMessage, setStatusMessage] = useState('');

  const [holdVisible, setHoldVisible] = useState(false);
  const [confirmAction, setConfirmAction] = useState<
    'boGiuCho' | 'tamNgung' | 'moLai' | null
  >(null);

  const invalidId = !Number.isInteger(maPhong) || maPhong <= 0;

  const fetchDetail = useCallback(async () => {
    return getPhongDetail(request, maPhong);
  }, [request, maPhong]);

  useFocusEffect(
    useCallback(() => {
      if (invalidId) return;
      let active = true;
      void fetchDetail()
        .then((res) => {
          if (!active) return;
          setRoom(res);
          setLoadError('');
          setAccessDenied(false);
        })
        .catch((err) => {
          if (!active) return;
          setLoadError(errorMessage(err));
          setAccessDenied(isAccessUnavailableError(err));
        })
        .finally(() => {
          if (active) setLoading(false);
        });
      return () => {
        active = false;
      };
    }, [fetchDetail, invalidId]),
  );

  function retry() {
    if (invalidId) return;
    setLoading(true);
    setLoadError('');
    setAccessDenied(false);
    void fetchDetail()
      .then((res) => {
        setRoom(res);
        setAccessDenied(false);
      })
      .catch((err) => {
        setLoadError(errorMessage(err));
        setAccessDenied(isAccessUnavailableError(err));
      })
      .finally(() => setLoading(false));
  }

  function runStatusAction() {
    const mode = confirmAction;
    setConfirmAction(null);
    if (!mode || !room) return;

    void run(async () => {
      setStatusMessage('');
      if (mode === 'boGiuCho') {
        const updated = await boGiuChoPhong(request, room.maPhong);
        setRoom((prev) => (prev ? { ...prev, ...updated } : prev));
        setStatusMessage('Đã bỏ giữ chỗ; phòng đã trở về trạng thái Trống.');
      } else if (mode === 'tamNgung') {
        const updated = await tamNgungPhong(request, room.maPhong);
        setRoom((prev) => (prev ? { ...prev, ...updated } : prev));
        setStatusMessage('Đã chuyển phòng sang trạng thái Tạm ngừng sử dụng.');
      } else {
        const updated = await moLaiPhong(request, room.maPhong);
        setRoom((prev) => (prev ? { ...prev, ...updated } : prev));
        setStatusMessage('Đã mở lại phòng về trạng thái Trống.');
      }
      await refreshHouses(room.maNhaTro);
    });
  }

  if (invalidId) {
    return (
      <Screen title="Chi tiết phòng">
        <AccessUnavailableView message="Mã phòng không hợp lệ." />
      </Screen>
    );
  }

  if (loading && !room) {
    return (
      <Screen title="Chi tiết phòng">
        <LoadingBox label="Đang tải thông tin phòng…" />
      </Screen>
    );
  }

  if (loadError && !room) {
    return (
      <Screen title="Chi tiết phòng">
        {accessDenied ? (
          <AccessUnavailableView message={loadError} />
        ) : (
          <ErrorRetryBox message={loadError} onRetry={retry} />
        )}
      </Screen>
    );
  }

  if (!room) {
    return (
      <Screen title="Chi tiết phòng">
        <AccessUnavailableView message="Không tìm thấy phòng." />
      </Screen>
    );
  }

  return (
    <Screen title={room.tenPhong}>
      <Card>
        <View style={styles.headerRow}>
          <Text style={styles.roomTitle}>{room.tenPhong}</Text>
          <StatusBadge meta={PHONG_STATUS_META[room.trangThai]} />
        </View>
        {room.khuDay ? <KeyValueRow label="Khu / dãy" value={room.khuDay} /> : null}
        <KeyValueRow
          label="Giá thuê niêm yết"
          value={`${formatVnd(room.giaThueNiemYet)} / tháng`}
        />
        <KeyValueRow label="Số người ở tối đa" value={`${room.soNguoiToiDa} người`} />
        {room.dienTich !== null ? (
          <KeyValueRow label="Diện tích" value={`${room.dienTich} m²`} />
        ) : null}
        <KeyValueRow
          label="Ghi chú đặc điểm phòng"
          value={room.ghiChu ?? 'Không có'}
        />
      </Card>

      {room.trangThai === TrangThaiPhong.DA_GIU_CHO ? (
        <Card>
          <SectionHeader title="Thông tin giữ chỗ" />
          <Body>
            {room.ghiChuGiuCho || 'Chưa ghi tên hoặc lịch hẹn khách giữ chỗ.'}
          </Body>
        </Card>
      ) : null}

      {room.hopDongHienTai ? (
        <Card>
          <SectionHeader title="Hợp đồng đang hiệu lực" />
          <KeyValueRow
            label="Người đứng tên"
            value={room.hopDongHienTai.nguoiDungTen ?? 'Chưa cập nhật'}
          />
          <KeyValueRow
            label="Số thành viên đang ở"
            value={`${room.hopDongHienTai.soThanhVien} người`}
          />
          <KeyValueRow
            label="Giá thuê theo hợp đồng"
            value={`${formatVnd(room.hopDongHienTai.giaThue)} / tháng`}
          />
          <KeyValueRow
            label="Tiền cọc đang giữ"
            value={formatVnd(room.hopDongHienTai.tienCoc)}
          />
          <KeyValueRow
            label="Thời hạn hợp đồng"
            value={`${formatDateVi(room.hopDongHienTai.ngayBatDau)} – ${formatDateVi(room.hopDongHienTai.ngayKetThuc)}`}
          />
          <Button
            title="Xem chi tiết hợp đồng"
            onPress={() => router.push(`/hop-dong/${room.hopDongHienTai!.maHopDong}`)}
          />
        </Card>
      ) : null}

      <FormStatus message={statusMessage} />
      <FormError message={actionError} />

      <SectionHeader title="Thao tác" />
      <Button
        title="Chỉnh sửa thông tin"
        secondary
        disabled={busy}
        onPress={() => router.push(`/phong/${room.maPhong}/sua`)}
      />

      {room.trangThai === TrangThaiPhong.TRONG ? (
        <View style={styles.actions}>
          <Button
            title="Lập hợp đồng"
            disabled={busy}
            onPress={() => router.push(`/phong/${room.maPhong}/lap-hop-dong`)}
          />
          <Button
            title="Đánh dấu giữ chỗ"
            secondary
            disabled={busy}
            onPress={() => {
              setActionError('');
              setStatusMessage('');
              setHoldVisible(true);
            }}
          />
          <Button
            title="Tạm ngừng sử dụng"
            secondary
            disabled={busy}
            onPress={() => {
              setActionError('');
              setStatusMessage('');
              setConfirmAction('tamNgung');
            }}
          />
        </View>
      ) : null}

      {room.trangThai === TrangThaiPhong.DA_GIU_CHO ? (
        <View style={styles.actions}>
          <Button
            title="Lập hợp đồng"
            disabled={busy}
            onPress={() => router.push(`/phong/${room.maPhong}/lap-hop-dong`)}
          />
          <Button
            title="Bỏ giữ chỗ"
            secondary
            disabled={busy}
            onPress={() => {
              setActionError('');
              setStatusMessage('');
              setConfirmAction('boGiuCho');
            }}
          />
        </View>
      ) : null}

      {room.trangThai === TrangThaiPhong.DANG_THUE ? (
        <InfoBanner message="Phòng đang có hợp đồng còn hiệu lực. Trạng thái Đang thuê chỉ chuyển về Trống sau khi phát hành phiếu thanh lý hợp đồng." />
      ) : null}

      {room.trangThai === TrangThaiPhong.TAM_NGUNG ? (
        <Button
          title="Mở lại phòng"
          disabled={busy}
          onPress={() => {
            setActionError('');
            setStatusMessage('');
            setConfirmAction('moLai');
          }}
        />
      ) : null}

      <HoldRoomModal
        visible={holdVisible}
        maPhong={room.maPhong}
        tenPhong={room.tenPhong}
        onCancel={() => setHoldVisible(false)}
        onSaved={(updated) => {
          setHoldVisible(false);
          setRoom((prev) => (prev ? { ...prev, ...updated } : prev));
          setStatusMessage('Đã đánh dấu giữ chỗ phòng.');
          void refreshHouses(room.maNhaTro);
        }}
      />

      <ConfirmDialog
        visible={confirmAction !== null}
        message={
          confirmAction === 'boGiuCho'
            ? `Bỏ giữ chỗ phòng "${room.tenPhong}"? Ghi chú giữ chỗ sẽ bị xóa, ghi chú phòng được giữ nguyên và phòng trở về trạng thái Trống.`
            : confirmAction === 'tamNgung'
              ? `Tạm ngừng sử dụng phòng "${room.tenPhong}"? Trong thời gian tạm ngừng, phòng sẽ không nhận hợp đồng mới.`
              : confirmAction === 'moLai'
                ? `Mở lại phòng "${room.tenPhong}" về trạng thái Trống?`
                : ''
        }
        confirmTitle={
          confirmAction === 'boGiuCho'
            ? 'Xác nhận bỏ giữ chỗ'
            : confirmAction === 'tamNgung'
              ? 'Xác nhận tạm ngừng'
              : 'Mở lại phòng'
        }
        onCancel={() => setConfirmAction(null)}
        onConfirm={runStatusAction}
      />
    </Screen>
  );
}

const styles = StyleSheet.create({
  headerRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    gap: theme.space.small,
  },
  roomTitle: {
    flex: 1,
    fontSize: 22,
    fontWeight: '700',
    color: theme.color.text,
  },
  actions: {
    gap: theme.space.medium,
  },
});
