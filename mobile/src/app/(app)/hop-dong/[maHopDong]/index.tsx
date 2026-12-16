// SCR-27, SCR-60
import {
  CachTinhDichVu,
  HOP_DONG_CONFIG,
  LoaiDichVu,
  LoaiGhiNhanChiSo,
  LoaiYeuCauThanhVien,
  TrangThaiDuyet,
  TrangThaiHopDong,
  TrangThaiPhieuBaoPhi,
  VaiTro,
} from '@lvtn/shared';
import { Stack, useFocusEffect, useLocalSearchParams, useRouter } from 'expo-router';
import { SymbolView } from 'expo-symbols';
import { useCallback, useEffect, useRef, useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import {
  AccessUnavailableView,
  isAccessUnavailableError,
} from '@/components/access-unavailable-view';
import {
  Body,
  Button,
  DialogModal,
  FormError,
  Screen,
  TextField,
  theme,
} from '@/components/auth-ui';
import { AuditLogModal } from '@/components/audit-log-modal';
import { CheckoutDateModal } from '@/components/checkout-date-modal';
import { ConfirmDialog } from '@/components/confirm-dialog';
import { ImageAttachmentList } from '@/components/image-attachment-list';
import { MeterHistoryList } from '@/components/meter-history-list';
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
import { TenantAccountsModal } from '@/components/tenant-accounts-modal';
import { TenantMemberRequestModal } from '@/components/tenant-member-request-modal';
import { TenantMeterSubmitModal } from '@/components/tenant-meter-submit-modal';
import { errorMessage, isApiError } from '@/lib/api';
import { useAuth } from '@/lib/auth';
import {
  currentKyThangVN,
  formatKyThangVi,
  listChiSoByHopDong,
  shiftKyThang,
  type ChiSoHistoryItemDto,
} from '@/lib/billing-api';
import { callPhoneNumber } from '@/lib/contact-actions';
import {
  HOP_DONG_STATUS_META,
  approveYeuCauThanhVien,
  cancelCheckoutNotice,
  cancelYeuCauThanhVien,
  diffDaysIso,
  formatDateTimeVi,
  formatDateVi,
  getHopDongDetail,
  listYeuCauThanhVienByHopDong,
  rejectYeuCauThanhVien,
  todayIsoLocal,
  type HopDongDetailDto,
  type KetQuaTaiKhoanKhachThue,
  type ThanhVienHopDongDto,
  type YeuCauThanhVienDto,
} from '@/lib/contract-api';
import { useLiveRefresh } from '@/lib/live-sync';
import { CACH_TINH_LABEL, formatTenPhongDisplay, formatVnd } from '@/lib/property-api';
import { STATUS_TONES } from '@/lib/theme';

export default function HopDongDetailScreen() {
  const router = useRouter();
  const params = useLocalSearchParams<{ maHopDong: string; action?: string }>();
  const maHopDong = Number(params.maHopDong);
  const { request, session } = useAuth();

  const [contract, setContract] = useState<HopDongDetailDto | null>(null);
  const [meterHistory, setMeterHistory] = useState<ChiSoHistoryItemDto[]>([]);
  const [meterError, setMeterError] = useState('');
  const [memberRequests, setMemberRequests] = useState<YeuCauThanhVienDto[]>([]);
  const [memberReqError, setMemberReqError] = useState('');
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState('');
  const [accessDenied, setAccessDenied] = useState(false);
  const [auditVisible, setAuditVisible] = useState(false);
  const [checkoutModalMode, setCheckoutModalMode] = useState<'TENANT_REQUEST' | 'LANDLORD_SET' | null>(
    null,
  );
  const [cancelConfirmOpen, setCancelConfirmOpen] = useState(false);
  const [cancellingCheckout, setCancellingCheckout] = useState(false);
  const [meterModalOpen, setMeterModalOpen] = useState(false);
  const [memberReqModal, setMemberReqModal] = useState<{
    mode: 'THEM' | 'SUA';
    targetMember: ThanhVienHopDongDto | null;
  } | null>(null);
  const [cancelReqTarget, setCancelReqTarget] = useState<YeuCauThanhVienDto | null>(null);
  const [cancellingReq, setCancellingReq] = useState(false);
  const [approvingReqId, setApprovingReqId] = useState<number | null>(null);
  const [overLimitReqTarget, setOverLimitReqTarget] = useState<{
    req: YeuCauThanhVienDto;
    message: string;
  } | null>(null);
  const [rejectReqTarget, setRejectReqTarget] = useState<YeuCauThanhVienDto | null>(null);
  const [rejectReqReason, setRejectReqReason] = useState('');
  const [rejectReqError, setRejectReqError] = useState('');
  const [rejectingReq, setRejectingReq] = useState(false);
  const [createdAccountItems, setCreatedAccountItems] = useState<KetQuaTaiKhoanKhachThue[]>([]);
  const [showAllMeters, setShowAllMeters] = useState(false);
  const [statusMessage, setStatusMessage] = useState('');
  const [actionError, setActionError] = useState('');
  const autoActionHandledRef = useRef(false);
  const approvingReqRef = useRef(false);
  const cancellingReqRef = useRef(false);
  const rejectingReqRef = useRef(false);
  const cancellingCheckoutRef = useRef(false);

  const invalidId = !Number.isInteger(maHopDong) || maHopDong <= 0;
  const reqIdRef = useRef(0);
  const mountedRef = useRef(true);

  useEffect(() => {
    mountedRef.current = true;
    return () => {
      mountedRef.current = false;
      reqIdRef.current += 1;
    };
  }, []);

  const fetchDetail = useCallback(async () => {
    const [detailRes, meterRes, memberReqRes] = await Promise.allSettled([
      getHopDongDetail(request, maHopDong),
      listChiSoByHopDong(request, maHopDong),
      listYeuCauThanhVienByHopDong(request, maHopDong),
    ]);
    if (detailRes.status === 'rejected') {
      throw detailRes.reason;
    }
    return {
      contract: detailRes.value,
      meterHistory: meterRes.status === 'fulfilled' ? (meterRes.value?.danhSach ?? []) : [],
      meterError:
        meterRes.status === 'rejected'
          ? `Không thể tải lịch sử chỉ số: ${errorMessage(meterRes.reason)}`
          : '',
      memberRequests: memberReqRes.status === 'fulfilled' ? (memberReqRes.value?.danhSach ?? []) : [],
      memberReqError:
        memberReqRes.status === 'rejected'
          ? `Không thể tải yêu cầu thành viên: ${errorMessage(memberReqRes.reason)}`
          : '',
    };
  }, [request, maHopDong]);

  useFocusEffect(
    useCallback(() => {
      if (invalidId) return;
      let active = true;
      const reqId = ++reqIdRef.current;
      void fetchDetail()
        .then((res) => {
          if (!active || !mountedRef.current || reqId !== reqIdRef.current) return;
          setContract(res.contract);
          setMeterHistory(res.meterHistory);
          setMeterError(res.meterError);
          setMemberRequests(res.memberRequests);
          setMemberReqError(res.memberReqError);
          setLoadError('');
          setAccessDenied(false);
          if (!autoActionHandledRef.current && params.action === 'gui-chi-so') {
            const isLandlordView =
              session?.vaiTro === VaiTro.CHU_TRO && res.contract.vaiTroXem === 'CHU_TRO';
            const hasMeter = res.contract.dichVu.some(
              (d) =>
                (d.loaiDichVu === LoaiDichVu.DIEN || d.loaiDichVu === LoaiDichVu.NUOC) &&
                d.cachTinh === CachTinhDichVu.THEO_CHI_SO,
            );
            if (
              !isLandlordView &&
              res.contract.trangThai === TrangThaiHopDong.DANG_HIEU_LUC &&
              !res.contract.phieuThanhLy &&
              hasMeter
            ) {
              autoActionHandledRef.current = true;
              setMeterModalOpen(true);
            }
          }
        })
        .catch((err) => {
          if (!active || !mountedRef.current || reqId !== reqIdRef.current) return;
          const denied = isAccessUnavailableError(err);
          setAccessDenied(denied);
          if (denied) setContract(null);
          setLoadError(errorMessage(err));
        })
        .finally(() => {
          if (active && mountedRef.current && reqId === reqIdRef.current) setLoading(false);
        });
      return () => {
        active = false;
        reqIdRef.current += 1;
      };
    }, [fetchDetail, invalidId, params.action, session?.vaiTro]),
  );

  useLiveRefresh(
    () => {
      const reqId = ++reqIdRef.current;
      return fetchDetail()
        .then((res) => {
          if (!mountedRef.current || reqId !== reqIdRef.current) return;
          setContract(res.contract);
          setMeterHistory(res.meterHistory);
          setMeterError(res.meterError);
          setMemberRequests(res.memberRequests);
          setMemberReqError(res.memberReqError);
          setLoadError('');
          setAccessDenied(false);
        })
        .catch(() => undefined);
    },
    !invalidId &&
      !loading &&
      !auditVisible &&
      checkoutModalMode === null &&
      !cancelConfirmOpen &&
      !cancellingCheckout &&
      !meterModalOpen &&
      memberReqModal === null &&
      cancelReqTarget === null &&
      !cancellingReq &&
      approvingReqId === null &&
      overLimitReqTarget === null &&
      rejectReqTarget === null &&
      !rejectingReq &&
      createdAccountItems.length === 0,
  );

  function retry() {
    if (invalidId) return;
    const reqId = ++reqIdRef.current;
    setLoading(true);
    setLoadError('');
    setMeterError('');
    setMemberReqError('');
    setAccessDenied(false);
    void fetchDetail()
      .then((res) => {
        if (!mountedRef.current || reqId !== reqIdRef.current) return;
        setContract(res.contract);
        setMeterHistory(res.meterHistory);
        setMeterError(res.meterError);
        setMemberRequests(res.memberRequests);
        setMemberReqError(res.memberReqError);
        setAccessDenied(false);
      })
      .catch((err) => {
        if (!mountedRef.current || reqId !== reqIdRef.current) return;
        const denied = isAccessUnavailableError(err);
        setAccessDenied(denied);
        if (denied) setContract(null);
        setLoadError(errorMessage(err));
      })
      .finally(() => {
        if (mountedRef.current && reqId === reqIdRef.current) setLoading(false);
      });
  }

  async function handleCallPhone(phone: string) {
    const mode = await callPhoneNumber(phone);
    if (mode === 'copied') {
      setStatusMessage(`Đã sao chép SĐT ${phone}.`);
    } else if (mode === 'unavailable') {
      setStatusMessage(`Không thể mở trình gọi tự động. SĐT: ${phone}`);
    }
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
  const currentKy = currentKyThangVN();
  const daysLeft = contract.ngayKetThuc ? diffDaysIso(today, contract.ngayKetThuc) : null;
  const activeMembers = contract.thanhVien.filter((tv) => tv.ngayRoi === null);
  const departedMembers = contract.thanhVien.filter((tv) => tv.ngayRoi !== null);
  const isLandlord = session?.vaiTro === VaiTro.CHU_TRO && contract.vaiTroXem === 'CHU_TRO';
  const isActive = contract.trangThai === TrangThaiHopDong.DANG_HIEU_LUC;
  const canTenantSelfService = !isLandlord && isActive && !contract.phieuThanhLy;
  const isCurrentTenantSigner =
    !isLandlord && activeMembers.some((tv) => tv.laBanThan && tv.laNguoiDungTen);

  const hasMeteredDien = contract.dichVu.some(
    (d) => d.loaiDichVu === LoaiDichVu.DIEN && d.cachTinh === CachTinhDichVu.THEO_CHI_SO,
  );
  const hasMeteredNuoc = contract.dichVu.some(
    (d) => d.loaiDichVu === LoaiDichVu.NUOC && d.cachTinh === CachTinhDichVu.THEO_CHI_SO,
  );
  const currentMonthMeter =
    meterHistory.find(
      (item) => item.loaiGhiNhan === LoaiGhiNhanChiSo.DINH_KY && item.kyThang === currentKy,
    ) ?? null;

  const prevKy = shiftKyThang(currentKy, -1);
  const canSubmitPrevKy = contract.ngayBatDau.slice(0, 7) <= prevKy;
  const availablePeriods = canSubmitPrevKy ? [prevKy, currentKy] : [currentKy];
  const prevMonthMeter =
    meterHistory.find(
      (item) => item.loaiGhiNhan === LoaiGhiNhanChiSo.DINH_KY && item.kyThang === prevKy,
    ) ?? null;
  const prevMonthApproved =
    prevMonthMeter !== null &&
    (prevMonthMeter.trangThai ?? TrangThaiDuyet.DA_DUYET) === TrangThaiDuyet.DA_DUYET;
  const initialMeterKy = canSubmitPrevKy && !prevMonthApproved ? prevKy : currentKy;
  const hasPendingTenantMeter =
    (canSubmitPrevKy && prevMonthMeter?.trangThai === TrangThaiDuyet.CHO_DUYET) ||
    currentMonthMeter?.trangThai === TrangThaiDuyet.CHO_DUYET;

  async function refreshQuietly() {
    const reqId = ++reqIdRef.current;
    try {
      const res = await fetchDetail();
      if (!mountedRef.current || reqId !== reqIdRef.current) return;
      setContract(res.contract);
      setMeterHistory(res.meterHistory);
      setMeterError(res.meterError);
      setMemberRequests(res.memberRequests);
      setMemberReqError(res.memberReqError);
    } catch {
      // ignore background refresh error
    }
  }

  async function handleApproveMemberRequest(
    reqItem: YeuCauThanhVienDto,
    xacNhanVuotSoNguoi = false,
  ) {
    if (approvingReqRef.current || approvingReqId !== null) return;
    approvingReqRef.current = true;
    setApprovingReqId(reqItem.maYeuCau);
    setActionError('');
    setStatusMessage('');
    try {
      const res = await approveYeuCauThanhVien(request, reqItem.maYeuCau, xacNhanVuotSoNguoi);
      setOverLimitReqTarget(null);
      await refreshQuietly();
      if (res.taiKhoanKhachThue) {
        setCreatedAccountItems([res.taiKhoanKhachThue]);
      }
      setStatusMessage(
        reqItem.loaiYeuCau === LoaiYeuCauThanhVien.THEM
          ? `Đã duyệt thêm thành viên "${res.thanhVien.hoTen}" vào hợp đồng.`
          : `Đã duyệt cập nhật thông tin "${res.thanhVien.hoTen}".`,
      );
    } catch (err) {
      if (
        !xacNhanVuotSoNguoi &&
        isApiError(err) &&
        (err.code === 'VUOT_SO_NGUOI_TOI_DA' || err.code === 'CANH_BAO_VUOT_SO_NGUOI')
      ) {
        setOverLimitReqTarget({ req: reqItem, message: err.message });
      } else {
        setOverLimitReqTarget(null);
        setActionError(errorMessage(err));
      }
    } finally {
      approvingReqRef.current = false;
      setApprovingReqId(null);
    }
  }

  async function handleConfirmCancelMemberRequest() {
    if (!cancelReqTarget || cancellingReqRef.current || cancellingReq) return;
    cancellingReqRef.current = true;
    setCancellingReq(true);
    setActionError('');
    setStatusMessage('');
    try {
      await cancelYeuCauThanhVien(request, cancelReqTarget.maYeuCau);
      setCancelReqTarget(null);
      await refreshQuietly();
      setStatusMessage('Đã hủy yêu cầu thành viên.');
    } catch (err) {
      setCancelReqTarget(null);
      setActionError(errorMessage(err));
    } finally {
      cancellingReqRef.current = false;
      setCancellingReq(false);
    }
  }

  async function handleConfirmRejectMemberRequest() {
    if (!rejectReqTarget || rejectingReqRef.current || rejectingReq) return;
    const reason = rejectReqReason.trim();
    if (!reason) {
      setRejectReqError('Vui lòng nhập lý do từ chối.');
      return;
    }
    setRejectReqError('');
    rejectingReqRef.current = true;
    setRejectingReq(true);
    try {
      await rejectYeuCauThanhVien(request, rejectReqTarget.maYeuCau, reason);
      setRejectReqTarget(null);
      setRejectReqReason('');
      await refreshQuietly();
      setStatusMessage('Đã từ chối yêu cầu thành viên và thông báo tới Khách thuê.');
    } catch (err) {
      setRejectReqError(errorMessage(err));
    } finally {
      rejectingReqRef.current = false;
      setRejectingReq(false);
    }
  }

  async function handleCancelCheckout() {
    if (!contract || cancellingCheckoutRef.current || cancellingCheckout) return;
    cancellingCheckoutRef.current = true;
    setCancellingCheckout(true);
    setActionError('');
    setStatusMessage('');
    try {
      const updated = await cancelCheckoutNotice(request, contract.maHopDong);
      reqIdRef.current += 1;
      setContract(updated);
      setCancelConfirmOpen(false);
      setStatusMessage(
        isLandlord
          ? 'Đã hủy lịch báo trả phòng và thông báo tới Khách thuê.'
          : 'Đã hủy yêu cầu dự kiến trả phòng và thông báo tới Chủ trọ.',
      );
    } catch (err) {
      setCancelConfirmOpen(false);
      setActionError(errorMessage(err));
    } finally {
      cancellingCheckoutRef.current = false;
      setCancellingCheckout(false);
    }
  }

  const screenTitle = `Hợp đồng · ${formatTenPhongDisplay(contract.phong.tenPhong)}`;
  return (
    <Screen
      title={screenTitle}
      hideTitle
      floatingStatus={statusMessage}
      onDismissStatus={() => setStatusMessage('')}
    >
      <Stack.Screen options={{ title: screenTitle }} />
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
        {!isLandlord && contract.chuTro ? (
          <View style={styles.contactRow}>
            <View style={styles.contactInfo}>
              <Text style={styles.contactLabel}>Chủ trọ</Text>
              <Text style={styles.contactValue}>
                {contract.chuTro.hoTen} · {contract.chuTro.soDienThoai}
              </Text>
            </View>
            <Pressable
              accessibilityRole="button"
              accessibilityLabel={`Gọi Chủ trọ ${contract.chuTro.hoTen}`}
              onPress={() => void handleCallPhone(contract.chuTro!.soDienThoai)}
              style={({ pressed }) => [styles.callPill, pressed && styles.callPillPressed]}
            >
              <SymbolView
                name={{ ios: 'phone.fill', android: 'call', web: 'call' }}
                size={14}
                tintColor={color.primary}
              />
              <Text style={styles.callPillText}>Gọi</Text>
            </Pressable>
          </View>
        ) : null}
        {contract.phong.khuDay ? (
          <KeyValueRow label="Khu / dãy" value={contract.phong.khuDay} />
        ) : null}
        <KeyValueRow label="Ngày bắt đầu" value={formatDateVi(contract.ngayBatDau)} />
        <KeyValueRow
          label="Ngày kết thúc"
          value={contract.ngayKetThuc ? formatDateVi(contract.ngayKetThuc) : 'Không thời hạn'}
        />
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

      {isActive && !contract.ngayChamDut && daysLeft !== null && daysLeft < 0 ? (
        <InfoBanner
          tone="warning"
          message={`Hợp đồng đã quá ngày kết thúc ${Math.abs(daysLeft)} ngày nhưng vẫn đang hiệu lực. Hãy gia hạn hợp đồng hoặc ghi nhận trả phòng khi khách kết thúc thuê.`}
        />
      ) : null}
      {isActive && !contract.ngayChamDut && daysLeft !== null && daysLeft >= 0 && daysLeft <= 30 && contract.ngayKetThuc ? (
        <InfoBanner
          tone="warning"
          message={`Hợp đồng còn ${daysLeft} ngày nữa đến hạn kết thúc (${formatDateVi(contract.ngayKetThuc)}).`}
        />
      ) : null}

      <SectionHeader
        title={`Thành viên đang ở (${activeMembers.length})`}
        subtitle={`Giới hạn phòng: ${contract.phong.soNguoiToiDa} người`}
        right={
          canTenantSelfService ? (
            <Button
              title="+ Thêm người"
              variant="soft"
              compact
              onPress={() => {
                setActionError('');
                setStatusMessage('');
                setMemberReqModal({ mode: 'THEM', targetMember: null });
              }}
            />
          ) : undefined
        }
      />
      <View style={styles.stack}>
        {activeMembers.map((tv) => (
          <Card key={tv.maThanhVien}>
            <View style={styles.memberRow}>
              <View style={styles.memberIdentityCol}>
                <Text style={styles.memberName}>{tv.hoTen}</Text>
                {tv.laNguoiDungTen ? (
                  <View style={styles.signerBadge}>
                    <Text style={styles.signerBadgeText}>Người đứng tên</Text>
                  </View>
                ) : null}
              </View>
              <View style={styles.memberActionsCol}>
                {canTenantSelfService && (tv.laBanThan || tv.maTaiKhoan === null) ? (
                  <Pressable
                    accessibilityRole="button"
                    accessibilityLabel={`Đề xuất sửa ${tv.hoTen}`}
                    onPress={() => {
                      setActionError('');
                      setStatusMessage('');
                      setMemberReqModal({ mode: 'SUA', targetMember: tv });
                    }}
                    style={({ pressed }) => [styles.editMemberPill, pressed && styles.callPillPressed]}
                  >
                    <Text style={styles.editMemberPillText}>Đề xuất sửa</Text>
                  </Pressable>
                ) : null}
                {isLandlord && tv.soDienThoai ? (
                  <Pressable
                    accessibilityRole="button"
                    accessibilityLabel={`Gọi ${tv.hoTen}`}
                    onPress={() => void handleCallPhone(tv.soDienThoai!)}
                    style={({ pressed }) => [styles.callPill, pressed && styles.callPillPressed]}
                  >
                    <SymbolView
                      name={{ ios: 'phone.fill', android: 'call', web: 'call' }}
                      size={13}
                      tintColor={color.primary}
                    />
                    <Text style={styles.callPillText}>Gọi</Text>
                  </Pressable>
                ) : null}
              </View>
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

      {memberRequests.length > 0 || memberReqError ? (
        <>
          <SectionHeader title={`Yêu cầu thành viên (${memberRequests.length})`} />
          {memberReqError ? (
            <View style={{ gap: 8 }}>
              <FormError message={memberReqError} />
              <Button title="Thử lại" secondary compact onPress={retry} />
            </View>
          ) : (
            <View style={styles.stack}>
              {memberRequests.map((req) => {
                const badgeMeta =
                  req.trangThai === TrangThaiDuyet.CHO_DUYET
                    ? { label: 'Chờ duyệt', ...STATUS_TONES.warning }
                    : req.trangThai === TrangThaiDuyet.DA_DUYET
                      ? { label: 'Đã duyệt', ...STATUS_TONES.success }
                      : { label: 'Từ chối', ...STATUS_TONES.error };
                const reqBusy = approvingReqId === req.maYeuCau;
                return (
                  <Card key={req.maYeuCau}>
                    <View style={styles.memberRow}>
                      <Text style={styles.memberName}>
                        {req.loaiYeuCau === LoaiYeuCauThanhVien.THEM
                          ? 'Đề xuất thêm thành viên'
                          : `Đề xuất sửa · ${req.tenThanhVienMucTieu ?? req.hoTen}`}
                      </Text>
                      <StatusBadge meta={badgeMeta} />
                    </View>
                    <KeyValueRow label="Họ tên đề xuất" value={req.hoTen} />
                    {req.soDienThoai ? <KeyValueRow label="Số điện thoại" value={req.soDienThoai} /> : null}
                    {req.ngaySinh ? (
                      <KeyValueRow label="Ngày sinh" value={formatDateVi(req.ngaySinh)} />
                    ) : null}
                    {req.soGiayTo ? (
                      <KeyValueRow label="Số CCCD / Hộ chiếu" value={req.soGiayTo} />
                    ) : null}
                    {req.queQuan ? <KeyValueRow label="Quê quán" value={req.queQuan} /> : null}
                    <KeyValueRow
                      label="Người gửi"
                      value={`${req.tenNguoiGui ?? 'Khách thuê'} · ${formatDateTimeVi(req.thoiDiemTao)}`}
                    />
                    {req.trangThai === TrangThaiDuyet.TU_CHOI && req.lyDoTuChoi ? (
                      <Text style={styles.rejectNoteText}>Lý do từ chối: {req.lyDoTuChoi}</Text>
                    ) : null}

                    {req.coTheHuy ? (
                      <Button
                        title="Hủy yêu cầu"
                        variant="soft"
                        compact
                        disabled={cancellingReq}
                        onPress={() => setCancelReqTarget(req)}
                      />
                    ) : null}

                    {isLandlord &&
                    isActive &&
                    !contract.phieuThanhLy &&
                    req.trangThai === TrangThaiDuyet.CHO_DUYET ? (
                      <View style={styles.reqActionRow}>
                        <View style={styles.flexOneBtn}>
                          <Button
                            title={reqBusy ? 'Đang duyệt…' : 'Duyệt'}
                            compact
                            disabled={approvingReqId !== null || rejectingReq}
                            onPress={() => void handleApproveMemberRequest(req, false)}
                          />
                        </View>
                        <View style={styles.flexOneBtn}>
                          <Button
                            title="Từ chối"
                            variant="danger"
                            compact
                            disabled={approvingReqId !== null || rejectingReq}
                            onPress={() => {
                              setRejectReqTarget(req);
                              setRejectReqReason('');
                              setRejectReqError('');
                            }}
                          />
                        </View>
                      </View>
                    ) : null}
                  </Card>
                );
              })}
            </View>
          )}
        </>
      ) : null}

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

      {!isLandlord || meterHistory.length > 0 || meterError ? (
        <>
          <SectionHeader
            title={`Lịch sử chỉ số điện nước (${meterHistory.length})`}
            right={
              canTenantSelfService && (hasMeteredDien || hasMeteredNuoc) ? (
                <Button
                  title={hasPendingTenantMeter ? 'Sửa chỉ số đã gửi' : 'Gửi chỉ số'}
                  variant="soft"
                  compact
                  onPress={() => {
                    setActionError('');
                    setStatusMessage('');
                    setMeterModalOpen(true);
                  }}
                />
              ) : undefined
            }
          />
          {meterError ? (
            <View style={{ gap: 8 }}>
              <FormError message={meterError} />
              <Button title="Thử lại" secondary compact onPress={retry} />
            </View>
          ) : (
            <View style={styles.stack}>
              <MeterHistoryList
                items={
                  showAllMeters || meterHistory.length <= 3
                    ? meterHistory
                    : meterHistory.slice(0, 3)
                }
                emptyText="Hợp đồng này chưa có bản ghi chỉ số điện nước nào."
                onPressPeriodicItem={
                  isLandlord
                    ? (item) =>
                        router.push(
                          `/thu-phi/chi-so/${contract.maPhong}?kyThang=${item.kyThang}&maChiSo=${item.maChiSo}`,
                        )
                    : undefined
                }
              />
              {meterHistory.length > 3 ? (
                <Button
                  title={
                    showAllMeters
                      ? 'Thu gọn lịch sử chỉ số'
                      : `Xem tất cả lịch sử chỉ số (${meterHistory.length})`
                  }
                  secondary
                  compact
                  onPress={() => setShowAllMeters((prev) => !prev)}
                />
              ) : null}
            </View>
          )}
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
                {isActive && !contract.phieuThanhLy && !contract.ngayChamDut ? (
                  isCurrentTenantSigner ? (
                    <>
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
                      {contract.ngayDuKienTra ? (
                        <Button
                          title="Hủy yêu cầu trả phòng"
                          variant="soft"
                          disabled={cancellingCheckout}
                          onPress={() => setCancelConfirmOpen(true)}
                        />
                      ) : null}
                    </>
                  ) : (
                    <InfoBanner
                      message={
                        contract.ngayDuKienTra
                          ? `Người đứng tên hợp đồng đã gửi dự kiến trả phòng vào ngày ${formatDateVi(contract.ngayDuKienTra)}. Chỉ người đứng tên hợp đồng mới có quyền đổi hoặc hủy yêu cầu trả phòng.`
                          : 'Chỉ người đứng tên hợp đồng mới có quyền gửi yêu cầu trả phòng cho cả phòng.'
                      }
                    />
                  )
                ) : isActive && !contract.phieuThanhLy && contract.ngayChamDut ? (
                  <InfoBanner
                    message={`Chủ trọ đã xác nhận ngày chấm dứt hợp đồng (${formatDateVi(contract.ngayChamDut)}). Vui lòng liên hệ Chủ trọ nếu cần thay đổi lịch trả phòng.`}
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
          reqIdRef.current += 1;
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
        message={
          isLandlord
            ? 'Hủy lịch báo trả phòng của hợp đồng này? Ngày dự kiến trả và ngày chấm dứt sẽ được xóa, hợp đồng tiếp tục hiệu lực bình thường.'
            : 'Hủy yêu cầu dự kiến trả phòng bạn đã gửi? Hệ thống sẽ thông báo tới Chủ trọ và hợp đồng tiếp tục hiệu lực bình thường.'
        }
        confirmTitle={cancellingCheckout ? 'Đang xử lý…' : 'Hủy báo trả'}
        busy={cancellingCheckout}
        onCancel={() => {
          if (!cancellingCheckout) setCancelConfirmOpen(false);
        }}
        onConfirm={handleCancelCheckout}
      />

      <TenantMeterSubmitModal
        visible={meterModalOpen}
        maHopDong={contract.maHopDong}
        availablePeriods={availablePeriods}
        initialKyThang={initialMeterKy}
        canDien={hasMeteredDien}
        canNuoc={hasMeteredNuoc}
        meterHistory={meterHistory}
        initialMeters={contract.chiSoBanDau}
        onClose={() => setMeterModalOpen(false)}
        onSubmitted={() => {
          setMeterModalOpen(false);
          setStatusMessage('Đã gửi chỉ số điện nước chờ Chủ trọ duyệt.');
          void refreshQuietly();
        }}
      />

      <TenantMemberRequestModal
        visible={memberReqModal !== null}
        maHopDong={contract.maHopDong}
        mode={memberReqModal?.mode ?? 'THEM'}
        targetMember={memberReqModal?.targetMember ?? null}
        existingMembers={contract.thanhVien.filter((tv) => tv.ngayRoi === null)}
        onClose={() => setMemberReqModal(null)}
        onSubmitted={(yc) => {
          setMemberReqModal(null);
          setStatusMessage(
            yc.loaiYeuCau === LoaiYeuCauThanhVien.THEM
              ? `Đã gửi yêu cầu thêm "${yc.hoTen}" chờ Chủ trọ duyệt.`
              : `Đã gửi đề xuất sửa thông tin "${yc.hoTen}" chờ Chủ trọ duyệt.`,
          );
          void refreshQuietly();
        }}
      />

      <ConfirmDialog
        visible={cancelReqTarget !== null}
        message={`Hủy yêu cầu thành viên "${cancelReqTarget?.hoTen ?? ''}" đang chờ duyệt?`}
        confirmTitle={cancellingReq ? 'Đang hủy…' : 'Hủy yêu cầu'}
        busy={cancellingReq}
        onCancel={() => {
          if (!cancellingReq) setCancelReqTarget(null);
        }}
        onConfirm={() => void handleConfirmCancelMemberRequest()}
      />

      <ConfirmDialog
        visible={overLimitReqTarget !== null}
        message={overLimitReqTarget?.message ?? ''}
        confirmTitle={approvingReqId !== null ? 'Đang duyệt…' : 'Vẫn duyệt'}
        busy={approvingReqId !== null}
        onCancel={() => {
          if (approvingReqId === null) setOverLimitReqTarget(null);
        }}
        onConfirm={() => {
          if (overLimitReqTarget) {
            void handleApproveMemberRequest(overLimitReqTarget.req, true);
          }
        }}
      />

      {rejectReqTarget ? (
        <DialogModal
          maxWidth={420}
          onRequestClose={() => {
            if (!rejectingReq) setRejectReqTarget(null);
          }}
        >
          <View style={styles.rejectModalBox}>
            <Text accessibilityRole="header" style={styles.memberName}>
              Từ chối yêu cầu thành viên
            </Text>
            <Body>
              Từ chối yêu cầu &ldquo;{rejectReqTarget.hoTen}&rdquo; và thông báo lại cho Khách thuê.
            </Body>
            <TextField
              label="Lý do từ chối *"
              value={rejectReqReason}
              onChangeText={setRejectReqReason}
              editable={!rejectingReq}
              maxLength={HOP_DONG_CONFIG.LY_DO_MAX_LENGTH}
              placeholder="Ví dụ: Thiếu số CCCD rõ nét"
            />
            <FormError message={rejectReqError} />
            <Button
              title={rejectingReq ? 'Đang gửi…' : 'Xác nhận từ chối'}
              variant="danger"
              disabled={rejectingReq}
              onPress={() => void handleConfirmRejectMemberRequest()}
            />
            <Button
              title="Hủy"
              variant="secondary"
              disabled={rejectingReq}
              onPress={() => setRejectReqTarget(null)}
            />
          </View>
        </DialogModal>
      ) : null}

      <TenantAccountsModal
        visible={createdAccountItems.length > 0}
        items={createdAccountItems}
        roomName={contract.phong.tenPhong}
        doneLabel="Đóng"
        onClose={() => setCreatedAccountItems([])}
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
    alignItems: 'flex-start',
    gap: space.small,
  },
  memberIdentityCol: {
    flex: 1,
    gap: 6,
  },
  memberActionsCol: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: space.small,
  },
  memberName: { fontSize: 17, fontWeight: '700', color: color.text },
  signerBadge: {
    alignSelf: 'flex-start',
    borderRadius: 999,
    backgroundColor: color.divider,
    borderWidth: 1,
    borderColor: color.border,
    paddingHorizontal: 10,
    paddingVertical: 4,
  },
  signerBadgeText: { fontSize: 12, fontWeight: '600', color: color.secondaryText },
  contactRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: space.small,
    paddingVertical: 2,
  },
  contactInfo: {
    flex: 1,
    gap: 2,
  },
  contactLabel: {
    fontSize: 13,
    color: color.subtle,
    fontWeight: '500',
  },
  contactValue: {
    fontSize: 15,
    fontWeight: '600',
    color: color.text,
  },
  callPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    minHeight: 44,
    paddingHorizontal: 14,
    borderRadius: 999,
    backgroundColor: color.primarySoft,
    borderWidth: 1,
    borderColor: color.primaryBorder,
  },
  callPillPressed: {
    backgroundColor: color.primaryBadgePressed,
  },
  callPillText: {
    fontSize: 13,
    fontWeight: '700',
    color: color.primary,
  },
  editMemberPill: {
    minHeight: 44,
    justifyContent: 'center',
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 999,
    backgroundColor: color.primarySoft,
    borderWidth: 1,
    borderColor: color.primaryBorder,
  },
  editMemberPillText: {
    fontSize: 12,
    fontWeight: '700',
    color: color.primary,
  },
  rejectNoteText: {
    fontSize: 13,
    color: color.error,
  },
  reqActionRow: {
    flexDirection: 'row',
    gap: space.small,
    marginTop: space.xs,
  },
  flexOneBtn: {
    flex: 1,
  },
  rejectModalBox: {
    gap: space.small,
  },
});
