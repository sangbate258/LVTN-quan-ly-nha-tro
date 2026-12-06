// SCR-62
import { Modal, ScrollView, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { Body, Button, theme } from '@/components/auth-ui';
import { Card } from '@/components/property-ui';
import {
  formatDateTimeVi,
  formatDateVi,
  type NhatKyThayDoiDto,
} from '@/lib/contract-api';
import { formatVnd } from '@/lib/property-api';

function readString(obj: Record<string, unknown>, key: string): string {
  const val = obj[key];
  return typeof val === 'string' ? val : '';
}

function readNumber(obj: Record<string, unknown>, key: string): number | null {
  const val = obj[key];
  return typeof val === 'number' ? val : null;
}

function summarizeMeterChanges(before: Record<string, unknown>, after: Record<string, unknown>): string[] {
  const lines: string[] = [];
  const oldDien = readNumber(before, 'chiSoDien');
  const newDien = readNumber(after, 'chiSoDien');
  if (oldDien !== newDien) {
    lines.push(`Chỉ số điện: ${oldDien ?? '—'} -> ${newDien ?? '—'}`);
  }
  const oldNuoc = readNumber(before, 'chiSoNuoc');
  const newNuoc = readNumber(after, 'chiSoNuoc');
  if (oldNuoc !== newNuoc) {
    lines.push(`Chỉ số nước: ${oldNuoc ?? '—'} -> ${newNuoc ?? '—'}`);
  }
  if (JSON.stringify(before.hinhAnhDien ?? []) !== JSON.stringify(after.hinhAnhDien ?? [])) {
    lines.push('Cập nhật ảnh công tơ điện');
  }
  if (JSON.stringify(before.hinhAnhNuoc ?? []) !== JSON.stringify(after.hinhAnhNuoc ?? [])) {
    lines.push('Cập nhật ảnh công tơ nước');
  }
  return lines.length > 0 ? lines : ['Đã cập nhật chỉ số điện nước'];
}

function summarizeInvoiceChanges(before: Record<string, unknown>, after: Record<string, unknown>): string[] {
  const lines: string[] = [];
  const oldTotal = readNumber(before, 'tongTien');
  const newTotal = readNumber(after, 'tongTien');
  if (oldTotal !== null && newTotal !== null && oldTotal !== newTotal) {
    lines.push(`Tổng tiền phiếu: ${formatVnd(oldTotal)} -> ${formatVnd(newTotal)}`);
  }
  if (JSON.stringify(before.ghiChu ?? null) !== JSON.stringify(after.ghiChu ?? null)) {
    lines.push('Cập nhật ghi chú phiếu');
  }

  const oldItems = (Array.isArray(before.chiTiet) ? before.chiTiet : []) as Record<string, unknown>[];
  const newItems = (Array.isArray(after.chiTiet) ? after.chiTiet : []) as Record<string, unknown>[];
  const oldById = new Map<number, Record<string, unknown>>();
  for (const item of oldItems) {
    const id = readNumber(item, 'maChiTiet');
    if (id !== null) oldById.set(id, item);
  }
  const seenIds = new Set<number>();
  for (const item of newItems) {
    const id = readNumber(item, 'maChiTiet');
    const name = readString(item, 'noiDung') || 'Khoản mục';
    const nextAmt = readNumber(item, 'soTien');
    if (id !== null && oldById.has(id)) {
      seenIds.add(id);
      const prevAmt = readNumber(oldById.get(id)!, 'soTien');
      if (prevAmt !== null && nextAmt !== null && prevAmt !== nextAmt) {
        lines.push(`${name}: ${formatVnd(prevAmt)} -> ${formatVnd(nextAmt)}`);
      }
    } else if (nextAmt !== null) {
      lines.push(`Thêm khoản “${name}”: ${formatVnd(nextAmt)}`);
    }
  }
  for (const [id, oldItem] of oldById.entries()) {
    if (!seenIds.has(id)) {
      const name = readString(oldItem, 'noiDung') || 'Khoản điều chỉnh';
      lines.push(`Xóa khoản “${name}”`);
    }
  }
  return lines.length > 0 ? lines : ['Đã điều chỉnh thông tin phiếu báo phí'];
}

function summarizeChanges(before: Record<string, unknown>, after: Record<string, unknown>): string[] {
  if ('chiSoDien' in before || 'chiSoNuoc' in before || 'chiSoDien' in after || 'chiSoNuoc' in after) {
    return summarizeMeterChanges(before, after);
  }
  if ('chiTiet' in before || 'chiTiet' in after || ('tongTien' in before && 'tongTien' in after)) {
    return summarizeInvoiceChanges(before, after);
  }

  const lines: string[] = [];

  const oldEnd = readString(before, 'ngayKetThuc');
  const newEnd = readString(after, 'ngayKetThuc');
  if (oldEnd && newEnd && oldEnd !== newEnd) {
    lines.push(`Ngày kết thúc: ${formatDateVi(oldEnd)} -> ${formatDateVi(newEnd)}`);
  }

  const oldRent = readNumber(before, 'giaThue');
  const newRent = readNumber(after, 'giaThue');
  if (oldRent !== null && newRent !== null && oldRent !== newRent) {
    lines.push(`Giá thuê: ${formatVnd(oldRent)} -> ${formatVnd(newRent)}`);
  }

  if (JSON.stringify(before.dieuKhoanKhac ?? null) !== JSON.stringify(after.dieuKhoanKhac ?? null)) {
    lines.push('Cập nhật điều khoản khác');
  }

  if (
    JSON.stringify(before.ghiChuBanGiaoNhan ?? null) !==
      JSON.stringify(after.ghiChuBanGiaoNhan ?? null) ||
    JSON.stringify(before.hinhAnhBanGiaoNhan ?? []) !==
      JSON.stringify(after.hinhAnhBanGiaoNhan ?? [])
  ) {
    lines.push('Cập nhật biên bản / ảnh bàn giao nhận phòng');
  }

  if (JSON.stringify(before.dichVu ?? []) !== JSON.stringify(after.dichVu ?? [])) {
    lines.push('Cập nhật dịch vụ áp dụng hoặc số suất');
  }

  if (JSON.stringify(before.chiSoBanDau ?? null) !== JSON.stringify(after.chiSoBanDau ?? null)) {
    lines.push('Cập nhật chỉ số điện / nước ban đầu');
  }

  if (JSON.stringify(before.thanhVien ?? []) !== JSON.stringify(after.thanhVien ?? [])) {
    const oldMembers = (Array.isArray(before.thanhVien) ? before.thanhVien : []) as Record<
      string,
      unknown
    >[];
    const newMembers = (Array.isArray(after.thanhVien) ? after.thanhVien : []) as Record<
      string,
      unknown
    >[];
    const oldActive = oldMembers.filter((m) => m.ngayRoi == null).length;
    const newActive = newMembers.filter((m) => m.ngayRoi == null).length;
    const oldSigner = oldMembers.find((m) => m.laNguoiDungTen === true)?.hoTen;
    const newSigner = newMembers.find((m) => m.laNguoiDungTen === true)?.hoTen;

    if (oldSigner && newSigner && oldSigner !== newSigner) {
      lines.push(`Đổi người đứng tên: ${String(oldSigner)} -> ${String(newSigner)}`);
    } else if (oldActive !== newActive) {
      lines.push(`Thay đổi thành viên đang ở: ${oldActive} -> ${newActive} người`);
    } else {
      lines.push('Cập nhật thông tin thành viên hợp đồng');
    }
  }

  if (JSON.stringify(before.hinhAnhChungTu ?? []) !== JSON.stringify(after.hinhAnhChungTu ?? [])) {
    lines.push('Cập nhật ảnh chứng từ hợp đồng');
  }

  return lines.length > 0 ? lines : ['Đã chỉnh sửa thông tin hợp đồng'];
}

export function AuditLogModal({
  visible,
  logs,
  title = 'Nhật ký thay đổi hợp đồng',
  emptyText = 'Chưa có lần chỉnh sửa nào.',
  onClose,
}: {
  visible: boolean;
  logs: NhatKyThayDoiDto[];
  title?: string;
  emptyText?: string;
  onClose: () => void;
}) {
  if (!visible) return null;

  return (
    <Modal visible transparent onRequestClose={onClose}>
      <SafeAreaView style={styles.overlay}>
        <View style={styles.center}>
          <View accessibilityViewIsModal style={styles.dialog}>
            <Text accessibilityRole="header" style={styles.title}>
              {title}
            </Text>
            <ScrollView style={styles.list} contentContainerStyle={styles.listContent}>
              {logs.length === 0 ? (
                <Body>{emptyText}</Body>
              ) : (
                logs.map((log) => {
                  const changes = summarizeChanges(log.duLieuTruoc, log.duLieuSau);
                  return (
                    <Card key={log.maNhatKy}>
                      <View style={styles.metaRow}>
                        <Text style={styles.actor}>{log.tenNguoiThucHien}</Text>
                        <Text style={styles.time}>{formatDateTimeVi(log.ngayTao)}</Text>
                      </View>
                      {log.lyDo ? (
                        <Text style={styles.reason}>Lý do: {log.lyDo}</Text>
                      ) : null}
                      <View style={styles.bullets}>
                        {changes.map((line, index) => (
                          <Text key={`${index}-${line}`} style={styles.changeLine}>
                            • {line}
                          </Text>
                        ))}
                      </View>
                    </Card>
                  );
                })
              )}
            </ScrollView>
            <Button title="Đóng" secondary onPress={onClose} />
          </View>
        </View>
      </SafeAreaView>
    </Modal>
  );
}

const { color, font, space } = theme;
const styles = StyleSheet.create({
  overlay: { flex: 1, backgroundColor: 'rgba(15, 23, 42, 0.45)' },
  center: { flex: 1, justifyContent: 'center', alignItems: 'center', padding: space.medium },
  dialog: {
    width: '100%',
    maxWidth: 460,
    maxHeight: '86%',
    borderRadius: theme.radius.xl,
    backgroundColor: color.surface,
    padding: space.large,
    gap: space.medium,
    ...theme.shadow.modal,
  },
  title: { fontSize: 22, fontWeight: '700', color: color.text },
  list: { flexGrow: 0, maxHeight: 420 },
  listContent: { gap: space.small },
  metaRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', gap: 8 },
  actor: { fontSize: 15, fontWeight: '700', color: color.text, flex: 1 },
  time: { fontSize: 13, color: color.muted },
  reason: { fontSize: 14, fontWeight: '600', color: color.primary },
  bullets: { gap: 4 },
  changeLine: { fontSize: font.body - 1, color: color.text },
});
