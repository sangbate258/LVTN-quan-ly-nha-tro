// SCR-27
import { TrangThaiHopDong } from '@lvtn/shared';
import { useFocusEffect, useLocalSearchParams, useRouter } from 'expo-router';
import { useCallback, useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';

import { Body, Button, FormError, Screen, theme } from '@/components/auth-ui';
import { AuditLogModal } from '@/components/audit-log-modal';
import { ImageAttachmentList } from '@/components/image-attachment-list';
import {
  Card,
  ErrorRetryBox,
  InfoBanner,
  KeyValueRow,
  LoadingBox,
  SectionHeader,
  StatusBadge,
} from '@/components/property-ui';
import { errorMessage } from '@/lib/api';
import { useAuth } from '@/lib/auth';
import {
  HOP_DONG_STATUS_META,
  diffDaysIso,
  formatDateVi,
  getHopDongDetail,
  todayIsoLocal,
  type HopDongDetailDto,
} from '@/lib/contract-api';
import { CACH_TINH_LABEL, formatVnd } from '@/lib/property-api';

export default function HopDongDetailScreen() {
  const router = useRouter();
  const params = useLocalSearchParams<{ maHopDong: string }>();
  const maHopDong = Number(params.maHopDong);
  const { request } = useAuth();

  const [contract, setContract] = useState<HopDongDetailDto | null>(null);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState('');
  const [auditVisible, setAuditVisible] = useState(false);

  const invalidId = !Number.isInteger(maHopDong) || maHopDong <= 0;

  const fetchDetail = useCallback(async () => {
    return getHopDongDetail(request, maHopDong);
  }, [request, maHopDong]);

  useFocusEffect(
    useCallback(() => {
      if (invalidId) return;
      let active = true;
      void fetchDetail()
        .then((res) => {
          if (!active) return;
          setContract(res);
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
    }, [fetchDetail, invalidId]),
  );

  function retry() {
    if (invalidId) return;
    setLoading(true);
    setLoadError('');
    void fetchDetail()
      .then(setContract)
      .catch((err) => setLoadError(errorMessage(err)))
      .finally(() => setLoading(false));
  }

  if (invalidId) {
    return (
      <Screen title="Chi tiết hợp đồng">
        <FormError message="Mã hợp đồng không hợp lệ." />
      </Screen>
    );
  }

  if (loading && !contract) {
    return (
      <Screen title="Chi tiết hợp đồng">
        <LoadingBox label="Đang tải hồ sơ hợp đồng…" />
      </Screen>
    );
  }

  if (loadError && !contract) {
    return (
      <Screen title="Chi tiết hợp đồng">
        <ErrorRetryBox message={loadError} onRetry={retry} />
      </Screen>
    );
  }

  if (!contract) {
    return (
      <Screen title="Chi tiết hợp đồng">
        <FormError message="Không tìm thấy hợp đồng." />
      </Screen>
    );
  }

  const today = todayIsoLocal();
  const daysLeft = diffDaysIso(today, contract.ngayKetThuc);
  const activeMembers = contract.thanhVien.filter((tv) => tv.ngayRoi === null);
  const departedMembers = contract.thanhVien.filter((tv) => tv.ngayRoi !== null);
  const isLandlord = contract.vaiTroXem === 'CHU_TRO';
  const isActive = contract.trangThai === TrangThaiHopDong.DANG_HIEU_LUC;

  return (
    <Screen title={`Hợp đồng · ${contract.phong.tenPhong}`}>
      <Card>
        <View style={styles.headerRow}>
          <Text style={styles.titleText}>
            {contract.phong.tenPhong} · {contract.phong.tenNhaTro}
          </Text>
          <StatusBadge meta={HOP_DONG_STATUS_META[contract.trangThai]} />
        </View>
        {contract.phong.khuDay ? (
          <KeyValueRow label="Khu / dãy" value={contract.phong.khuDay} />
        ) : null}
        <KeyValueRow label="Ngày bắt đầu" value={formatDateVi(contract.ngayBatDau)} />
        <KeyValueRow label="Ngày kết thúc" value={formatDateVi(contract.ngayKetThuc)} />
        <KeyValueRow
          label="Giá thuê theo hợp đồng"
          value={`${formatVnd(contract.giaThue)} / tháng`}
        />
        <KeyValueRow label="Tiền cọc đang giữ" value={formatVnd(contract.tienCoc)} />
        {contract.ngayNhanCoc ? (
          <KeyValueRow label="Ngày nhận cọc" value={formatDateVi(contract.ngayNhanCoc)} />
        ) : null}
        <KeyValueRow
          label="Điều khoản khác"
          value={contract.dieuKhoanKhac ?? 'Không có'}
        />
      </Card>

      {isActive && !contract.ngayChamDut && daysLeft < 0 ? (
        <InfoBanner
          tone="warning"
          message={`Hợp đồng đã quá ngày kết thúc ${Math.abs(daysLeft)} ngày nhưng vẫn đang hiệu lực. Hãy gia hạn hợp đồng hoặc ghi nhận trả phòng khi khách kết thúc thuê.`}
        />
      ) : null}
      {isActive && !contract.ngayChamDut && daysLeft >= 0 && daysLeft <= 30 ? (
        <InfoBanner
          tone="warning"
          message={`Hợp đồng còn ${daysLeft} ngày nữa đến hạn kết thúc (${formatDateVi(contract.ngayKetThuc)}).`}
        />
      ) : null}

      <SectionHeader
        title={`Thành viên đang ở (${activeMembers.length})`}
        subtitle={`Giới hạn phòng: ${contract.phong.soNguoiToiDa} người`}
      />
      <View style={styles.stack}>
        {activeMembers.map((tv) => (
          <Card key={tv.maThanhVien}>
            <View style={styles.memberRow}>
              <Text style={styles.memberName}>{tv.hoTen}</Text>
              {tv.laNguoiDungTen ? (
                <View style={styles.signerBadge}>
                  <Text style={styles.signerBadgeText}>Người đứng tên</Text>
                </View>
              ) : null}
            </View>
            <KeyValueRow
              label="Tài khoản"
              value={
                tv.soDienThoai
                  ? `${tv.soDienThoai} (đã liên kết)`
                  : tv.maTaiKhoan
                    ? 'Đã liên kết'
                    : 'Chỉ cư trú (không tài khoản)'
              }
            />
            {tv.ngaySinh ? (
              <KeyValueRow label="Ngày sinh" value={formatDateVi(tv.ngaySinh)} />
            ) : null}
            {tv.soGiayTo ? (
              <KeyValueRow label="Số CCCD / Hộ chiếu" value={tv.soGiayTo} />
            ) : null}
            {tv.queQuan ? <KeyValueRow label="Quê quán" value={tv.queQuan} /> : null}
          </Card>
        ))}
      </View>

      {isLandlord && departedMembers.length > 0 ? (
        <>
          <SectionHeader title={`Thành viên đã rời (${departedMembers.length})`} />
          <View style={styles.stack}>
            {departedMembers.map((tv) => (
              <Card key={tv.maThanhVien}>
                <Text style={styles.memberName}>{tv.hoTen}</Text>
                <KeyValueRow
                  label="Ngày rời"
                  value={tv.ngayRoi ? formatDateVi(tv.ngayRoi) : 'Đã rời'}
                />
                {tv.soDienThoai ? (
                  <KeyValueRow label="Số điện thoại" value={tv.soDienThoai} />
                ) : null}
              </Card>
            ))}
          </View>
        </>
      ) : null}

      <SectionHeader title="Dịch vụ áp dụng" />
      <Card>
        {contract.dichVu.length === 0 ? (
          <Body>Hợp đồng chưa gắn dịch vụ nào.</Body>
        ) : (
          contract.dichVu.map((dv) => (
            <KeyValueRow
              key={dv.maDichVu}
              label={`${dv.tenDichVu} (${CACH_TINH_LABEL[dv.cachTinh]})`}
              value={
                dv.cachTinh === 'THEO_SO_SUAT'
                  ? `${dv.soSuat} ${dv.donViTinh} × ${formatVnd(dv.donGia)}`
                  : `${formatVnd(dv.donGia)} / ${dv.donViTinh}`
              }
            />
          ))
        )}
      </Card>

      {contract.chiSoBanDau ? (
        <>
          <SectionHeader
            title="Chỉ số điện nước ban đầu"
            subtitle={`Ngày ghi: ${formatDateVi(contract.chiSoBanDau.ngayGhi)}`}
          />
          <Card>
            {contract.chiSoBanDau.chiSoDien !== null ? (
              <KeyValueRow
                label="Chỉ số điện ban đầu"
                value={`${contract.chiSoBanDau.chiSoDien} kWh`}
              />
            ) : null}
            {contract.chiSoBanDau.chiSoNuoc !== null ? (
              <KeyValueRow
                label="Chỉ số nước ban đầu"
                value={`${contract.chiSoBanDau.chiSoNuoc} m³`}
              />
            ) : null}
            {contract.chiSoBanDau.hinhAnhDien ? (
              <ImageAttachmentList
                label="Ảnh công tơ điện ban đầu"
                paths={[contract.chiSoBanDau.hinhAnhDien]}
                editable={false}
              />
            ) : null}
            {contract.chiSoBanDau.hinhAnhNuoc ? (
              <ImageAttachmentList
                label="Ảnh công tơ nước ban đầu"
                paths={[contract.chiSoBanDau.hinhAnhNuoc]}
                editable={false}
              />
            ) : null}
          </Card>
        </>
      ) : null}

      <SectionHeader title="Chứng từ & bàn giao nhận phòng" />
      <Card>
        <ImageAttachmentList
          label="Ảnh chứng từ hợp đồng"
          paths={contract.hinhAnhChungTu.map((img) => img.duongDan)}
          editable={false}
          emptyText="Chưa đính kèm ảnh chứng từ hợp đồng."
        />
        <KeyValueRow
          label="Ghi chú bàn giao nhận phòng"
          value={contract.ghiChuBanGiaoNhan ?? 'Chưa ghi nhận'}
        />
        <ImageAttachmentList
          label="Ảnh bàn giao nhận phòng"
          paths={contract.hinhAnhBanGiaoNhan.map((img) => img.duongDan)}
          editable={false}
          emptyText="Chưa đính kèm ảnh bàn giao nhận phòng."
        />
      </Card>

      {isLandlord ? (
        <>
          <SectionHeader title="Thao tác hợp đồng" />
          {isActive ? (
            <View style={styles.stack}>
              <Button
                title="Cập nhật / Gia hạn hợp đồng"
                onPress={() => router.push(`/hop-dong/${contract.maHopDong}/sua` as never)}
              />
              <Button
                title="Ghi nhận / Sửa bàn giao nhận phòng"
                secondary
                onPress={() =>
                  router.push(`/hop-dong/${contract.maHopDong}/ban-giao-nhan` as never)
                }
              />
            </View>
          ) : null}
          <Button
            title={`Xem nhật ký thay đổi (${contract.nhatKyThayDoi.length})`}
            secondary
            onPress={() => setAuditVisible(true)}
          />
          {isActive ? (
            <InfoBanner message="Nghiệp vụ trả phòng và lập phiếu thanh lý hợp đồng sẽ có ở Nhóm E." />
          ) : null}
        </>
      ) : null}

      <AuditLogModal
        visible={auditVisible}
        logs={contract.nhatKyThayDoi}
        onClose={() => setAuditVisible(false)}
      />
    </Screen>
  );
}

const { color, space } = theme;
const styles = StyleSheet.create({
  headerRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    gap: space.small,
  },
  titleText: { flex: 1, fontSize: 19, fontWeight: '700', color: color.text },
  stack: { gap: space.medium },
  memberRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    gap: space.small,
  },
  memberName: { flex: 1, fontSize: 17, fontWeight: '700', color: color.text },
  signerBadge: {
    borderRadius: 999,
    backgroundColor: '#DBEAFE',
    borderWidth: 1,
    borderColor: color.primary,
    paddingHorizontal: 10,
    paddingVertical: 4,
  },
  signerBadgeText: { fontSize: 12, fontWeight: '700', color: color.primary },
});
