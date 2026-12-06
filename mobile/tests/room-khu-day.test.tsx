import { TrangThaiPhong } from '@lvtn/shared';
import { fireEvent, render, screen, waitFor } from '@testing-library/react-native';

import AddPhongScreen from '@/app/(app)/phong/them';
import EditPhongScreen from '@/app/(app)/phong/[maPhong]/sua';
import type { PhongDetailDto } from '@/lib/property-api';

const mockBack = jest.fn();
const mockPush = jest.fn();
const mockRequest = jest.fn();
const mockRefreshHouses = jest.fn();
const mockListPhong = jest.fn();
const mockCreatePhong = jest.fn();
const mockGetPhongDetail = jest.fn();
const mockUpdatePhong = jest.fn();

let mockParams: Record<string, string> = {};

jest.mock('expo-router', () => ({
  useRouter: () => ({
    push: mockPush,
    replace: jest.fn(),
    back: mockBack,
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
  }),
}));

jest.mock('@/lib/nha-tro-context', () => ({
  useNhaTro: () => ({
    selectedHouse: {
      maNhaTro: 10,
      tenNhaTro: 'Nhà trọ Bình An',
    },
    selectedHouseId: 10,
    refreshHouses: mockRefreshHouses,
  }),
}));

jest.mock('@/lib/property-api', () => {
  const actual = jest.requireActual('@/lib/property-api');
  return {
    ...actual,
    listPhong: (...args: unknown[]) => mockListPhong(...args),
    createPhong: (...args: unknown[]) => mockCreatePhong(...args),
    getPhongDetail: (...args: unknown[]) => mockGetPhongDetail(...args),
    updatePhong: (...args: unknown[]) => mockUpdatePhong(...args),
  };
});

const SAMPLE_ROOM_DETAIL: PhongDetailDto = {
  maPhong: 5,
  maNhaTro: 10,
  tenPhong: 'A5',
  khuDay: 'Dãy 1',
  dienTich: 20,
  soNguoiToiDa: 2,
  giaThueNiemYet: 1500000,
  trangThai: TrangThaiPhong.TRONG,
  ghiChu: null,
  ghiChuGiuCho: null,
  hopDongHienTai: null,
  coTheXoa: true,
  coDuLieuLichSu: false,
  thongKeDuLieuLichSu: { hopDong: 0, chiSo: 0, suCo: 0 },
};

describe('Required khuDay & quick-pick chips (SCR-21 & SCR-23)', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    mockParams = {};
    mockRefreshHouses.mockResolvedValue(undefined);
    mockCreatePhong.mockResolvedValue({ soLuongDaTao: 1, danhSachPhong: [] });
    mockUpdatePhong.mockResolvedValue({});
  });

  test('SCR-21 nhà trọ chưa có khu/dãy: để trống, hiện 3 gợi ý mặc định, chặn khi bỏ trống và chọn nhanh bằng chip', async () => {
    mockListPhong.mockResolvedValue({
      danhSach: [],
      khuDayList: [],
      thongKeTrangThai: { TRONG: 0, DA_GIU_CHO: 0, DANG_THUE: 0, TAM_NGUNG: 0, tongSo: 0 },
    });

    await render(<AddPhongScreen />);

    await waitFor(() => {
      expect(screen.getByText('Gợi ý nhanh:')).toBeTruthy();
    });

    expect(screen.getByText('Khu hoặc dãy *')).toBeTruthy();
    expect(screen.getByText('Dãy 1')).toBeTruthy();
    expect(screen.getByText('Tầng 1')).toBeTruthy();
    expect(screen.getByText('Khu A')).toBeTruthy();
    expect(screen.getByPlaceholderText('Ví dụ: Dãy 1, Tầng 1, Khu A').props.value).toBe('');

    await fireEvent.changeText(screen.getByPlaceholderText('Ví dụ: P101'), 'A1');
    await fireEvent.changeText(screen.getByPlaceholderText('Ví dụ: 3.000.000đ'), '5000');
    await fireEvent.press(screen.getByText('Lưu phòng'));

    expect(screen.getByText('Vui lòng nhập khu hoặc dãy.')).toBeTruthy();
    expect(mockCreatePhong).not.toHaveBeenCalled();

    await fireEvent.press(screen.getByText('Tầng 1'));
    await fireEvent.press(screen.getByText('Lưu phòng'));

    await waitFor(() => {
      expect(mockCreatePhong).toHaveBeenCalledWith(mockRequest, 10, {
        tenPhong: 'A1',
        khuDay: 'Tầng 1',
        dienTich: null,
        soNguoiToiDa: 2,
        giaThueNiemYet: 5000,
        ghiChu: null,
        soLuong: 1,
      });
    });
  });

  test('SCR-21 nhà trọ đã có khu/dãy: hiện chip chọn nhanh từ danh sách đang có', async () => {
    mockListPhong.mockResolvedValue({
      danhSach: [],
      khuDayList: ['Dãy 1', 'Dãy 2'],
      thongKeTrangThai: { TRONG: 0, DA_GIU_CHO: 0, DANG_THUE: 0, TAM_NGUNG: 0, tongSo: 0 },
    });

    await render(<AddPhongScreen />);

    await waitFor(() => {
      expect(screen.getByText('Chọn nhanh khu / dãy đã có:')).toBeTruthy();
    });

    expect(screen.getByText('Dãy 1')).toBeTruthy();
    expect(screen.getByText('Dãy 2')).toBeTruthy();
    expect(screen.queryByText('Khu A')).toBeNull();

    await fireEvent.changeText(screen.getByPlaceholderText('Ví dụ: P101'), 'B2');
    await fireEvent.press(screen.getByText('Dãy 2'));
    await fireEvent.changeText(screen.getByPlaceholderText('Ví dụ: 3.000.000đ'), '5000');
    await fireEvent.press(screen.getByText('Lưu phòng'));

    await waitFor(() => {
      expect(mockCreatePhong).toHaveBeenCalledWith(mockRequest, 10, {
        tenPhong: 'B2',
        khuDay: 'Dãy 2',
        dienTich: null,
        soNguoiToiDa: 2,
        giaThueNiemYet: 5000,
        ghiChu: null,
        soLuong: 1,
      });
    });
  });

  test('SCR-23 chặn lưu khi xóa trống Khu hoặc dãy và hỗ trợ đổi nhanh qua chip đã có', async () => {
    mockParams = { maPhong: '5' };
    mockGetPhongDetail.mockResolvedValue(SAMPLE_ROOM_DETAIL);
    mockListPhong.mockResolvedValue({
      danhSach: [],
      khuDayList: ['Dãy 1', 'Dãy 2'],
      thongKeTrangThai: { TRONG: 1, DA_GIU_CHO: 0, DANG_THUE: 0, TAM_NGUNG: 0, tongSo: 1 },
    });

    await render(<EditPhongScreen />);

    await waitFor(() => {
      expect(screen.getByText('Khu hoặc dãy *')).toBeTruthy();
      expect(screen.getByText('Chọn nhanh khu / dãy đã có:')).toBeTruthy();
    });

    await fireEvent.changeText(
      screen.getByPlaceholderText('Ví dụ: Dãy 1, Tầng 1, Khu A'),
      '   ',
    );
    await fireEvent.press(screen.getByText('Lưu thay đổi'));

    expect(screen.getByText('Vui lòng nhập khu hoặc dãy.')).toBeTruthy();
    expect(mockUpdatePhong).not.toHaveBeenCalled();

    await fireEvent.press(screen.getByText('Dãy 2'));
    await fireEvent.press(screen.getByText('Lưu thay đổi'));

    await waitFor(() => {
      expect(mockUpdatePhong).toHaveBeenCalledWith(mockRequest, 5, {
        tenPhong: 'A5',
        khuDay: 'Dãy 2',
        dienTich: 20,
        soNguoiToiDa: 2,
        giaThueNiemYet: 1500000,
        ghiChu: null,
      });
    });
  });
});
