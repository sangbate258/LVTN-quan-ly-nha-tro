import { CachTinhDichVu, LoaiDichVu } from '@lvtn/shared';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';

import { theme } from '@/components/auth-ui';
import { InfoBanner } from '@/components/property-ui';
import { formatTenPhongDisplay, type ActiveRoomOptionDto } from '@/lib/property-api';

export interface MeterRequirementCheck {
  loaiDichVu: LoaiDichVu;
  cachTinh: CachTinhDichVu;
}

export function ServiceRoomPicker({
  rooms,
  selectedHopDongIds,
  onChange,
  meterRequirements,
  disabled = false,
  title = 'Áp dụng cho phòng đang thuê',
  maxListHeight,
}: {
  rooms: ActiveRoomOptionDto[];
  selectedHopDongIds: number[];
  onChange: (nextIds: number[]) => void;
  meterRequirements: MeterRequirementCheck[];
  disabled?: boolean;
  title?: string;
  maxListHeight?: number;
}) {
  const selectedSet = new Set(selectedHopDongIds);
  const editableRooms = rooms.filter((r) => !r.dangLapThanhLy);
  const allEditableSelected =
    editableRooms.length > 0 && editableRooms.every((r) => selectedSet.has(r.maHopDong));

  function toggleAll() {
    if (disabled || editableRooms.length === 0) return;
    // Giữ nguyên trạng thái của các hợp đồng đang lập thanh lý (khóa), chỉ bật/tắt nhóm hợp đồng mở.
    const lockedSelected = rooms
      .filter((r) => r.dangLapThanhLy && selectedSet.has(r.maHopDong))
      .map((r) => r.maHopDong);
    if (allEditableSelected) {
      onChange(lockedSelected);
    } else {
      onChange([...lockedSelected, ...editableRooms.map((r) => r.maHopDong)]);
    }
  }

  function toggleOne(room: ActiveRoomOptionDto) {
    if (disabled || room.dangLapThanhLy) return;
    if (selectedSet.has(room.maHopDong)) {
      onChange(selectedHopDongIds.filter((id) => id !== room.maHopDong));
    } else {
      onChange([...selectedHopDongIds, room.maHopDong]);
    }
  }

  const needDienInit = meterRequirements.some(
    (req) => req.loaiDichVu === LoaiDichVu.DIEN && req.cachTinh === CachTinhDichVu.THEO_CHI_SO,
  );
  const needNuocInit = meterRequirements.some(
    (req) => req.loaiDichVu === LoaiDichVu.NUOC && req.cachTinh === CachTinhDichVu.THEO_CHI_SO,
  );

  const missingDienRooms = needDienInit
    ? rooms
        .filter((r) => selectedSet.has(r.maHopDong) && !r.coChiSoDienBanDau)
        .map((r) => formatTenPhongDisplay(r.tenPhong, true))
    : [];
  const missingNuocRooms = needNuocInit
    ? rooms
        .filter((r) => selectedSet.has(r.maHopDong) && !r.coChiSoNuocBanDau)
        .map((r) => formatTenPhongDisplay(r.tenPhong, true))
    : [];

  return (
    <View style={styles.wrap}>
      <View style={styles.headerRow}>
        <Text style={styles.title}>
          {title}
          {rooms.length > 0 ? ` (${selectedHopDongIds.length}/${rooms.length})` : ''}
        </Text>
        {editableRooms.length > 0 ? (
          <Pressable
            accessibilityRole="checkbox"
            accessibilityState={{ checked: allEditableSelected, disabled }}
            hitSlop={6}
            disabled={disabled}
            onPress={toggleAll}
            style={styles.selectAllBtn}
          >
            <View style={[styles.checkbox, allEditableSelected && styles.checkboxChecked]}>
              {allEditableSelected ? <Text style={styles.checkboxMark}>✓</Text> : null}
            </View>
            <Text style={styles.selectAllLabel}>Chọn tất cả</Text>
          </Pressable>
        ) : null}
      </View>

      {rooms.length === 0 ? (
        <Text style={styles.emptyText}>
          Chưa có phòng đang thuê; bạn có thể áp dụng sau khi lập hợp đồng.
        </Text>
      ) : (
        <View style={styles.listBox}>
          {(() => {
            const roomRows = rooms.map((room, index) => {
              const checked = selectedSet.has(room.maHopDong);
              const rowDisabled = disabled || room.dangLapThanhLy;
              return (
                <Pressable
                  key={room.maHopDong}
                  accessibilityRole="checkbox"
                  accessibilityState={{ checked, disabled: rowDisabled }}
                  disabled={rowDisabled}
                  onPress={() => toggleOne(room)}
                  style={({ pressed }) => [
                    styles.row,
                    index > 0 && styles.rowBorder,
                    checked && styles.rowSelected,
                    rowDisabled && styles.rowDisabled,
                    pressed && !rowDisabled && styles.rowPressed,
                  ]}
                >
                  <View style={[styles.checkbox, checked && styles.checkboxChecked]}>
                    {checked ? <Text style={styles.checkboxMark}>✓</Text> : null}
                  </View>
                  <View style={styles.rowTextWrap}>
                    <Text style={styles.roomName}>
                      {formatTenPhongDisplay(room.tenPhong)}
                      {room.khuDay ? ` · ${room.khuDay}` : ''}
                    </Text>
                    <Text style={styles.roomMeta}>
                      {room.nguoiDungTen || 'Chưa có người đứng tên'} · {room.soThanhVien} người
                      {room.dangLapThanhLy ? ' · Đang lập thanh lý' : ''}
                    </Text>
                  </View>
                </Pressable>
              );
            });
            return maxListHeight ? (
              <ScrollView nestedScrollEnabled style={{ maxHeight: maxListHeight }}>
                {roomRows}
              </ScrollView>
            ) : (
              roomRows
            );
          })()}
        </View>
      )}

      {missingDienRooms.length > 0 ? (
        <InfoBanner
          message={`${missingDienRooms.join(', ')} chưa có chỉ số điện ban đầu; vào Cập nhật hợp đồng của phòng để bổ sung trước khi chốt chỉ số.`}
        />
      ) : null}
      {missingNuocRooms.length > 0 ? (
        <InfoBanner
          message={`${missingNuocRooms.join(', ')} chưa có chỉ số nước ban đầu; vào Cập nhật hợp đồng của phòng để bổ sung trước khi chốt chỉ số.`}
        />
      ) : null}
    </View>
  );
}

const { color, font, radius, space } = theme;
const styles = StyleSheet.create({
  wrap: {
    gap: space.small,
  },
  headerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: space.small,
  },
  title: {
    flex: 1,
    fontSize: 14,
    fontWeight: '600',
    color: color.secondaryText,
  },
  selectAllBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingVertical: 2,
  },
  selectAllLabel: {
    fontSize: 13,
    fontWeight: '600',
    color: color.primary,
  },
  emptyText: {
    fontSize: font.label,
    color: color.muted,
  },
  listBox: {
    borderWidth: 1,
    borderColor: color.cardBorder,
    borderRadius: radius.md,
    backgroundColor: color.surface,
    overflow: 'hidden',
  },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    paddingHorizontal: 12,
    paddingVertical: 10,
  },
  rowBorder: {
    borderTopWidth: 1,
    borderTopColor: color.divider,
  },
  rowSelected: {
    backgroundColor: color.surfaceTint,
  },
  rowPressed: {
    backgroundColor: color.surfaceMuted,
  },
  rowDisabled: {
    opacity: 0.55,
  },
  checkbox: {
    width: 20,
    height: 20,
    borderRadius: 6,
    borderWidth: 1.5,
    borderColor: color.inputBorder,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: color.surface,
  },
  checkboxChecked: {
    borderColor: color.primary,
    backgroundColor: color.primary,
  },
  checkboxMark: {
    color: color.white,
    fontSize: 12,
    fontWeight: '700',
  },
  rowTextWrap: {
    flex: 1,
    gap: 2,
  },
  roomName: {
    fontSize: 14,
    fontWeight: '600',
    color: color.text,
  },
  roomMeta: {
    fontSize: 12,
    color: color.muted,
  },
});
