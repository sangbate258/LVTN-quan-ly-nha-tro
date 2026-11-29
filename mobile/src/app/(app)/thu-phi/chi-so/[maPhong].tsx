// SCR-32
import { useFocusEffect, useLocalSearchParams, useRouter } from 'expo-router';
import { useCallback, useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';

import { AuditLogModal } from '@/components/audit-log-modal';
import {
  Body,
  Button,
  FormError,
  FormStatus,
  Screen,
  TextField,
  theme,
} from '@/components/auth-ui';
import { ImageAttachmentList } from '@/components/image-attachment-list';
import {
  Card,
  ErrorRetryBox,
  InfoBanner,
  KeyValueRow,
  LoadingBox,
} from '@/components/property-ui';
import { errorMessage } from '@/lib/api';
import { useAuth } from '@/lib/auth';
import {
  createChiSo,
  currentKyThangVN,
  formatKyThangVi,
  getChiSoDetail,
  listChiSo,
  updateChiSo,
  type ChiSoDetailDto,
  type ChiSoListItemDto,
} from '@/lib/billing-api';
import { formatDateVi } from '@/lib/contract-api';
import { useNhaTro } from '@/lib/nha-tro-context';
import { parseNonNegativeInt } from '@/lib/property-api';

export default function MeterRecordScreen() {
  const router = useRouter();
  const params = useLocalSearchParams<{
    maPhong: string;
    kyThang?: string;
    maChiSo?: string;
  }>();
  const { request } = useAuth();
  const { selectedHouseId } = useNhaTro();

  const maPhong = Number(params.maPhong);
  const kyThang =
    typeof params.kyThang === 'string' && /^\d{4}-(0[1-9]|1[0-2])$/.test(params.kyThang)
      ? params.kyThang
      : currentKyThangVN();
  const maChiSoParam = params.maChiSo ? Number(params.maChiSo) : null;

  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [statusMessage, setStatusMessage] = useState('');

  const [roomItem, setRoomItem] = useState<ChiSoListItemDto | null>(null);
  const [detail, setDetail] = useState<ChiSoDetailDto | null>(null);
  const [chiSoDienText, setChiSoDienText] = useState('');
  const [chiSoNuocText, setChiSoNuocText] = useState('');
  const [hinhAnhDienList, setHinhAnhDienList] = useState<string[]>([]);
  const [hinhAnhNuocList, setHinhAnhNuocList] = useState<string[]>([]);
  const [lyDo, setLyDo] = useState('');
  const [saving, setSaving] = useState(false);
  const [auditOpen, setAuditOpen] = useState(false);

  const loadData = useCallback(async () => {
    if (!Number.isInteger(maPhong) || maPhong <= 0) {
      throw new Error('Mã phòng không hợp lệ.');
    }
    let foundItem: ChiSoListItemDto | null = null;
    if (selectedHouseId !== null) {
      const listRes = await listChiSo(request, selectedHouseId, kyThang);
      foundItem = listRes.danhSach.find((r) => r.maPhong === maPhong) ?? null;
    }
    const targetChiSoId =
      maChiSoParam && Number.isInteger(maChiSoParam) && maChiSoParam > 0
        ? maChiSoParam
        : (foundItem?.banGhi?.maChiSo ?? null);
    const chiSoDetail = targetChiSoId ? await getChiSoDetail(request, targetChiSoId) : null;
    return { foundItem, chiSoDetail };
  }, [kyThang, maChiSoParam, maPhong, request, selectedHouseId]);

  function applyMeterData(foundItem: ChiSoListItemDto | null, chiSoDetail: ChiSoDetailDto | null) {
    setRoomItem(foundItem);
    setDetail(chiSoDetail);
    setChiSoDienText(
      chiSoDetail?.chiSoDien !== null && chiSoDetail?.chiSoDien !== undefined
        ? String(chiSoDetail.chiSoDien)
        : '',
    );
    setChiSoNuocText(
      chiSoDetail?.chiSoNuoc !== null && chiSoDetail?.chiSoNuoc !== undefined
        ? String(chiSoDetail.chiSoNuoc)
        : '',
    );
    setHinhAnhDienList(chiSoDetail?.hinhAnhDien ? [chiSoDetail.hinhAnhDien] : []);
    setHinhAnhNuocList(chiSoDetail?.hinhAnhNuoc ? [chiSoDetail.hinhAnhNuoc] : []);
    setLyDo('');
    setError('');
  }

  function refreshData() {
    setError('');
    setLoading(true);
    void loadData()
      .then(({ foundItem, chiSoDetail }) => applyMeterData(foundItem, chiSoDetail))
      .catch((err) => setError(errorMessage(err)))
      .finally(() => setLoading(false));
  }

  useFocusEffect(
    useCallback(() => {
      let active = true;
      loadData()
        .then(({ foundItem, chiSoDetail }) => {
          if (!active) return;
          applyMeterData(foundItem, chiSoDetail);
        })
        .catch((err) => {
          if (active) setError(errorMessage(err));
        })
        .finally(() => {
          if (active) setLoading(false);
        });

      return () => {
        active = false;
      };
    }, [loadData]),
  );

  const canDien = roomItem ? roomItem.canDien : detail?.chiSoDien !== null;
  const canNuoc = roomItem ? roomItem.canNuoc : detail?.chiSoNuoc !== null;
  const prevDien = detail ? detail.chiSoDienTruoc : (roomItem?.chiSoDienTruoc ?? null);
  const prevNuoc = detail ? detail.chiSoNuocTruoc : (roomItem?.chiSoNuocTruoc ?? null);
  const coTheSua = detail ? detail.coTheSua : true;

  async function handleSubmit() {
    setError('');
    setStatusMessage('');

    let nextDien: number | null = null;
    if (canDien) {
      nextDien = parseNonNegativeInt(chiSoDienText);
      if (nextDien === null) {
        setError('Vui lòng nhập chỉ số điện là số nguyên không âm.');
        return;
      }
      if (prevDien !== null && nextDien < prevDien) {
        setError(
          `Chỉ số điện mới (${nextDien}) không được nhỏ hơn chỉ số kỳ trước (${prevDien}).`,
        );
        return;
      }
    }

    let nextNuoc: number | null = null;
    if (canNuoc) {
      nextNuoc = parseNonNegativeInt(chiSoNuocText);
      if (nextNuoc === null) {
        setError('Vui lòng nhập chỉ số nước là số nguyên không âm.');
        return;
      }
      if (prevNuoc !== null && nextNuoc < prevNuoc) {
        setError(
          `Chỉ số nước mới (${nextNuoc}) không được nhỏ hơn chỉ số kỳ trước (${prevNuoc}).`,
        );
        return;
      }
    }

    setSaving(true);
    try {
      if (detail) {
        await updateChiSo(request, detail.maChiSo, {
          ...(canDien ? { chiSoDien: nextDien, hinhAnhDien: hinhAnhDienList[0] ?? null } : {}),
          ...(canNuoc ? { chiSoNuoc: nextNuoc, hinhAnhNuoc: hinhAnhNuocList[0] ?? null } : {}),
          lyDo: lyDo.trim() || null,
        });
        setStatusMessage('Đã cập nhật chỉ số điện nước và ghi nhật ký thay đổi.');
        refreshData();
      } else {
        const created = await createChiSo(request, maPhong, {
          kyThang,
          chiSoDien: canDien ? nextDien : null,
          chiSoNuoc: canNuoc ? nextNuoc : null,
          hinhAnhDien: canDien ? (hinhAnhDienList[0] ?? null) : null,
          hinhAnhNuoc: canNuoc ? (hinhAnhNuocList[0] ?? null) : null,
        });
        setStatusMessage('Đã chốt chỉ số điện nước thành công.');
        router.replace({
          pathname: '/thu-phi/chi-so/[maPhong]',
          params: {
            maPhong,
            kyThang,
            maChiSo: String(created.maChiSo),
          },
        });
      }
    } catch (err) {
      setError(errorMessage(err));
    } finally {
      setSaving(false);
    }
  }

  return (
    <Screen title={detail ? 'Chi tiết & sửa chỉ số' : 'Chốt chỉ số điện nước'}>
      {loading ? (
        <LoadingBox label="Đang tải thông tin công tơ…" />
      ) : error && !roomItem && !detail ? (
        <ErrorRetryBox
          message={error}
          onRetry={refreshData}
        />
      ) : (
        <View style={styles.stack}>
          <Card>
            <KeyValueRow
              label="Phòng"
              value={detail?.tenPhong ?? roomItem?.tenPhong ?? `Phòng #${maPhong}`}
            />
            <KeyValueRow label="Kỳ ghi" value={formatKyThangVi(kyThang)} />
            {roomItem?.nguoiDungTen ? (
              <KeyValueRow label="Người đại diện" value={roomItem.nguoiDungTen} />
            ) : null}
            {detail ? <KeyValueRow label="Ngày ghi" value={formatDateVi(detail.ngayGhi)} /> : null}
          </Card>

          {!coTheSua ? (
            <InfoBanner
              tone="warning"
              message="Chỉ số này đã được tính vào phiếu báo phí Đã phát hành nên không thể chỉnh sửa."
            />
          ) : null}

          {!canDien && !canNuoc ? (
            <InfoBanner
              tone="warning"
              message="Phòng này hiện chưa có dịch vụ điện hoặc nước tính theo chỉ số công tơ trên hợp đồng."
            />
          ) : (
            <Card>
              {canDien ? (
                <View style={styles.group}>
                  <Text style={styles.groupTitle}>Công tơ điện</Text>
                  <Body>Chỉ số chốt lần trước: {prevDien ?? 'Chưa có'}</Body>
                  <TextField
                    label="Chỉ số điện mới"
                    value={chiSoDienText}
                    onChangeText={setChiSoDienText}
                    keyboardType="number-pad"
                    editable={coTheSua && !saving}
                    placeholder="Nhập số công tơ điện"
                  />
                  <ImageAttachmentList
                    label="Ảnh công tơ điện (tùy chọn)"
                    paths={hinhAnhDienList}
                    folder="chi-so"
                    maxImages={1}
                    editable={coTheSua}
                    disabled={saving}
                    emptyText="Chưa đính kèm ảnh công tơ điện."
                    onChange={setHinhAnhDienList}
                  />
                </View>
              ) : null}

              {canNuoc ? (
                <View style={styles.group}>
                  <Text style={styles.groupTitle}>Công tơ nước</Text>
                  <Body>Chỉ số chốt lần trước: {prevNuoc ?? 'Chưa có'}</Body>
                  <TextField
                    label="Chỉ số nước mới"
                    value={chiSoNuocText}
                    onChangeText={setChiSoNuocText}
                    keyboardType="number-pad"
                    editable={coTheSua && !saving}
                    placeholder="Nhập số đồng hồ nước"
                  />
                  <ImageAttachmentList
                    label="Ảnh đồng hồ nước (tùy chọn)"
                    paths={hinhAnhNuocList}
                    folder="chi-so"
                    maxImages={1}
                    editable={coTheSua}
                    disabled={saving}
                    emptyText="Chưa đính kèm ảnh đồng hồ nước."
                    onChange={setHinhAnhNuocList}
                  />
                </View>
              ) : null}

              {detail && coTheSua ? (
                <TextField
                  label="Lý do chỉnh sửa (tùy chọn)"
                  value={lyDo}
                  onChangeText={setLyDo}
                  editable={!saving}
                  autoCapitalize="sentences"
                  maxLength={255}
                  placeholder="Ví dụ: Nhập nhầm một chữ số"
                />
              ) : null}
            </Card>
          )}

          <FormStatus message={statusMessage} />
          <FormError message={error} />

          {coTheSua && (canDien || canNuoc) ? (
            <Button
              title={
                saving
                  ? 'Đang lưu…'
                  : detail
                    ? 'Lưu thay đổi chỉ số'
                    : 'Chốt chỉ số'
              }
              disabled={saving}
              onPress={handleSubmit}
            />
          ) : null}

          {detail && detail.nhatKyThayDoi.length > 0 ? (
            <Button
              title={`Xem nhật ký sửa chỉ số (${detail.nhatKyThayDoi.length})`}
              secondary
              onPress={() => setAuditOpen(true)}
            />
          ) : null}

          <AuditLogModal
            visible={auditOpen}
            logs={detail?.nhatKyThayDoi ?? []}
            title="Nhật ký sửa chỉ số điện nước"
            emptyText="Chỉ số này chưa có lần chỉnh sửa nào."
            onClose={() => setAuditOpen(false)}
          />
        </View>
      )}
    </Screen>
  );
}

const { color, space } = theme;
const styles = StyleSheet.create({
  stack: { gap: space.medium },
  group: { gap: space.small, marginBottom: space.small },
  groupTitle: { fontSize: 17, fontWeight: '700', color: color.text },
});
