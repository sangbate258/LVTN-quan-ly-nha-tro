import {
  LoaiGhiNhanChiSo,
  LoaiPhieu,
  LoaiThongBao,
  TrangThaiDuyet,
  TrangThaiPhieuBaoPhi,
  VaiTro,
} from '@lvtn/shared';
import { act, fireEvent, render, screen, waitFor } from '@testing-library/react-native';
import type { Href } from 'expo-router';
import { useEffect } from 'react';
import { Text } from 'react-native';

import { isAccessUnavailableError } from '@/components/access-unavailable-view';
import { MeterHistoryList } from '@/components/meter-history-list';
import { PaymentHistoryModal } from '@/components/payment-history-modal';
import { TenantMeterSubmitModal } from '@/components/tenant-meter-submit-modal';
import { ChiSoTabView } from '@/components/thu-phi/chi-so-tab-view';
import type {
  ChiSoHistoryItemDto,
  ChiSoListItemDto,
  PhieuDetailDto,
} from '@/lib/billing-api';
import { safeBack } from '@/lib/navigation';
import { NhaTroProvider, useNhaTro } from '@/lib/nha-tro-context';
import {
  navigateFromNotificationDetail,
  parsePushNotificationData,
} from '@/lib/notification-routing';
import type { ThongBaoDetailDto } from '@/lib/operations-api';
import type { NhaTroDto } from '@/lib/property-api';

const mockRequest = jest.fn();
const mockSubmitTenantChiSo = jest.fn();
const mockGetPhieuDetail = jest.fn();
const mockListNhaTro = jest.fn();
const mockReadSelectedHouseId = jest.fn();
const mockPersistSelectedHouseId = jest.fn();

jest.mock('@/lib/auth', () => ({
  useAuth: () => ({
    request: mockRequest,
    uploadImage: jest.fn(),
    session: {
      accessToken: 'acc-w3',
      refreshToken: 'ref-w3',
      vaiTro: 'CHU_TRO',
      taiKhoan: {
        maTaiKhoan: 1,
        hoTen: 'Chủ trọ Wave 3',
        soDienThoai: '0900000011',
        laChuTro: true,
        laKhachThue: false,
      },
    },
  }),
}));

jest.mock('@/lib/auth-storage', () => ({
  readSelectedHouseId: (...args: unknown[]) => mockReadSelectedHouseId(...args),
  persistSelectedHouseId: (...args: unknown[]) => mockPersistSelectedHouseId(...args),
}));

jest.mock('@/lib/billing-api', () => {
  const actual = jest.requireActual('@/lib/billing-api');
  return {
    ...actual,
    submitTenantChiSo: (...args: unknown[]) => mockSubmitTenantChiSo(...args),
    getPhieuDetail: (...args: unknown[]) => mockGetPhieuDetail(...args),
  };
});

jest.mock('@/lib/property-api', () => {
  const actual = jest.requireActual('@/lib/property-api');
  return {
    ...actual,
    listNhaTro: (...args: unknown[]) => mockListNhaTro(...args),
  };
});

function makeHouse(id: number, name: string): NhaTroDto {
  return {
    maNhaTro: id,
    maTaiKhoan: 1,
    tenNhaTro: name,
    diaChi: `${id} Đường Test`,
    ngayLapPhieu: 1,
    soNgayHanThanhToan: 5,
    soPhong: 2,
    soDichVu: 2,
    soKhoanThuChi: 0,
    soThongBao: 0,
    soPhongDangThue: 1,
    soPhongGiuCho: 0,
    coTheXoa: false,
  };
}

function HouseProbe({ onReady }: { onReady: (ctx: ReturnType<typeof useNhaTro>) => void }) {
  const ctx = useNhaTro();
  useEffect(() => {
    onReady(ctx);
  }, [ctx, onReady]);
  return <Text testID="house-name">{ctx.selectedHouse?.tenNhaTro ?? 'NONE'}</Text>;
}

describe('Đợt 3 — Gia cố chức năng & ổn định Mobile', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    mockSubmitTenantChiSo.mockResolvedValue({
      maChiSo: 99,
      maPhong: 1,
      maHopDong: 7,
      loaiGhiNhan: LoaiGhiNhanChiSo.DINH_KY,
      kyThang: '2026-11',
      ngayGhi: '2026-12-02',
      chiSoDien: 140,
      chiSoNuoc: 28,
      hinhAnhDien: [],
      hinhAnhNuoc: [],
      trangThai: TrangThaiDuyet.CHO_DUYET,
      coTheSua: true,
    });
  });

  it('TenantMeterSubmitModal mặc định chọn M-1, chuyển kỳ M cập nhật chỉ số gốc và gửi kyThang=M-1', async () => {
    const history: ChiSoHistoryItemDto[] = [
      {
        maChiSo: 1,
        maPhong: 1,
        maHopDong: 7,
        loaiGhiNhan: LoaiGhiNhanChiSo.BAN_DAU,
        kyThang: null,
        ngayGhi: '2026-10-01',
        chiSoDien: 100,
        chiSoNuoc: 20,
        hinhAnhDien: [],
        hinhAnhNuoc: [],
        trangThai: TrangThaiDuyet.DA_DUYET,
        coTheSua: false,
        chiSoDienTruoc: null,
        chiSoNuocTruoc: null,
        tieuThuDien: null,
        tieuThuNuoc: null,
      },
      {
        maChiSo: 2,
        maPhong: 1,
        maHopDong: 7,
        loaiGhiNhan: LoaiGhiNhanChiSo.DINH_KY,
        kyThang: '2026-11',
        ngayGhi: '2026-11-30',
        chiSoDien: 125,
        chiSoNuoc: 24,
        hinhAnhDien: [],
        hinhAnhNuoc: [],
        trangThai: TrangThaiDuyet.TU_CHOI,
        lyDoTuChoi: 'Chụp mờ',
        coTheSua: true,
        chiSoDienTruoc: 100,
        chiSoNuocTruoc: 20,
        tieuThuDien: null,
        tieuThuNuoc: null,
      },
    ];
    const onSubmitted = jest.fn();

    await render(
      <TenantMeterSubmitModal
        visible
        maHopDong={7}
        availablePeriods={['2026-11', '2026-12']}
        initialKyThang="2026-11"
        canDien
        canNuoc
        meterHistory={history}
        initialMeters={{ chiSoDien: 100, chiSoNuoc: 20 }}
        onClose={jest.fn()}
        onSubmitted={onSubmitted}
      />,
    );

    expect(screen.getByText('Gửi chỉ số · Tháng 11/2026')).toBeTruthy();
    expect(screen.getByText('Chỉ số kỳ trước đã chốt: 100')).toBeTruthy();
    expect(screen.getByText('Chỉ số kỳ trước đã chốt: 20')).toBeTruthy();
    expect(screen.getByText('Tháng 11/2026 (kỳ trước)')).toBeTruthy();
    expect(screen.getByText('Tháng 12/2026')).toBeTruthy();

    await fireEvent.press(screen.getByText('Tháng 12/2026'));
    expect(screen.getByText('Gửi chỉ số · Tháng 12/2026')).toBeTruthy();

    await fireEvent.press(screen.getByText('Tháng 11/2026 (kỳ trước)'));
    expect(screen.getByText('Gửi chỉ số · Tháng 11/2026')).toBeTruthy();

    await fireEvent.changeText(screen.getByPlaceholderText('Nhập số công tơ điện'), '140');
    await fireEvent.changeText(screen.getByPlaceholderText('Nhập số đồng hồ nước'), '28');
    await fireEvent.press(screen.getByText('Gửi lại chỉ số'));

    await waitFor(() => {
      expect(mockSubmitTenantChiSo).toHaveBeenCalledWith(mockRequest, 7, {
        kyThang: '2026-11',
        chiSoDien: 140,
        hinhAnhDien: [],
        chiSoNuoc: 28,
        hinhAnhNuoc: [],
      });
    });
    expect(onSubmitted).toHaveBeenCalled();
  });

  it('MeterHistoryList tách bấm ảnh khỏi bấm thẻ và mở ImageViewerModal đúng chỉ mục 2/3', async () => {
    const onPressPeriodic = jest.fn();
    const items: ChiSoHistoryItemDto[] = [
      {
        maChiSo: 15,
        maPhong: 1,
        maHopDong: 7,
        loaiGhiNhan: LoaiGhiNhanChiSo.DINH_KY,
        kyThang: '2026-12',
        ngayGhi: '2026-12-02',
        chiSoDien: 210,
        chiSoNuoc: 45,
        hinhAnhDien: ['/uploads/chi-so/d1.jpg', '/uploads/chi-so/d2.jpg'],
        hinhAnhNuoc: ['/uploads/chi-so/n1.jpg'],
        trangThai: TrangThaiDuyet.DA_DUYET,
        coTheSua: true,
        chiSoDienTruoc: 180,
        chiSoNuocTruoc: 40,
        tieuThuDien: 30,
        tieuThuNuoc: 5,
      },
    ];

    await render(<MeterHistoryList items={items} onPressPeriodicItem={onPressPeriodic} />);

    await fireEvent.press(screen.getByLabelText('Xem ảnh công tơ 2'));
    expect(onPressPeriodic).not.toHaveBeenCalled();
    expect(screen.getByText('Ảnh 2 / 3')).toBeTruthy();

    await fireEvent.press(screen.getByText('Đóng'));
    await fireEvent.press(screen.getByText('Tháng 12/2026'));
    expect(onPressPeriodic).toHaveBeenCalledTimes(1);
  });

  it('notification-routing đổi nhà trước khi mở Đối soát / Phiếu phí và parsePushNotificationData an toàn', async () => {
    const callOrder: string[] = [];
    const selectHouse = jest.fn(async (id: number) => {
      callOrder.push(`select:${id}`);
    });
    const push = jest.fn((href: Href) => {
      callOrder.push(`push:${String(href)}`);
    });

    const baseDetail: Omit<ThongBaoDetailDto, 'loaiThongBao' | 'tieuDe' | 'maDoiTuong'> = {
      maThongBao: 50,
      maNhaTro: 2,
      tenNhaTro: 'Nhà B',
      noiDung: 'Chi tiết',
      thoiDiemGui: '2026-12-16T00:00:00Z',
      daDoc: true,
      thoiDiemDoc: '2026-12-16T00:01:00Z',
      coQuyenDieuHuong: true,
      doiTuongVaiTro: VaiTro.CHU_TRO,
      lyDoMatQuyen: null,
    };

    const okDoiSoat = await navigateFromNotificationDetail({
      detail: {
        ...baseDetail,
        loaiThongBao: LoaiThongBao.THANH_TOAN,
        tieuDe: 'Giao dịch ngân hàng cần đối chiếu (150.000 đ)',
        maDoiTuong: null,
      },
      currentRole: VaiTro.CHU_TRO,
      selectedHouseId: 1,
      selectHouse,
      router: { push },
    });
    expect(okDoiSoat).toBe(true);
    expect(callOrder).toEqual(['select:2', 'push:/thu-phi?tab=doi-soat']);

    callOrder.length = 0;
    await navigateFromNotificationDetail({
      detail: {
        ...baseDetail,
        loaiThongBao: LoaiThongBao.PHIEU_BAO_PHI,
        tieuDe: 'Đã lập 2 phiếu báo phí nháp',
        maDoiTuong: 9,
      },
      currentRole: VaiTro.CHU_TRO,
      selectedHouseId: 1,
      selectHouse,
      router: { push },
    });
    expect(callOrder).toEqual(['select:2', 'push:/thu-phi?tab=phieu-phi']);

    callOrder.length = 0;
    await navigateFromNotificationDetail({
      detail: {
        ...baseDetail,
        loaiThongBao: LoaiThongBao.PHIEU_BAO_PHI,
        tieuDe: 'Phiếu báo phí p101',
        maDoiTuong: 5,
      },
      currentRole: VaiTro.CHU_TRO,
      selectedHouseId: 1,
      selectHouse,
      router: { push },
    });
    expect(callOrder).toEqual(['push:/thu-phi/phieu/5']);

    expect(
      parsePushNotificationData({
        maThongBao: '12',
        maNhaTro: 2,
        loaiThongBao: LoaiThongBao.THANH_TOAN,
        maDoiTuong: '99',
      }),
    ).toEqual({
      maThongBao: 12,
      maNhaTro: 2,
      loaiThongBao: LoaiThongBao.THANH_TOAN,
      maDoiTuong: 99,
    });
  });

  it('PaymentHistoryModal hiển thị "Chủ trọ cần hoàn" số dương khi phiếu thanh lý hoàn cọc', async () => {
    const refundInvoice: PhieuDetailDto = {
      maPhieu: 88,
      maHopDong: 7,
      maPhong: 1,
      tenPhong: 'P101',
      khuDay: 'Dãy A',
      maNhaTro: 1,
      tenNhaTro: 'Nhà A',
      nguoiDungTen: 'Nguyễn Văn An',
      coTaiKhoanNhanNhacNo: true,
      loaiPhieu: LoaiPhieu.THANH_LY,
      kyThang: '2026-12',
      trangThai: TrangThaiPhieuBaoPhi.DA_PHAT_HANH,
      ngayPhatHanh: '2026-12-15',
      hanThanhToan: null,
      ghiChu: null,
      maThamChieu: 'PBP000088',
      tongTien: -1_500_000,
      soDaTra: 0,
      soConThieu: 0,
      soTienDu: 0,
      lanNhacNoGanNhat: null,
      vaiTroXem: 'CHU_TRO',
      ngayBatDauHopDong: '2026-01-01',
      daQuaHan: false,
      thieuChiSo: false,
      khoanThieuChiSo: [],
      daDieuChinh: false,
      coTheSuaDaPhatHanh: false,
      chiTietPhieu: [],
      thanhToan: [],
      nhatKyThayDoi: [],
      thongTinChuyenKhoan: null,
    };
    mockGetPhieuDetail.mockResolvedValue(refundInvoice);

    await render(<PaymentHistoryModal visible maPhieu={88} onClose={jest.fn()} />);

    await waitFor(() => {
      expect(screen.getByText('Chủ trọ cần hoàn')).toBeTruthy();
    });
    expect(screen.getByText('1.500.000 đ')).toBeTruthy();
    expect(screen.queryByText('-1.500.000 đ')).toBeNull();
  });

  it('ChiSoTabView ẩn "Chốt hàng loạt" khi tất cả phòng công tơ đang ở CHO_DUYET', async () => {
    const pendingItems: ChiSoListItemDto[] = [1, 2].map((id) => ({
      maPhong: id,
      tenPhong: `P10${id}`,
      khuDay: 'Dãy A',
      maHopDong: id,
      nguoiDungTen: `Khách ${id}`,
      canDien: true,
      canNuoc: false,
      chiSoDienTruoc: 100,
      chiSoNuocTruoc: null,
      daChot: false,
      banGhi: {
        maChiSo: id,
        maPhong: id,
        maHopDong: id,
        loaiGhiNhan: LoaiGhiNhanChiSo.DINH_KY,
        kyThang: '2026-12',
        ngayGhi: '2026-12-02',
        chiSoDien: 150,
        chiSoNuoc: null,
        hinhAnhDien: [],
        hinhAnhNuoc: [],
        trangThai: TrangThaiDuyet.CHO_DUYET,
        coTheSua: true,
      },
    }));

    await render(
      <ChiSoTabView
        kyThang="2026-12"
        items={pendingItems}
        onOpenRoom={jest.fn()}
        onOpenBatch={jest.fn()}
      />,
    );

    expect(screen.queryByText('Chốt hàng loạt')).toBeNull();
  });

  it('safeBack và isAccessUnavailableError xử lý đúng canGoBack=false và duck-typed ApiError', () => {
    const backFn = jest.fn();
    const replaceFn = jest.fn();

    safeBack({ canGoBack: () => true, back: backFn, replace: replaceFn }, '/phong');
    expect(backFn).toHaveBeenCalledTimes(1);
    expect(replaceFn).not.toHaveBeenCalled();

    safeBack({ canGoBack: () => false, back: backFn, replace: replaceFn }, '/phong');
    expect(replaceFn).toHaveBeenCalledWith('/phong');

    expect(
      isAccessUnavailableError(
        Object.assign(new Error('Không có quyền'), {
          name: 'ApiError',
          status: 403,
          code: 'KHONG_CO_QUYEN',
        }),
      ),
    ).toBe(true);
    expect(
      isAccessUnavailableError(
        Object.assign(new Error('Lỗi hệ thống'), {
          name: 'ApiError',
          status: 500,
          code: 'LOI_HE_THONG',
        }),
      ),
    ).toBe(false);
  });

  it('NhaTroProvider: selectHouse trong lúc refreshHouses đang chạy không bị ghi đè ngược về nhà cũ', async () => {
    const h1 = makeHouse(1, 'Nhà 1');
    const h2 = makeHouse(2, 'Nhà 2');
    let resolveSecondList: (value: { danhSach: NhaTroDto[] }) => void = () => undefined;

    mockReadSelectedHouseId.mockResolvedValue(1);
    mockPersistSelectedHouseId.mockResolvedValue(undefined);
    mockListNhaTro
      .mockResolvedValueOnce({ danhSach: [h1, h2] })
      .mockImplementationOnce(
        () =>
          new Promise<{ danhSach: NhaTroDto[] }>((resolve) => {
            resolveSecondList = resolve;
          }),
      );

    let ctxRef: ReturnType<typeof useNhaTro> | null = null;
    await render(
      <NhaTroProvider>
        <HouseProbe
          onReady={(ctx) => {
            ctxRef = ctx;
          }}
        />
      </NhaTroProvider>,
    );

    await waitFor(() => {
      expect(screen.getByTestId('house-name').props.children).toBe('Nhà 1');
    });

    let refreshPromise: Promise<boolean> = Promise.resolve(false);
    await act(async () => {
      refreshPromise = ctxRef!.refreshHouses();
    });

    await act(async () => {
      await ctxRef!.selectHouse(2);
    });
    expect(screen.getByTestId('house-name').props.children).toBe('Nhà 2');

    await act(async () => {
      resolveSecondList({ danhSach: [h1, h2] });
      await refreshPromise;
    });
    expect(screen.getByTestId('house-name').props.children).toBe('Nhà 2');
  });
});
