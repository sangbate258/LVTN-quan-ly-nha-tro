import { LoaiKhoanThuChi, VaiTro } from '@lvtn/shared';
import { fireEvent, render, screen, waitFor } from '@testing-library/react-native';

import ThongKeScreen from '@/app/(app)/(tabs)/thong-ke';
import ThuChiListScreen from '@/app/(app)/thu-chi/index';
import { AddThuChiModal } from '@/components/add-thu-chi-modal';
import {
  createDefaultPeriodState,
  resolvePeriodBounds,
  stepPeriodState,
} from '@/components/period-filter-bar';
import type {
  DongTienResponseDto,
  KhoanThuChiDto,
  ThongKeResponseDto,
} from '@/lib/operations-api';

const mockPush = jest.fn();
const mockReplace = jest.fn();
const mockBack = jest.fn();

jest.mock('expo-router', () => {
  const { useEffect } = jest.requireActual('react') as typeof import('react');
  return {
    useRouter: () => ({
      push: mockPush,
      replace: mockReplace,
      back: mockBack,
      canGoBack: () => true,
      setParams: jest.fn(),
      dismissTo: jest.fn(),
    }),
    useLocalSearchParams: () => ({}),
    useFocusEffect: (effect: () => void | (() => void)) => {
      useEffect(() => effect(), [effect]);
    },
    Stack: {
      Screen: () => null,
    },
  };
});

const mockRequest = jest.fn();
const mockSelectHouse = jest.fn();
const mockRefreshHouses = jest.fn();
const mockLandlordRole: VaiTro = VaiTro.CHU_TRO;

let mockHouses = [
  {
    maNhaTro: 10,
    tenNhaTro: 'Nhà trọ Bình An',
    diaChi: '12 Nguyễn Văn Cừ',
    ngayLapPhieu: 1,
    soNgayHanThanhToan: 5,
  },
];

jest.mock('@/lib/auth', () => ({
  useAuth: () => ({
    session: {
      maTaiKhoan: 1,
      hoTen: 'Chủ Trọ Test',
      soDienThoai: '0900000001',
      vaiTro: mockLandlordRole,
      vaiTroCoTheChuyen: [],
    },
    request: mockRequest,
  }),
}));

jest.mock('@/lib/nha-tro-context', () => ({
  useNhaTro: () => ({
    houses: mockHouses,
    selectedHouse: mockHouses[0] ?? null,
    selectedHouseId: mockHouses[0]?.maNhaTro ?? null,
    loading: false,
    error: '',
    refreshHouses: mockRefreshHouses,
    selectHouse: mockSelectHouse,
  }),
}));

jest.mock('@/lib/contract-api', () => {
  const actual = jest.requireActual('@/lib/contract-api');
  return {
    ...actual,
    todayIsoLocal: () => '2026-12-08',
  };
});

const mockGetThongKe = jest.fn();
const mockGetDongTien = jest.fn();
const mockListThuChiByNhaTro = jest.fn();
const mockCreateThuChi = jest.fn();
const mockDeleteThuChi = jest.fn();

jest.mock('@/lib/operations-api', () => {
  const actual = jest.requireActual('@/lib/operations-api');
  return {
    ...actual,
    getThongKe: (...args: unknown[]) => mockGetThongKe(...args),
    getDongTien: (...args: unknown[]) => mockGetDongTien(...args),
    listThuChiByNhaTro: (...args: unknown[]) => mockListThuChiByNhaTro(...args),
    createThuChi: (...args: unknown[]) => mockCreateThuChi(...args),
    deleteThuChi: (...args: unknown[]) => mockDeleteThuChi(...args),
  };
});

function makeThongKe(overrides?: Partial<ThongKeResponseDto>): ThongKeResponseDto {
  return {
    boLoc: {
      maNhaTro: null,
      tenNhaTro: null,
      tuNgay: '2026-12-01',
      denNgay: '2026-12-31',
    },
    trongKy: {
      thucThuPhieu: 3_000_000,
      thucThuTienMat: 1_000_000,
      thucThuChuyenKhoan: 2_000_000,
      tienCocDaDung: 0,
      hoanTienThanhLy: 0,
      thuKhac: 200_000,
      chiKhac: 250_000,
      chiPhiSuCo: 100_000,
      tongThu: 3_200_000,
      tongChi: 350_000,
      chenhLech: 2_850_000,
    },
    hienTai: {
      tongCongNo: 1_500_000,
      soPhieuConNo: 1,
      soPhieuQuaHan: 1,
      tienCocDangGiu: 5_000_000,
      soSuCoDangMo: 2,
      thongKePhong: {
        tongSoPhong: 4,
        trong: 1,
        daGiuCho: 0,
        dangThue: 3,
        tamNgung: 0,
        tyLeLapDay: 75,
      },
    },
    coCauThu: {
      tienPhong: 2_400_000,
      dien: 400_000,
      nuoc: 120_000,
      dichVuKhac: 80_000,
      suCoVaKhac: 0,
      tienCocDaDung: 0,
      thuKhac: 200_000,
    },
    xuHuong6Thang: [
      { kyThang: '2026-07', tongThu: 0, tongChi: 0, chenhLech: 0 },
      { kyThang: '2026-08', tongThu: 1_000_000, tongChi: 200_000, chenhLech: 800_000 },
      { kyThang: '2026-09', tongThu: 2_000_000, tongChi: 100_000, chenhLech: 1_900_000 },
      { kyThang: '2026-10', tongThu: 2_500_000, tongChi: 300_000, chenhLech: 2_200_000 },
      { kyThang: '2026-11', tongThu: 2_800_000, tongChi: 150_000, chenhLech: 2_650_000 },
      { kyThang: '2026-12', tongThu: 3_200_000, tongChi: 350_000, chenhLech: 2_850_000 },
    ],
    theoNhaTro: [],
    ...overrides,
  };
}

function makeDongTien(): DongTienResponseDto {
  return {
    boLoc: {
      maNhaTro: null,
      tenNhaTro: null,
      tuNgay: '2026-12-01',
      denNgay: '2026-12-31',
      loai: null,
    },
    tongThu: 3_000_000,
    tongChi: 350_000,
    chenhLech: 2_650_000,
    tongGiaoDich: 2,
    biCatGioiHan: false,
    danhSach: [
      {
        id: 'TT-10',
        loai: LoaiKhoanThuChi.THU,
        nguon: 'THANH_TOAN',
        ngay: '2026-12-08',
        thoiDiem: '2026-12-08T10:00:00.000Z',
        soTien: 3_000_000,
        tieuDe: 'Thu phiếu Phòng A1 (Tháng 12/2026)',
        phuDe: 'Chuyển khoản · Nguyễn Văn A',
        maNhaTro: 10,
        tenNhaTro: 'Nhà trọ Bình An',
        maDoiTuong: 55,
      },
      {
        id: 'SC-7',
        loai: LoaiKhoanThuChi.CHI,
        nguon: 'SU_CO',
        ngay: '2026-12-05',
        thoiDiem: '2026-12-05T09:00:00.000Z',
        soTien: 350_000,
        tieuDe: 'Sự cố Phòng A2: Thay khóa cửa',
        phuDe: 'Chủ trọ chịu chi phí',
        maNhaTro: 10,
        tenNhaTro: 'Nhà trọ Bình An',
        maDoiTuong: 77,
      },
    ],
  };
}

function makeThuChi(overrides: Partial<KhoanThuChiDto>): KhoanThuChiDto {
  return {
    maKhoanThuChi: 1,
    maNhaTro: 10,
    loai: LoaiKhoanThuChi.CHI,
    noiDung: 'Tiền mạng tổng',
    soTien: 250_000,
    ngayPhatSinh: '2026-12-08',
    ghiChu: 'VNPT tháng 12',
    ngayTao: '2026-12-08T08:00:00.000Z',
    ...overrides,
  };
}

describe('Đợt 2: Bộ lọc kỳ dùng chung, Thống kê nâng cao & Sổ Thu Chi', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    mockHouses = [
      {
        maNhaTro: 10,
        tenNhaTro: 'Nhà trọ Bình An',
        diaChi: '12 Nguyễn Văn Cừ',
        ngayLapPhieu: 1,
        soNgayHanThanhToan: 5,
      },
    ];
    mockSelectHouse.mockResolvedValue(undefined);
    mockRefreshHouses.mockResolvedValue(true);
    mockGetThongKe.mockResolvedValue(makeThongKe());
    mockGetDongTien.mockResolvedValue(makeDongTien());
    mockListThuChiByNhaTro.mockResolvedValue({
      danhSach: [
        makeThuChi({ maKhoanThuChi: 1, noiDung: 'Tiền mạng tổng', soTien: 250_000, ngayPhatSinh: '2026-12-08' }),
        makeThuChi({ maKhoanThuChi: 2, loai: LoaiKhoanThuChi.THU, noiDung: 'Thu bồi thường', soTien: 100_000, ngayPhatSinh: '2026-12-05', ghiChu: null }),
      ],
      tongThuKhac: 100_000,
      tongChiKhac: 250_000,
      chenhLech: -150_000,
    });
    mockCreateThuChi.mockResolvedValue({});
  });

  test('Helper PeriodFilterBar xử lý chuẩn Tháng/Quý/Năm/Tất cả, nhảy năm và tháng 2 năm nhuận', () => {
    const dec = createDefaultPeriodState('2026-12-08');
    expect(resolvePeriodBounds(dec)).toEqual({ tuNgay: '2026-12-01', denNgay: '2026-12-31' });

    const janNext = stepPeriodState(dec, 1);
    expect(resolvePeriodBounds(janNext)).toEqual({ tuNgay: '2027-01-01', denNgay: '2027-01-31' });

    const leapFeb = {
      ...createDefaultPeriodState('2028-02-10'),
      mode: 'MONTH' as const,
    };
    expect(resolvePeriodBounds(leapFeb)).toEqual({ tuNgay: '2028-02-01', denNgay: '2028-02-29' });

    const q1 = { ...createDefaultPeriodState('2026-02-10'), mode: 'QUARTER' as const };
    expect(resolvePeriodBounds(q1)).toEqual({ tuNgay: '2026-01-01', denNgay: '2026-03-31' });
    const q4Prev = stepPeriodState(q1, -1);
    expect(resolvePeriodBounds(q4Prev)).toEqual({ tuNgay: '2025-10-01', denNgay: '2025-12-31' });

    const yearMode = { ...q1, mode: 'YEAR' as const, year: 2026 };
    expect(resolvePeriodBounds(yearMode)).toEqual({ tuNgay: '2026-01-01', denNgay: '2026-12-31' });
    expect(resolvePeriodBounds({ ...yearMode, mode: 'ALL' })).toEqual({ tuNgay: null, denNgay: null });
  });

  test('ThongKeScreen hiển thị biểu đồ 6 tháng, cơ cấu thu, điều hướng KPI & tải lười Sổ dòng tiền', async () => {
    await render(<ThongKeScreen />);

    await waitFor(() => {
      expect(screen.getByText('Xu hướng 6 tháng')).toBeTruthy();
      expect(screen.getByText('Cơ cấu nguồn thu')).toBeTruthy();
    });
    expect(mockGetThongKe).toHaveBeenCalledWith(mockRequest, {
      maNhaTro: 10,
      tuNgay: '2026-12-01',
      denNgay: '2026-12-31',
    });
    expect(mockGetDongTien).not.toHaveBeenCalled();

    // Bấm chọn tháng 10 trên biểu đồ -> đổi dải tóm tắt tháng được chọn
    await fireEvent.press(screen.getByLabelText('Xem số liệu Tháng 10/2026'));
    expect(screen.getByText('2.500.000 đ')).toBeTruthy();

    // Bấm ô KPI Công nợ phải thu -> nhảy tới tab công nợ
    await fireEvent.press(screen.getByLabelText('Xem công nợ phải thu'));
    expect(mockPush).toHaveBeenCalledWith({
      pathname: '/thu-phi',
      params: { tab: 'cong-no' },
    });

    // Đổi sang bộ lọc Quý -> gọi lại getThongKe theo Q4/2026
    await fireEvent.press(screen.getByText('Quý'));
    await waitFor(() => {
      expect(mockGetThongKe).toHaveBeenCalledWith(mockRequest, {
        maNhaTro: 10,
        tuNgay: '2026-10-01',
        denNgay: '2026-12-31',
      });
    });

    // Chuyển sang tab Dòng tiền -> lazy-load getDongTien và bấm giao dịch mở chi tiết
    await fireEvent.press(screen.getByText('Dòng tiền'));
    await waitFor(() => {
      expect(screen.getByText('Thu phiếu Phòng A1 (Tháng 12/2026)')).toBeTruthy();
      expect(screen.getByText('Sự cố Phòng A2: Thay khóa cửa')).toBeTruthy();
    });

    await fireEvent.press(screen.getByText('Thu phiếu Phòng A1 (Tháng 12/2026)'));
    expect(mockPush).toHaveBeenCalledWith('/thu-phi/phieu/55');

    await fireEvent.press(screen.getByText('Sự cố Phòng A2: Thay khóa cửa'));
    expect(mockPush).toHaveBeenCalledWith('/su-co/77');
  });

  test('ThongKeScreen hiển thị đủ tất cả nhà trọ trong Phạm vi & thời gian và đồng bộ nhà trọ khi điều hướng', async () => {
    mockHouses = [
      {
        maNhaTro: 10,
        tenNhaTro: 'Nhà trọ Bình An',
        diaChi: '12 Nguyễn Văn Cừ',
        ngayLapPhieu: 1,
        soNgayHanThanhToan: 5,
      },
      {
        maNhaTro: 20,
        tenNhaTro: 'Khu Trọ Phụ QA',
        diaChi: '45 Lý Thường Kiệt',
        ngayLapPhieu: 10,
        soNgayHanThanhToan: 5,
      },
    ];

    await render(<ThongKeScreen />);

    await waitFor(() => {
      expect(screen.getByText('Tất cả nhà trọ')).toBeTruthy();
      expect(screen.getByText('Nhà trọ Bình An')).toBeTruthy();
      expect(screen.getByText('Khu Trọ Phụ QA')).toBeTruthy();
    });

    await fireEvent.press(screen.getByText('Khu Trọ Phụ QA'));
    await waitFor(() => {
      expect(mockGetThongKe).toHaveBeenCalledWith(mockRequest, {
        maNhaTro: 20,
        tuNgay: '2026-12-01',
        denNgay: '2026-12-31',
      });
    });

    await fireEvent.press(screen.getByLabelText('Xem công nợ phải thu'));
    await waitFor(() => {
      expect(mockSelectHouse).toHaveBeenCalledWith(20);
      expect(mockPush).toHaveBeenCalledWith({
        pathname: '/thu-phi',
        params: { tab: 'cong-no' },
      });
    });
  });

  test('ThuChiListScreen lọc kỳ, tìm kiếm tiếng Việt không dấu, gom theo ngày & AddThuChiModal điền gợi ý nhanh', async () => {
    await render(<ThuChiListScreen />);

    await waitFor(() => {
      expect(screen.getByText('Tiền mạng tổng')).toBeTruthy();
      expect(screen.getByText('Thu bồi thường')).toBeTruthy();
      expect(screen.getByText('Hôm nay · 08/12/2026')).toBeTruthy();
    });

    // Tìm không dấu "mang" -> chỉ còn Tiền mạng tổng & tự tính lại tổng hợp visible
    const searchBox = screen.getByLabelText('Tìm kiếm khoản thu chi');
    await fireEvent.changeText(searchBox, 'mang');
    expect(screen.getByText('Tiền mạng tổng')).toBeTruthy();
    expect(screen.queryByText('Thu bồi thường')).toBeNull();

    // Bấm Quý -> tải lại theo Q4/2026
    await fireEvent.press(screen.getByText('Quý'));
    await waitFor(() => {
      expect(mockListThuChiByNhaTro).toHaveBeenCalledWith(mockRequest, 10, {
        tuNgay: '2026-10-01',
        denNgay: '2026-12-31',
      });
    });

    // Kiểm tra AddThuChiModal gợi ý nhanh
    const onSaved = jest.fn();
    await render(
      <AddThuChiModal visible maNhaTro={10} editingItem={null} onClose={jest.fn()} onSaved={onSaved} />,
    );
    await fireEvent.press(screen.getByText('Rác thải'));
    await fireEvent.changeText(screen.getByPlaceholderText('Ví dụ: 150.000'), '60000');
    await fireEvent.press(screen.getByText('Lưu khoản thu chi'));

    await waitFor(() => {
      expect(mockCreateThuChi).toHaveBeenCalledWith(mockRequest, 10, {
        loai: LoaiKhoanThuChi.CHI,
        noiDung: 'Rác thải',
        soTien: 60000,
        ngayPhatSinh: '2026-12-08',
        ghiChu: null,
      });
    });
    expect(onSaved).toHaveBeenCalledTimes(1);
  });
});
