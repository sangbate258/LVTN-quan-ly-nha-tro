// SCR-47
import { VaiTro } from '@lvtn/shared';
import { useFocusEffect, useRouter } from 'expo-router';
import { useCallback, useRef, useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';

import { AccessUnavailableView } from '@/components/access-unavailable-view';
import { Button, FormError, Screen, theme } from '@/components/auth-ui';
import { DateInput } from '@/components/date-input';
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
  const { session } = useAuth();
  if (session && session.vaiTro !== VaiTro.CHU_TRO) {
    return (
      <Screen title="Thống kê thu chi" hideTitle>
        <AccessUnavailableView message="Mục Thống kê thu chi chỉ dành cho tài khoản Chủ trọ." />
      </Screen>
    );
  }
  return <LandlordThongKeScreen />;
}

function LandlordThongKeScreen() {
  const router = useRouter();
  const { request } = useAuth();
  const {
    houses = [],
    selectedHouse,
    selectedHouseId,
    loading: houseLoading = false,
    error: houseError = '',
    refreshHouses,
  } = useNhaTro();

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
  const [loading, setLoading] = useState(false);
  const [loadError, setLoadError] = useState('');
  const [settledKey, setSettledKey] = useState('');
  const [filterError, setFilterError] = useState('');
  const reqIdRef = useRef(0);

  const effectiveHouseId = scope === 'SELECTED' && selectedHouseId !== null ? selectedHouseId : null;
  const scopeKey = `${effectiveHouseId ?? 'ALL'}:${range.tuNgay ?? ''}:${range.denNgay ?? ''}`;
  const isStale = houses.length > 0 && settledKey !== scopeKey;
  const effectiveLoading =
    houseLoading && houses.length === 0
      ? true
      : houses.length === 0
        ? false
        : loading || isStale;
  const visibleData = isStale ? null : data;
  const visibleError = isStale ? '' : loadError;

  const fetchStats = useCallback(async () => {
    return getThongKe(request, {
      maNhaTro: effectiveHouseId,
      tuNgay: range.tuNgay,
      denNgay: range.denNgay,
    });
  }, [effectiveHouseId, range.denNgay, range.tuNgay, request]);

  const reload = useCallback(() => {
    if (houses.length === 0) return;
    const reqId = ++reqIdRef.current;
    const targetKey = scopeKey;
    setLoadError('');
    setLoading(true);
    void fetchStats()
      .then((res) => {
        if (reqId !== reqIdRef.current) return;
        setData(res);
        setSettledKey(targetKey);
      })
      .catch((err) => {
        if (reqId !== reqIdRef.current) return;
        setLoadError(errorMessage(err));
        setSettledKey(targetKey);
      })
      .finally(() => {
        if (reqId === reqIdRef.current) setLoading(false);
      });
  }, [fetchStats, houses.length, scopeKey]);

  useFocusEffect(
    useCallback(() => {
      if (houseLoading || houses.length === 0) return;
      let active = true;
      const reqId = ++reqIdRef.current;
      const targetKey = scopeKey;
      void fetchStats()
        .then((res) => {
          if (!active || reqId !== reqIdRef.current) return;
          setData(res);
          setLoadError('');
          setSettledKey(targetKey);
        })
        .catch((err) => {
          if (!active || reqId !== reqIdRef.current) return;
          setLoadError(errorMessage(err));
          setSettledKey(targetKey);
        })
        .finally(() => {
          if (active && reqId === reqIdRef.current) setLoading(false);
        });
      return () => {
        active = false;
      };
    }, [fetchStats, houseLoading, houses.length, scopeKey]),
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
    if (!tuNgay && !denNgay) {
      setPreset('ALL');
    } else {
      setPreset('CUSTOM');
    }
    setRange({ tuNgay, denNgay });
  }

  const periodLabel =
    range.tuNgay || range.denNgay
      ? `${range.tuNgay ? formatDateVi(range.tuNgay) : '…'} → ${range.denNgay ? formatDateVi(range.denNgay) : '…'}`
      : 'Toàn bộ thời gian';

  return (
    <Screen title="Thống kê thu chi" hideTitle>
      {houseLoading && houses.length === 0 ? <LoadingBox label="Đang tải danh sách nhà trọ…" /> : null}
      {!houseLoading && houseError && houses.length === 0 ? (
        <ErrorRetryBox message={houseError} onRetry={() => void refreshHouses?.()} />
      ) : null}
      {!houseLoading && !houseError && houses.length === 0 ? (
        <EmptyBox
          title="Chưa có nhà trọ"
          description="Tạo nhà trọ đầu tiên để theo dõi doanh thu và tình trạng phòng."
          actionTitle="Tạo nhà trọ"
          onAction={() => router.push('/nha-tro/them')}
        />
      ) : null}

      {houses.length > 0 ? (
        <>
          {houseError ? (
            <View style={{ gap: 8 }}>
              <FormError message={houseError} />
              <Button
                title="Thử lại tải nhà trọ"
                secondary
                compact
                onPress={() => void refreshHouses?.()}
              />
            </View>
          ) : null}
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
                <DateInput
                  label="Từ ngày"
                  value={tuNgayText}
                  onChangeText={setTuNgayText}
                  clearable
                  maxDate={parseDateViToIso(denNgayText) ?? undefined}
                />
              </View>
              <View style={styles.dateCol}>
                <DateInput
                  label="Đến ngày"
                  value={denNgayText}
                  onChangeText={setDenNgayText}
                  clearable
                  minDate={parseDateViToIso(tuNgayText) ?? undefined}
                />
              </View>
            </View>
            <Button title="Áp dụng khoảng ngày" secondary onPress={applyCustomDates} />
            <FormError message={filterError} />
          </Card>

          {effectiveLoading ? <LoadingBox /> : null}
          {!effectiveLoading && visibleError ? (
            <ErrorRetryBox message={visibleError} onRetry={reload} />
          ) : null}

          {!effectiveLoading && !visibleError && visibleData ? (
            <>
              <View style={styles.kpiGrid}>
                <View style={styles.kpiTile}>
                  <Text style={styles.kpiLabel}>Tổng thu</Text>
                  <Text style={[styles.kpiValue, { color: color.success }]}>
                    {formatVnd(visibleData.trongKy.tongThu)}
                  </Text>
                </View>
                <View style={styles.kpiTile}>
                  <Text style={styles.kpiLabel}>Tổng chi</Text>
                  <Text style={[styles.kpiValue, { color: color.warning }]}>
                    {formatVnd(visibleData.trongKy.tongChi)}
                  </Text>
                </View>
                <View style={styles.kpiTile}>
                  <Text style={styles.kpiLabel}>Chênh lệch</Text>
                  <Text
                    style={[
                      styles.kpiValue,
                      {
                        color:
                          visibleData.trongKy.chenhLech >= 0 ? color.primary : color.error,
                      },
                    ]}
                  >
                    {formatVnd(visibleData.trongKy.chenhLech)}
                  </Text>
                </View>
                <View style={styles.kpiTile}>
                  <Text style={styles.kpiLabel}>Công nợ phải thu</Text>
                  <Text
                    style={[
                      styles.kpiValue,
                      {
                        color:
                          visibleData.hienTai.tongCongNo > 0 ? color.error : color.text,
                      },
                    ]}
                  >
                    {formatVnd(visibleData.hienTai.tongCongNo)}
                  </Text>
                </View>
              </View>

              <Card>
                <SectionHeader
                  title="Thu chi trong kỳ"
                  subtitle={`${visibleData.boLoc.tenNhaTro ?? 'Tất cả nhà trọ'} · ${periodLabel}`}
                />
                <KeyValueRow
                  label="Thực thu phiếu báo phí"
                  value={formatVnd(visibleData.trongKy.thucThuPhieu)}
                />
                <KeyValueRow
                  label="Tiền mặt / Chuyển khoản"
                  value={`${formatVnd(visibleData.trongKy.thucThuTienMat)} / ${formatVnd(visibleData.trongKy.thucThuChuyenKhoan)}`}
                />
                <KeyValueRow
                  label="Tiền cọc đã dùng (thanh lý)"
                  value={formatVnd(visibleData.trongKy.tienCocDaDung)}
                />
                <KeyValueRow label="Thu khác" value={formatVnd(visibleData.trongKy.thuKhac)} />
                <KeyValueRow label="Chi khác" value={formatVnd(visibleData.trongKy.chiKhac)} />
                <KeyValueRow
                  label="Chi phí sự cố (Chủ trọ chịu)"
                  value={formatVnd(visibleData.trongKy.chiPhiSuCo)}
                />
                {visibleData.trongKy.tienCocDaDung < 0 ? (
                  <InfoBanner message="Tiền cọc đã dùng âm do kỳ này có phiếu thanh lý hoàn thêm tiền phòng/chi trả cho khách." />
                ) : null}
              </Card>

              <Card>
                <SectionHeader
                  title="Tình hình hiện tại"
                  subtitle="Số liệu tức thời, không thay đổi theo bộ lọc ngày"
                />
                <KeyValueRow
                  label="Phiếu còn nợ / Quá hạn"
                  value={`${visibleData.hienTai.soPhieuConNo} phiếu (${visibleData.hienTai.soPhieuQuaHan} quá hạn)`}
                />
                <KeyValueRow
                  label="Tiền cọc đang giữ"
                  value={formatVnd(visibleData.hienTai.tienCocDangGiu)}
                />
                <KeyValueRow
                  label="Sự cố đang mở"
                  value={`${visibleData.hienTai.soSuCoDangMo} yêu cầu`}
                />
                <KeyValueRow
                  label="Tình trạng phòng"
                  value={`${visibleData.hienTai.thongKePhong.dangThue}/${visibleData.hienTai.thongKePhong.tongSoPhong} đang thuê (${visibleData.hienTai.thongKePhong.tyLeLapDay}%)`}
                />
                <Text style={styles.roomBreakdown}>
                  Trống: {visibleData.hienTai.thongKePhong.trong} · Giữ chỗ:{' '}
                  {visibleData.hienTai.thongKePhong.daGiuCho} · Đang thuê:{' '}
                  {visibleData.hienTai.thongKePhong.dangThue} · Tạm ngừng:{' '}
                  {visibleData.hienTai.thongKePhong.tamNgung}
                </Text>
              </Card>

              {visibleData.theoNhaTro.length > 1 ? (
                <>
                  <SectionHeader title="Chi tiết theo từng nhà trọ" />
                  {visibleData.theoNhaTro.map((h) => (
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

const { color, space, radius } = theme;
const styles = StyleSheet.create({
  kpiGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 10,
  },
  kpiTile: {
    flexBasis: '48%',
    flexGrow: 1,
    backgroundColor: color.surface,
    borderWidth: 1,
    borderColor: color.border,
    borderRadius: radius.lg,
    padding: 14,
    gap: 4,
  },
  kpiLabel: {
    fontSize: 13,
    fontWeight: '500',
    color: color.subtle,
  },
  kpiValue: {
    fontSize: 18,
    fontWeight: '700',
    fontVariant: ['tabular-nums'],
  },
  chipRow: { flexDirection: 'row', flexWrap: 'wrap', gap: space.small },
  dateRow: { flexDirection: 'row', flexWrap: 'wrap', gap: space.small },
  dateCol: { flexBasis: 224, flexGrow: 1 },
  roomBreakdown: { fontSize: 14, color: color.muted, lineHeight: 20 },
  houseName: { fontSize: 17, fontWeight: '700', color: color.text },
});
