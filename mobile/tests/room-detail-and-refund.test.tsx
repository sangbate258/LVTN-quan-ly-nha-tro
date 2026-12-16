import {
  LoaiPhieu,
  TrangThaiHopDong,
  TrangThaiPhieuBaoPhi,
  TrangThaiPhong,
  VaiTro,
} from '@lvtn/shared';
import { fireEvent, render, screen, waitFor } from '@testing-library/react-native';

import HomeScreen from '@/app/(app)/(tabs)/trang-chu';
import TenantInvoicesTabScreen from '@/app/(app)/(tabs)/phieu-phi';
import PhongDetailScreen from '@/app/(app)/phong/[maPhong]/index';
import type { HopDongPhieuListResponse, PhieuSummaryDto } from '@/lib/billing-api';
import type { HopDongSummaryDto } from '@/lib/contract-api';
import type { PhongDetailDto } from '@/lib/property-api';

const mockPush = jest.fn();
const mockRequest = jest.fn();
const mockRefreshHouses = jest.fn();
const mockGetPhongDetail = jest.fn();
const mockListHopDongByNhaTro = jest.fn();
const mockListPhieuByHopDong = jest.fn();
const mockListChiSoByPhong = jest.fn();
const mockListSuCoByNhaTro = jest.fn();
const mockCreateManualPhieu = jest.fn();
const mockListHopDongKhachThue = jest.fn();
const mockListPhieuKhachThue = jest.fn();

let mockParams: Record<string, string> = { maPhong: '9' };
let mockRole: VaiTro = VaiTro.CHU_TRO;

jest.mock('expo-router', () => ({
  useRouter: () => ({
    push: mockPush,
    replace: jest.fn(),
    back: jest.fn(),
    canGoBack: jest.fn(() => true),
    setParams: jest.fn(),
    dismissTo: jest.fn(),
  }),
  useLocalSearchParams: () => mockParams,
  useFocusEffect: (effect: () => void | (() => void)) => {
    const { useEffect } = jest.requireActual('react') as typeof import('react');
    useEffect(() => effect(), [effect]);
  },
  Stack: {
    Screen: () => null,
  },
}));

jest.mock('@/lib/auth', () => ({
  useAuth: () => ({
    request: mockRequest,
    session: {
      maTaiKhoan: 1,
      hoTen: 'Tài khoản Test',
      vaiTro: mockRole,
      vaiTroCoTheChuyen: [],
    },
  }),
}));

jest.mock('@/lib/nha-tro-context', () => ({
  useNhaTro: () => ({
    selectedHouse: { maNhaTro: 10, tenNhaTro: 'Sang' },
    selectedHouseId: 10,
    houses: [{ maNhaTro: 10, tenNhaTro: 'Sang' }],
    loading: false,
    error: '',
    refreshHouses: mockRefreshHouses,
    selectHouse: jest.fn(),
  }),
}));

jest.mock('@/lib/property-api', () => {
  const actual = jest.requireActual('@/lib/property-api');
  return {
    ...actual,
    getPhongDetail: (...args: unknown[]) => mockGetPhongDetail(...args),
  };
});

jest.mock('@/lib/contract-api', () => {
  const actual = jest.requireActual('@/lib/contract-api');
  return {
    ...actual,
    listHopDongByNhaTro: (...args: unknown[]) => mockListHopDongByNhaTro(...args),
    listHopDongKhachThue: (...args: unknown[]) => mockListHopDongKhachThue(...args),
  };
});

jest.mock('@/lib/billing-api', () => {
  const actual = jest.requireActual('@/lib/billing-api');
  return {
    ...actual,
    listPhieuByHopDong: (...args: unknown[]) => mockListPhieuByHopDong(...args),
    listChiSoByPhong: (...args: unknown[]) => mockListChiSoByPhong(...args),
    createManualPhieu: (...args: unknown[]) => mockCreateManualPhieu(...args),
    listPhieuKhachThue: (...args: unknown[]) => mockListPhieuKhachThue(...args),
  };
});

jest.mock('@/lib/operations-api', () => {
  const actual = jest.requireActual('@/lib/operations-api');
  return {
    ...actual,
    listSuCoByNhaTro: (...args: unknown[]) => mockListSuCoByNhaTro(...args),
  };
});

const SAMPLE_ROOM: PhongDetailDto = {
  maPhong: 9,
  maNhaTro: 10,
  tenPhong: 'A9',
  khuDay: 'Dãy 1',
  dienTich: 20,
  soNguoiToiDa: 2,
  giaThueNiemYet: 1500000,
  trangThai: TrangThaiPhong.DANG_THUE,
  ghiChu: 'Không có gác',
  ghiChuGiuCho: null,
  hopDongHienTai: {
    maHopDong: 77,
    ngayBatDau: '2026-12-03',
    ngayKetThuc: '2027-06-03',
    ngayChamDut: null,
    giaThue: 1500000,
    tienCoc: 1500000,
    trangThai: TrangThaiHopDong.DANG_HIEU_LUC,
    nguoiDungTen: 'Lâm Bảo Châu',
    soThanhVien: 1,
  },
  coTheXoa: false,
  coDuLieuLichSu: true,
  thongKeDuLieuLichSu: { hopDong: 1, chiSo: 1, suCo: 0 },
};

const TENANT_CONTRACT: HopDongSummaryDto = {
  maHopDong: 77,
  maPhong: 9,
  tenPhong: 'A9',
  khuDay: 'Dãy 1',
  tenNhaTro: 'Sang',
  ngayBatDau: '2026-12-03',
  ngayKetThuc: '2027-06-03',
  ngayChamDut: '2026-12-05',
  ngayDuKienTra: null,
  giaThue: 1500000,
  tienCoc: 1500000,
  trangThai: TrangThaiHopDong.DA_THANH_LY,
  nguoiDungTen: 'Lâm Bảo Châu',
  soThanhVienDangO: 1,
};

const LIQUIDATION_REFUND_INVOICE: PhieuSummaryDto = {
  maPhieu: 501,
  maHopDong: 77,
  maPhong: 9,
  tenPhong: 'A9',
  khuDay: 'Dãy 1',
  maNhaTro: 10,
  tenNhaTro: 'Sang',
  nguoiDungTen: 'Lâm Bảo Châu',
  coTaiKhoanNhanNhacNo: true,
  loaiPhieu: LoaiPhieu.THANH_LY,
  kyThang: '2026-12',
  trangThai: TrangThaiPhieuBaoPhi.DA_PHAT_HANH,
  ngayPhatHanh: '2026-12-05',
  hanThanhToan: null,
  ghiChu: null,
  maThamChieu: 'PBP501',
  tongTien: -1500000,
  soDaTra: 0,
  soConThieu: 0,
  soTienDu: 1500000,
  daQuaHan: false,
  thieuChiSo: false,
  khoanThieuChiSo: [],
  daDieuChinh: false,
  coTheSuaDaPhatHanh: false,
};

describe('Room Detail (SCR-22) billing shortcuts & Two-way Liquidation Refund UX (2A)', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    mockParams = { maPhong: '9' };
    mockRole = VaiTro.CHU_TRO;
    mockRefreshHouses.mockResolvedValue(undefined);
    mockGetPhongDetail.mockResolvedValue(SAMPLE_ROOM);
    mockListHopDongByNhaTro.mockResolvedValue({ danhSach: [] });
    mockListChiSoByPhong.mockResolvedValue({ danhSach: [] });
    mockListSuCoByNhaTro.mockResolvedValue({ danhSach: [] });
  });

  test('SCR-22 hiện nút lập phiếu báo phí, chốt chỉ số trong tab Hóa đơn & Chỉ số và bấm lập phiếu chuyển thẳng SCR-34', async () => {
    const billingState: HopDongPhieuListResponse = {
      kyThangHienTai: '2026-12',
      coTheLapPhieuKyHienTai: true,
      canChotChiSo: true,
      danhSach: [],
    };
    mockListPhieuByHopDong.mockResolvedValue(billingState);
    mockCreateManualPhieu.mockResolvedValue({ maPhieu: 901 });

    await render(<PhongDetailScreen />);

    await waitFor(() => {
      expect(screen.getByText('Hóa đơn & Chỉ số')).toBeTruthy();
    });
    await fireEvent.press(screen.getByText('Hóa đơn & Chỉ số'));

    await waitFor(() => {
      expect(screen.getByText('Thu phí & chỉ số phòng này')).toBeTruthy();
      expect(screen.getByText('Lập phiếu báo phí Tháng 12/2026')).toBeTruthy();
      expect(screen.getByText('Chốt chỉ số điện nước (Tháng 12/2026)')).toBeTruthy();
    });

    await fireEvent.press(screen.getByText('Lập phiếu báo phí Tháng 12/2026'));

    await waitFor(() => {
      expect(mockCreateManualPhieu).toHaveBeenCalledWith(mockRequest, 77, '2026-12');
      expect(mockPush).toHaveBeenCalledWith('/thu-phi/phieu/901');
    });

    await fireEvent.press(screen.getByText('Chốt chỉ số điện nước (Tháng 12/2026)'));
    expect(mockPush).toHaveBeenCalledWith('/thu-phi/chi-so/9?kyThang=2026-12');
  });

  test('SCR-22 hiện nút Mở phiếu khi kỳ hiện tại đã có phiếu và liệt kê đầy đủ Danh sách phiếu báo phí', async () => {
    const existingDraft: PhieuSummaryDto = {
      ...LIQUIDATION_REFUND_INVOICE,
      maPhieu: 602,
      loaiPhieu: LoaiPhieu.DINH_KY,
      trangThai: TrangThaiPhieuBaoPhi.NHAP,
      tongTien: 1850000,
      soConThieu: 1850000,
      soTienDu: 0,
      thieuChiSo: true,
    };
    mockListPhieuByHopDong.mockResolvedValue({
      kyThangHienTai: '2026-12',
      coTheLapPhieuKyHienTai: false,
      canChotChiSo: true,
      danhSach: [existingDraft],
    } satisfies HopDongPhieuListResponse);

    await render(<PhongDetailScreen />);

    await waitFor(() => {
      expect(screen.getByText('Hóa đơn & Chỉ số')).toBeTruthy();
    });
    await fireEvent.press(screen.getByText('Hóa đơn & Chỉ số'));

    await waitFor(() => {
      expect(screen.getByText('Mở phiếu Tháng 12/2026 (Nháp (thiếu chỉ số))')).toBeTruthy();
      expect(screen.getByText('Chốt chỉ số thiếu (Tháng 11/2026)')).toBeTruthy();
      expect(screen.getByText('Danh sách phiếu báo phí (1)')).toBeTruthy();
      expect(screen.getByText('Tổng 1.850.000 đ · Còn thiếu 1.850.000 đ')).toBeTruthy();
    });

    await fireEvent.press(screen.getByText('Mở phiếu Tháng 12/2026 (Nháp (thiếu chỉ số))'));
    expect(mockPush).toHaveBeenCalledWith('/thu-phi/phieu/602');
  });

  test('SCR-53 Trang chủ Khách thuê hiển thị Chủ trọ cần hoàn cọc thay vì 0 đ · Đã đủ', async () => {
    mockRole = VaiTro.KHACH_THUE;
    mockListHopDongKhachThue.mockResolvedValue({ danhSach: [TENANT_CONTRACT] });
    mockListPhieuKhachThue.mockResolvedValue({ danhSach: [LIQUIDATION_REFUND_INVOICE] });

    await render(<HomeScreen />);

    await waitFor(() => {
      expect(screen.getByText('Chủ trọ cần hoàn cọc')).toBeTruthy();
      expect(screen.getAllByText('1.500.000 đ').length).toBeGreaterThanOrEqual(2);
      expect(screen.getByText(/đã khấu trừ tiền cọc khi thanh lý/)).toBeTruthy();
      expect(screen.getByText('Chủ trọ hoàn lại cho bạn 1.500.000 đ')).toBeTruthy();
    });

    expect(screen.queryByText('0 đ · Đã đủ')).toBeNull();
    expect(screen.queryByText(/Tổng -1\.500\.000/)).toBeNull();
  });

  test('SCR-54 Danh sách phiếu Khách thuê hiển thị rõ hoàn cọc hai chiều và không hiện số âm thô', async () => {
    mockRole = VaiTro.KHACH_THUE;
    mockListHopDongKhachThue.mockResolvedValue({ danhSach: [TENANT_CONTRACT] });
    mockListPhieuKhachThue.mockResolvedValue({ danhSach: [LIQUIDATION_REFUND_INVOICE] });

    await render(<TenantInvoicesTabScreen />);

    await waitFor(() => {
      expect(screen.getByText('Chủ trọ cần hoàn lại')).toBeTruthy();
      expect(screen.getByText('Chủ trọ cần hoàn cọc')).toBeTruthy();
      expect(screen.getAllByText('1.500.000 đ').length).toBeGreaterThanOrEqual(2);
    });

    expect(screen.queryByText('-1.500.000 đ')).toBeNull();
  });
});
