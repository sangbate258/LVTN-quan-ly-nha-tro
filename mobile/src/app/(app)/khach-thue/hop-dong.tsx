// SCR-60
import { TrangThaiHopDong } from '@lvtn/shared';
import { useFocusEffect, useRouter } from 'expo-router';
import { SymbolView } from 'expo-symbols';
import { useCallback, useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';

import { Screen, theme } from '@/components/auth-ui';
import {
  Card,
  EmptyBox,
  ErrorRetryBox,
  KeyValueRow,
  LoadingBox,
  SectionHeader,
  StatusBadge,
} from '@/components/property-ui';
import { errorMessage } from '@/lib/api';
import { useAuth } from '@/lib/auth';
import {
  HOP_DONG_STATUS_META,
  formatDateVi,
  listHopDongKhachThue,
  type HopDongSummaryDto,
} from '@/lib/contract-api';
import { useLiveRefresh } from '@/lib/live-sync';
import { formatTenPhongDisplay, formatVnd } from '@/lib/property-api';

export default function KhachThueHopDongListScreen() {
  const router = useRouter();
  const { request } = useAuth();

  const [contracts, setContracts] = useState<HopDongSummaryDto[]>([]);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState('');

  const reload = useCallback(() => {
    setLoading(true);
    setLoadError('');
    void listHopDongKhachThue(request)
      .then((res) => setContracts(res.danhSach))
      .catch((err) => setLoadError(errorMessage(err)))
      .finally(() => setLoading(false));
  }, [request]);

  useFocusEffect(
    useCallback(() => {
      let active = true;
      void listHopDongKhachThue(request)
        .then((res) => {
          if (!active) return;
          setContracts(res.danhSach);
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
    }, [request]),
  );

  useLiveRefresh(
    () =>
      listHopDongKhachThue(request)
        .then((res) => {
          setContracts(res.danhSach);
          setLoadError('');
        })
        .catch(() => undefined),
    !loading,
  );

  const activeContracts = contracts.filter((c) => c.trangThai === TrangThaiHopDong.DANG_HIEU_LUC);
  const historyContracts = contracts.filter((c) => c.trangThai !== TrangThaiHopDong.DANG_HIEU_LUC);

  function renderCard(hd: HopDongSummaryDto) {
    return (
      <Card key={hd.maHopDong} onPress={() => router.push(`/hop-dong/${hd.maHopDong}`)}>
        <View style={styles.cardHeader}>
          <View style={styles.flexOne}>
            <Text style={styles.roomTitle}>
              {formatTenPhongDisplay(hd.tenPhong)}
              {hd.khuDay ? ` · ${hd.khuDay}` : ''}
            </Text>
            <Text style={styles.houseSub}>{hd.tenNhaTro}</Text>
          </View>
          <View style={styles.headerRight}>
            <StatusBadge meta={HOP_DONG_STATUS_META[hd.trangThai]} />
            <SymbolView
              name={{ ios: 'chevron.right', android: 'chevron_right', web: 'chevron_right' }}
              size={16}
              tintColor={color.subtle}
            />
          </View>
        </View>
        <KeyValueRow
          label="Thời hạn"
          value={`${formatDateVi(hd.ngayBatDau)} → ${hd.ngayKetThuc ? formatDateVi(hd.ngayKetThuc) : 'Không thời hạn'}`}
        />
        <KeyValueRow label="Giá thuê" value={`${formatVnd(hd.giaThue)} / tháng`} />
        <KeyValueRow label="Tiền cọc" value={formatVnd(hd.tienCoc)} />
        {hd.tenChuTro && hd.soDienThoaiChuTro ? (
          <KeyValueRow label="Chủ trọ" value={`${hd.tenChuTro} · ${hd.soDienThoaiChuTro}`} />
        ) : null}
        {hd.ngayChamDut ? (
          <KeyValueRow label="Ngày chấm dứt" value={formatDateVi(hd.ngayChamDut)} />
        ) : hd.ngayDuKienTra ? (
          <KeyValueRow label="Dự kiến trả" value={formatDateVi(hd.ngayDuKienTra)} />
        ) : null}
      </Card>
    );
  }

  return (
    <Screen title="Hợp đồng & Phòng của tôi" hideTitle>
      {loading && contracts.length === 0 ? <LoadingBox /> : null}
      {!loading && loadError ? <ErrorRetryBox message={loadError} onRetry={reload} /> : null}

      {!loading && !loadError && contracts.length === 0 ? (
        <EmptyBox
          title="Chưa có dữ liệu thuê"
          description="Tài khoản của bạn hiện chưa gắn với hợp đồng thuê phòng nào."
        />
      ) : null}

      {!loadError && activeContracts.length > 0 ? (
        <View style={styles.section}>
          <SectionHeader title={`Đang hiệu lực (${activeContracts.length})`} />
          {activeContracts.map(renderCard)}
        </View>
      ) : null}

      {!loadError && historyContracts.length > 0 ? (
        <View style={styles.section}>
          <SectionHeader title={`Lịch sử thuê trước đây (${historyContracts.length})`} />
          {historyContracts.map(renderCard)}
        </View>
      ) : null}
    </Screen>
  );
}

const { color, space } = theme;
const styles = StyleSheet.create({
  section: { gap: space.small },
  cardHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
    gap: space.small,
  },
  headerRight: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  flexOne: { flex: 1 },
  roomTitle: { fontSize: 17, fontWeight: '700', color: color.text },
  houseSub: { fontSize: 14, color: color.muted },
});
