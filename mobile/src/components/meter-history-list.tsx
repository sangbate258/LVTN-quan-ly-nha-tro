import { LoaiGhiNhanChiSo, TrangThaiDuyet } from '@lvtn/shared';
import { Image } from 'expo-image';
import { useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { Body, theme } from '@/components/auth-ui';
import { ImageViewerModal } from '@/components/image-attachment-list';
import { Card, StatusBadge } from '@/components/property-ui';
import { resolveUploadUrl } from '@/lib/api';
import { formatKyThangVi, type ChiSoHistoryItemDto } from '@/lib/billing-api';
import { formatDateVi } from '@/lib/contract-api';
import { STATUS_TONES } from '@/lib/theme';

function getReadingTitle(item: ChiSoHistoryItemDto): string {
  if (item.loaiGhiNhan === LoaiGhiNhanChiSo.BAN_DAU) {
    return 'Chỉ số ban đầu nhận phòng';
  }
  if (item.loaiGhiNhan === LoaiGhiNhanChiSo.TRA_PHONG) {
    return 'Chỉ số cuối khi trả phòng';
  }
  return item.kyThang ? formatKyThangVi(item.kyThang) : 'Chốt định kỳ';
}

function formatMeterValue(
  label: string,
  unit: string,
  value: number,
  prevValue: number | null,
  usage: number | null,
): string {
  if (prevValue !== null) {
    const deltaText = usage !== null && usage >= 0 ? ` (+${usage} ${unit})` : '';
    return `${label}: ${prevValue} → ${value} ${unit}${deltaText}`;
  }
  return `${label}: ${value} ${unit}`;
}

export function MeterHistoryList({
  items,
  emptyText = 'Chưa có lịch sử chỉ số điện nước.',
  onPressPeriodicItem,
}: {
  items: ChiSoHistoryItemDto[];
  emptyText?: string;
  onPressPeriodicItem?: (item: ChiSoHistoryItemDto) => void;
}) {
  const [preview, setPreview] = useState<{ uris: string[]; index: number } | null>(null);

  if (items.length === 0) {
    return (
      <Card tone="muted">
        <Body>{emptyText}</Body>
      </Card>
    );
  }

  return (
    <View style={styles.list}>
      {items.map((item) => {
        const photos = [...item.hinhAnhDien, ...item.hinhAnhNuoc];
        const status = item.trangThai ?? TrangThaiDuyet.DA_DUYET;
        const canPress = Boolean(
          onPressPeriodicItem && item.loaiGhiNhan === LoaiGhiNhanChiSo.DINH_KY && item.kyThang,
        );

        const bodyContent = (
          <>
            <View style={styles.headerRow}>
              <Text style={styles.title}>{getReadingTitle(item)}</Text>
              <Text style={styles.dateText}>{formatDateVi(item.ngayGhi)}</Text>
            </View>

            {status === TrangThaiDuyet.CHO_DUYET ? (
              <View style={styles.statusRow}>
                <StatusBadge meta={{ label: 'Chờ duyệt', ...STATUS_TONES.warning }} />
                {item.tenNguoiGui ? (
                  <Text style={styles.senderText}>Khách gửi: {item.tenNguoiGui}</Text>
                ) : null}
              </View>
            ) : status === TrangThaiDuyet.TU_CHOI ? (
              <View style={styles.statusRow}>
                <StatusBadge meta={{ label: 'Từ chối', ...STATUS_TONES.error }} />
                {item.tenNguoiGui ? (
                  <Text style={styles.senderText}>Khách gửi: {item.tenNguoiGui}</Text>
                ) : null}
              </View>
            ) : item.tenNguoiGui ? (
              <Text style={styles.senderText}>Khách gửi: {item.tenNguoiGui}</Text>
            ) : null}

            {status === TrangThaiDuyet.TU_CHOI && item.lyDoTuChoi ? (
              <Text style={styles.rejectReason}>Lý do từ chối: {item.lyDoTuChoi}</Text>
            ) : null}

            {item.chiSoDien !== null ? (
              <Text style={styles.metricText}>
                {formatMeterValue(
                  'Điện',
                  'kWh',
                  item.chiSoDien,
                  item.chiSoDienTruoc,
                  item.tieuThuDien,
                )}
              </Text>
            ) : null}

            {item.chiSoNuoc !== null ? (
              <Text style={styles.metricText}>
                {formatMeterValue(
                  'Nước',
                  'm³',
                  item.chiSoNuoc,
                  item.chiSoNuocTruoc,
                  item.tieuThuNuoc,
                )}
              </Text>
            ) : null}
          </>
        );

        return (
          <Card key={item.maChiSo}>
            {canPress ? (
              <Pressable
                accessibilityRole="button"
                onPress={() => onPressPeriodicItem?.(item)}
                style={({ pressed }) => [styles.bodyPress, pressed && styles.bodyPressed]}
              >
                {bodyContent}
              </Pressable>
            ) : (
              <View style={styles.bodyPress}>{bodyContent}</View>
            )}

            {photos.length > 0 ? (
              <View style={styles.photoRow}>
                {photos.slice(0, 4).map((uri, idx) => (
                  <Pressable
                    key={`${uri}-${idx}`}
                    accessibilityRole="button"
                    accessibilityLabel={`Xem ảnh công tơ ${idx + 1}`}
                    onPress={() => setPreview({ uris: photos, index: idx })}
                  >
                    <Image
                      source={{ uri: resolveUploadUrl(uri) }}
                      contentFit="cover"
                      style={styles.thumb}
                      accessibilityLabel={`Ảnh công tơ ${idx + 1}`}
                    />
                  </Pressable>
                ))}
                <Pressable
                  accessibilityRole="button"
                  onPress={() => setPreview({ uris: photos, index: 0 })}
                >
                  <Text style={styles.linkText}>Xem ảnh ({photos.length})</Text>
                </Pressable>
              </View>
            ) : null}

            {canPress && (item.coTheSua || status === TrangThaiDuyet.CHO_DUYET) ? (
              <Pressable
                accessibilityRole="button"
                onPress={() => onPressPeriodicItem?.(item)}
                style={({ pressed }) => pressed && styles.bodyPressed}
              >
                <Text style={styles.hintText}>
                  {status === TrangThaiDuyet.CHO_DUYET
                    ? 'Chạm để duyệt hoặc từ chối chỉ số ›'
                    : 'Chạm để xem / chỉnh sửa chỉ số kỳ này ›'}
                </Text>
              </Pressable>
            ) : null}
          </Card>
        );
      })}

      {preview ? (
        <ImageViewerModal
          key={`${preview.index}-${preview.uris.join('|')}`}
          uris={preview.uris}
          initialIndex={preview.index}
          onClose={() => setPreview(null)}
        />
      ) : null}
    </View>
  );
}

const { color, space, radius } = theme;
const styles = StyleSheet.create({
  list: {
    gap: space.small,
  },
  bodyPress: {
    gap: space.small,
  },
  bodyPressed: {
    opacity: 0.78,
  },
  headerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: space.small,
  },
  title: {
    flex: 1,
    fontSize: 15,
    fontWeight: '700',
    color: color.text,
  },
  dateText: {
    fontSize: 13,
    fontWeight: '600',
    color: color.subtle,
    fontVariant: ['tabular-nums'],
  },
  metricText: {
    fontSize: 14,
    color: color.secondaryText,
    fontVariant: ['tabular-nums'],
  },
  photoRow: {
    flexDirection: 'row',
    alignItems: 'center',
    flexWrap: 'wrap',
    gap: space.small,
  },
  thumb: {
    width: 44,
    height: 44,
    borderRadius: radius.sm,
    backgroundColor: color.surfaceMuted,
  },
  linkText: {
    fontSize: 13,
    fontWeight: '600',
    color: color.primary,
  },
  hintText: {
    fontSize: 12,
    fontWeight: '600',
    color: color.primary,
  },
  statusRow: {
    flexDirection: 'row',
    alignItems: 'center',
    flexWrap: 'wrap',
    gap: space.small,
  },
  senderText: {
    fontSize: 12,
    fontWeight: '600',
    color: color.muted,
  },
  rejectReason: {
    fontSize: 13,
    color: color.error,
  },
});
