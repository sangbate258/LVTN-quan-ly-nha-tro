// SCR-27, SCR-60
import { TrangThaiHopDong, TrangThaiPhieuBaoPhi, VaiTro } from '@lvtn/shared';
import { Stack, useFocusEffect, useLocalSearchParams, useRouter } from 'expo-router';
import { useCallback, useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';

import {
  AccessUnavailableView,
  isAccessUnavailableError,
} from '@/components/access-unavailable-view';
import { Body, Button, FormError, FormStatus, Screen, theme } from '@/components/auth-ui';
import { AuditLogModal } from '@/components/audit-log-modal';
import { CheckoutDateModal } from '@/components/checkout-date-modal';
import { ConfirmDialog } from '@/components/confirm-dialog';
import { ImageAttachmentList } from '@/components/image-attachment-list';
import {
  Card,
  ErrorRetryBox,
  InfoBanner,
  KeyValueRow,
  LoadingBox,
  SectionHeader,
  SettingGroup,
  SettingRow,
  StatusBadge,
} from '@/components/property-ui';
import { errorMessage } from '@/lib/api';
import { useAuth } from '@/lib/auth';
import { formatKyThangVi } from '@/lib/billing-api';
import {
  HOP_DONG_STATUS_META,
  cancelCheckoutNotice,
  diffDaysIso,
  formatDateVi,
  getHopDongDetail,
  todayIsoLocal,
  type HopDongDetailDto,
} from '@/lib/contract-api';
import { CACH_TINH_LABEL, formatTenPhongDisplay, formatVnd } from '@/lib/property-api';

export default function HopDongDetailScreen() {
  const router = useRouter();
  const params = useLocalSearchParams<{ maHopDong: string }>();
  const maHopDong = Number(params.maHopDong);
  const { request, session } = useAuth();

  const [contract, setContract] = useState<HopDongDetailDto | null>(null);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState('');
  const [accessDenied, setAccessDenied] = useState(false);
  const [auditVisible, setAuditVisible] = useState(false);
  const [checkoutModalMode, setCheckoutModalMode] = useState<'TENANT_REQUEST' | 'LANDLORD_SET' | null>(
    null,
  );
  const [cancelConfirmOpen, setCancelConfirmOpen] = useState(false);
  const [cancellingCheckout, setCancellingCheckout] = useState(false);
  const [statusMessage, setStatusMessage] = useState('');
  const [actionError, setActionError] = useState('');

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
          setAccessDenied(false);
        })
        .catch((err) => {
          if (!active) return;
          const denied = isAccessUnavailableError(err);
          setAccessDenied(denied);
          if (denied) setContract(null);
          setLoadError(errorMessage(err));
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
    setAccessDenied(false);
    void fetchDetail()
      .then((res) => {
        setContract(res);
        setAccessDenied(false);
      })
      .catch((err) => {
        const denied = isAccessUnavailableError(err);
        setAccessDenied(denied);
        if (denied) setContract(null);
        setLoadError(errorMessage(err));
      })
      .finally(() => setLoading(false));
  }

  if (invalidId) {
    return (
      <Screen title="Chi tiết hợp đồng" hideTitle>
        <AccessUnavailableView message="Mã hợp đồng không hợp lệ." />
      </Screen>
    );
  }

  if (loading && !contract) {
    return (
      <Screen title="Chi tiết hợp đồng" hideTitle>
        <LoadingBox label="Đang tải hồ sơ hợp đồng…" />
      </Screen>
    );
  }

  if (accessDenied) {
    return (
      <Screen title="Chi tiết hợp đồng" hideTitle>
        <AccessUnavailableView
          message={loadError || 'Bạn không có quyền truy cập hợp đồng này hoặc hợp đồng đã bị xóa.'}
        />
      </Screen>
    );
  }

  if (loadError && !contract) {
    return (
      <Screen title="Chi tiết hợp đồng" hideTitle>
        <ErrorRetryBox message={loadError} onRetry={retry} />
      </Screen>
    );
  }

  if (!contract) {
    return (
      <Screen title="Chi tiết hợp đồng" hideTitle>
        <AccessUnavailableView message="Không tìm thấy hợp đồng." />
      </Screen>
    );
  }

  const today = todayIsoLocal();
  const daysLeft = diffDaysIso(today, contract.ngayKetThuc);
  const activeMembers = contract.thanhVien.filter((tv) => tv.ngayRoi === null);
  const departedMembers = contract.thanhVien.filter((tv) => tv.ngayRoi !== null);
  const isLandlord = session?.vaiTro === VaiTro.CHU_TRO && contract.vaiTroXem === 'CHU_TRO';
  const isActive = contract.trangThai === TrangThaiHopDong.DANG_HIEU_LUC;

  async function handleCancelCheckout() {
    if (!contract || cancellingCheckout) return;
    setCancellingCheckout(true);
    setActionError('');
    setStatusMessage('');
    try {
      const updated = await cancelCheckoutNotice(request, contract.maHopDong);
      setContract(updated);
      setCancelConfirmOpen(false);
      setStatusMessage('Đã hủy lịch báo trả phòng và thông báo tới Khách thuê.');
    } catch (err) {
      setCancelConfirmOpen(false);
      setActionError(errorMessage(err));
    } finally {
      setCancellingCheckout(false);
    }
  }

  const screenTitle = `Hợp đồng · ${formatTenPhongDisplay(contract.phong.tenPhong)}`;
  return (
    <Screen title={screenTitle} hideTitle>
      <Stack.Screen options={{ title: screenTitle }} />
      <FormStatus message={statusMessage} />
      <Card>
        <View style={styles.headerRow}>
          <Text style={styles.titleText}>
            {formatTenPhongDisplay(contract.phong.tenPhong)}
          </Text>
          <StatusBadge meta={HOP_DONG_STATUS_META[contract.trangThai]} />
        </View>
        {!isLandlord ? (
          <KeyValueRow label="Nhà trọ" value={contract.phong.tenNhaTro} />
        ) : null}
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
            {contract.chiSoBanDau.hinhAnhDien.length > 0 ? (
              <ImageAttachmentList
                label="Ảnh công tơ điện ban đầu"
                paths={contract.chiSoBanDau.hinhAnhDien}
                editable={false}
              />
            ) : null}
            {contract.chiSoBanDau.hinhAnhNuoc.length > 0 ? (
              <ImageAttachmentList
                label="Ảnh công tơ nước ban đầu"
                paths={contract.chiSoBanDau.hinhAnhNuoc}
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

      {contract.ngayDuKienTra || contract.ngayChamDut || contract.phieuThanhLy ? (
        <>
          <SectionHeader title="Tình trạng trả phòng & thanh lý" />
          <Card>
            {contract.ngayDuKienTra ? (
              <KeyValueRow
                label="Ngày khách dự kiến trả phòng"
                value={formatDateVi(contract.ngayDuKienTra)}
              />
            ) : null}
            {contract.ngayChamDut ? (
              <KeyValueRow
                label="Ngày chấm dứt hợp đồng"
                value={formatDateVi(contract.ngayChamDut)}
              />
            ) : null}
            {contract.phieuThanhLy ? (
              <KeyValueRow
                label="Phiếu thanh lý"
                value={`${formatKyThangVi(contract.phieuThanhLy.kyThang)} · ${
                  contract.phieuThanhLy.trangThai === TrangThaiPhieuBaoPhi.NHAP
                    ? 'Nháp'
                    : 'Đã phát hành'
                }`}
              />
            ) : null}
          </Card>
        </>
      ) : null}

      {contract.ngayBanGiaoTra ||
      contract.ghiChuBanGiaoTra ||
      contract.hinhAnhBanGiaoTra.length > 0 ||
      contract.chiSoTraPhong ? (
        <>
          <SectionHeader
            title="Bàn giao trả phòng & chỉ số cuối"
            subtitle={
              contract.ngayBanGiaoTra
                ? `Ngày bàn giao trả: ${formatDateVi(contract.ngayBanGiaoTra)}`
                : undefined
            }
          />
          <Card>
            {contract.chiSoTraPhong?.chiSoDien !== null &&
            contract.chiSoTraPhong?.chiSoDien !== undefined ? (
              <KeyValueRow
                label="Chỉ số điện cuối kỳ"
                value={`${contract.chiSoTraPhong.chiSoDien} kWh`}
              />
            ) : null}
            {contract.chiSoTraPhong?.chiSoNuoc !== null &&
            contract.chiSoTraPhong?.chiSoNuoc !== undefined ? (
              <KeyValueRow
                label="Chỉ số nước cuối kỳ"
                value={`${contract.chiSoTraPhong.chiSoNuoc} m³`}
              />
            ) : null}
            {contract.chiSoTraPhong && contract.chiSoTraPhong.hinhAnhDien.length > 0 ? (
              <ImageAttachmentList
                label="Ảnh công tơ điện cuối kỳ"
                paths={contract.chiSoTraPhong.hinhAnhDien}
                editable={false}
              />
            ) : null}
            {contract.chiSoTraPhong && contract.chiSoTraPhong.hinhAnhNuoc.length > 0 ? (
              <ImageAttachmentList
                label="Ảnh công tơ nước cuối kỳ"
                paths={contract.chiSoTraPhong.hinhAnhNuoc}
                editable={false}
              />
            ) : null}
            <KeyValueRow
              label="Ghi chú bàn giao trả phòng"
              value={contract.ghiChuBanGiaoTra ?? 'Không có'}
            />
            <ImageAttachmentList
              label="Ảnh bàn giao trả phòng"
              paths={contract.hinhAnhBanGiaoTra.map((img) => img.duongDan)}
              editable={false}
              emptyText="Chưa đính kèm ảnh bàn giao trả phòng."
            />
          </Card>
        </>
      ) : null}

      <FormError message={actionError || loadError} />

      {isLandlord ? (
        <>
          <SectionHeader title="Thao tác hợp đồng" />
          <View style={styles.stack}>
            {isActive ? (
              contract.phieuThanhLy ? (
                <Button
                  title={
                    contract.phieuThanhLy.trangThai === TrangThaiPhieuBaoPhi.NHAP
                      ? 'Mở phiếu thanh lý (Nháp)'
                      : 'Xem phiếu thanh lý'
                  }
                  onPress={() => router.push(`/thu-phi/phieu/${contract.phieuThanhLy!.maPhieu}`)}
                />
              ) : contract.ngayChamDut && contract.ngayChamDut <= today ? (
                <Button
                  title="Kiểm tra & Lập phiếu thanh lý"
                  onPress={() => router.push(`/hop-dong/${contract.maHopDong}/thanh-ly`)}
                />
              ) : contract.ngayChamDut && contract.ngayChamDut > today ? (
                <InfoBanner
                  message={`Đã ghi nhận ngày chấm dứt ${formatDateVi(contract.ngayChamDut)}. Từ ngày này trở đi, bạn mới có thể lập phiếu thanh lý.`}
                />
              ) : (
                <Button
                  title="Ghi nhận ngày trả phòng"
                  onPress={() => {
                    setActionError('');
                    setStatusMessage('');
                    setCheckoutModalMode('LANDLORD_SET');
                  }}
                />
              )
            ) : contract.phieuThanhLy ? (
              <Button
                title="Xem phiếu thanh lý"
                onPress={() => router.push(`/thu-phi/phieu/${contract.phieuThanhLy!.maPhieu}`)}
              />
            ) : null}

            {(() => {
              const secondaryActions: {
                key: string;
                label: string;
                icon: { ios: 'calendar' | 'pencil' | 'doc.text' | 'clock'; android: 'event' | 'edit' | 'fact_check' | 'history' };
                onPress: () => void;
              }[] = [];

              if (isActive && !contract.phieuThanhLy && contract.ngayChamDut) {
                secondaryActions.push({
                  key: 'termination-date',
                  label: 'Đổi ngày chấm dứt',
                  icon: { ios: 'calendar', android: 'event' },
                  onPress: () => {
                    setActionError('');
                    setStatusMessage('');
                    setCheckoutModalMode('LANDLORD_SET');
                  },
                });
              }
              if (isActive) {
                secondaryActions.push({
                  key: 'edit-contract',
                  label: 'Cập nhật / Gia hạn hợp đồng',
                  icon: { ios: 'pencil', android: 'edit' },
                  onPress: () => router.push(`/hop-dong/${contract.maHopDong}/sua`),
                });
                secondaryActions.push({
                  key: 'handover',
                  label: 'Ghi nhận / Sửa bàn giao nhận phòng',
                  icon: { ios: 'doc.text', android: 'fact_check' },
                  onPress: () => router.push(`/hop-dong/${contract.maHopDong}/ban-giao-nhan`),
                });
              }
              secondaryActions.push({
                key: 'audit',
                label: `Xem nhật ký thay đổi (${contract.nhatKyThayDoi.length})`,
                icon: { ios: 'clock', android: 'history' },
                onPress: () => setAuditVisible(true),
              });

              return (
                <SettingGroup>
                  {secondaryActions.map((act, idx) => (
                    <SettingRow
                      key={act.key}
                      grouped
                      isLast={idx === secondaryActions.length - 1}
                      icon={act.icon}
                      label={act.label}
                      onPress={act.onPress}
                    />
                  ))}
                </SettingGroup>
              );
            })()}

            {isActive && !contract.phieuThanhLy && (contract.ngayDuKienTra || contract.ngayChamDut) ? (
              <Button
                title="Hủy báo trả phòng"
                variant="danger"
                disabled={cancellingCheckout}
                onPress={() => setCancelConfirmOpen(true)}
              />
            ) : null}
          </View>
        </>
      ) : (
        <>
          {isActive || contract.phieuThanhLy ? (
            <>
              <SectionHeader title="Trả phòng & thanh lý" />
              <View style={styles.stack}>
                {isActive && !contract.phieuThanhLy ? (
                  <Button
                    title={
                      contract.ngayDuKienTra ? 'Đổi ngày dự kiến trả phòng' : 'Báo trả phòng'
                    }
                    onPress={() => {
                      setActionError('');
                      setStatusMessage('');
                      setCheckoutModalMode('TENANT_REQUEST');
                    }}
                  />
                ) : null}
                {contract.phieuThanhLy ? (
                  <Button
                    title="Xem phiếu thanh lý"
                    onPress={() =>
                      router.push(`/thu-phi/phieu/${contract.phieuThanhLy!.maPhieu}`)
                    }
                  />
                ) : null}
              </View>
            </>
          ) : null}
        </>
      )}

      <AuditLogModal
        visible={auditVisible}
        logs={contract.nhatKyThayDoi}
        onClose={() => setAuditVisible(false)}
      />

      <CheckoutDateModal
        visible={checkoutModalMode !== null}
        mode={checkoutModalMode ?? 'LANDLORD_SET'}
        maHopDong={contract.maHopDong}
        tenPhong={contract.phong.tenPhong}
        ngayBatDau={contract.ngayBatDau}
        ngayDuKienTra={contract.ngayDuKienTra}
        ngayChamDut={contract.ngayChamDut}
        onClose={() => setCheckoutModalMode(null)}
        onSaved={(updated) => {
          setCheckoutModalMode(null);
          setContract(updated);
          setStatusMessage(
            checkoutModalMode === 'TENANT_REQUEST'
              ? 'Đã gửi yêu cầu dự kiến trả phòng tới Chủ trọ.'
              : 'Đã lưu ngày chấm dứt hợp đồng và thông báo tới Khách thuê.',
          );
        }}
      />

      <ConfirmDialog
        visible={cancelConfirmOpen}
        message="Hủy lịch báo trả phòng của hợp đồng này? Ngày dự kiến trả và ngày chấm dứt sẽ được xóa, hợp đồng tiếp tục hiệu lực bình thường."
        confirmTitle={cancellingCheckout ? 'Đang xử lý…' : 'Hủy báo trả'}
        busy={cancellingCheckout}
        onCancel={() => {
          if (!cancellingCheckout) setCancelConfirmOpen(false);
        }}
        onConfirm={handleCancelCheckout}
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
