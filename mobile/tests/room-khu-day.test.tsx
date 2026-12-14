import { TrangThaiPhong } from '@lvtn/shared';
import { fireEvent, render, screen, waitFor } from '@testing-library/react-native';

import AddPhongScreen from '@/app/(app)/phong/them';
import EditPhongScreen from '@/app/(app)/phong/[maPhong]/sua';
import type { PhongDetailDto, PhongDto } from '@/lib/property-api';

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

const SAMPLE_MULTI_FLOOR_ROOMS: PhongDto[] = [
  {
    maPhong: 1,
    maNhaTro: 10,
    tenPhong: 'A01',
    khuDay: 'Dãy A - Tầng trệt',
    dienTich: 18,
    soNguoiToiDa: 2,
    giaThueNiemYet: 2_200_000,
    trangThai: TrangThaiPhong.TRONG,
    ghiChu: 'Có cửa sổ',
    ghiChuGiuCho: null,
  },
  {
    maPhong: 2,
    maNhaTro: 10,
    tenPhong: 'A02',
    khuDay: 'Dãy A - Tầng 1',
    dienTich: 20,
    soNguoiToiDa: 2,
    giaThueNiemYet: 2_500_000,
    trangThai: TrangThaiPhong.DANG_THUE,
    ghiChu: 'Có gác lửng',
    ghiChuGiuCho: null,
  },
  {
    maPhong: 3,
    maNhaTro: 10,
    tenPhong: 'A03',
    khuDay: 'Dãy A - Tầng 1',
    dienTich: 20,
    soNguoiToiDa: 2,
    giaThueNiemYet: 2_500_000,
    trangThai: TrangThaiPhong.TRONG,
    ghiChu: 'Có gác lửng',
    ghiChuGiuCho: null,
  },
  {
    maPhong: 4,
    maNhaTro: 10,
    tenPhong: 'B01',
    khuDay: 'Dãy B - Tầng trệt',
    dienTich: 18,
    soNguoiToiDa: 1,
    giaThueNiemYet: 2_000_000,
    trangThai: TrangThaiPhong.TRONG,
    ghiChu: null,
    ghiChuGiuCho: null,
  },
];

const SAMPLE_ROOM_DETAIL: PhongDetailDto = {
  maPhong: 5,
  maNhaTro: 10,
  tenPhong: 'A5',
  khuDay: 'Dãy 1',
  dienTich: 20,
  soNguoiToiDa: 2,
  giaThueNiemYet: 1_500_000,
  trangThai: TrangThaiPhong.TRONG,
  ghiChu: null,
  ghiChuGiuCho: null,
  hopDongHienTai: null,
  coTheXoa: true,
  coDuLieuLichSu: false,
  thongKeDuLieuLichSu: { hopDong: 0, chiSo: 0, suCo: 0 },
};

describe('Required khuDay, sequential picker & Smart Pre-fill (SCR-21 & SCR-23)', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    mockParams = {};
    mockRefreshHouses.mockResolvedValue(undefined);
    mockCreatePhong.mockResolvedValue({ soLuongDaTao: 1, danhSachPhong: [] });
    mockUpdatePhong.mockResolvedValue({});
  });

  test('SCR-21 nhà trọ chưa có phòng: chặn bỏ trống, chọn gợi ý nhanh Tầng 1 và hiển thị suffix m²', async () => {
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
    expect(screen.getByText('Diện tích (tùy chọn)')).toBeTruthy();
    expect(screen.getByText('m²')).toBeTruthy();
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

  test('SCR-21 nhà trọ nhiều dãy nhiều tầng: chọn Dãy -> Tầng, tự điền thông minh và không ghi đè ô đã sửa', async () => {
    mockListPhong.mockResolvedValue({
      danhSach: SAMPLE_MULTI_FLOOR_ROOMS,
      khuDayList: ['Dãy A - Tầng trệt', 'Dãy A - Tầng 1', 'Dãy B - Tầng trệt'],
      thongKeTrangThai: { TRONG: 3, DA_GIU_CHO: 0, DANG_THUE: 1, TAM_NGUNG: 0, tongSo: 4 },
    });

    await render(<AddPhongScreen />);

    await waitFor(() => {
      expect(screen.getByText('Khu / dãy *')).toBeTruthy();
    });

    expect(screen.getByText('Dãy A')).toBeTruthy();
    expect(screen.getByText('Dãy B')).toBeTruthy();
    expect(screen.getByText('+ Dãy mới')).toBeTruthy();
    expect(screen.queryByText('Tầng *')).toBeNull();

    // Chọn Dãy A -> hiện hàng Tầng *
    await fireEvent.press(screen.getByText('Dãy A'));
    expect(screen.getByText('Tầng *')).toBeTruthy();
    expect(screen.getByText('Tầng trệt')).toBeTruthy();
    expect(screen.getByText('Tầng 1')).toBeTruthy();
    expect(screen.getByText('+ Tầng mới')).toBeTruthy();

    // Chọn Tầng 1 hoặc + Tầng mới -> Smart Pre-fill nối tiếp A04, 20 m², 2 người, 2.500.000 đ
    await fireEvent.press(screen.getByText('Tầng 1'));
    expect(screen.getByLabelText('Tên phòng *').props.value).toBe('A04');
    expect(screen.getByLabelText('Diện tích (tùy chọn)').props.value).toBe('20');
    expect(screen.getByLabelText('Số người ở tối đa').props.value).toBe('2');
    expect(screen.getByLabelText('Giá thuê niêm yết (đồng / tháng)').props.value).toBe('2.500.000');

    await fireEvent.press(screen.getByText('+ Tầng mới'));
    expect(screen.getByLabelText('Tên tầng mới *').props.value).toBe('Tầng 2');
    expect(screen.getByLabelText('Tên phòng *').props.value).toBe('A04');
    await fireEvent.press(screen.getByText('Tầng 1'));

    // Quick-pick ghi chú & sửa tay tên phòng -> chuyển sang Tầng trệt không được ghi đè tên phòng
    await fireEvent.press(screen.getByText('Có gác lửng'));
    await fireEvent.changeText(screen.getByLabelText('Tên phòng *'), 'VIP-1');
    await fireEvent.press(screen.getByText('Tầng trệt'));
    expect(screen.getByLabelText('Tên phòng *').props.value).toBe('VIP-1');

    // Chuyển lại Tầng 1 rồi lưu
    await fireEvent.press(screen.getByText('Tầng 1'));
    await fireEvent.press(screen.getByText('Lưu phòng'));

    await waitFor(() => {
      expect(mockCreatePhong).toHaveBeenCalledWith(mockRequest, 10, {
        tenPhong: 'VIP-1',
        khuDay: 'Dãy A - Tầng 1',
        dienTich: 20,
        soNguoiToiDa: 2,
        giaThueNiemYet: 2_500_000,
        ghiChu: 'Có gác lửng',
        soLuong: 1,
      });
    });
  });

  test('SCR-21 chọn + Dãy mới ẩn hàng tầng mặc định và hỗ trợ + Thêm tầng tùy chọn', async () => {
    mockListPhong.mockResolvedValue({
      danhSach: SAMPLE_MULTI_FLOOR_ROOMS,
      khuDayList: ['Dãy A - Tầng trệt', 'Dãy A - Tầng 1'],
      thongKeTrangThai: { TRONG: 3, DA_GIU_CHO: 0, DANG_THUE: 1, TAM_NGUNG: 0, tongSo: 4 },
    });

    await render(<AddPhongScreen />);

    await waitFor(() => {
      expect(screen.getByText('+ Dãy mới')).toBeTruthy();
    });

    await fireEvent.press(screen.getByText('+ Dãy mới'));
    expect(screen.getByLabelText('Tên dãy mới *')).toBeTruthy();
    expect(screen.queryByText('Tầng *')).toBeNull();
    expect(screen.getByText('+ Thêm tầng')).toBeTruthy();

    await fireEvent.changeText(screen.getByLabelText('Tên dãy mới *'), 'Khu Sau');
    await fireEvent.changeText(screen.getByLabelText('Tên phòng *'), 'S01');
    await fireEvent.press(screen.getByText('Lưu phòng'));

    await waitFor(() => {
      expect(mockCreatePhong).toHaveBeenCalledWith(mockRequest, 10, {
        tenPhong: 'S01',
        khuDay: 'Khu Sau',
        laDayMoi: true,
        dienTich: 20,
        soNguoiToiDa: 2,
        giaThueNiemYet: 2_500_000,
        ghiChu: null,
        soLuong: 1,
      });
    });
  });

  test('SCR-21 chặn tạo trùng dãy đã có và hỗ trợ + Thêm tầng nữa nối số phòng liên tục', async () => {
    mockListPhong.mockResolvedValue({
      danhSach: SAMPLE_MULTI_FLOOR_ROOMS,
      khuDayList: ['Dãy A - Tầng trệt', 'Dãy A - Tầng 1'],
      thongKeTrangThai: { TRONG: 3, DA_GIU_CHO: 0, DANG_THUE: 1, TAM_NGUNG: 0, tongSo: 4 },
    });

    await render(<AddPhongScreen />);

    await waitFor(() => {
      expect(screen.getByText('+ Dãy mới')).toBeTruthy();
    });

    await fireEvent.press(screen.getByText('+ Dãy mới'));
    await fireEvent.changeText(screen.getByLabelText('Tên dãy mới *'), '  dãy   a ');
    expect(screen.getByText(/Dãy "Dãy A" đã tồn tại/)).toBeTruthy();

    await fireEvent.changeText(screen.getByLabelText('Tên phòng *'), 'C01');
    await fireEvent.press(screen.getByText('Lưu phòng'));
    expect(
      screen.getByText('Dãy "Dãy A" đã tồn tại trong nhà trọ. Vui lòng chọn dãy đó ở phía trên hoặc đặt tên khác.'),
    ).toBeTruthy();
    expect(mockCreatePhong).not.toHaveBeenCalled();

    // Đổi thành Dãy C, bấm + Thêm tầng -> mở sẵn Tầng trệt & Tầng 1; Bỏ chia tầng -> quay lại không chia tầng
    await fireEvent.changeText(screen.getByLabelText('Tên dãy mới *'), 'Dãy C');
    await fireEvent.press(screen.getByText('+ Thêm tầng'));
    expect(screen.getByLabelText('Tên tầng 1 *').props.value).toBe('Tầng trệt');
    expect(screen.getByLabelText('Tên tầng 2 *').props.value).toBe('Tầng 1');

    await fireEvent.press(screen.getByText('Bỏ chia tầng'));
    expect(screen.getByText('+ Thêm tầng')).toBeTruthy();
    expect(screen.queryByLabelText('Tên tầng 1 *')).toBeNull();

    // Bấm lại + Thêm tầng -> Tầng trệt & Tầng 1, rồi + Thêm tầng nữa -> Tầng 2
    await fireEvent.press(screen.getByText('+ Thêm tầng'));
    await fireEvent.press(screen.getByText('+ Thêm tầng nữa'));

    expect(screen.getByLabelText('Tên tầng 1 *').props.value).toBe('Tầng trệt');
    expect(screen.getByLabelText('Tên tầng 2 *').props.value).toBe('Tầng 1');
    expect(screen.getByLabelText('Tên tầng 3 *').props.value).toBe('Tầng 2');

    // Chặn trùng tên phòng sẵn có (B01) trước khi lưu tên mới C01
    await fireEvent.changeText(screen.getByLabelText('Mẫu tên phòng *'), 'b01');
    await fireEvent.press(screen.getByText('Lưu phòng'));
    expect(screen.getByText('Tên phòng đã tồn tại trong nhà trọ: B01.')).toBeTruthy();
    expect(mockCreatePhong).not.toHaveBeenCalled();

    await fireEvent.changeText(screen.getByLabelText('Mẫu tên phòng *'), 'C01');
    await fireEvent.changeText(screen.getByLabelText('Số phòng mỗi tầng'), '2');
    expect(
      screen.getByText(
        'Sẽ tạo 6 phòng cho 3 tầng: Tầng trệt (C01–C02), Tầng 1 (C03–C04), Tầng 2 (C05–C06)',
      ),
    ).toBeTruthy();

    await fireEvent.press(screen.getByText('Lưu phòng'));

    await waitFor(() => {
      expect(mockCreatePhong).toHaveBeenCalledWith(mockRequest, 10, {
        tenPhong: 'C01',
        khuDay: 'Dãy C - Tầng trệt',
        danhSachKhuDay: ['Dãy C - Tầng trệt', 'Dãy C - Tầng 1', 'Dãy C - Tầng 2'],
        laDayMoi: true,
        laTangMoi: true,
        dienTich: 20,
        soNguoiToiDa: 2,
        giaThueNiemYet: 2_500_000,
        ghiChu: null,
        soLuong: 2,
      });
    });
  });

  test('SCR-23 chặn lưu khi xóa trống Khu hoặc dãy, hỗ trợ chip ngang và suffix m²', async () => {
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

    expect(screen.getByText('Diện tích (tùy chọn)')).toBeTruthy();
    expect(screen.getByText('m²')).toBeTruthy();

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
        giaThueNiemYet: 1_500_000,
        ghiChu: null,
      });
    });
  });
});
