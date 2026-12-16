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
const mockRenameTang = jest.fn();
const mockDeleteZone = jest.fn();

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
    renameTang: (...args: unknown[]) => mockRenameTang(...args),
    deleteZone: (...args: unknown[]) => mockDeleteZone(...args),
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
    mockRenameTang.mockResolvedValue({
      ok: true,
      tenDay: 'Dãy B',
      tenTangCu: 'Tầng trệt',
      tenTangMoi: 'Trệt mới',
      soPhongCapNhat: 1,
    });
    mockDeleteZone.mockResolvedValue({
      ok: true,
      deletedCount: 1,
      deletedIds: [13],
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
      expect(screen.getByText('Quản lý "Dãy A"')).toBeTruthy();
    });

    await fireEvent.press(screen.getByText('Quản lý "Dãy A"'));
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

  test('quản lý tầng: đổi tên tầng và xóa tầng trống (chặn xóa tầng đang thuê)', async () => {
    await render(<RoomsScreen />);

    await waitFor(() => {
      expect(screen.getByLabelText('Quản lý Dãy A · Tầng 1')).toBeTruthy();
    });

    // Dãy A · Tầng 1 có phòng A101 đang thuê -> nút Xóa tầng bị khóa và hiển thị cảnh báo
    await fireEvent.press(screen.getByLabelText('Quản lý Dãy A · Tầng 1'));
    expect(screen.getByText('Chọn tầng trong Dãy A')).toBeTruthy();
    expect(
      screen.getByText('Không thể xóa "Tầng 1" vì còn 1 phòng đang thuê hoặc giữ chỗ.'),
    ).toBeTruthy();

    // Chọn Dãy B trong modal (toàn bộ phòng trống) -> đổi tên Tầng trệt rồi xóa Tầng 1
    const dayBMatches = screen.getAllByText('Dãy B');
    await fireEvent.press(dayBMatches[dayBMatches.length - 1]!);
    await fireEvent.changeText(screen.getByLabelText('Tên tầng mới *'), 'Trệt mới');
    await fireEvent.press(screen.getByText('Lưu tên tầng'));

    await waitFor(() => {
      expect(mockRenameTang).toHaveBeenCalledWith(mockRequest, 20, {
        tenDay: 'Dãy B',
        tenTangCu: 'Tầng trệt',
        tenTangMoi: 'Trệt mới',
      });
    });

    await fireEvent.press(screen.getByLabelText('Quản lý Dãy B · Tầng 1'));
    await fireEvent.press(screen.getByText('Xóa tầng "Tầng 1" (1 phòng)'));
    await fireEvent.press(screen.getByText('Xóa vĩnh viễn 1 phòng'));

    await waitFor(() => {
      expect(mockDeleteZone).toHaveBeenCalledWith(mockRequest, 20, {
        tenDay: 'Dãy B',
        tenTang: 'Tầng 1',
      });
    });
    expect(screen.getByText('Đã xóa Dãy B · Tầng 1 (1 phòng).')).toBeTruthy();
  });

  test('P0-1: mở Quản lý dãy khi đang lọc trạng thái vẫn tải đủ phòng chưa lọc để chặn xóa dãy còn phòng thuê', async () => {
    mockListPhong.mockImplementation(
      async (_request: unknown, _houseId: number, params?: { trangThai?: TrangThaiPhong }) => {
        if (params?.trangThai === TrangThaiPhong.TRONG) {
          return {
            ...MULTI_FLOOR_ROOMS,
            danhSach: MULTI_FLOOR_ROOMS.danhSach.filter(
              (room) => room.trangThai === TrangThaiPhong.TRONG,
            ),
          };
        }
        return MULTI_FLOOR_ROOMS;
      },
    );

    await render(<RoomsScreen />);

    await waitFor(() => {
      expect(screen.getByText('Trống (3)')).toBeTruthy();
    });

    await fireEvent.press(screen.getByText('Trống (3)'));
    await fireEvent.press(screen.getByText('Dãy A'));
    await waitFor(() => {
      expect(screen.getByText('Quản lý "Dãy A"')).toBeTruthy();
    });

    mockListPhong.mockClear();
    await fireEvent.press(screen.getByText('Quản lý "Dãy A"'));

    await waitFor(() => {
      expect(mockListPhong).toHaveBeenCalledWith(mockRequest, 20, {});
      expect(screen.getByText('Đổi tên dãy')).toBeTruthy();
    });

    expect(
      screen.getByText('Không thể xóa dãy "Dãy A" vì còn 1 phòng đang thuê hoặc giữ chỗ.'),
    ).toBeTruthy();
    expect(screen.getByText('Xóa dãy "Dãy A" (2 phòng)')).toBeTruthy();
    expect(screen.queryByText('Xóa dãy "Dãy A" (1 phòng)')).toBeNull();
  });
});
