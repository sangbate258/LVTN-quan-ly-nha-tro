import { fireEvent, render, screen, waitFor } from '@testing-library/react-native';

import AddNhaTroScreen from '@/app/(app)/nha-tro/them';

const mockBack = jest.fn();
const mockReplace = jest.fn();
const mockRequest = jest.fn();
const mockRefreshHouses = jest.fn();
const mockUpsertHouseCache = jest.fn();
const mockCreateNhaTro = jest.fn();

jest.mock('expo-router', () => ({
  useRouter: () => ({
    push: jest.fn(),
    replace: mockReplace,
    back: mockBack,
    canGoBack: jest.fn(() => true),
  }),
  useLocalSearchParams: () => ({}),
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
    houses: [{ maNhaTro: 1, tenNhaTro: 'Nhà trọ Hiện Có' }],
    refreshHouses: mockRefreshHouses,
    upsertHouseCache: mockUpsertHouseCache,
  }),
}));

jest.mock('@/lib/property-api', () => {
  const actual = jest.requireActual('@/lib/property-api');
  return {
    ...actual,
    createNhaTro: (...args: unknown[]) => mockCreateNhaTro(...args),
  };
});

describe('Sequential house & quick bulk rooms creation (SCR-14)', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    mockRefreshHouses.mockResolvedValue(undefined);
    mockCreateNhaTro.mockResolvedValue({
      maNhaTro: 99,
      maTaiKhoan: 1,
      tenNhaTro: 'Nhà trọ An Bình',
      diaChi: '123 Lê Lợi',
      ngayLapPhieu: 1,
      soNgayHanThanhToan: 5,
      soPhong: 12,
      soDichVu: 0,
      soKhoanThuChi: 0,
      soThongBao: 0,
      soPhongDangThue: 0,
      soPhongGiuCho: 0,
      coTheXoa: true,
    });
  });

  it('hiển thị nhãn mới, luôn mở sẵn ô Số dãy không cần bật/tắt và lưu nhà trọ trống khi bỏ trống Số dãy', async () => {
    await render(<AddNhaTroScreen />);

    expect(screen.getByLabelText('Ngày lập phiếu thanh toán')).toBeTruthy();
    expect(screen.getByLabelText('Hạn thanh toán')).toBeTruthy();
    expect(screen.queryByText('Đang bật')).toBeNull();
    expect(screen.queryByText('Đã tắt')).toBeNull();

    expect(screen.getByLabelText('Số dãy')).toBeTruthy();
    expect(screen.queryByLabelText('Số tầng mỗi dãy')).toBeNull();
    expect(screen.queryByLabelText('Số phòng mỗi tầng')).toBeNull();
    expect(screen.queryByLabelText('Diện tích (tùy chọn)')).toBeNull();
    expect(screen.queryByLabelText('Giá thuê')).toBeNull();

    await fireEvent.changeText(screen.getByLabelText('Tên nhà trọ'), 'Nhà trọ Trống');
    await fireEvent.changeText(screen.getByLabelText('Địa chỉ'), '45 Hai Bà Trưng');
    await fireEvent.press(screen.getByText('Lưu nhà trọ'));

    await waitFor(() => expect(mockCreateNhaTro).toHaveBeenCalledTimes(1));
    expect(mockCreateNhaTro).toHaveBeenCalledWith(mockRequest, {
      tenNhaTro: 'Nhà trọ Trống',
      diaChi: '45 Hai Bà Trưng',
      ngayLapPhieu: 1,
      soNgayHanThanhToan: 5,
    });
    expect(mockReplace).toHaveBeenCalledWith({
      pathname: '/dich-vu/them',
      params: { onboarding: '1' },
    });
  });

  it('mở tuần tự từng bước Số dãy -> Số tầng mỗi dãy -> Số phòng mỗi tầng -> Diện tích & Giá thuê và gửi khoiTaoPhong', async () => {
    await render(<AddNhaTroScreen />);

    await fireEvent.changeText(screen.getByLabelText('Tên nhà trọ'), 'Nhà trọ An Bình');
    await fireEvent.changeText(screen.getByLabelText('Địa chỉ'), '123 Lê Lợi');

    await fireEvent.changeText(screen.getByLabelText('Số dãy'), '2');
    expect(screen.getByLabelText('Số tầng mỗi dãy')).toBeTruthy();
    expect(screen.queryByLabelText('Số phòng mỗi tầng')).toBeNull();

    await fireEvent.changeText(screen.getByLabelText('Số tầng mỗi dãy'), '0');
    expect(screen.getByText('Chỉ có tầng trệt')).toBeTruthy();
    expect(screen.getByLabelText('Số phòng mỗi tầng')).toBeTruthy();
    expect(screen.queryByLabelText('Diện tích (tùy chọn)')).toBeNull();

    await fireEvent.changeText(screen.getByLabelText('Số tầng mỗi dãy'), '1');
    expect(screen.getByText('Gồm tầng trệt và tầng 1')).toBeTruthy();

    await fireEvent.changeText(screen.getByLabelText('Số phòng mỗi tầng'), '3');
    expect(screen.getByLabelText('Diện tích (tùy chọn)')).toBeTruthy();
    expect(screen.getByText('m²')).toBeTruthy();
    expect(screen.getByLabelText('Giá thuê')).toBeTruthy();

    await fireEvent.changeText(screen.getByLabelText('Diện tích (tùy chọn)'), '20');
    await fireEvent.changeText(screen.getByLabelText('Giá thuê'), '3000000');

    expect(screen.queryByText(/Sẽ tạo sẵn/)).toBeNull();
    expect(screen.getByText('Lưu nhà trọ & tạo 12 phòng')).toBeTruthy();

    await fireEvent.press(screen.getByText('Lưu nhà trọ & tạo 12 phòng'));

    await waitFor(() => expect(mockCreateNhaTro).toHaveBeenCalledTimes(1));
    expect(mockCreateNhaTro).toHaveBeenCalledWith(mockRequest, {
      tenNhaTro: 'Nhà trọ An Bình',
      diaChi: '123 Lê Lợi',
      ngayLapPhieu: 1,
      soNgayHanThanhToan: 5,
      khoiTaoPhong: {
        soDay: 2,
        soTangMoiDay: 1,
        soPhongMoiTang: 3,
        dienTich: 20,
        giaThueNiemYet: 3_000_000,
      },
    });
  });

  it('cảnh báo và chặn lưu khi vượt quá 200 phòng, và tự thu gọn khi xóa trắng Số dãy', async () => {
    await render(<AddNhaTroScreen />);

    await fireEvent.changeText(screen.getByLabelText('Tên nhà trọ'), 'Nhà trọ Lớn');
    await fireEvent.changeText(screen.getByLabelText('Địa chỉ'), '99 Nguyễn Trãi');
    await fireEvent.changeText(screen.getByLabelText('Số dãy'), '5');
    await fireEvent.changeText(screen.getByLabelText('Số tầng mỗi dãy'), '3');
    await fireEvent.changeText(screen.getByLabelText('Số phòng mỗi tầng'), '11');

    expect(screen.getByText(/Tổng 220 phòng vượt giới hạn 200 phòng/)).toBeTruthy();
    expect(screen.queryByLabelText('Diện tích (tùy chọn)')).toBeNull();

    await fireEvent.press(screen.getByText('Lưu nhà trọ'));
    expect(
      screen.getByText('Tổng số phòng tạo nhanh tối đa 200 phòng mỗi lần.'),
    ).toBeTruthy();
    expect(mockCreateNhaTro).not.toHaveBeenCalled();

    // Xóa trắng Số dãy sau khi nhập dở -> tự ẩn các bước sau và cho lưu nhà trọ trống
    await fireEvent.changeText(screen.getByLabelText('Số dãy'), '');
    expect(screen.queryByLabelText('Số tầng mỗi dãy')).toBeNull();
    expect(screen.queryByLabelText('Số phòng mỗi tầng')).toBeNull();

    await fireEvent.press(screen.getByText('Lưu nhà trọ'));
    await waitFor(() => expect(mockCreateNhaTro).toHaveBeenCalledTimes(1));
    expect(mockCreateNhaTro).toHaveBeenCalledWith(mockRequest, {
      tenNhaTro: 'Nhà trọ Lớn',
      diaChi: '99 Nguyễn Trãi',
      ngayLapPhieu: 1,
      soNgayHanThanhToan: 5,
    });
  });
});
