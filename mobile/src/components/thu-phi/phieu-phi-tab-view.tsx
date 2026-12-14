import { LoaiPhieu, TrangThaiPhieuBaoPhi } from '@lvtn/shared';
import { ScrollView, Text, View } from 'react-native';

import { Button } from '@/components/auth-ui';
import { Card, Chip, EmptyBox, SectionHeader, StatusBadge } from '@/components/property-ui';
import {
  formatKyThangVi,
  formatVnd,
  getInvoiceRefundAmount,
  getPhieuStatusMeta,
  isLiquidationRefundInvoice,
  isLiquidationZeroSettlement,
  type PhieuSummaryDto,
} from '@/lib/billing-api';
import { formatDateVi } from '@/lib/contract-api';
import { formatTenPhongDisplay } from '@/lib/property-api';

import { thuPhiViewStyles as styles } from './styles';

export type PhieuFilter = 'ALL' | 'NHAP' | 'DA_PHAT_HANH' | 'THIEU_CHI_SO' | 'THANH_LY';

export function PhieuPhiTabView({
  kyThang,
  items,
  eligibleCount,
  filter,
  onSelectFilter,
  onOpenCreate,
  onOpenInvoice,
  onPressPublishBatch,
  onOpenMissingMeterPeriod,
  publishingBatch = false,
}: {
  kyThang: string;
  items: PhieuSummaryDto[];
  eligibleCount: number;
  filter: PhieuFilter;
  onSelectFilter: (next: PhieuFilter) => void;
  onOpenCreate: () => void;
  onOpenInvoice: (maPhieu: number) => void;
  onPressPublishBatch?: () => void;
  onOpenMissingMeterPeriod?: () => void;
  publishingBatch?: boolean;
}) {
  const draftCount = items.filter((p) => p.trangThai === TrangThaiPhieuBaoPhi.NHAP).length;
  const readyPublishCount = items.filter(
    (p) =>
      p.trangThai === TrangThaiPhieuBaoPhi.NHAP &&
      p.loaiPhieu === LoaiPhieu.DINH_KY &&
      !p.thieuChiSo,
  ).length;
  const issuedCount = items.filter((p) => p.trangThai === TrangThaiPhieuBaoPhi.DA_PHAT_HANH).length;
  const missingMeterCount = items.filter((p) => p.thieuChiSo).length;
  const liquidationCount = items.filter((p) => p.loaiPhieu === LoaiPhieu.THANH_LY).length;

  const filteredPhieu = items.filter((item) => {
    if (filter === 'NHAP') return item.trangThai === TrangThaiPhieuBaoPhi.NHAP;
    if (filter === 'DA_PHAT_HANH') return item.trangThai === TrangThaiPhieuBaoPhi.DA_PHAT_HANH;
    if (filter === 'THIEU_CHI_SO') return item.thieuChiSo;
    if (filter === 'THANH_LY') return item.loaiPhieu === LoaiPhieu.THANH_LY;
    return true;
  });

  return (
    <View style={styles.sectionStack}>
      <SectionHeader title={`Phiếu báo phí ${formatKyThangVi(kyThang)}`} />

      <Button
        title={
          eligibleCount > 0
            ? `+ Lập phiếu báo phí (${eligibleCount} phòng chưa có)`
            : 'Lập phiếu báo phí'
        }
        onPress={onOpenCreate}
      />

      {onPressPublishBatch && readyPublishCount >= 1 ? (
        <Button
          title={
            publishingBatch
              ? 'Đang phát hành…'
              : `Phát hành nhanh (${readyPublishCount} phiếu đủ chỉ số)`
          }
          variant="soft"
          disabled={publishingBatch}
          onPress={onPressPublishBatch}
        />
      ) : null}

      {onOpenMissingMeterPeriod && missingMeterCount >= 1 ? (
        <Button
          title={`Chốt chỉ số cho kỳ phiếu này (${missingMeterCount} phiếu thiếu)`}
          secondary
          disabled={publishingBatch}
          onPress={onOpenMissingMeterPeriod}
        />
      ) : null}

      {items.length > 0 ? (
        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          contentContainerStyle={styles.filterScrollRow}
        >
          <Chip
            label={`Tất cả (${items.length})`}
            selected={filter === 'ALL'}
            onPress={() => onSelectFilter('ALL')}
          />
          <Chip
            label={`Nháp (${draftCount})`}
            selected={filter === 'NHAP'}
            onPress={() => onSelectFilter('NHAP')}
          />
          <Chip
            label={`Đã phát hành (${issuedCount})`}
            selected={filter === 'DA_PHAT_HANH'}
            onPress={() => onSelectFilter('DA_PHAT_HANH')}
          />
          {missingMeterCount > 0 || filter === 'THIEU_CHI_SO' ? (
            <Chip
              label={`Thiếu chỉ số (${missingMeterCount})`}
              selected={filter === 'THIEU_CHI_SO'}
              onPress={() => onSelectFilter('THIEU_CHI_SO')}
            />
          ) : null}
          {liquidationCount > 0 || filter === 'THANH_LY' ? (
            <Chip
              label={`Thanh lý (${liquidationCount})`}
              selected={filter === 'THANH_LY'}
              onPress={() => onSelectFilter('THANH_LY')}
            />
          ) : null}
        </ScrollView>
      ) : null}

      {filteredPhieu.length === 0 ? (
        <EmptyBox
          icon={{ ios: 'doc.text', android: 'receipt_long' }}
          title="Chưa có phiếu báo phí phù hợp"
        />
      ) : (
        filteredPhieu.map((item) => (
          <Card key={item.maPhieu} onPress={() => onOpenInvoice(item.maPhieu)}>
            <View style={styles.rowBetween}>
              <View style={styles.flexOne}>
                <Text style={styles.cardTitle}>
                  {formatTenPhongDisplay(item.tenPhong)}
                  {item.loaiPhieu === LoaiPhieu.THANH_LY ? ' · Thanh lý' : ''}
                </Text>
                <Text style={styles.cardSub}>
                  {item.nguoiDungTen ?? 'Chưa có tên người đứng'}
                  {item.hanThanhToan ? ` · Hạn ${formatDateVi(item.hanThanhToan)}` : ''}
                </Text>
              </View>
              <StatusBadge meta={getPhieuStatusMeta(item)} />
            </View>

            <View style={styles.amountRow}>
              {isLiquidationRefundInvoice(item) ? (
                <Text style={styles.overpayText}>
                  Hoàn lại cho khách: {formatVnd(getInvoiceRefundAmount(item))}
                </Text>
              ) : isLiquidationZeroSettlement(item) ? (
                <Text style={styles.amountStrong}>Quyết toán: 0 đ (Bù trừ cọc)</Text>
              ) : (
                <>
                  <Text style={styles.amountStrong}>Tổng: {formatVnd(item.tongTien)}</Text>
                  {item.soConThieu > 0 ? (
                    <Text style={item.daQuaHan ? styles.overdueText : styles.dueText}>
                      Còn thiếu: {formatVnd(item.soConThieu)}
                    </Text>
                  ) : null}
                  {item.soTienDu > 0 ? (
                    <Text style={styles.overpayText}>
                      Dư – cần hoàn: {formatVnd(item.soTienDu)}
                    </Text>
                  ) : null}
                </>
              )}
            </View>

            {item.thieuChiSo ? (
              <Text style={styles.warningHint}>
                Thiếu chỉ số: {item.khoanThieuChiSo.join(', ')}
              </Text>
            ) : null}
            {item.daDieuChinh ? (
              <Text style={styles.infoHint}>Đã điều chỉnh sau phát hành</Text>
            ) : null}
          </Card>
        ))
      )}
    </View>
  );
}
