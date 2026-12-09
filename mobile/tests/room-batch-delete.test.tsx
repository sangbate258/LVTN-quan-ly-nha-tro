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
      maNhaTro: 10,
      tenNhaTro: 'Nhà trọ Bình An',
    },
    selectedHouseId: 10,
    houses: [
      {
        maNhaTro: 10,
        tenNhaTro: 'Nhà trọ Bình An',
      },
    ],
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
  };
});

const INITIAL_ROOMS: PhongListResponse = {
  danhSach: [
    {
      maPhong: 1,
      maNhaTro: 10,
      tenPhong: 'A1',
      khuDay: 'Dãy 1',
      dienTich: 20,
      soNguoiToiDa: 2,
      giaThueNiemYet: 2_500_000,
      trangThai: TrangThaiPhong.TRONG,
      ghiChu: null,
      ghiChuGiuCho: null,
      coDuLieuLichSu: false,
    },
    {
      maPhong: 2,
      maNhaTro: 10,
      tenPhong: 'A2',
      khuDay: 'Dãy 1',
      dienTich: 20,
      soNguoiToiDa: 2,
      giaThueNiemYet: 2_500_000,
      trangThai: TrangThaiPhong.TAM_NGUNG,
      ghiChu: null,
      ghiChuGiuCho: null,
      coDuLieuLichSu: true,
    },
    {
      maPhong: 3,
      maNhaTro: 10,
      tenPhong: 'A3',
      khuDay: 'Dãy 1',
      dienTich: 20,
      soNguoiToiDa: 2,
      giaThueNiemYet: 2_800_000,
      trangThai: TrangThaiPhong.DANG_THUE,
      ghiChu: null,
      ghiChuGiuCho: null,
      coDuLieuLichSu: true,
    },
  ],
  khuDayList: ['Dãy 1'],
  thongKeTrangThai: {
    TRONG: 1,
    DA_GIU_CHO: 0,
    DANG_THUE: 1,
    TAM_NGUNG: 1,
    tongSo: 3,
  },
};

describe('Long-press multi-select batch delete rooms (SCR-20)', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    mockRefreshHouses.mockResolvedValue(undefined);
    mockListPhong.mockResolvedValue(INITIAL_ROOMS);
    mockDeletePhongsBatch.mockResolvedValue({
      ok: true,
      deletedCount: 2,
      deletedIds: [1, 2],
    });
  });

  test('nhấn giữ chọn nhiều phòng Trống/Tạm ngừng, chặn phòng Đang thuê và xóa hàng loạt', async () => {
    await render(<RoomsScreen />);

    await waitFor(() => {
      expect(screen.getByText('Phòng A1')).toBeTruthy();
      expect(screen.getByText('Phòng A2')).toBeTruthy();
      expect(screen.getByText('Phòng A3')).toBeTruthy();
    });

    await fireEvent(screen.getByText('Phòng A1'), 'longPress');

    expect(screen.getByText('Đã chọn 1 phòng')).toBeTruthy();
    expect(screen.getByText('Đang thuê · không thể xóa')).toBeTruthy();

    await fireEvent.press(screen.getByText('Phòng A2'));
    expect(screen.getByText('Đã chọn 2 phòng')).toBeTruthy();

    await fireEvent.press(screen.getByText('Phòng A3'));
    expect(screen.getByText('Đã chọn 2 phòng')).toBeTruthy();
    expect(screen.getByText('Chỉ có thể chọn xóa phòng Trống hoặc Tạm ngừng.')).toBeTruthy();

    await fireEvent.press(screen.getByText('Xóa (2)'));

    await waitFor(() => {
      expect(screen.getByText('Xóa 2 phòng?')).toBeTruthy();
    });
    expect(screen.getByText(/Phòng A1, Phòng A2/)).toBeTruthy();
    expect(screen.getByText(/làm mất toàn bộ lịch sử hợp đồng, hóa đơn và doanh thu/)).toBeTruthy();

    await fireEvent.press(screen.getByText('Xóa 2 phòng'));

    await waitFor(() => {
      expect(mockDeletePhongsBatch).toHaveBeenCalledWith(mockRequest, 10, [1, 2]);
    });

    await waitFor(() => {
      expect(screen.getByText('Đã xóa 2 phòng.')).toBeTruthy();
    });
    expect(screen.queryByText('Đã chọn 2 phòng')).toBeNull();
  });
});
