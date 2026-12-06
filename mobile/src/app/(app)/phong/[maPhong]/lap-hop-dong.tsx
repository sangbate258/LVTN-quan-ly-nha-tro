// SCR-25
import {
  BILLING_CONFIG,
  CachTinhDichVu,
  LoaiDichVu,
  TrangThaiDichVu,
  TrangThaiPhong,
  VaiTro,
} from '@lvtn/shared';
import { Stack, useLocalSearchParams, useRouter } from 'expo-router';
import { useCallback, useEffect, useMemo, useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { AccessUnavailableView } from '@/components/access-unavailable-view';
import { Button, FormError, Screen, TextField, theme } from '@/components/auth-ui';
import { ConfirmDialog } from '@/components/confirm-dialog';
import { DateInput } from '@/components/date-input';
import { ImageAttachmentList } from '@/components/image-attachment-list';
import {
  Card,
  Chip,
  ErrorRetryBox,
  InfoBanner,
  LoadingBox,
  SectionHeader,
} from '@/components/property-ui';
import { TenantAccountsModal } from '@/components/tenant-accounts-modal';
import { useAuthAction } from '@/hooks/use-auth-action';
import { ApiError, errorMessage } from '@/lib/api';
import { useAuth } from '@/lib/auth';
import {
  addDaysIso,
  addMonthsIso,
  createHopDong,
  formatDateVi,
  parseDateViToIso,
  todayIsoLocal,
  toggleContractService,
  type CreateHopDongPayload,
  type KetQuaTaiKhoanKhachThue,
} from '@/lib/contract-api';
import { useNhaTro } from '@/lib/nha-tro-context';
import {
  CACH_TINH_LABEL,
  formatTenPhongDisplay,
  formatUnitDisplay,
  formatVnd,
  getPhongDetail,
  listDichVu,
  parseNonNegativeInt,
  parseStrictNonNegativeInt,
  type DichVuDto,
  type PhongDetailDto,
} from '@/lib/property-api';

interface MemberDraft {
  localKey: string;
  hoTen: string;
  soDienThoai: string;
  ngaySinhVi: string;
  soGiayTo: string;
  queQuan: string;
  laNguoiDungTen: boolean;
  showExtended: boolean;
}

export default function LapHopDongScreen() {
  const router = useRouter();
  const params = useLocalSearchParams<{ maPhong: string }>();
  const maPhong = Number(params.maPhong);
  const { request, session } = useAuth();

  const [room, setRoom] = useState<PhongDetailDto | null>(null);
  const [services, setServices] = useState<DichVuDto[]>([]);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState('');

  const invalidId = !Number.isInteger(maPhong) || maPhong <= 0;
  const isLandlord = session?.vaiTro === VaiTro.CHU_TRO;

  const fetchInitial = useCallback(async () => {
    const roomDetail = await getPhongDetail(request, maPhong);
    const dvRes = await listDichVu(request, roomDetail.maNhaTro, TrangThaiDichVu.DANG_DUNG);
    return { roomDetail, services: dvRes.danhSach };
  }, [request, maPhong]);

  useEffect(() => {
    if (invalidId || !isLandlord) return;
    let active = true;
    void fetchInitial()
      .then((res) => {
        if (!active) return;
        setRoom(res.roomDetail);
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
        setRoom(res.roomDetail);
        setServices(res.services);
      })
      .catch((err) => setLoadError(errorMessage(err)))
      .finally(() => setLoading(false));
  }

  if (!isLandlord) {
    return (
      <Screen title="Lập hợp đồng mới" hideTitle>
        <AccessUnavailableView
          title="Chỉ dành cho chủ trọ"
          message="Tài khoản khách thuê không có quyền lập hợp đồng."
        />
      </Screen>
    );
  }

  if (invalidId) {
    return (
      <Screen title="Lập hợp đồng mới" hideTitle>
        <FormError message="Mã phòng không hợp lệ." />
      </Screen>
    );
  }

  if (loading) {
    return (
      <Screen title="Lập hợp đồng mới" hideTitle>
        <LoadingBox label="Đang tải thông tin phòng và dịch vụ…" />
      </Screen>
    );
  }

  if (loadError || !room) {
    return (
      <Screen title="Lập hợp đồng mới" hideTitle>
        <ErrorRetryBox
          message={loadError || 'Không tìm thấy phòng.'}
          onRetry={retry}
        />
      </Screen>
    );
  }

  if (room.trangThai !== TrangThaiPhong.TRONG && room.trangThai !== TrangThaiPhong.DA_GIU_CHO) {
    return (
      <Screen title="Lập hợp đồng mới" hideTitle>
        <InfoBanner
          tone="warning"
          message="Chỉ có thể lập hợp đồng cho phòng đang ở trạng thái Trống hoặc Đã giữ chỗ."
        />
        <Button title="Quay lại phòng" secondary onPress={() => router.back()} />
      </Screen>
    );
  }

  const screenTitle = `Lập hợp đồng · ${formatTenPhongDisplay(room.tenPhong)}`;
  return (
    <Screen title={screenTitle} hideTitle>
      <Stack.Screen options={{ title: screenTitle }} />
      <LapHopDongForm
        key={room.maPhong}
        room={room}
        services={services}
        onCancel={() => router.back()}
        onCreated={(maHopDong) => {
          router.replace(`/hop-dong/${maHopDong}`);
        }}
      />
    </Screen>
  );
}

function LapHopDongForm({
  room,
  services,
  onCancel,
  onCreated,
}: {
  room: PhongDetailDto;
  services: DichVuDto[];
  onCancel: () => void;
  onCreated: (maHopDong: number) => void;
}) {
  const { request } = useAuth();
  const { refreshHouses } = useNhaTro();
  const { busy, run } = useAuthAction();

  const todayIso = useMemo(() => todayIsoLocal(), []);
  const defaultEndIso = useMemo(() => addMonthsIso(todayIso, 12), [todayIso]);

  const [ngayBatDauVi, setNgayBatDauVi] = useState(() => formatDateVi(todayIso));
  const [ngayKetThucVi, setNgayKetThucVi] = useState(() => formatDateVi(defaultEndIso));
  const [giaThueText, setGiaThueText] = useState(() => String(room.giaThueNiemYet));
  const [tienCocText, setTienCocText] = useState(() => String(room.giaThueNiemYet));
  const [ngayNhanCocVi, setNgayNhanCocVi] = useState(() => formatDateVi(todayIso));

  // Mặc định chọn tất cả dịch vụ trừ khi có nhiều hơn 1 dịch vụ NUOC (chỉ giữ dịch vụ nước đầu tiên)
  const [selectedServices, setSelectedServices] = useState<Record<number, string>>(() => {
    const initial: Record<number, string> = {};
    let pickedWater = false;
    let pickedElec = false;
    for (const dv of services) {
      if (dv.loaiDichVu === LoaiDichVu.NUOC) {
        if (pickedWater) continue;
        pickedWater = true;
      }
      if (dv.loaiDichVu === LoaiDichVu.DIEN) {
        if (pickedElec) continue;
        pickedElec = true;
      }
      initial[dv.maDichVu] = '1';
    }
    return initial;
  });
  const [serviceNotice, setServiceNotice] = useState('');

  const [chiSoDienText, setChiSoDienText] = useState('');
  const [hinhAnhDienList, setHinhAnhDienList] = useState<string[]>([]);
  const [chiSoNuocText, setChiSoNuocText] = useState('');
  const [hinhAnhNuocList, setHinhAnhNuocList] = useState<string[]>([]);

  const [members, setMembers] = useState<MemberDraft[]>([
    {
      localKey: 'tv-1',
      hoTen: '',
      soDienThoai: '',
      ngaySinhVi: '',
      soGiayTo: '',
      queQuan: '',
      laNguoiDungTen: true,
      showExtended: false,
    },
  ]);

  const [dieuKhoanKhac, setDieuKhoanKhac] = useState('');
  const [hinhAnhChungTu, setHinhAnhChungTu] = useState<string[]>([]);
  const [ghiChuBanGiaoNhan, setGhiChuBanGiaoNhan] = useState('');
  const [hinhAnhBanGiaoNhan, setHinhAnhBanGiaoNhan] = useState<string[]>([]);

  const [formError, setFormError] = useState('');
  const [uploadingMap, setUploadingMap] = useState<Record<string, boolean>>({});
  const [overCapDialog, setOverCapDialog] = useState<{
    message: string;
    payload: CreateHopDongPayload;
  } | null>(null);
  const [createdResult, setCreatedResult] = useState<{
    maHopDong: number;
    ketQuaTaiKhoan: KetQuaTaiKhoanKhachThue[];
  } | null>(null);

  const setUploadingKey = (key: string, val: boolean) =>
    setUploadingMap((prev) => (prev[key] === val ? prev : { ...prev, [key]: val }));

  const selectedServiceObjs = useMemo(
    () => services.filter((dv) => Object.prototype.hasOwnProperty.call(selectedServices, dv.maDichVu)),
    [services, selectedServices],
  );

  const hasMeteredDien = selectedServiceObjs.some(
    (dv) => dv.loaiDichVu === LoaiDichVu.DIEN && dv.cachTinh === CachTinhDichVu.THEO_CHI_SO,
  );
  const hasMeteredNuoc = selectedServiceObjs.some(
    (dv) => dv.loaiDichVu === LoaiDichVu.NUOC && dv.cachTinh === CachTinhDichVu.THEO_CHI_SO,
  );

  const parsedStartIso = parseDateViToIso(ngayBatDauVi);
  const isPastMonthStart =
    parsedStartIso !== null && parsedStartIso.slice(0, 7) < todayIso.slice(0, 7);

  function syncWaterDefaultSlots(prevCount: number, nextCount: number) {
    setSelectedServices((prev) => {
      let changed = false;
      const next = { ...prev };
      for (const dv of services) {
        if (
          dv.loaiDichVu === LoaiDichVu.NUOC &&
          dv.cachTinh === CachTinhDichVu.THEO_SO_SUAT &&
          Object.prototype.hasOwnProperty.call(prev, dv.maDichVu) &&
          prev[dv.maDichVu] === String(prevCount)
        ) {
          next[dv.maDichVu] = String(Math.max(1, nextCount));
          changed = true;
        }
      }
      return changed ? next : prev;
    });
  }

  function toggleService(dv: DichVuDto) {
    const res = toggleContractService(selectedServices, dv, services, members.length);
    setSelectedServices(res.next);
    setServiceNotice(res.notice);
  }

  function addMember() {
    const prevCount = members.length;
    setMembers((prev) => [
      ...prev,
      {
        localKey: `tv-${Date.now()}-${prev.length + 1}`,
        hoTen: '',
        soDienThoai: '',
        ngaySinhVi: '',
        soGiayTo: '',
        queQuan: '',
        laNguoiDungTen: false,
        showExtended: false,
      },
    ]);
    syncWaterDefaultSlots(prevCount, prevCount + 1);
  }

  function updateMember(localKey: string, patch: Partial<MemberDraft>) {
    setMembers((prev) =>
      prev.map((m) => (m.localKey === localKey ? { ...m, ...patch } : m)),
    );
  }

  function setSigner(localKey: string) {
    setMembers((prev) =>
      prev.map((m) => ({ ...m, laNguoiDungTen: m.localKey === localKey })),
    );
  }

  function removeMember(localKey: string) {
    if (members.length <= 1) return;
    const prevCount = members.length;
    setMembers((prev) => {
      if (prev.length <= 1) return prev;
      const filtered = prev.filter((m) => m.localKey !== localKey);
      if (!filtered.some((m) => m.laNguoiDungTen) && filtered[0]) {
        filtered[0] = { ...filtered[0], laNguoiDungTen: true };
      }
      return filtered;
    });
    syncWaterDefaultSlots(prevCount, prevCount - 1);
  }

  function buildValidatedPayload(): CreateHopDongPayload | null {
    const ngayBatDau = parseDateViToIso(ngayBatDauVi);
    if (!ngayBatDau) {
      setFormError('Ngày bắt đầu hợp đồng không hợp lệ (nhập DD/MM/YYYY).');
      return null;
    }
    if (ngayBatDau > todayIso) {
      setFormError(
        'Ngày bắt đầu hợp đồng không được sau ngày hiện tại. Nếu khách hẹn nhận phòng sau, hãy quay lại dùng "Đánh dấu giữ chỗ".',
      );
      return null;
    }

    const ngayKetThuc = parseDateViToIso(ngayKetThucVi);
    if (!ngayKetThuc) {
      setFormError('Ngày kết thúc hợp đồng không hợp lệ (nhập DD/MM/YYYY).');
      return null;
    }
    if (ngayKetThuc <= ngayBatDau) {
      setFormError('Ngày kết thúc phải sau ngày bắt đầu hợp đồng.');
      return null;
    }

    const giaThue = parseNonNegativeInt(giaThueText);
    if (giaThue === null) {
      setFormError('Giá thuê hợp đồng phải là số nguyên không âm (đồng).');
      return null;
    }

    const tienCoc = parseNonNegativeInt(tienCocText);
    if (tienCoc === null) {
      setFormError('Tiền cọc phải là số nguyên không âm (đồng).');
      return null;
    }

    let ngayNhanCoc: string | null = null;
    if (tienCoc > 0 && ngayNhanCocVi.trim()) {
      ngayNhanCoc = parseDateViToIso(ngayNhanCocVi);
      if (!ngayNhanCoc) {
        setFormError('Ngày nhận cọc không hợp lệ (nhập DD/MM/YYYY hoặc để trống).');
        return null;
      }
      if (ngayNhanCoc > todayIsoLocal()) {
        setFormError('Ngày nhận cọc không được sau ngày hôm nay.');
        return null;
      }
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

    let chiSoDien: number | null = null;
    if (hasMeteredDien) {
      chiSoDien = parseStrictNonNegativeInt(chiSoDienText);
      if (chiSoDien === null || chiSoDien > 99_999_999) {
        setFormError('Chỉ số điện ban đầu phải là số nguyên từ 0 đến 99.999.999.');
        return null;
      }
    }

    let chiSoNuoc: number | null = null;
    if (hasMeteredNuoc) {
      chiSoNuoc = parseStrictNonNegativeInt(chiSoNuocText);
      if (chiSoNuoc === null || chiSoNuoc > 99_999_999) {
        setFormError('Chỉ số nước ban đầu phải là số nguyên từ 0 đến 99.999.999.');
        return null;
      }
    }

    const cleanMembers: CreateHopDongPayload['thanhVien'] = [];
    for (let i = 0; i < members.length; i += 1) {
      const m = members[i]!;
      const hoTen = m.hoTen.trim();
      if (!hoTen) {
        setFormError(`Vui lòng nhập họ tên cho thành viên thứ ${i + 1}.`);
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
      cleanMembers.push({
        hoTen,
        soDienThoai: m.soDienThoai.trim() || null,
        ngaySinh,
        soGiayTo: m.soGiayTo.trim() || null,
        queQuan: m.queQuan.trim() || null,
        laNguoiDungTen: m.laNguoiDungTen,
      });
    }

    if (cleanMembers.filter((m) => m.laNguoiDungTen).length !== 1) {
      setFormError('Hợp đồng phải có đúng một thành viên là người đứng tên.');
      return null;
    }

    return {
      ngayBatDau,
      ngayKetThuc,
      giaThue,
      tienCoc,
      ngayNhanCoc,
      dieuKhoanKhac: dieuKhoanKhac.trim() || null,
      ghiChuBanGiaoNhan: ghiChuBanGiaoNhan.trim() || null,
      dichVu: dichVuPayload,
      chiSoBanDau: {
        chiSoDien,
        chiSoNuoc,
        hinhAnhDien: hasMeteredDien ? hinhAnhDienList : [],
        hinhAnhNuoc: hasMeteredNuoc ? hinhAnhNuocList : [],
      },
      thanhVien: cleanMembers,
      hinhAnhChungTu,
      hinhAnhBanGiaoNhan,
    };
  }

  function submitPayload(payload: CreateHopDongPayload) {
    setFormError('');
    void run(async () => {
      try {
        const res = await createHopDong(request, room.maPhong, payload);
        await refreshHouses(room.maNhaTro);
        if (res.ketQuaTaiKhoan.length > 0) {
          setCreatedResult({
            maHopDong: res.hopDong.maHopDong,
            ketQuaTaiKhoan: res.ketQuaTaiKhoan,
          });
        } else {
          onCreated(res.hopDong.maHopDong);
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
      {room.trangThai === TrangThaiPhong.DA_GIU_CHO ? (
        <InfoBanner
          message={`Phòng đang ở trạng thái Đã giữ chỗ${room.ghiChuGiuCho ? ` ("${room.ghiChuGiuCho}")` : ''}. Khi lưu hợp đồng, ghi chú giữ chỗ sẽ tự xóa và phòng chuyển sang Đang thuê.`}
        />
      ) : null}

      <SectionHeader title="1. Thời hạn & tiền thuê" />
      <Card>
        <DateInput
          label="Ngày bắt đầu (DD/MM/YYYY)"
          value={ngayBatDauVi}
          onChangeText={setNgayBatDauVi}
          editable={!busy}
          maxDate={todayIso}
          quickOptions={[
            { label: 'Hôm nay', onSelect: () => setNgayBatDauVi(formatDateVi(todayIso)) },
          ]}
          helperText="Có thể nhập ngày quá khứ nếu khách đã ở trước khi dùng ứng dụng; không được sau ngày hiện tại."
        />
        {isPastMonthStart ? (
          <InfoBanner
            message="Hợp đồng bắt đầu từ tháng trước tháng nhập: hệ thống sẽ không lập phiếu báo phí cho tháng này và các tháng trước; phiếu đầu tiên là tháng kế tiếp."
          />
        ) : null}

        <DateInput
          label="Ngày kết thúc (DD/MM/YYYY)"
          value={ngayKetThucVi}
          onChangeText={setNgayKetThucVi}
          editable={!busy}
          minDate={parsedStartIso ? addDaysIso(parsedStartIso, 1) : undefined}
          quickOptions={[
            {
              label: '+6 tháng',
              onSelect: () => {
                const base = parseDateViToIso(ngayBatDauVi) ?? todayIso;
                setNgayKetThucVi(formatDateVi(addMonthsIso(base, 6)));
              },
            },
            {
              label: '+12 tháng',
              onSelect: () => {
                const base = parseDateViToIso(ngayBatDauVi) ?? todayIso;
                setNgayKetThucVi(formatDateVi(addMonthsIso(base, 12)));
              },
            },
          ]}
        />

        <TextField
          label="Giá thuê theo thỏa thuận (đồng / tháng)"
          money
          value={giaThueText}
          onChangeText={setGiaThueText}
          editable={!busy}
        />
        <TextField
          label="Tiền cọc đang giữ (đồng)"
          money
          value={tienCocText}
          onChangeText={setTienCocText}
          editable={!busy}
        />
        {(parseNonNegativeInt(tienCocText) ?? 0) > 0 ? (
          <DateInput
            label="Ngày nhận cọc (tùy chọn)"
            value={ngayNhanCocVi}
            onChangeText={setNgayNhanCocVi}
            editable={!busy}
            clearable
            helperText="Tiền cọc đang giữ được theo dõi riêng, không cộng vào doanh thu khi lập hợp đồng."
          />
        ) : null}
      </Card>

      <SectionHeader
        title="2. Dịch vụ áp dụng"
        subtitle="Mỗi hợp đồng áp dụng tối đa 1 dịch vụ nước."
      />
      <Card>
        {services.length === 0 ? (
          <InfoBanner
            tone="warning"
            message="Nhà trọ chưa có dịch vụ nào đang dùng. Bạn vẫn có thể lập hợp đồng hoặc tạo dịch vụ trước ở mục Dịch vụ."
          />
        ) : (
          services.map((dv) => {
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
                    <Text style={styles.serviceName}>{dv.tenDichVu}</Text>
                    <Text style={styles.serviceMeta}>
                      {formatVnd(dv.donGia)} / {formatUnitDisplay(dv.donViTinh)} · {CACH_TINH_LABEL[dv.cachTinh]}
                    </Text>
                  </View>
                </Pressable>
                {checked && dv.cachTinh === CachTinhDichVu.THEO_SO_SUAT ? (() => {
                  const slotCount = parseStrictNonNegativeInt(selectedServices[dv.maDichVu] ?? '1');
                  const showWaterMismatch =
                    dv.loaiDichVu === LoaiDichVu.NUOC &&
                    slotCount !== null &&
                    slotCount >= 1 &&
                    slotCount !== members.length;
                  return (
                    <>
                      <TextField
                        label={`Số suất (${formatUnitDisplay(dv.donViTinh)})`}
                        keyboardType="number-pad"
                        maxLength={3}
                        value={selectedServices[dv.maDichVu] ?? '1'}
                        onChangeText={(txt) =>
                          setSelectedServices((prev) => ({ ...prev, [dv.maDichVu]: txt }))
                        }
                        editable={!busy}
                      />
                      {showWaterMismatch ? (
                        <InfoBanner
                          tone="warning"
                          message={`Phòng đang có ${members.length} thành viên, nhưng bạn đang tính ${slotCount} suất nước. Vẫn có thể lưu nếu hai bên thỏa thuận khác.`}
                        />
                      ) : null}
                    </>
                  );
                })() : null}
              </View>
            );
          })
        )}
        {serviceNotice ? <InfoBanner message={serviceNotice} /> : null}
      </Card>

      {hasMeteredDien || hasMeteredNuoc ? (
        <>
          <SectionHeader
            title="3. Chỉ số ban đầu"
            subtitle={
              isPastMonthStart
                ? 'Hợp đồng khách ở sẵn: nhập chỉ số đọc vào ngày hôm nay.'
                : 'Nhập chỉ số công tơ lúc khách nhận phòng.'
            }
          />
          <Card>
            {hasMeteredDien ? (
              <View style={styles.meterBlock}>
                <TextField
                  label="Chỉ số điện ban đầu (kWh) *"
                  keyboardType="number-pad"
                  placeholder="Ví dụ: 1200"
                  value={chiSoDienText}
                  onChangeText={setChiSoDienText}
                  editable={!busy}
                />
                <ImageAttachmentList
                  label="Ảnh công tơ điện ban đầu (tùy chọn)"
                  folder="chi-so"
                  maxImages={BILLING_CONFIG.METER_MAX_IMAGES}
                  paths={hinhAnhDienList}
                  onUploadingChange={(val) => setUploadingKey('dien', val)}
                  onChange={setHinhAnhDienList}
                  disabled={busy}
                  emptyText="Chưa đính kèm ảnh công tơ điện."
                />
              </View>
            ) : null}
            {hasMeteredNuoc ? (
              <View style={styles.meterBlock}>
                <TextField
                  label="Chỉ số nước ban đầu (m³) *"
                  keyboardType="number-pad"
                  placeholder="Ví dụ: 300"
                  value={chiSoNuocText}
                  onChangeText={setChiSoNuocText}
                  editable={!busy}
                />
                <ImageAttachmentList
                  label="Ảnh công tơ nước ban đầu (tùy chọn)"
                  folder="chi-so"
                  maxImages={BILLING_CONFIG.METER_MAX_IMAGES}
                  paths={hinhAnhNuocList}
                  onUploadingChange={(val) => setUploadingKey('nuoc', val)}
                  onChange={setHinhAnhNuocList}
                  disabled={busy}
                  emptyText="Chưa đính kèm ảnh công tơ nước."
                />
              </View>
            ) : null}
          </Card>
        </>
      ) : null}

      <SectionHeader
        title="4. Thành viên & người đứng tên"
        subtitle={`Phòng tối đa ${room.soNguoiToiDa} người · Hiện nhập ${members.length} người`}
      />
      {members.length > room.soNguoiToiDa ? (
        <InfoBanner
          tone="warning"
          message={`Số thành viên (${members.length}) đang vượt quá số người tối đa của phòng (${room.soNguoiToiDa}). Hệ thống sẽ hỏi xác nhận trước khi lưu.`}
        />
      ) : null}
      <View style={styles.memberList}>
        {members.map((m, idx) => (
          <Card key={m.localKey}>
            <View style={styles.memberHeader}>
              <Text style={styles.memberTitle}>Thành viên {idx + 1}</Text>
              <Chip
                label={m.laNguoiDungTen ? 'Người đứng tên' : 'Chọn đứng tên'}
                selected={m.laNguoiDungTen}
                disabled={busy}
                onPress={() => setSigner(m.localKey)}
              />
            </View>
            <TextField
              label="Họ và tên *"
              autoCapitalize="words"
              placeholder="Ví dụ: Nguyễn Văn An"
              value={m.hoTen}
              onChangeText={(txt) => updateMember(m.localKey, { hoTen: txt })}
              editable={!busy}
            />
            <TextField
              label="Số điện thoại (tùy chọn — để tạo/liên kết tài khoản)"
              keyboardType="phone-pad"
              placeholder="Bỏ trống nếu chỉ ghi người cư trú"
              value={m.soDienThoai}
              onChangeText={(txt) => updateMember(m.localKey, { soDienThoai: txt })}
              editable={!busy}
            />
            <Pressable
              accessibilityRole="button"
              onPress={() =>
                updateMember(m.localKey, { showExtended: !m.showExtended })
              }
              style={styles.toggleLink}
            >
              <Text style={styles.toggleLinkText}>
                {m.showExtended
                  ? 'Ẩn ngày sinh / CCCD / quê quán'
                  : 'Bổ sung ngày sinh, CCCD, quê quán (tùy chọn)'}
              </Text>
            </Pressable>
            {m.showExtended ? (
              <View style={styles.extendedBox}>
                <DateInput
                  label="Ngày sinh (DD/MM/YYYY)"
                  value={m.ngaySinhVi}
                  onChangeText={(txt) => updateMember(m.localKey, { ngaySinhVi: txt })}
                  editable={!busy}
                  clearable
                  maxDate={todayIso}
                />
                <TextField
                  label="Số CCCD / Hộ chiếu"
                  maxLength={20}
                  value={m.soGiayTo}
                  onChangeText={(txt) => updateMember(m.localKey, { soGiayTo: txt })}
                  editable={!busy}
                />
                <TextField
                  label="Quê quán"
                  autoCapitalize="sentences"
                  maxLength={255}
                  value={m.queQuan}
                  onChangeText={(txt) => updateMember(m.localKey, { queQuan: txt })}
                  editable={!busy}
                />
              </View>
            ) : null}
            {members.length > 1 ? (
              <Button
                title="Xóa thành viên này"
                secondary
                disabled={busy}
                onPress={() => removeMember(m.localKey)}
              />
            ) : null}
          </Card>
        ))}
        <Button
          title="+ Thêm thành viên"
          secondary
          disabled={busy}
          onPress={addMember}
        />
      </View>

      <SectionHeader title="5. Chứng từ & bàn giao nhận phòng (tùy chọn)" />
      <Card>
        <TextField
          label="Điều khoản khác"
          autoCapitalize="sentences"
          multiline
          numberOfLines={3}
          placeholder="Ví dụ: Giờ đóng cổng, quy định giữ xe..."
          value={dieuKhoanKhac}
          onChangeText={setDieuKhoanKhac}
          editable={!busy}
        />
        <ImageAttachmentList
          label="Hình ảnh chứng từ hợp đồng đã ký"
          folder="hop-dong"
          paths={hinhAnhChungTu}
          onUploadingChange={(val) => setUploadingKey('chungTu', val)}
          onChange={setHinhAnhChungTu}
          disabled={busy}
        />
        <TextField
          label="Hiện trạng bàn giao nhận phòng (tài sản, chìa khóa...)"
          autoCapitalize="sentences"
          multiline
          numberOfLines={3}
          placeholder="Ví dụ: 2 chìa khóa cổng, 1 điều hòa, tường sơn mới"
          value={ghiChuBanGiaoNhan}
          onChangeText={setGhiChuBanGiaoNhan}
          editable={!busy}
        />
        <ImageAttachmentList
          label="Hình ảnh bàn giao nhận phòng"
          folder="hop-dong"
          paths={hinhAnhBanGiaoNhan}
          onUploadingChange={(val) => setUploadingKey('banGiao', val)}
          onChange={setHinhAnhBanGiaoNhan}
          disabled={busy}
        />
      </Card>

      <FormError message={formError} />
      <Button
        title={
          busy
            ? 'Đang lưu hợp đồng…'
            : uploadingMap.chungTu ||
                uploadingMap.banGiao ||
                (hasMeteredDien && uploadingMap.dien) ||
                (hasMeteredNuoc && uploadingMap.nuoc)
              ? 'Đang tải ảnh lên…'
              : 'Lưu hợp đồng'
        }
        disabled={
          busy ||
          Boolean(
            uploadingMap.chungTu ||
              uploadingMap.banGiao ||
              (hasMeteredDien && uploadingMap.dien) ||
              (hasMeteredNuoc && uploadingMap.nuoc),
          )
        }
        onPress={handleSave}
      />
      <Button title="Hủy" secondary disabled={busy} onPress={onCancel} />

      <ConfirmDialog
        visible={overCapDialog !== null}
        message={overCapDialog?.message ?? ''}
        confirmTitle={busy ? 'Đang lưu…' : 'Vẫn lưu hợp đồng'}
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
        visible={createdResult !== null}
        items={createdResult?.ketQuaTaiKhoan ?? []}
        roomName={room.tenPhong}
        onClose={() => {
          const id = createdResult?.maHopDong;
          setCreatedResult(null);
          if (id) onCreated(id);
        }}
      />
    </View>
  );
}

const { color, font, space, touch } = theme;
const styles = StyleSheet.create({
  formWrap: { gap: space.medium },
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
  meterBlock: { gap: space.small },
  memberList: { gap: space.medium },
  memberHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    gap: space.small,
  },
  memberTitle: { fontSize: 17, fontWeight: '700', color: color.text },
  toggleLink: { minHeight: 40, justifyContent: 'center' },
  toggleLinkText: { fontSize: 14, fontWeight: '600', color: color.primary },
  extendedBox: { gap: space.small, paddingTop: 4 },
});
