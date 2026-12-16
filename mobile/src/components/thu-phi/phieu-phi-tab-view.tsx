import { LoaiPhieu, TrangThaiPhieuBaoPhi } from '@lvtn/shared';
import { Pressable, ScrollView, Text, View } from 'react-native';

import { Button } from '@/components/auth-ui';
import { Card, Chip, EmptyBox, SectionHeader, StatusBadge } from '@/components/property-ui';
import {
  formatKyThangVi,
  formatVnd,
  getInvoiceRefundAmount,
  getPhieuStatusMeta,
  isLiquidationRefundInvoice,
  isLiquidationZeroSettlement,
  type HopDongChuaCoPhieuDto,
  type KyTruocConSotDto,
  type PhieuSummaryDto,
} from '@/lib/billing-api';
import { formatDateVi } from '@/lib/contract-api';
import { formatTenPhongDisplay, type StatusMeta } from '@/lib/property-api';
import { STATUS_TONES } from '@/lib/theme';

import { thuPhiViewStyles as styles } from './styles';

export type PhieuFilter =
  | 'ALL'
  | 'CHUA_LAP'
  | 'NHAP'
  | 'DA_PHAT_HANH'
  | 'THIEU_CHI_SO'
  | 'THANH_LY';

const UNCREATED_BADGE_META: StatusMeta = {
  label: 'Chưa lập',
  ...STATUS_TONES.info,
};

function renderInvoiceCard(item: PhieuSummaryDto, onOpenInvoice: (maPhieu: number) => void) {
  return (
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
  );
}

export function PhieuPhiTabView({
  kyThang,
  items,
  eligibleContracts,
  kyTruocConSot = [],
  filter,
  onSelectFilter,
  onSelectKyThang,
  onCreateManual,
  creatingContractId = null,
  onCreateBatch,
  creatingBatch = false,
  onOpenInvoice,
  onPressPublishBatch,
  onOpenMissingMeterPeriod,
  publishingBatch = false,
}: {
  kyThang: string;
  items: PhieuSummaryDto[];
  eligibleContracts: HopDongChuaCoPhieuDto[];
  kyTruocConSot?: KyTruocConSotDto[];
  filter: PhieuFilter;
  onSelectFilter: (next: PhieuFilter) => void;
  onSelectKyThang?: (kyThang: string) => void;
  onCreateManual: (maHopDong: number) => void;
  creatingContractId?: number | null;
  onCreateBatch?: () => void;
  creatingBatch?: boolean;
  onOpenInvoice: (maPhieu: number) => void;
  onPressPublishBatch?: () => void;
  onOpenMissingMeterPeriod?: () => void;
  publishingBatch?: boolean;
}) {
  const uncreatedCount = eligibleContracts.length;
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
  const totalCount = items.length + uncreatedCount;

  const otherMissedMonths = kyTruocConSot.filter(
    (item) => item.kyThang !== kyThang && item.tongCanXuLy > 0,
  );
  const totalMissedInvoices = otherMissedMonths.reduce((sum, item) => sum + item.tongCanXuLy, 0);
  const busy = creatingBatch || creatingContractId !== null || publishingBatch;

  const filteredPhieu =
    filter === 'CHUA_LAP'
      ? []
      : items.filter((item) => {
          if (filter === 'NHAP') return item.trangThai === TrangThaiPhieuBaoPhi.NHAP;
          if (filter === 'DA_PHAT_HANH') return item.trangThai === TrangThaiPhieuBaoPhi.DA_PHAT_HANH;
          if (filter === 'THIEU_CHI_SO') return item.thieuChiSo;
          if (filter === 'THANH_LY') return item.loaiPhieu === LoaiPhieu.THANH_LY;
          return true;
        });

  const visibleUncreated =
    filter === 'ALL' || filter === 'CHUA_LAP' ? eligibleContracts : [];
  const draftPhieu = filteredPhieu.filter((p) => p.trangThai === TrangThaiPhieuBaoPhi.NHAP);
  const nonDraftPhieu = filteredPhieu.filter((p) => p.trangThai !== TrangThaiPhieuBaoPhi.NHAP);

  return (
    <View style={styles.sectionStack}>
      {otherMissedMonths.length > 0 ? (
        <View style={styles.missedBanner}>
          <Text style={styles.missedTitle}>
            Còn {totalMissedInvoices} phiếu ở {otherMissedMonths.length} kỳ trước chưa xong
          </Text>
          <Text style={styles.missedSub}>
            Chạm vào tháng để kiểm tra, lập nốt hoặc phát hành:
          </Text>
          <ScrollView
            horizontal
            showsHorizontalScrollIndicator={false}
            contentContainerStyle={styles.missedChipRow}
          >
            {otherMissedMonths.map((item) => (
              <Pressable
                key={item.kyThang}
                accessibilityRole="button"
                disabled={busy || !onSelectKyThang}
                onPress={() => onSelectKyThang?.(item.kyThang)}
                style={({ pressed }) => [
                  styles.missedChip,
                  pressed && styles.missedChipPressed,
                ]}
              >
                <Text style={styles.missedChipText}>
                  {formatKyThangVi(item.kyThang)} ({item.tongCanXuLy})
                </Text>
              </Pressable>
            ))}
          </ScrollView>
        </View>
      ) : null}

      <SectionHeader title={`Phiếu báo phí ${formatKyThangVi(kyThang)}`} />

      {onCreateBatch && uncreatedCount >= 2 ? (
        <Button
          title={
            creatingBatch
              ? 'Đang lập nháp hàng loạt…'
              : `Lập nháp tất cả (${uncreatedCount} phòng)`
          }
          disabled={busy}
          onPress={onCreateBatch}
        />
      ) : null}

      {onPressPublishBatch && readyPublishCount >= 1 ? (
        <Button
          title={
            publishingBatch
              ? 'Đang phát hành…'
              : `Phát hành nhanh (${readyPublishCount} phiếu đủ chỉ số)`
          }
          variant="soft"
          disabled={busy}
          onPress={onPressPublishBatch}
        />
      ) : null}

      {onOpenMissingMeterPeriod && missingMeterCount >= 1 ? (
        <Button
          title={`Chốt chỉ số cho kỳ phiếu này (${missingMeterCount} phiếu thiếu)`}
          secondary
          disabled={busy}
          onPress={onOpenMissingMeterPeriod}
        />
      ) : null}

      {totalCount > 0 ? (
        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          contentContainerStyle={styles.filterScrollRow}
        >
          <Chip
            label={`Tất cả (${totalCount})`}
            selected={filter === 'ALL'}
            onPress={() => onSelectFilter('ALL')}
          />
          <Chip
            label={`Chưa lập (${uncreatedCount})`}
            selected={filter === 'CHUA_LAP'}
            onPress={() => onSelectFilter('CHUA_LAP')}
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

      {filteredPhieu.length === 0 && visibleUncreated.length === 0 ? (
        <EmptyBox
          icon={{ ios: 'doc.text', android: 'receipt_long' }}
          title="Chưa có phiếu báo phí phù hợp"
        />
      ) : (
        <>
          {draftPhieu.map((item) => renderInvoiceCard(item, onOpenInvoice))}
          {visibleUncreated.map((hd) => {
            const isCreatingThis = creatingContractId === hd.maHopDong;
            return (
              <Card
                key={`uncreated-${hd.maHopDong}`}
                onPress={busy ? undefined : () => onCreateManual(hd.maHopDong)}
              >
                <View style={styles.rowBetween}>
                  <View style={styles.flexOne}>
                    <Text style={styles.cardTitle}>
                      {formatTenPhongDisplay(hd.tenPhong)}
                      {hd.khuDay ? ` (${hd.khuDay})` : ''}
                    </Text>
                    <Text style={styles.cardSub}>
                      {hd.nguoiDungTen ?? 'Chưa có tên người đứng'}
                    </Text>
                  </View>
                  <StatusBadge
                    meta={
                      isCreatingThis
                        ? { label: 'Đang lập nháp…', ...STATUS_TONES.info }
                        : UNCREATED_BADGE_META
                    }
                  />
                </View>
                <Text style={styles.primaryAction}>
                  {isCreatingThis ? 'Đang tạo phiếu nháp…' : 'Chạm để lập phiếu nháp →'}
                </Text>
              </Card>
            );
          })}
          {nonDraftPhieu.map((item) => renderInvoiceCard(item, onOpenInvoice))}
        </>
      )}
    </View>
  );
}
