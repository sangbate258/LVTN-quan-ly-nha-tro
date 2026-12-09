import { TrangThaiPhong } from '@lvtn/shared';
import { fireEvent, render, screen, waitFor } from '@testing-library/react-native';

import RoomsScreen from '@/app/(app)/phong/index';
import type { PhongListResponse } from '@/lib/property-api';

const mockPush = jest.fn();
const mockSetParams = jest.fn();
const mockRequest = jest.fn();
const mockRefreshHouses = jest.fn();
const mockListPhong = jest.fn();
const mockDeletePhongsBatch = jest.fn();
const mockRenameDay = jest.fn();

jest.mock('expo-router', () => ({
  useRouter: () => ({
    push: mockPush,
    replace: jest.fn(),
    back: jest.fn(),
    canGoBack: jest.fn(() => true),
    setParams: mockSetParams,
    dismissTo: jest.fn(),
  }),
  useLocalSearchParams: () => ({}),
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
  }),
}));

jest.mock('@/lib/nha-tro-context', () => ({
  useNhaTro: () => ({
    selectedHouse: {
      maNhaTro: 20,
      tenNhaTro: 'Nhà trọ Đa Tầng',
    },
    selectedHouseId: 20,
    houses: [{ maNhaTro: 20, tenNhaTro: 'Nhà trọ Đa Tầng' }],
    loading: false,
    error: '',
    refreshHouses: mockRefreshHouses,
  }),
}));

jest.mock('@/lib/property-api', () => {
  const actual = jest.requireActual('@/lib/property-api');
  return {
    ...actual,
    listPhong: (...args: unknown[]) => mockListPhong(...args),
    deletePhongsBatch: (...args: unknown[]) => mockDeletePhongsBatch(...args),
    renameDay: (...args: unknown[]) => mockRenameDay(...args),
  };
});

const MULTI_FLOOR_ROOMS: PhongListResponse = {
  danhSach: [
    {
      maPhong: 10,
      maNhaTro: 20,
      tenPhong: 'A01',
      khuDay: 'Dãy A - Tầng trệt',
      dienTich: 20,
      soNguoiToiDa: 2,
      giaThueNiemYet: 2_500_000,
      trangThai: TrangThaiPhong.TRONG,
      ghiChu: null,
      ghiChuGiuCho: null,
      coDuLieuLichSu: false,
    },
    {
      maPhong: 11,
      maNhaTro: 20,
      tenPhong: 'A101',
      khuDay: 'Dãy A - Tầng 1',
      dienTich: 20,
      soNguoiToiDa: 2,
      giaThueNiemYet: 2_500_000,
      trangThai: TrangThaiPhong.DANG_THUE,
      ghiChu: null,
      ghiChuGiuCho: null,
      coDuLieuLichSu: true,
    },
    {
      maPhong: 12,
      maNhaTro: 20,
      tenPhong: 'B01',
      khuDay: 'Dãy B - Tầng trệt',
      dienTich: 20,
      soNguoiToiDa: 2,
      giaThueNiemYet: 2_500_000,
      trangThai: TrangThaiPhong.TRONG,
      ghiChu: null,
      ghiChuGiuCho: null,
      coDuLieuLichSu: false,
    },
    {
      maPhong: 13,
      maNhaTro: 20,
      tenPhong: 'B101',
      khuDay: 'Dãy B - Tầng 1',
      dienTich: 20,
      soNguoiToiDa: 2,
      giaThueNiemYet: 2_500_000,
      trangThai: TrangThaiPhong.TRONG,
      ghiChu: null,
      ghiChuGiuCho: null,
      coDuLieuLichSu: false,
    },
  ],
  khuDayList: [
    'Dãy A - Tầng trệt',
    'Dãy A - Tầng 1',
    'Dãy B - Tầng trệt',
    'Dãy B - Tầng 1',
  ],
  thongKeTrangThai: {
    TRONG: 3,
    DA_GIU_CHO: 0,
    DANG_THUE: 1,
    TAM_NGUNG: 0,
    tongSo: 4,
  },
};

describe('Hierarchical SCR-20 Room list & filters', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    mockRefreshHouses.mockResolvedValue(undefined);
    mockListPhong.mockResolvedValue(MULTI_FLOOR_ROOMS);
    mockRenameDay.mockResolvedValue({
      ok: true,
      tenDayCu: 'Dãy A',
      tenDayMoi: 'Khu Trước',
      soPhongCapNhat: 2,
      soPhongDoiTen: 2,
    });
  });

  test('lọc tuần tự Dãy -> Tầng, ẩn chip trạng thái 0 phòng, gom nhóm và thu gọn/mở rộng tầng', async () => {
    await render(<RoomsScreen />);

    await waitFor(() => {
      expect(screen.getByText('Dãy A · Tầng trệt')).toBeTruthy();
    });

    // Chỉ hiện chip trạng thái > 0
    expect(screen.getByText('Tất cả (4)')).toBeTruthy();
    expect(screen.getByText('Trống (3)')).toBeTruthy();
    expect(screen.getByText('Đang thuê (1)')).toBeTruthy();
    expect(screen.queryByText('Đã giữ chỗ (0)')).toBeNull();
    expect(screen.queryByText('Tạm ngừng (0)')).toBeNull();

    // Chỉ hiện hàng Dãy khi chưa chọn dãy
    expect(screen.getByText('Tất cả dãy')).toBeTruthy();
    expect(screen.getByText('Dãy A')).toBeTruthy();
    expect(screen.getByText('Dãy B')).toBeTruthy();
    expect(screen.queryByText('Tất cả tầng')).toBeNull();

    // Bấm chọn Dãy A -> hiện thêm hàng Tầng và gọi listPhong với khuDay = 'Dãy A'
    await fireEvent.press(screen.getByText('Dãy A'));
    await waitFor(() => {
      expect(mockListPhong).toHaveBeenCalledWith(mockRequest, 20, {
        trangThai: undefined,
        khuDay: 'Dãy A',
        tuKhoa: '',
      });
    });
    expect(screen.getByText('Tất cả tầng')).toBeTruthy();
    expect(screen.getByText('Tầng trệt')).toBeTruthy();
    expect(screen.getByText('Tầng 1')).toBeTruthy();

    // Bấm chọn Tầng 1 -> gọi listPhong với khuDay = 'Dãy A - Tầng 1'
    await fireEvent.press(screen.getByText('Tầng 1'));
    await waitFor(() => {
      expect(mockListPhong).toHaveBeenCalledWith(mockRequest, 20, {
        trangThai: undefined,
        khuDay: 'Dãy A - Tầng 1',
        tuKhoa: '',
      });
    });

    // Thu gọn / mở rộng nhóm Dãy A · Tầng trệt
    expect(screen.getByText('Phòng A01')).toBeTruthy();
    await fireEvent.press(screen.getByText('Dãy A · Tầng trệt'));
    expect(screen.queryByText('Phòng A01')).toBeNull();
    await fireEvent.press(screen.getByText('Dãy A · Tầng trệt'));
    expect(screen.getByText('Phòng A01')).toBeTruthy();
  });

  test('nhà trọ chỉ có 1 dãy nhiều tầng: ẩn hàng Dãy thừa và hiện thẳng hàng Tầng', async () => {
    mockListPhong.mockResolvedValue({
      danhSach: MULTI_FLOOR_ROOMS.danhSach.slice(0, 2),
      khuDayList: ['Dãy A - Tầng trệt', 'Dãy A - Tầng 1'],
      thongKeTrangThai: {
        TRONG: 1,
        DA_GIU_CHO: 0,
        DANG_THUE: 1,
        TAM_NGUNG: 0,
        tongSo: 2,
      },
    });

    await render(<RoomsScreen />);

    await waitFor(() => {
      expect(screen.getByText('Tất cả tầng')).toBeTruthy();
    });

    expect(screen.queryByText('Tất cả dãy')).toBeNull();
    expect(screen.getByText('Tầng trệt')).toBeTruthy();
    expect(screen.getByText('Tầng 1')).toBeTruthy();
  });

  test('đổi tên dãy + tiền tố phòng qua popup và giữ bộ lọc theo tên dãy mới', async () => {
    await render(<RoomsScreen />);

    await waitFor(() => {
      expect(screen.getByText('Dãy A')).toBeTruthy();
    });

    await fireEvent.press(screen.getByText('Dãy A'));
    await waitFor(() => {
      expect(screen.getByText('Đổi tên "Dãy A"')).toBeTruthy();
    });

    await fireEvent.press(screen.getByText('Đổi tên "Dãy A"'));
    expect(screen.getByText('Đổi tên dãy')).toBeTruthy();

    await fireEvent.changeText(screen.getByLabelText('Tên dãy mới *'), 'Khu Trước');
    await fireEvent.changeText(screen.getByLabelText('Đổi tiền tố tên phòng (tùy chọn)'), 'K');

    expect(screen.getByText('Ví dụ: A01 → K01, A101 → K101')).toBeTruthy();

    await fireEvent.press(screen.getByText('Lưu thay đổi'));

    await waitFor(() => {
      expect(mockRenameDay).toHaveBeenCalledWith(mockRequest, 20, {
        tenDayCu: 'Dãy A',
        tenDayMoi: 'Khu Trước',
        tienToPhongMoi: 'K',
      });
    });

    await waitFor(() => {
      expect(mockListPhong).toHaveBeenCalledWith(mockRequest, 20, {
        trangThai: undefined,
        khuDay: 'Khu Trước',
        tuKhoa: '',
      });
    });
    expect(screen.getByText('Đã cập nhật "Khu Trước" và đổi tên 2 phòng.')).toBeTruthy();
  });
});
