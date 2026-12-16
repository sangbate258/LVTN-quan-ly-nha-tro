// SCR-28
import {
  CachTinhDichVu,
  LoaiDichVu,
  TrangThaiDichVu,
  TrangThaiHopDong,
  VaiTro,
  findDuplicateContractMember,
} from '@lvtn/shared';
import { Stack, useLocalSearchParams, useRouter } from 'expo-router';
import { useCallback, useEffect, useMemo, useState } from 'react';
import { StyleSheet, View } from 'react-native';

import { AccessUnavailableView } from '@/components/access-unavailable-view';
import { Button, FormError, Screen, TextField, theme } from '@/components/auth-ui';
import { ConfirmDialog } from '@/components/confirm-dialog';
import {
  ContractMemberCard,
  normalizeContractMemberDraft,
  type ContractMemberDraft,
} from '@/components/contract-member-card';
import { ContractServicePicker } from '@/components/contract-service-picker';
import { DateInput } from '@/components/date-input';
import { ImageAttachmentList } from '@/components/image-attachment-list';
import {
  Card,
  ErrorRetryBox,
  InfoBanner,
  KeyValueRow,
  LoadingBox,
  SectionHeader,
} from '@/components/property-ui';
import { TenantAccountsModal } from '@/components/tenant-accounts-modal';
import { useAuthAction } from '@/hooks/use-auth-action';
import { errorMessage, isApiError } from '@/lib/api';
import { useAuth } from '@/lib/auth';
import { safeBack } from '@/lib/navigation';
import {
  addDaysIso,
  addMonthsIso,
  formatDateVi,
  getHopDongDetail,
  parseDateViToIso,
  todayIsoLocal,
  toggleContractService,
  updateHopDong,
  type HopDongDetailDto,
  type KetQuaTaiKhoanKhachThue,
  type UpdateHopDongPayload,
} from '@/lib/contract-api';
import {
  formatTenPhongDisplay,
  listDichVu,
  parseNonNegativeInt,
  parseStrictNonNegativeInt,
  type DichVuDto,
} from '@/lib/property-api';

interface ExistingMemberDraft extends ContractMemberDraft {
  maThanhVien: number;
  hasLinkedAccount: boolean;
  markingLeave: boolean;
}

interface NewMemberDraft extends ContractMemberDraft {
  localKey: string;
}

export default function SuaHopDongScreen() {
  const router = useRouter();
  const params = useLocalSearchParams<{ maHopDong: string }>();
  const maHopDong = Number(params.maHopDong);
  const { request, session } = useAuth();

  const [contract, setContract] = useState<HopDongDetailDto | null>(null);
  const [services, setServices] = useState<DichVuDto[]>([]);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState('');

  const invalidId = !Number.isInteger(maHopDong) || maHopDong <= 0;
  const isLandlord = session?.vaiTro === VaiTro.CHU_TRO;

  const fetchInitial = useCallback(async () => {
    const detail = await getHopDongDetail(request, maHopDong);
    const dvRes = await listDichVu(request, detail.phong.maNhaTro);
    return { detail, services: dvRes.danhSach };
  }, [request, maHopDong]);

  useEffect(() => {
    if (invalidId || !isLandlord) return;
    let active = true;
    void fetchInitial()
      .then((res) => {
        if (!active) return;
        setContract(res.detail);
        setServices(res.services);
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
  }, [fetchInitial, invalidId, isLandlord]);

  function retry() {
    if (invalidId || !isLandlord) return;
    setLoading(true);
    setLoadError('');
    void fetchInitial()
      .then((res) => {
        setContract(res.detail);
        setServices(res.services);
      })
      .catch((err) => setLoadError(errorMessage(err)))
      .finally(() => setLoading(false));
  }

  if (!isLandlord) {
    return (
      <Screen title="Cập nhật hợp đồng" hideTitle>
        <AccessUnavailableView
          title="Chỉ dành cho chủ trọ"
          message="Tài khoản khách thuê không có quyền cập nhật hợp đồng."
        />
      </Screen>
    );
  }

  if (invalidId) {
    return (
      <Screen title="Cập nhật hợp đồng" hideTitle>
        <FormError message="Mã hợp đồng không hợp lệ." />
      </Screen>
    );
  }

  if (loading) {
    return (
      <Screen title="Cập nhật hợp đồng" hideTitle>
        <LoadingBox label="Đang tải thông tin hợp đồng…" />
      </Screen>
    );
  }

  if (loadError || !contract) {
    return (
      <Screen title="Cập nhật hợp đồng" hideTitle>
        <ErrorRetryBox message={loadError || 'Không tìm thấy hợp đồng.'} onRetry={retry} />
      </Screen>
    );
  }

  if (contract.trangThai !== TrangThaiHopDong.DANG_HIEU_LUC) {
    return (
      <Screen title="Cập nhật hợp đồng" hideTitle>
        <InfoBanner tone="warning" message="Hợp đồng đã thanh lý nên không thể chỉnh sửa." />
        <Button
          title="Quay lại"
          secondary
          onPress={() => safeBack(router, invalidId ? '/phong' : `/hop-dong/${maHopDong}`)}
        />
      </Screen>
    );
  }

  const screenTitle = `Cập nhật · ${formatTenPhongDisplay(contract.phong.tenPhong)}`;
  return (
    <Screen title={screenTitle} hideTitle>
      <Stack.Screen options={{ title: screenTitle }} />
      <SuaHopDongForm
        key={`${contract.maHopDong}-${contract.ngayCapNhat}`}
        contract={contract}
        houseServices={services}
        onCancel={() => safeBack(router, `/hop-dong/${maHopDong}`)}
        onSaved={() => safeBack(router, `/hop-dong/${maHopDong}`)}
      />
    </Screen>
  );
}

function SuaHopDongForm({
  contract,
  houseServices,
  onCancel,
  onSaved,
}: {
  contract: HopDongDetailDto;
  houseServices: DichVuDto[];
  onCancel: () => void;
  onSaved: () => void;
}) {
  const { request } = useAuth();
  const { busy, run } = useAuthAction();
  const todayIso = todayIsoLocal();

  // Chỉ hiển thị dịch vụ DANG_DUNG hoặc dịch vụ NGUNG đang gắn sẵn trong hợp đồng
  const availableServices = useMemo(() => {
    const existingIds = new Set(contract.dichVu.map((d) => d.maDichVu));
    return houseServices.filter(
      (dv) => dv.trangThai === TrangThaiDichVu.DANG_DUNG || existingIds.has(dv.maDichVu),
    );
  }, [contract.dichVu, houseServices]);

  const [ngayKetThucVi, setNgayKetThucVi] = useState(() =>
    contract.ngayKetThuc ? formatDateVi(contract.ngayKetThuc) : '',
  );
  const [giaThueText, setGiaThueText] = useState(() => String(contract.giaThue));
  const [dieuKhoanKhac, setDieuKhoanKhac] = useState(() => contract.dieuKhoanKhac ?? '');

  const [selectedServices, setSelectedServices] = useState<Record<number, string>>(() => {
    const map: Record<number, string> = {};
    for (const item of contract.dichVu) {
      map[item.maDichVu] = String(item.soSuat);
    }
    return map;
  });
  const [serviceNotice, setServiceNotice] = useState('');

  const [chiSoDienText, setChiSoDienText] = useState(() =>
    contract.chiSoBanDau?.chiSoDien != null ? String(contract.chiSoBanDau.chiSoDien) : '',
  );
  const [hinhAnhDienList, setHinhAnhDienList] = useState<string[]>(
    () => contract.chiSoBanDau?.hinhAnhDien ?? [],
  );
  const [chiSoNuocText, setChiSoNuocText] = useState(() =>
    contract.chiSoBanDau?.chiSoNuoc != null ? String(contract.chiSoBanDau.chiSoNuoc) : '',
  );
  const [hinhAnhNuocList, setHinhAnhNuocList] = useState<string[]>(
    () => contract.chiSoBanDau?.hinhAnhNuoc ?? [],
  );
  const [uploadingMap, setUploadingMap] = useState<Record<string, boolean>>({});
  const setUploadingKey = (key: string, val: boolean) =>
    setUploadingMap((prev) => (prev[key] === val ? prev : { ...prev, [key]: val }));

  const [existingMembers, setExistingMembers] = useState<ExistingMemberDraft[]>(() =>
    contract.thanhVien
      .filter((tv) => tv.ngayRoi === null)
      .map((tv) => ({
        maThanhVien: tv.maThanhVien,
        hasLinkedAccount: tv.maTaiKhoan !== null,
        hoTen: tv.hoTen,
        soDienThoai: tv.soDienThoai ?? '',
        ngaySinhVi: tv.ngaySinh ? formatDateVi(tv.ngaySinh) : '',
        soGiayTo: tv.soGiayTo ?? '',
        queQuan: tv.queQuan ?? '',
        laNguoiDungTen: tv.laNguoiDungTen,
        markingLeave: false,
        showExtended: false,
      })),
  );
  const [newMembers, setNewMembers] = useState<NewMemberDraft[]>([]);
  const [hinhAnhChungTu, setHinhAnhChungTu] = useState<string[]>(() =>
    contract.hinhAnhChungTu.map((img) => img.duongDan),
  );
  const [lyDo, setLyDo] = useState('');
  const [formError, setFormError] = useState('');
  const [overCapDialog, setOverCapDialog] = useState<{
    message: string;
    payload: UpdateHopDongPayload;
  } | null>(null);
  const [accountPopupItems, setAccountPopupItems] = useState<KetQuaTaiKhoanKhachThue[] | null>(
    null,
  );

  const selectedServiceObjs = useMemo(
    () =>
      availableServices.filter((dv) =>
        Object.prototype.hasOwnProperty.call(selectedServices, dv.maDichVu),
      ),
    [availableServices, selectedServices],
  );

  const hasMeteredDien = selectedServiceObjs.some(
    (dv) => dv.loaiDichVu === LoaiDichVu.DIEN && dv.cachTinh === CachTinhDichVu.THEO_CHI_SO,
  );
  const hasMeteredNuoc = selectedServiceObjs.some(
    (dv) => dv.loaiDichVu === LoaiDichVu.NUOC && dv.cachTinh === CachTinhDichVu.THEO_CHI_SO,
  );
  const canEditInitialDien =
    hasMeteredDien &&
    (contract.coTheSuaChiSoDienBanDau || contract.chiSoBanDau?.chiSoDien == null);
  const canEditInitialNuoc =
    hasMeteredNuoc &&
    (contract.coTheSuaChiSoNuocBanDau || contract.chiSoBanDau?.chiSoNuoc == null);
  const showLockedInitialDien =
    hasMeteredDien && !canEditInitialDien && contract.chiSoBanDau?.chiSoDien != null;
  const showLockedInitialNuoc =
    hasMeteredNuoc && !canEditInitialNuoc && contract.chiSoBanDau?.chiSoNuoc != null;

  const activeMemberCount =
    existingMembers.filter((m) => !m.markingLeave).length + newMembers.length;

  function toggleService(dv: DichVuDto) {
    const res = toggleContractService(
      selectedServices,
      dv,
      availableServices,
      Math.max(1, activeMemberCount),
    );
    setSelectedServices(res.next);
    setServiceNotice(res.notice);
  }

  function selectSigner(target: { kind: 'existing'; maThanhVien: number } | { kind: 'new'; localKey: string }) {
    setExistingMembers((prev) =>
      prev.map((m) => ({
        ...m,
        laNguoiDungTen:
          target.kind === 'existing' && m.maThanhVien === target.maThanhVien && !m.markingLeave,
      })),
    );
    setNewMembers((prev) =>
      prev.map((m) => ({
        ...m,
        laNguoiDungTen: target.kind === 'new' && m.localKey === target.localKey,
      })),
    );
  }

  function toggleMemberLeave(maThanhVien: number) {
    const nextExisting = existingMembers.map((m) => {
      if (m.maThanhVien !== maThanhVien) return m;
      const nextLeave = !m.markingLeave;
      return {
        ...m,
        markingLeave: nextLeave,
        laNguoiDungTen: nextLeave ? false : m.laNguoiDungTen,
      };
    });
    const activeSignerExists =
      nextExisting.some((m) => !m.markingLeave && m.laNguoiDungTen) ||
      newMembers.some((m) => m.laNguoiDungTen);
    if (!activeSignerExists) {
      const firstActiveExisting = nextExisting.find((m) => !m.markingLeave);
      if (firstActiveExisting) {
        setExistingMembers(
          nextExisting.map((m) =>
            m.maThanhVien === firstActiveExisting.maThanhVien ? { ...m, laNguoiDungTen: true } : m,
          ),
        );
        return;
      }
      if (newMembers[0]) {
        setExistingMembers(nextExisting);
        setNewMembers(newMembers.map((item, idx) => ({ ...item, laNguoiDungTen: idx === 0 })));
        return;
      }
    }
    setExistingMembers(nextExisting);
  }

  function removeNewMember(localKey: string) {
    const removedWasSigner = newMembers.find((item) => item.localKey === localKey)?.laNguoiDungTen;
    const filtered = newMembers.filter((item) => item.localKey !== localKey);
    if (removedWasSigner) {
      const firstExisting = existingMembers.find((m) => !m.markingLeave);
      if (firstExisting) {
        setExistingMembers(
          existingMembers.map((m) => ({
            ...m,
            laNguoiDungTen: m.maThanhVien === firstExisting.maThanhVien,
          })),
        );
        setNewMembers(filtered);
        return;
      }
      if (filtered[0]) {
        setNewMembers(filtered.map((item, idx) => ({ ...item, laNguoiDungTen: idx === 0 })));
        return;
      }
    }
    setNewMembers(filtered);
  }

  function updateExistingMember(maThanhVien: number, patch: Partial<ExistingMemberDraft>) {
    setExistingMembers((prev) =>
      prev.map((item) => (item.maThanhVien === maThanhVien ? { ...item, ...patch } : item)),
    );
  }

  function updateNewMember(localKey: string, patch: Partial<NewMemberDraft>) {
    setNewMembers((prev) =>
      prev.map((item) => (item.localKey === localKey ? { ...item, ...patch } : item)),
    );
  }

  function addNewMember() {
    setNewMembers((prev) => [
      ...prev,
      {
        localKey: `new-${Date.now()}-${prev.length + 1}`,
        hoTen: '',
        soDienThoai: '',
        ngaySinhVi: '',
        soGiayTo: '',
        queQuan: '',
        laNguoiDungTen: false,
        showExtended: false,
      },
    ]);
  }

  function buildValidatedPayload(): UpdateHopDongPayload | null {
    let ngayKetThuc: string | null = null;
    if (ngayKetThucVi.trim()) {
      ngayKetThuc = parseDateViToIso(ngayKetThucVi);
      if (!ngayKetThuc) {
        setFormError('Ngày kết thúc hợp đồng không hợp lệ (nhập DD/MM/YYYY hoặc chọn Không thời hạn).');
        return null;
      }
      if (ngayKetThuc <= contract.ngayBatDau) {
        setFormError('Ngày kết thúc phải sau ngày bắt đầu hợp đồng.');
        return null;
      }
    }

    const giaThue = parseNonNegativeInt(giaThueText);
    if (giaThue === null) {
      setFormError('Giá thuê phải là số nguyên không âm (đồng).');
      return null;
    }

    const dichVuPayload: { maDichVu: number; soSuat?: number }[] = [];
    for (const dv of selectedServiceObjs) {
      if (dv.cachTinh === CachTinhDichVu.THEO_SO_SUAT) {
        const soSuat = parseStrictNonNegativeInt(selectedServices[dv.maDichVu] ?? '1');
        if (soSuat === null || soSuat < 1 || soSuat > 999) {
          setFormError(`Số suất của dịch vụ "${dv.tenDichVu}" phải từ 1 đến 999.`);
          return null;
        }
        dichVuPayload.push({ maDichVu: dv.maDichVu, soSuat });
      } else {
        dichVuPayload.push({ maDichVu: dv.maDichVu });
      }
    }

    let chiSoBanDau: UpdateHopDongPayload['chiSoBanDau'];
    if (canEditInitialDien || canEditInitialNuoc) {
      let dienVal: number | undefined;
      if (canEditInitialDien) {
        const parsed = parseStrictNonNegativeInt(chiSoDienText);
        if (parsed === null || parsed > 99_999_999) {
          setFormError('Chỉ số điện ban đầu phải là số nguyên từ 0 đến 99.999.999.');
          return null;
        }
        dienVal = parsed;
      }
      let nuocVal: number | undefined;
      if (canEditInitialNuoc) {
        const parsed = parseStrictNonNegativeInt(chiSoNuocText);
        if (parsed === null || parsed > 99_999_999) {
          setFormError('Chỉ số nước ban đầu phải là số nguyên từ 0 đến 99.999.999.');
          return null;
        }
        nuocVal = parsed;
      }
      chiSoBanDau = {
        ...(dienVal !== undefined
          ? { chiSoDien: dienVal, hinhAnhDien: hinhAnhDienList }
          : {}),
        ...(nuocVal !== undefined
          ? { chiSoNuoc: nuocVal, hinhAnhNuoc: hinhAnhNuocList }
          : {}),
      };
    }

    const thanhVienRoi = existingMembers.filter((m) => m.markingLeave).map((m) => m.maThanhVien);
    const remainingExisting = existingMembers.filter((m) => !m.markingLeave);

    if (remainingExisting.length + newMembers.length === 0) {
      setFormError('Hợp đồng phải còn ít nhất một thành viên đang ở.');
      return null;
    }

    const totalSigners =
      remainingExisting.filter((m) => m.laNguoiDungTen).length +
      newMembers.filter((m) => m.laNguoiDungTen).length;
    if (totalSigners !== 1) {
      setFormError('Hợp đồng phải có đúng một thành viên đang ở làm người đứng tên.');
      return null;
    }

    const remainingCheckList: {
      hoTen: string;
      soDienThoai: string | null;
      soGiayTo: string | null;
    }[] = [];
    const thanhVienCapNhat: NonNullable<UpdateHopDongPayload['thanhVienCapNhat']> = [];
    for (const m of remainingExisting) {
      const normalized = normalizeContractMemberDraft(m, {
        emptyNameError: 'Họ tên thành viên không được để trống.',
      });
      if (!normalized.ok) {
        setFormError(normalized.error);
        return null;
      }
      remainingCheckList.push({
        hoTen: normalized.value.hoTen,
        soDienThoai: m.hasLinkedAccount ? (m.soDienThoai.trim() || null) : normalized.value.soDienThoai,
        soGiayTo: normalized.value.soGiayTo,
      });
      const { soDienThoai, ...rest } = normalized.value;
      thanhVienCapNhat.push({
        maThanhVien: m.maThanhVien,
        ...rest,
        ...(m.hasLinkedAccount ? {} : { soDienThoai }),
      });
    }

    const thanhVienThem: NonNullable<UpdateHopDongPayload['thanhVienThem']> = [];
    for (let i = 0; i < newMembers.length; i += 1) {
      const m = newMembers[i]!;
      const normalized = normalizeContractMemberDraft(m, {
        emptyNameError: `Vui lòng nhập họ tên cho thành viên mới thứ ${i + 1}.`,
      });
      if (!normalized.ok) {
        setFormError(normalized.error);
        return null;
      }
      thanhVienThem.push(normalized.value);
    }

    const duplicateMember = findDuplicateContractMember([
      ...remainingCheckList,
      ...thanhVienThem,
    ]);
    if (duplicateMember) {
      setFormError(duplicateMember.message);
      return null;
    }

    const trimmedLyDo = lyDo.trim();
    if (!trimmedLyDo) {
      setFormError('Vui lòng nhập lý do cập nhật hợp đồng.');
      return null;
    }

    return {
      ngayKetThuc,
      giaThue,
      dieuKhoanKhac: dieuKhoanKhac.trim() || null,
      dichVu: dichVuPayload,
      ...(chiSoBanDau ? { chiSoBanDau } : {}),
      ...(thanhVienCapNhat.length > 0 ? { thanhVienCapNhat } : {}),
      ...(thanhVienRoi.length > 0 ? { thanhVienRoi } : {}),
      ...(thanhVienThem.length > 0 ? { thanhVienThem } : {}),
      hinhAnhChungTu,
      lyDo: trimmedLyDo,
    };
  }

  function submitPayload(payload: UpdateHopDongPayload) {
    setFormError('');
    void run(async () => {
      try {
        const res = await updateHopDong(request, contract.maHopDong, payload);
        if (res.ketQuaTaiKhoan.length > 0) {
          setAccountPopupItems(res.ketQuaTaiKhoan);
        } else {
          onSaved();
        }
      } catch (err) {
        if (isApiError(err) && err.code === 'CANH_BAO_VUOT_SO_NGUOI') {
          setOverCapDialog({ message: err.message, payload });
          return;
        }
        setFormError(errorMessage(err));
      }
    });
  }

  function handleSave() {
    const payload = buildValidatedPayload();
    if (!payload) return;
    submitPayload(payload);
  }

  return (
    <View style={styles.formWrap}>
      <InfoBanner message="Thay đổi chỉ áp dụng cho các phiếu báo phí lập sau; phiếu đã lập giữ nguyên. Hệ thống tự ghi nhật ký và thông báo cho thành viên đang ở." />

      <Card>
        <KeyValueRow label="Ngày bắt đầu" value={formatDateVi(contract.ngayBatDau)} />
        <DateInput
          label="Ngày kết thúc (DD/MM/YYYY)"
          value={ngayKetThucVi}
          onChangeText={setNgayKetThucVi}
          editable={!busy}
          clearable
          minDate={addDaysIso(contract.ngayBatDau, 1)}
          helperText={
            ngayKetThucVi.trim()
              ? undefined
              : 'Đang chọn hợp đồng Không thời hạn (không tự nhắc hết hạn).'
          }
          quickOptions={[
            {
              label: '+6 tháng',
              onSelect: () => {
                const base = parseDateViToIso(ngayKetThucVi) ?? contract.ngayKetThuc ?? todayIso;
                setNgayKetThucVi(formatDateVi(addMonthsIso(base, 6)));
              },
            },
            {
              label: '+12 tháng',
              onSelect: () => {
                const base = parseDateViToIso(ngayKetThucVi) ?? contract.ngayKetThuc ?? todayIso;
                setNgayKetThucVi(formatDateVi(addMonthsIso(base, 12)));
              },
            },
            {
              label: 'Không thời hạn',
              onSelect: () => setNgayKetThucVi(''),
            },
          ]}
        />
        <TextField
          label="Giá thuê tháng (đồng)"
          money
          value={giaThueText}
          onChangeText={setGiaThueText}
          editable={!busy}
        />
        <TextField
          label="Điều khoản khác"
          autoCapitalize="sentences"
          multiline
          numberOfLines={3}
          value={dieuKhoanKhac}
          onChangeText={setDieuKhoanKhac}
          editable={!busy}
        />
      </Card>

      <ContractServicePicker
        services={availableServices}
        selectedServices={selectedServices}
        serviceNotice={serviceNotice}
        memberCount={activeMemberCount}
        disabled={busy}
        sectionTitle="Dịch vụ áp dụng"
        emptyMessage="Nhà trọ chưa có dịch vụ nào."
        markStopped
        waterMismatchText={(slots) =>
          `Hợp đồng đang có ${activeMemberCount} thành viên ở, nhưng dịch vụ nước đang tính ${slots} suất. Vẫn có thể lưu nếu hai bên thỏa thuận khác.`
        }
        onToggleService={toggleService}
        onChangeSlot={(maDichVu, txt) =>
          setSelectedServices((prev) => ({ ...prev, [maDichVu]: txt }))
        }
        meterLayout="inline"
        showDien={canEditInitialDien}
        showNuoc={canEditInitialNuoc}
        lockedDienMessage={
          showLockedInitialDien
            ? `Chỉ số điện ban đầu (${contract.chiSoBanDau?.chiSoDien} kWh) đã khóa vì hợp đồng đã có phiếu báo phí phát hành tính tiền điện hoặc phiếu thanh lý.`
            : null
        }
        lockedNuocMessage={
          showLockedInitialNuoc
            ? `Chỉ số nước ban đầu (${contract.chiSoBanDau?.chiSoNuoc} m³) đã khóa vì hợp đồng đã có phiếu báo phí phát hành tính tiền nước hoặc phiếu thanh lý.`
            : null
        }
        chiSoDienText={chiSoDienText}
        onChangeChiSoDien={setChiSoDienText}
        hinhAnhDienList={hinhAnhDienList}
        onChangeHinhAnhDien={setHinhAnhDienList}
        onUploadingDien={(val) => setUploadingKey('dien', val)}
        chiSoNuocText={chiSoNuocText}
        onChangeChiSoNuoc={setChiSoNuocText}
        hinhAnhNuocList={hinhAnhNuocList}
        onChangeHinhAnhNuoc={setHinhAnhNuocList}
        onUploadingNuoc={(val) => setUploadingKey('nuoc', val)}
      />

      <SectionHeader
        title="Thành viên hợp đồng"
        subtitle={`Phòng tối đa ${contract.phong.soNguoiToiDa} người · Còn ở ${activeMemberCount} người`}
      />
      {activeMemberCount > contract.phong.soNguoiToiDa ? (
        <InfoBanner
          tone="warning"
          message={`Số thành viên đang ở (${activeMemberCount}) vượt quá số người tối đa của phòng (${contract.phong.soNguoiToiDa}). Hệ thống sẽ hỏi xác nhận trước khi lưu.`}
        />
      ) : null}
      <View style={styles.stack}>
        {existingMembers.map((m) => (
          <ContractMemberCard
            key={m.maThanhVien}
            title={m.hoTen || 'Thành viên'}
            member={m}
            todayIso={todayIso}
            busy={busy}
            hasLinkedAccount={m.hasLinkedAccount}
            markingLeave={m.markingLeave}
            phoneLabel="Số điện thoại (thêm để tạo/liên kết tài khoản)"
            toggleClosedLabel="Sửa ngày sinh, CCCD, quê quán"
            leaveChip={{
              label: m.markingLeave ? 'Hủy đánh dấu rời' : 'Đánh dấu đã rời',
              selected: m.markingLeave,
              onPress: () => toggleMemberLeave(m.maThanhVien),
            }}
            onSelectSigner={() => selectSigner({ kind: 'existing', maThanhVien: m.maThanhVien })}
            onChange={(patch) => updateExistingMember(m.maThanhVien, patch)}
          />
        ))}

        {newMembers.map((m, idx) => (
          <ContractMemberCard
            key={m.localKey}
            title={`Thành viên mới ${idx + 1}`}
            member={m}
            todayIso={todayIso}
            busy={busy}
            phoneLabel="Số điện thoại (tùy chọn)"
            toggleClosedLabel="Bổ sung ngày sinh, CCCD, quê quán (tùy chọn)"
            removeTitle="Bỏ thành viên mới này"
            onSelectSigner={() => selectSigner({ kind: 'new', localKey: m.localKey })}
            onChange={(patch) => updateNewMember(m.localKey, patch)}
            onRemove={() => removeNewMember(m.localKey)}
          />
        ))}

        <Button
          title="+ Thêm thành viên mới"
          secondary
          disabled={busy}
          onPress={addNewMember}
        />
      </View>

      <SectionHeader title="Chứng từ & lý do chỉnh sửa" />
      <Card>
        <ImageAttachmentList
          label="Hình ảnh chứng từ hợp đồng"
          folder="hop-dong"
          paths={hinhAnhChungTu}
          onUploadingChange={(val) => setUploadingKey('chungTu', val)}
          onChange={setHinhAnhChungTu}
          disabled={busy}
        />
        <TextField
          label="Lý do cập nhật hợp đồng *"
          autoCapitalize="sentences"
          maxLength={255}
          placeholder="Ví dụ: Gia hạn hợp đồng 6 tháng và đổi người đứng tên"
          value={lyDo}
          onChangeText={setLyDo}
          editable={!busy}
        />
      </Card>

      <FormError message={formError} />
      <Button
        title={
          busy
            ? 'Đang lưu thay đổi…'
            : uploadingMap.chungTu ||
                (canEditInitialDien && uploadingMap.dien) ||
                (canEditInitialNuoc && uploadingMap.nuoc)
              ? 'Đang tải ảnh lên…'
              : 'Lưu cập nhật hợp đồng'
        }
        disabled={
          busy ||
          Boolean(
            uploadingMap.chungTu ||
              (canEditInitialDien && uploadingMap.dien) ||
              (canEditInitialNuoc && uploadingMap.nuoc),
          )
        }
        onPress={handleSave}
      />
      <Button title="Hủy" secondary disabled={busy} onPress={onCancel} />

      <ConfirmDialog
        visible={overCapDialog !== null}
        message={overCapDialog?.message ?? ''}
        confirmTitle={busy ? 'Đang lưu…' : 'Vẫn lưu thay đổi'}
        busy={busy}
        onCancel={() => setOverCapDialog(null)}
        onConfirm={() => {
          const payload = overCapDialog?.payload;
          setOverCapDialog(null);
          if (payload) {
            submitPayload({ ...payload, xacNhanVuotSoNguoi: true });
          }
        }}
      />

      <TenantAccountsModal
        visible={accountPopupItems !== null}
        items={accountPopupItems ?? []}
        roomName={contract.phong.tenPhong}
        doneLabel="Hoàn tất"
        onClose={() => {
          setAccountPopupItems(null);
          onSaved();
        }}
      />
    </View>
  );
}

const { space } = theme;
const styles = StyleSheet.create({
  formWrap: { gap: space.medium },
  stack: { gap: space.medium },
});
