// SCR-47
import { useFocusEffect } from 'expo-router';
import { useCallback, useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';

import { Button, FormError, Screen, TextField, theme } from '@/components/auth-ui';
import {
  Card,
  Chip,
  EmptyBox,
  ErrorRetryBox,
  InfoBanner,
  KeyValueRow,
  LoadingBox,
  SectionHeader,
} from '@/components/property-ui';
import { errorMessage } from '@/lib/api';
import { useAuth } from '@/lib/auth';
import { formatDateVi, parseDateViToIso, todayIsoLocal } from '@/lib/contract-api';
import { useNhaTro } from '@/lib/nha-tro-context';
import { getThongKe, type ThongKeResponseDto } from '@/lib/operations-api';
import { formatVnd } from '@/lib/property-api';

type PeriodPreset = 'THIS_MONTH' | 'LAST_MONTH' | 'ALL' | 'CUSTOM';

function monthBoundsFromOffset(offsetMonths: number): { tuNgay: string; denNgay: string } {
  const today = todayIsoLocal();
  const [yStr, mStr] = today.split('-');
  const d = new Date(Date.UTC(Number(yStr), Number(mStr) - 1 + offsetMonths, 1));
  const year = d.getUTCFullYear();
  const monthIndex = d.getUTCMonth();
  const lastDay = new Date(Date.UTC(year, monthIndex + 1, 0)).getUTCDate();
  const mm = String(monthIndex + 1).padStart(2, '0');
  return {
    tuNgay: `${year}-${mm}-01`,
    denNgay: `${year}-${mm}-${String(lastDay).padStart(2, '0')}`,
  };
}

export default function ThongKeScreen() {
  const { request } = useAuth();
  const { houses, selectedHouse, selectedHouseId } = useNhaTro();

  const [scope, setScope] = useState<'SELECTED' | 'ALL'>('ALL');
  const [preset, setPreset] = useState<PeriodPreset>('THIS_MONTH');
  const [range, setRange] = useState<{ tuNgay: string | null; denNgay: string | null }>(() =>
    monthBoundsFromOffset(0),
  );
  const [tuNgayText, setTuNgayText] = useState(() =>
    formatDateVi(monthBoundsFromOffset(0).tuNgay),
  );
  const [denNgayText, setDenNgayText] = useState(() =>
    formatDateVi(monthBoundsFromOffset(0).denNgay),
  );

  const [data, setData] = useState<ThongKeResponseDto | null>(null);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState('');
  const [filterError, setFilterError] = useState('');

  const effectiveHouseId = scope === 'SELECTED' && selectedHouseId !== null ? selectedHouseId : null;

  const fetchStats = useCallback(async () => {
    return getThongKe(request, {
      maNhaTro: effectiveHouseId,
      tuNgay: range.tuNgay,
      denNgay: range.denNgay,
    });
  }, [effectiveHouseId, range.denNgay, range.tuNgay, request]);

  const reload = useCallback(() => {
    setLoadError('');
    void fetchStats()
      .then((res) => setData(res))
      .catch((err) => setLoadError(errorMessage(err)))
      .finally(() => setLoading(false));
  }, [fetchStats]);

  useFocusEffect(
    useCallback(() => {
      let active = true;
      void fetchStats()
        .then((res) => {
          if (!active) return;
          setData(res);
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
    }, [fetchStats]),
  );

  function selectPreset(next: PeriodPreset) {
    setFilterError('');
    setPreset(next);
    if (next === 'THIS_MONTH') {
      const b = monthBoundsFromOffset(0);
      setRange(b);
      setTuNgayText(formatDateVi(b.tuNgay));
      setDenNgayText(formatDateVi(b.denNgay));
    } else if (next === 'LAST_MONTH') {
      const b = monthBoundsFromOffset(-1);
      setRange(b);
      setTuNgayText(formatDateVi(b.tuNgay));
      setDenNgayText(formatDateVi(b.denNgay));
    } else if (next === 'ALL') {
      setRange({ tuNgay: null, denNgay: null });
      setTuNgayText('');
      setDenNgayText('');
    }
  }

  function applyCustomDates() {
    setFilterError('');
    let tuNgay: string | null = null;
    let denNgay: string | null = null;
    if (tuNgayText.trim()) {
      const parsed = parseDateViToIso(tuNgayText);
      if (!parsed) {
        setFilterError('Từ ngày không hợp lệ (định dạng DD/MM/YYYY).');
        return;
      }
      tuNgay = parsed;
    }
    if (denNgayText.trim()) {
      const parsed = parseDateViToIso(denNgayText);
      if (!parsed) {
        setFilterError('Đến ngày không hợp lệ (định dạng DD/MM/YYYY).');
        return;
      }
      denNgay = parsed;
    }
    if (tuNgay && denNgay && tuNgay > denNgay) {
      setFilterError('Từ ngày không được sau đến ngày.');
      return;
    }
    setPreset('CUSTOM');
    setRange({ tuNgay, denNgay });
  }

  const periodLabel =
    range.tuNgay || range.denNgay
      ? `${range.tuNgay ? formatDateVi(range.tuNgay) : '…'} → ${range.denNgay ? formatDateVi(range.denNgay) : '…'}`
      : 'Toàn bộ thời gian';

  return (
    <Screen title="Thống kê thu chi">
      {houses.length === 0 && !loading ? (
        <EmptyBox
          title="Chưa có nhà trọ"
          description="Tạo nhà trọ đầu tiên để theo dõi doanh thu và tình trạng phòng."
        />
      ) : null}

      {houses.length > 0 ? (
        <>
          <Card>
            <SectionHeader title="Phạm vi & thời gian" />

            <View style={styles.chipRow}>
              <Chip
                label="Tất cả nhà trọ"
                selected={scope === 'ALL' || selectedHouse === null}
                onPress={() => setScope('ALL')}
              />
              {selectedHouse ? (
                <Chip
                  label={selectedHouse.tenNhaTro}
                  selected={scope === 'SELECTED'}
                  onPress={() => setScope('SELECTED')}
                />
              ) : null}
            </View>

            <View style={styles.chipRow}>
              <Chip
                label="Tháng này"
                selected={preset === 'THIS_MONTH'}
                onPress={() => selectPreset('THIS_MONTH')}
              />
              <Chip
                label="Tháng trước"
                selected={preset === 'LAST_MONTH'}
                onPress={() => selectPreset('LAST_MONTH')}
              />
              <Chip
                label="Tất cả"
                selected={preset === 'ALL'}
                onPress={() => selectPreset('ALL')}
              />
            </View>

            <View style={styles.dateRow}>
              <View style={styles.dateCol}>
                <TextField
                  label="Từ ngày"
                  value={tuNgayText}
                  onChangeText={setTuNgayText}
                  placeholder="DD/MM/YYYY"
                />
              </View>
              <View style={styles.dateCol}>
                <TextField
                  label="Đến ngày"
                  value={denNgayText}
                  onChangeText={setDenNgayText}
                  placeholder="DD/MM/YYYY"
                />
              </View>
            </View>
            <Button title="Áp dụng khoảng ngày" secondary onPress={applyCustomDates} />
            <FormError message={filterError} />
          </Card>

          {loading ? <LoadingBox /> : null}
          {!loading && loadError ? <ErrorRetryBox message={loadError} onRetry={reload} /> : null}

          {!loading && !loadError && data ? (
            <>
              <Card>
                <SectionHeader
                  title="Thu chi trong kỳ"
                  subtitle={`${data.boLoc.tenNhaTro ?? 'Tất cả nhà trọ'} • ${periodLabel}`}
                />
                <KeyValueRow
                  label="Thực thu phiếu báo phí"
                  value={formatVnd(data.trongKy.thucThuPhieu)}
                />
                <KeyValueRow
                  label="• Tiền mặt / Chuyển khoản"
                  value={`${formatVnd(data.trongKy.thucThuTienMat)} / ${formatVnd(data.trongKy.thucThuChuyenKhoan)}`}
                />
                <KeyValueRow
                  label="Tiền cọc đã dùng (thanh lý)"
                  value={formatVnd(data.trongKy.tienCocDaDung)}
                />
                <KeyValueRow label="Thu khác" value={formatVnd(data.trongKy.thuKhac)} />
                <KeyValueRow label="Chi khác" value={formatVnd(data.trongKy.chiKhac)} />
                <KeyValueRow
                  label="Chi phí sự cố (Chủ trọ chịu)"
                  value={formatVnd(data.trongKy.chiPhiSuCo)}
                />
                <View style={styles.divider} />
                <KeyValueRow label="Tổng thu" value={formatVnd(data.trongKy.tongThu)} />
                <KeyValueRow label="Tổng chi" value={formatVnd(data.trongKy.tongChi)} />
                <KeyValueRow label="Chênh lệch thu chi" value={formatVnd(data.trongKy.chenhLech)} />
                {data.trongKy.tienCocDaDung < 0 ? (
                  <InfoBanner message="Tiền cọc đã dùng âm do kỳ này có phiếu thanh lý hoàn thêm tiền phòng/chi trả cho khách." />
                ) : null}
              </Card>

              <Card>
                <SectionHeader
                  title="Tình hình hiện tại"
                  subtitle="Số liệu tức thời, không thay đổi theo bộ lọc ngày"
                />
                <KeyValueRow label="Công nợ phải thu" value={formatVnd(data.hienTai.tongCongNo)} />
                <KeyValueRow
                  label="Phiếu còn nợ / Quá hạn"
                  value={`${data.hienTai.soPhieuConNo} phiếu (${data.hienTai.soPhieuQuaHan} quá hạn)`}
                />
                <KeyValueRow
                  label="Tiền cọc đang giữ"
                  value={formatVnd(data.hienTai.tienCocDangGiu)}
                />
                <KeyValueRow
                  label="Sự cố đang mở"
                  value={`${data.hienTai.soSuCoDangMo} yêu cầu`}
                />
                <KeyValueRow
                  label="Tình trạng phòng"
                  value={`${data.hienTai.thongKePhong.dangThue}/${data.hienTai.thongKePhong.tongSoPhong} đang thuê (${data.hienTai.thongKePhong.tyLeLapDay}%)`}
                />
                <Text style={styles.roomBreakdown}>
                  Trống: {data.hienTai.thongKePhong.trong} • Giữ chỗ:{' '}
                  {data.hienTai.thongKePhong.daGiuCho} • Đang thuê:{' '}
                  {data.hienTai.thongKePhong.dangThue} • Tạm ngưng:{' '}
                  {data.hienTai.thongKePhong.tamNgung}
                </Text>
              </Card>

              {data.theoNhaTro.length > 1 ? (
                <>
                  <SectionHeader title="Chi tiết theo từng nhà trọ" />
                  {data.theoNhaTro.map((h) => (
                    <Card key={h.maNhaTro}>
                      <Text style={styles.houseName}>{h.tenNhaTro}</Text>
                      <KeyValueRow label="Thu / Chi trong kỳ" value={`${formatVnd(h.tongThu)} / ${formatVnd(h.tongChi)}`} />
                      <KeyValueRow label="Chênh lệch" value={formatVnd(h.chenhLech)} />
                      <KeyValueRow label="Công nợ hiện tại" value={formatVnd(h.tongCongNo)} />
                      <KeyValueRow label="Phòng đang thuê" value={`${h.soPhongDangThue}/${h.soPhong}`} />
                    </Card>
                  ))}
                </>
              ) : null}
            </>
          ) : null}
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
  divider: { height: 1, backgroundColor: color.disabled, marginVertical: 4 },
  roomBreakdown: { fontSize: 14, color: color.muted, lineHeight: 20 },
  houseName: { fontSize: 17, fontWeight: '700', color: color.text },
});
