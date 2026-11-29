// SCR-28
import {
  CachTinhDichVu,
  LoaiDichVu,
  TrangThaiDichVu,
  TrangThaiHopDong,
} from '@lvtn/shared';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { useCallback, useEffect, useMemo, useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { Button, FormError, Screen, TextField, theme } from '@/components/auth-ui';
import { ConfirmDialog } from '@/components/confirm-dialog';
import { DateInput } from '@/components/date-input';
import { ImageAttachmentList } from '@/components/image-attachment-list';
import {
  Card,
  Chip,
  ErrorRetryBox,
  InfoBanner,
  KeyValueRow,
  LoadingBox,
  SectionHeader,
} from '@/components/property-ui';
import { TenantAccountsModal } from '@/components/tenant-accounts-modal';
import { useAuthAction } from '@/hooks/use-auth-action';
import { ApiError, errorMessage } from '@/lib/api';
import { useAuth } from '@/lib/auth';
import {
  addMonthsIso,
  formatDateVi,
  getHopDongDetail,
  parseDateViToIso,
  toggleContractService,
  updateHopDong,
  type HopDongDetailDto,
  type KetQuaTaiKhoanKhachThue,
  type UpdateHopDongPayload,
} from '@/lib/contract-api';
import {
  CACH_TINH_LABEL,
  formatVnd,
  listDichVu,
  parseNonNegativeInt,
  type DichVuDto,
} from '@/lib/property-api';

interface ExistingMemberDraft {
  maThanhVien: number;
  hasLinkedAccount: boolean;
  hoTen: string;
  soDienThoai: string;
  ngaySinhVi: string;
  soGiayTo: string;
  queQuan: string;
  laNguoiDungTen: boolean;
  markingLeave: boolean;
  showExtended: boolean;
}

interface NewMemberDraft {
  localKey: string;
  hoTen: string;
  soDienThoai: string;
  ngaySinhVi: string;
  soGiayTo: string;
  queQuan: string;
  laNguoiDungTen: boolean;
  showExtended: boolean;
}

export default function SuaHopDongScreen() {
  const router = useRouter();
  const params = useLocalSearchParams<{ maHopDong: string }>();
  const maHopDong = Number(params.maHopDong);
  const { request } = useAuth();

  const [contract, setContract] = useState<HopDongDetailDto | null>(null);
  const [services, setServices] = useState<DichVuDto[]>([]);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState('');

  const invalidId = !Number.isInteger(maHopDong) || maHopDong <= 0;

  const fetchInitial = useCallback(async () => {
    const detail = await getHopDongDetail(request, maHopDong);
    const dvRes = await listDichVu(request, detail.phong.maNhaTro);
    return { detail, services: dvRes.danhSach };
  }, [request, maHopDong]);

  useEffect(() => {
    if (invalidId) return;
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
  }, [fetchInitial, invalidId]);

  function retry() {
    if (invalidId) return;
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

  if (invalidId) {
    return (
      <Screen title="Cập nhật hợp đồng">
        <FormError message="Mã hợp đồng không hợp lệ." />
      </Screen>
    );
  }

  if (loading) {
    return (
      <Screen title="Cập nhật hợp đồng">
        <LoadingBox label="Đang tải thông tin hợp đồng…" />
      </Screen>
    );
  }

  if (loadError || !contract) {
    return (
      <Screen title="Cập nhật hợp đồng">
        <ErrorRetryBox message={loadError || 'Không tìm thấy hợp đồng.'} onRetry={retry} />
      </Screen>
    );
  }

  if (contract.trangThai !== TrangThaiHopDong.DANG_HIEU_LUC) {
    return (
      <Screen title="Cập nhật hợp đồng">
        <InfoBanner tone="warning" message="Hợp đồng đã thanh lý nên không thể chỉnh sửa." />
        <Button title="Quay lại" secondary onPress={() => router.back()} />
      </Screen>
    );
  }

  return (
    <Screen title={`Cập nhật · ${contract.phong.tenPhong}`}>
      <SuaHopDongForm
        key={`${contract.maHopDong}-${contract.ngayCapNhat}`}
        contract={contract}
        houseServices={services}
        onCancel={() => router.back()}
        onSaved={() => router.back()}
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

  // Chỉ hiển thị dịch vụ DANG_DUNG hoặc dịch vụ NGUNG đang gắn sẵn trong hợp đồng
  const availableServices = useMemo(() => {
    const existingIds = new Set(contract.dichVu.map((d) => d.maDichVu));
    return houseServices.filter(
      (dv) => dv.trangThai === TrangThaiDichVu.DANG_DUNG || existingIds.has(dv.maDichVu),
    );
  }, [contract.dichVu, houseServices]);

  const [ngayKetThucVi, setNgayKetThucVi] = useState(() => formatDateVi(contract.ngayKetThuc));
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
  const [chiSoNuocText, setChiSoNuocText] = useState(() =>
    contract.chiSoBanDau?.chiSoNuoc != null ? String(contract.chiSoBanDau.chiSoNuoc) : '',
  );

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

  const needsInitialDien =
    selectedServiceObjs.some(
      (dv) => dv.loaiDichVu === LoaiDichVu.DIEN && dv.cachTinh === CachTinhDichVu.THEO_CHI_SO,
    ) && contract.chiSoBanDau?.chiSoDien == null;
  const needsInitialNuoc =
    selectedServiceObjs.some(
      (dv) => dv.loaiDichVu === LoaiDichVu.NUOC && dv.cachTinh === CachTinhDichVu.THEO_CHI_SO,
    ) && contract.chiSoBanDau?.chiSoNuoc == null;

  function toggleService(dv: DichVuDto) {
    const res = toggleContractService(selectedServices, dv, availableServices);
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
    setExistingMembers((prev) =>
      prev.map((m) => {
        if (m.maThanhVien !== maThanhVien) return m;
        const nextLeave = !m.markingLeave;
        return {
          ...m,
          markingLeave: nextLeave,
          laNguoiDungTen: nextLeave ? false : m.laNguoiDungTen,
        };
      }),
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
    const ngayKetThuc = parseDateViToIso(ngayKetThucVi);
    if (!ngayKetThuc) {
      setFormError('Ngày kết thúc hợp đồng không hợp lệ (nhập DD/MM/YYYY).');
      return null;
    }
    if (ngayKetThuc <= contract.ngayBatDau) {
      setFormError('Ngày kết thúc phải sau ngày bắt đầu hợp đồng.');
      return null;
    }

    const giaThue = parseNonNegativeInt(giaThueText);
    if (giaThue === null) {
      setFormError('Giá thuê phải là số nguyên không âm (đồng).');
      return null;
    }

    const dichVuPayload: { maDichVu: number; soSuat?: number }[] = [];
    for (const dv of selectedServiceObjs) {
      if (dv.cachTinh === CachTinhDichVu.THEO_SO_SUAT) {
        const soSuat = parseNonNegativeInt(selectedServices[dv.maDichVu] ?? '1');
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
    if (needsInitialDien || needsInitialNuoc) {
      const dienVal = needsInitialDien ? parseNonNegativeInt(chiSoDienText) : undefined;
      if (needsInitialDien && dienVal === null) {
        setFormError('Vui lòng nhập chỉ số điện ban đầu cho dịch vụ điện vừa thêm.');
        return null;
      }
      const nuocVal = needsInitialNuoc ? parseNonNegativeInt(chiSoNuocText) : undefined;
      if (needsInitialNuoc && nuocVal === null) {
        setFormError('Vui lòng nhập chỉ số nước ban đầu cho dịch vụ nước vừa thêm.');
        return null;
      }
      chiSoBanDau = {
        ...(dienVal !== undefined ? { chiSoDien: dienVal } : {}),
        ...(nuocVal !== undefined ? { chiSoNuoc: nuocVal } : {}),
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

    const thanhVienCapNhat: NonNullable<UpdateHopDongPayload['thanhVienCapNhat']> = [];
    for (const m of remainingExisting) {
      const hoTen = m.hoTen.trim();
      if (!hoTen) {
        setFormError('Họ tên thành viên không được để trống.');
        return null;
      }
      let ngaySinh: string | null = null;
      if (m.ngaySinhVi.trim()) {
        ngaySinh = parseDateViToIso(m.ngaySinhVi);
        if (!ngaySinh) {
          setFormError(`Ngày sinh của thành viên "${hoTen}" không hợp lệ (DD/MM/YYYY).`);
          return null;
        }
      }
      thanhVienCapNhat.push({
        maThanhVien: m.maThanhVien,
        hoTen,
        ...(m.hasLinkedAccount ? {} : { soDienThoai: m.soDienThoai.trim() || null }),
        ngaySinh,
        soGiayTo: m.soGiayTo.trim() || null,
        queQuan: m.queQuan.trim() || null,
        laNguoiDungTen: m.laNguoiDungTen,
      });
    }

    const thanhVienThem: NonNullable<UpdateHopDongPayload['thanhVienThem']> = [];
    for (let i = 0; i < newMembers.length; i += 1) {
      const m = newMembers[i]!;
      const hoTen = m.hoTen.trim();
      if (!hoTen) {
        setFormError(`Vui lòng nhập họ tên cho thành viên mới thứ ${i + 1}.`);
        return null;
      }
      let ngaySinh: string | null = null;
      if (m.ngaySinhVi.trim()) {
        ngaySinh = parseDateViToIso(m.ngaySinhVi);
        if (!ngaySinh) {
          setFormError(`Ngày sinh của thành viên "${hoTen}" không hợp lệ (DD/MM/YYYY).`);
          return null;
        }
      }
      thanhVienThem.push({
        hoTen,
        soDienThoai: m.soDienThoai.trim() || null,
        ngaySinh,
        soGiayTo: m.soGiayTo.trim() || null,
        queQuan: m.queQuan.trim() || null,
        laNguoiDungTen: m.laNguoiDungTen,
      });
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
      lyDo: lyDo.trim() || null,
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
        if (err instanceof ApiError && err.code === 'CANH_BAO_VUOT_SO_NGUOI') {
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
          quickOptions={[
            {
              label: '+6 tháng',
              onSelect: () => {
                const base = parseDateViToIso(ngayKetThucVi) ?? contract.ngayKetThuc;
                setNgayKetThucVi(formatDateVi(addMonthsIso(base, 6)));
              },
            },
            {
              label: '+12 tháng',
              onSelect: () => {
                const base = parseDateViToIso(ngayKetThucVi) ?? contract.ngayKetThuc;
                setNgayKetThucVi(formatDateVi(addMonthsIso(base, 12)));
              },
            },
          ]}
        />
        <TextField
          label="Giá thuê tháng (đồng)"
          keyboardType="number-pad"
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

      <SectionHeader
        title="Dịch vụ áp dụng"
        subtitle="Mỗi hợp đồng áp dụng tối đa 1 dịch vụ nước."
      />
      <Card>
        {availableServices.length === 0 ? (
          <InfoBanner message="Nhà trọ chưa có dịch vụ nào." />
        ) : (
          availableServices.map((dv) => {
            const checked = Object.prototype.hasOwnProperty.call(selectedServices, dv.maDichVu);
            return (
              <View key={dv.maDichVu} style={[styles.serviceCard, checked && styles.serviceCardActive]}>
                <Pressable
                  accessibilityRole="checkbox"
                  accessibilityState={{ checked }}
                  disabled={busy}
                  onPress={() => toggleService(dv)}
                  style={styles.serviceRow}
                >
                  <View style={[styles.checkbox, checked && styles.checkboxChecked]}>
                    {checked ? <Text style={styles.checkboxMark}>✓</Text> : null}
                  </View>
                  <View style={styles.serviceTextWrap}>
                    <Text style={styles.serviceName}>
                      {dv.tenDichVu}
                      {dv.trangThai === TrangThaiDichVu.NGUNG ? ' (Đã ngừng)' : ''}
                    </Text>
                    <Text style={styles.serviceMeta}>
                      {formatVnd(dv.donGia)} / {dv.donViTinh} · {CACH_TINH_LABEL[dv.cachTinh]}
                    </Text>
                  </View>
                </Pressable>
                {checked && dv.cachTinh === CachTinhDichVu.THEO_SO_SUAT ? (
                  <TextField
                    label={`Số suất (${dv.donViTinh})`}
                    keyboardType="number-pad"
                    maxLength={3}
                    value={selectedServices[dv.maDichVu] ?? '1'}
                    onChangeText={(txt) =>
                      setSelectedServices((prev) => ({ ...prev, [dv.maDichVu]: txt }))
                    }
                    editable={!busy}
                  />
                ) : null}
              </View>
            );
          })
        )}
        {serviceNotice ? <InfoBanner message={serviceNotice} /> : null}
        {needsInitialDien ? (
          <TextField
            label="Chỉ số điện ban đầu (kWh) *"
            keyboardType="number-pad"
            value={chiSoDienText}
            onChangeText={setChiSoDienText}
            editable={!busy}
          />
        ) : null}
        {needsInitialNuoc ? (
          <TextField
            label="Chỉ số nước ban đầu (m³) *"
            keyboardType="number-pad"
            value={chiSoNuocText}
            onChangeText={setChiSoNuocText}
            editable={!busy}
          />
        ) : null}
      </Card>

      <SectionHeader
        title="Thành viên hợp đồng"
        subtitle="Thành viên rời đi sẽ mất quyền xem hợp đồng; tiền cọc thuộc về hợp đồng, không chia hoàn riêng."
      />
      <View style={styles.stack}>
        {existingMembers.map((m) => (
          <Card key={m.maThanhVien}>
            <View style={styles.memberHeader}>
              <Text style={styles.memberTitle}>{m.hoTen || 'Thành viên'}</Text>
              <View style={styles.memberActionsRow}>
                {!m.markingLeave ? (
                  <Chip
                    label={m.laNguoiDungTen ? 'Người đứng tên' : 'Chọn đứng tên'}
                    selected={m.laNguoiDungTen}
                    disabled={busy}
                    onPress={() => selectSigner({ kind: 'existing', maThanhVien: m.maThanhVien })}
                  />
                ) : null}
                <Chip
                  label={m.markingLeave ? 'Hủy đánh dấu rời' : 'Đánh dấu đã rời'}
                  selected={m.markingLeave}
                  disabled={busy}
                  onPress={() => toggleMemberLeave(m.maThanhVien)}
                />
              </View>
            </View>
            {m.markingLeave ? (
              <InfoBanner
                tone="warning"
                message="Khi lưu, hệ thống sẽ ghi ngày rời hôm nay, ngừng quyền xem & thông báo của thành viên này (Chủ trọ vẫn xem lại được)."
              />
            ) : (
              <>
                <TextField
                  label="Họ và tên *"
                  autoCapitalize="words"
                  value={m.hoTen}
                  onChangeText={(txt) =>
                    setExistingMembers((prev) =>
                      prev.map((item) =>
                        item.maThanhVien === m.maThanhVien ? { ...item, hoTen: txt } : item,
                      ),
                    )
                  }
                  editable={!busy}
                />
                {m.hasLinkedAccount ? (
                  <KeyValueRow
                    label="Số điện thoại (đã liên kết)"
                    value={m.soDienThoai}
                  />
                ) : (
                  <TextField
                    label="Số điện thoại (thêm để tạo/liên kết tài khoản)"
                    keyboardType="phone-pad"
                    value={m.soDienThoai}
                    onChangeText={(txt) =>
                      setExistingMembers((prev) =>
                        prev.map((item) =>
                          item.maThanhVien === m.maThanhVien
                            ? { ...item, soDienThoai: txt }
                            : item,
                        ),
                      )
                    }
                    editable={!busy}
                  />
                )}
                <Pressable
                  accessibilityRole="button"
                  onPress={() =>
                    setExistingMembers((prev) =>
                      prev.map((item) =>
                        item.maThanhVien === m.maThanhVien
                          ? { ...item, showExtended: !item.showExtended }
                          : item,
                      ),
                    )
                  }
                  style={styles.toggleLink}
                >
                  <Text style={styles.toggleLinkText}>
                    {m.showExtended ? 'Ẩn ngày sinh / CCCD / quê quán' : 'Sửa ngày sinh, CCCD, quê quán'}
                  </Text>
                </Pressable>
                {m.showExtended ? (
                  <View style={styles.extendedBox}>
                    <DateInput
                      label="Ngày sinh (DD/MM/YYYY)"
                      value={m.ngaySinhVi}
                      onChangeText={(txt) =>
                        setExistingMembers((prev) =>
                          prev.map((item) =>
                            item.maThanhVien === m.maThanhVien
                              ? { ...item, ngaySinhVi: txt }
                              : item,
                          ),
                        )
                      }
                      editable={!busy}
                    />
                    <TextField
                      label="Số CCCD / Hộ chiếu"
                      maxLength={20}
                      value={m.soGiayTo}
                      onChangeText={(txt) =>
                        setExistingMembers((prev) =>
                          prev.map((item) =>
                            item.maThanhVien === m.maThanhVien
                              ? { ...item, soGiayTo: txt }
                              : item,
                          ),
                        )
                      }
                      editable={!busy}
                    />
                    <TextField
                      label="Quê quán"
                      autoCapitalize="sentences"
                      maxLength={255}
                      value={m.queQuan}
                      onChangeText={(txt) =>
                        setExistingMembers((prev) =>
                          prev.map((item) =>
                            item.maThanhVien === m.maThanhVien
                              ? { ...item, queQuan: txt }
                              : item,
                          ),
                        )
                      }
                      editable={!busy}
                    />
                  </View>
                ) : null}
              </>
            )}
          </Card>
        ))}

        {newMembers.map((m, idx) => (
          <Card key={m.localKey}>
            <View style={styles.memberHeader}>
              <Text style={styles.memberTitle}>Thành viên mới #{idx + 1}</Text>
              <Chip
                label={m.laNguoiDungTen ? 'Người đứng tên' : 'Chọn đứng tên'}
                selected={m.laNguoiDungTen}
                disabled={busy}
                onPress={() => selectSigner({ kind: 'new', localKey: m.localKey })}
              />
            </View>
            <TextField
              label="Họ và tên *"
              autoCapitalize="words"
              value={m.hoTen}
              onChangeText={(txt) =>
                setNewMembers((prev) =>
                  prev.map((item) =>
                    item.localKey === m.localKey ? { ...item, hoTen: txt } : item,
                  ),
                )
              }
              editable={!busy}
            />
            <TextField
              label="Số điện thoại (tùy chọn)"
              keyboardType="phone-pad"
              value={m.soDienThoai}
              onChangeText={(txt) =>
                setNewMembers((prev) =>
                  prev.map((item) =>
                    item.localKey === m.localKey ? { ...item, soDienThoai: txt } : item,
                  ),
                )
              }
              editable={!busy}
            />
            <Button
              title="Bỏ thành viên mới này"
              secondary
              disabled={busy}
              onPress={() =>
                setNewMembers((prev) => prev.filter((item) => item.localKey !== m.localKey))
              }
            />
          </Card>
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
          onChange={setHinhAnhChungTu}
          disabled={busy}
        />
        <TextField
          label="Lý do chỉnh sửa / gia hạn (tùy chọn)"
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
        title={busy ? 'Đang lưu thay đổi…' : 'Lưu cập nhật hợp đồng'}
        disabled={busy}
        onPress={handleSave}
      />
      <Button title="Hủy" secondary disabled={busy} onPress={onCancel} />

      <ConfirmDialog
        visible={overCapDialog !== null}
        message={overCapDialog?.message ?? ''}
        confirmTitle="Vẫn lưu thay đổi"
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
        onClose={() => {
          setAccountPopupItems(null);
          onSaved();
        }}
      />
    </View>
  );
}

const { color, font, space, touch } = theme;
const styles = StyleSheet.create({
  formWrap: { gap: space.medium },
  stack: { gap: space.medium },
  serviceCard: {
    borderWidth: 1,
    borderColor: color.border,
    borderRadius: 8,
    padding: 12,
    gap: space.small,
    backgroundColor: color.white,
  },
  serviceCardActive: {
    borderColor: color.primary,
    backgroundColor: '#F8FAFF',
  },
  serviceRow: {
    minHeight: touch - 8,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  checkbox: {
    width: 24,
    height: 24,
    borderRadius: 6,
    borderWidth: 2,
    borderColor: color.border,
    backgroundColor: color.white,
    alignItems: 'center',
    justifyContent: 'center',
  },
  checkboxChecked: {
    borderColor: color.primary,
    backgroundColor: color.primary,
  },
  checkboxMark: { color: color.white, fontSize: 15, fontWeight: '700' },
  serviceTextWrap: { flex: 1, gap: 2 },
  serviceName: { fontSize: font.body, fontWeight: '700', color: color.text },
  serviceMeta: { fontSize: 13, color: color.muted },
  memberHeader: { gap: space.small },
  memberTitle: { fontSize: 17, fontWeight: '700', color: color.text },
  memberActionsRow: { flexDirection: 'row', flexWrap: 'wrap', gap: space.small },
  toggleLink: { minHeight: 40, justifyContent: 'center' },
  toggleLinkText: { fontSize: 14, fontWeight: '600', color: color.primary },
  extendedBox: { gap: space.small, paddingTop: 4 },
});
