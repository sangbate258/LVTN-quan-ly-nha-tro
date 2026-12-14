import {
  CachTinhDichVu,
  LoaiDichVu,
  TrangThaiDichVu,
} from '@lvtn/shared';
import { fireEvent, render, screen, waitFor } from '@testing-library/react-native';

import AddDichVuScreen from '@/app/(app)/dich-vu/them';
import { ApiError } from '@/lib/api';
import type { DichVuDto } from '@/lib/property-api';

const mockListDichVu = jest.fn();
const mockCreateDichVu = jest.fn();
const mockMoLaiDichVu = jest.fn();
const mockRefreshHouses = jest.fn();
const mockRequest = jest.fn();

jest.mock('@/lib/auth', () => ({
  useAuth: () => ({
    request: mockRequest,
  }),
}));

jest.mock('@/lib/nha-tro-context', () => ({
  useNhaTro: () => ({
    selectedHouse: {
      maNhaTro: 10,
      tenNhaTro: 'Nhà trọ An Bình',
    },
    selectedHouseId: 10,
    refreshHouses: mockRefreshHouses,
  }),
}));

jest.mock('@/lib/property-api', () => {
  const actual = jest.requireActual('@/lib/property-api');
  return {
    ...actual,
    listDichVu: (...args: unknown[]) => mockListDichVu(...args),
    createDichVu: (...args: unknown[]) => mockCreateDichVu(...args),
    moLaiDichVu: (...args: unknown[]) => mockMoLaiDichVu(...args),
  };
});

function makeExistingService(overrides: Partial<DichVuDto>): DichVuDto {
  return {
    maDichVu: 1,
    maNhaTro: 10,
    tenDichVu: 'Điện',
    loaiDichVu: LoaiDichVu.DIEN,
    cachTinh: CachTinhDichVu.THEO_CHI_SO,
    donViTinh: 'kWh',
    donGia: 3500,
    trangThai: TrangThaiDichVu.DANG_DUNG,
    soHopDongDangApDung: 0,
    coTheXoa: true,
    ...overrides,
  };
}

describe('AddDichVuScreen (SCR-18)', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    mockRefreshHouses.mockResolvedValue(undefined);
    mockCreateDichVu.mockResolvedValue({});
    mockMoLaiDichVu.mockResolvedValue({});
  });

  test('nháp Điện / Nước / Dịch vụ khác độc lập nhau, không dính giá khi chuyển tab và lưu đủ cả 3 loại', async () => {
    mockListDichVu.mockResolvedValue({ danhSach: [] });

    await render(<AddDichVuScreen />);

    await waitFor(() => {
      expect(screen.getByPlaceholderText('Ví dụ: 3.500')).toBeTruthy();
    });

    // Nhập đơn giá Điện
    await fireEvent.changeText(screen.getByPlaceholderText('Ví dụ: 3.500'), '3500');
    expect(screen.getByPlaceholderText('Ví dụ: 3.500').props.value).toBe('3.500');

    // Chuyển sang Nước: ô giá phải trống và đơn vị mặc định là m³
    await fireEvent.press(screen.getByText('Nước'));
    expect(screen.getByDisplayValue('m³')).toBeTruthy();
    expect(screen.getByPlaceholderText('Ví dụ: 15.000').props.value).toBe('');

    // Đổi phương pháp sang Theo số suất và nhập giá 100.000
    await fireEvent.press(screen.getByText('Theo số suất'));
    await fireEvent.changeText(screen.getByPlaceholderText('Ví dụ: 80.000'), '100000');
    expect(screen.getByPlaceholderText('Ví dụ: 80.000').props.value).toBe('100.000');

    // Quay lại Điện: giá 3.500 vẫn còn nguyên
    await fireEvent.press(screen.getAllByText('Điện')[0]!);
    expect(screen.getByPlaceholderText('Ví dụ: 3.500').props.value).toBe('3.500');

    // Chuyển sang Dịch vụ khác và thêm Wifi
    await fireEvent.press(screen.getByText('Dịch vụ khác'));
    await fireEvent.changeText(screen.getByPlaceholderText('Ví dụ: Wifi, Rác, Giữ xe'), 'Wifi');
    await fireEvent.changeText(screen.getByPlaceholderText('Ví dụ: 100.000'), '100000');
    await fireEvent.press(screen.getByText('+ Thêm dịch vụ khác'));

    expect(screen.getByText('Dịch vụ sẽ lưu (3)')).toBeTruthy();

    await fireEvent.press(screen.getByText('Lưu 3 dịch vụ'));

    await waitFor(() => {
      expect(mockCreateDichVu).toHaveBeenCalledTimes(3);
    });

    expect(mockCreateDichVu).toHaveBeenNthCalledWith(1, mockRequest, 10, {
      tenDichVu: 'Điện',
      loaiDichVu: LoaiDichVu.DIEN,
      cachTinh: CachTinhDichVu.THEO_CHI_SO,
      donViTinh: 'kWh',
      donGia: 3500,
    });
    expect(mockCreateDichVu).toHaveBeenNthCalledWith(2, mockRequest, 10, {
      tenDichVu: 'Nước',
      loaiDichVu: LoaiDichVu.NUOC,
      cachTinh: CachTinhDichVu.THEO_SO_SUAT,
      donViTinh: 'người',
      donGia: 100000,
    });
    expect(mockCreateDichVu).toHaveBeenNthCalledWith(3, mockRequest, 10, {
      tenDichVu: 'Wifi',
      loaiDichVu: LoaiDichVu.KHAC,
      cachTinh: CachTinhDichVu.CO_DINH_THANG,
      donViTinh: 'phòng',
      donGia: 100000,
    });
  });

  test('khóa chip Điện/Nước (đã có), tự mở Dịch vụ khác và giữ nguyên thông điệp lỗi từ ApiError', async () => {
    mockListDichVu.mockResolvedValue({
      danhSach: [
        makeExistingService({ maDichVu: 1, loaiDichVu: LoaiDichVu.DIEN, tenDichVu: 'Điện' }),
        makeExistingService({
          maDichVu: 2,
          loaiDichVu: LoaiDichVu.NUOC,
          tenDichVu: 'Nước',
          donViTinh: 'm³',
          donGia: 15000,
        }),
      ],
    });
    mockCreateDichVu.mockRejectedValue(
      new ApiError(409, 'TRUNG_TEN_DICH_VU', 'Dịch vụ "Rác" đã tồn tại trong nhà trọ này.'),
    );

    await render(<AddDichVuScreen />);

    await waitFor(() => {
      expect(screen.getByText('Điện (đã có)')).toBeTruthy();
      expect(screen.getByText('Nước (đã có)')).toBeTruthy();
    });

    // Tự động chuyển sang Dịch vụ khác
    expect(screen.getByPlaceholderText('Ví dụ: Wifi, Rác, Giữ xe')).toBeTruthy();

    // Bấm vào chip đã khóa không chuyển khỏi Dịch vụ khác
    await fireEvent.press(screen.getByText('Điện (đã có)'));
    await fireEvent.press(screen.getByText('Nước (đã có)'));
    expect(screen.getByPlaceholderText('Ví dụ: Wifi, Rác, Giữ xe')).toBeTruthy();

    await fireEvent.changeText(screen.getByPlaceholderText('Ví dụ: Wifi, Rác, Giữ xe'), 'Rác');
    await fireEvent.changeText(screen.getByPlaceholderText('Ví dụ: 100.000'), '30000');
    await fireEvent.press(screen.getByText('+ Thêm dịch vụ khác'));

    await waitFor(() => {
      expect(screen.getByText('Dịch vụ sẽ lưu (1)')).toBeTruthy();
    });

    await fireEvent.press(screen.getByText('Lưu dịch vụ'));

    await waitFor(() => {
      expect(mockCreateDichVu).toHaveBeenCalledTimes(1);
    });
    expect(screen.getByText('Dịch vụ "Rác" đã tồn tại trong nhà trọ này.')).toBeTruthy();
  });

  test('chọn tất cả phòng đang thuê khi tạo dịch vụ & chặn tên trùng dịch vụ đã ngừng', async () => {
    mockListDichVu.mockResolvedValue({
      danhSach: [
        makeExistingService({
          maDichVu: 5,
          loaiDichVu: LoaiDichVu.KHAC,
          tenDichVu: 'Wifi',
          cachTinh: CachTinhDichVu.CO_DINH_THANG,
          donViTinh: 'phòng',
          donGia: 100000,
          trangThai: TrangThaiDichVu.NGUNG,
        }),
      ],
      phongDangThue: [
        {
          maPhong: 101,
          maHopDong: 201,
          tenPhong: 'A9',
          khuDay: 'Dãy 1',
          nguoiDungTen: 'Lâm Bảo Châu',
          soThanhVien: 2,
          dangLapThanhLy: false,
          coChiSoDienBanDau: false,
          coChiSoNuocBanDau: true,
        },
        {
          maPhong: 102,
          maHopDong: 202,
          tenPhong: 'A10',
          khuDay: 'Dãy 1',
          nguoiDungTen: 'Trần Văn C',
          soThanhVien: 1,
          dangLapThanhLy: false,
          coChiSoDienBanDau: true,
          coChiSoNuocBanDau: true,
        },
      ],
    });

    await render(<AddDichVuScreen />);

    await waitFor(() => {
      expect(screen.getByText('Chọn tất cả')).toBeTruthy();
    });

    // Chọn tất cả phòng -> hiện nhắc A9 thiếu chỉ số điện ban đầu
    await fireEvent.press(screen.getByText('Chọn tất cả'));
    expect(
      screen.getByText(/Phòng A9 chưa có chỉ số điện ban đầu/),
    ).toBeTruthy();

    // Thử thêm tên trùng dịch vụ đang NGUNG -> báo lỗi rõ hướng dẫn Dùng lại hoặc Xóa
    await fireEvent.press(screen.getByText('Dịch vụ khác'));
    await fireEvent.changeText(screen.getByPlaceholderText('Ví dụ: Wifi, Rác, Giữ xe'), 'Wifi');
    await fireEvent.changeText(screen.getByPlaceholderText('Ví dụ: 100.000'), '100000');
    await fireEvent.press(screen.getByText('+ Thêm dịch vụ khác'));
    expect(
      screen.getByText(/Dịch vụ "Wifi" đang ở mục Ngừng sử dụng/),
    ).toBeTruthy();

    // Sửa sang tên mới "Rác" và lưu kèm 2 hợp đồng đã chọn
    await fireEvent.changeText(screen.getByPlaceholderText('Ví dụ: Wifi, Rác, Giữ xe'), 'Rác');
    await fireEvent.press(screen.getByText('+ Thêm dịch vụ khác'));
    await fireEvent.press(screen.getByText('Lưu dịch vụ'));

    await waitFor(() => {
      expect(mockCreateDichVu).toHaveBeenCalledWith(mockRequest, 10, {
        tenDichVu: 'Rác',
        loaiDichVu: LoaiDichVu.KHAC,
        cachTinh: CachTinhDichVu.CO_DINH_THANG,
        donViTinh: 'phòng',
        donGia: 100000,
        apDungMaHopDong: [201, 202],
      });
    });
  });

  test('chặn nhập trùng khi Điện/Nước đang Ngừng sử dụng và cho phép bật lại ngay tại màn hình', async () => {
    const stoppedDien = makeExistingService({
      maDichVu: 11,
      loaiDichVu: LoaiDichVu.DIEN,
      tenDichVu: 'Điện',
      donGia: 3500,
      trangThai: TrangThaiDichVu.NGUNG,
    });
    const stoppedNuoc = makeExistingService({
      maDichVu: 12,
      loaiDichVu: LoaiDichVu.NUOC,
      tenDichVu: 'Nước',
      cachTinh: CachTinhDichVu.THEO_CHI_SO,
      donViTinh: 'm³',
      donGia: 15000,
      trangThai: TrangThaiDichVu.NGUNG,
    });

    mockListDichVu
      .mockResolvedValueOnce({ danhSach: [stoppedDien, stoppedNuoc] })
      .mockResolvedValueOnce({
        danhSach: [{ ...stoppedDien, trangThai: TrangThaiDichVu.DANG_DUNG }, stoppedNuoc],
      });

    await render(<AddDichVuScreen />);

    await waitFor(() => {
      expect(screen.getByText('Dùng lại "Điện" ngay')).toBeTruthy();
    });

    expect(screen.queryByPlaceholderText('Ví dụ: 3.500')).toBeNull();
    expect(screen.queryByText('Lưu dịch vụ')).toBeNull();
    expect(screen.getByText(/Dịch vụ "Điện".*đang ở mục Ngừng sử dụng/)).toBeTruthy();
    expect(screen.getByText('Mở danh sách Dịch vụ')).toBeTruthy();

    await fireEvent.press(screen.getByText('Dùng lại "Điện" ngay'));

    await waitFor(() => {
      expect(mockMoLaiDichVu).toHaveBeenCalledWith(mockRequest, 11);
      expect(screen.getByText('Đã bật lại dịch vụ "Điện".')).toBeTruthy();
      expect(screen.getByText('Dùng lại "Nước" ngay')).toBeTruthy();
    });
  });

  test('chọn dịch vụ trong danh sách sẽ lưu để bật đúng tab và điền lại dữ liệu lên ô nhập để sửa', async () => {
    mockListDichVu.mockResolvedValue({ danhSach: [] });

    await render(<AddDichVuScreen />);

    await waitFor(() => {
      expect(screen.getByPlaceholderText('Ví dụ: 3.500')).toBeTruthy();
    });

    // Nhập Điện (100), Nước (200), Wifi (1000) rồi gõ Rác (500) ở ô Dịch vụ khác
    await fireEvent.changeText(screen.getByPlaceholderText('Ví dụ: 3.500'), '100');

    await fireEvent.press(screen.getByText('Nước'));
    await fireEvent.changeText(screen.getByPlaceholderText('Ví dụ: 15.000'), '200');

    await fireEvent.press(screen.getByText('Dịch vụ khác'));
    await fireEvent.changeText(screen.getByPlaceholderText('Ví dụ: Wifi, Rác, Giữ xe'), 'Wifi');
    await fireEvent.changeText(screen.getByPlaceholderText('Ví dụ: 100.000'), '1000');
    await fireEvent.press(screen.getByText('+ Thêm dịch vụ khác'));

    await fireEvent.changeText(screen.getByPlaceholderText('Ví dụ: Wifi, Rác, Giữ xe'), 'Rác');
    await fireEvent.changeText(screen.getByPlaceholderText('Ví dụ: 100.000'), '500');

    expect(screen.getByText('Dịch vụ sẽ lưu (4)')).toBeTruthy();

    // Chạm Điện -> chuyển tab Điện, hiện 100 và sửa thành 150
    await fireEvent.press(screen.getByLabelText('Chọn sửa Điện'));
    expect(screen.getByPlaceholderText('Ví dụ: 3.500').props.value).toBe('100');
    await fireEvent.changeText(screen.getByPlaceholderText('Ví dụ: 3.500'), '150');

    // Chạm Nước -> chuyển tab Nước, hiện 200
    await fireEvent.press(screen.getByLabelText('Chọn sửa Nước'));
    expect(screen.getByPlaceholderText('Ví dụ: 15.000').props.value).toBe('200');

    // Chạm Wifi -> chuyển tab Dịch vụ khác, đưa Wifi (1.000) lên sửa mà vẫn giữ Rác trong danh sách (4)
    await fireEvent.press(screen.getByLabelText('Chọn sửa Wifi'));
    expect(screen.getByPlaceholderText('Ví dụ: Wifi, Rác, Giữ xe').props.value).toBe('Wifi');
    expect(screen.getByPlaceholderText('Ví dụ: 100.000').props.value).toBe('1.000');
    expect(screen.getByText('Dịch vụ sẽ lưu (4)')).toBeTruthy();

    // Sửa giá Wifi thành 1200 rồi gõ dở tên mà chưa nhập giá -> bấm chọn sửa Rác phải báo lỗi, không mất nội dung đang nhập dở
    await fireEvent.changeText(screen.getByPlaceholderText('Ví dụ: 100.000'), '');
    await fireEvent.press(screen.getByLabelText('Chọn sửa Rác'));
    expect(
      screen.getByText('Vui lòng nhập đơn giá cho dịch vụ "Wifi" hoặc xóa tên nếu không tạo.'),
    ).toBeTruthy();
    expect(screen.getByPlaceholderText('Ví dụ: Wifi, Rác, Giữ xe').props.value).toBe('Wifi');

    // Nhập lại giá 1200 cho Wifi và lưu cả 4 dịch vụ
    await fireEvent.changeText(screen.getByPlaceholderText('Ví dụ: 100.000'), '1200');
    await fireEvent.press(screen.getByText('Lưu 4 dịch vụ'));

    await waitFor(() => {
      expect(mockCreateDichVu).toHaveBeenCalledTimes(4);
    });

    expect(mockCreateDichVu).toHaveBeenNthCalledWith(1, mockRequest, 10, {
      tenDichVu: 'Điện',
      loaiDichVu: LoaiDichVu.DIEN,
      cachTinh: CachTinhDichVu.THEO_CHI_SO,
      donViTinh: 'kWh',
      donGia: 150,
    });
    expect(mockCreateDichVu).toHaveBeenNthCalledWith(2, mockRequest, 10, {
      tenDichVu: 'Nước',
      loaiDichVu: LoaiDichVu.NUOC,
      cachTinh: CachTinhDichVu.THEO_CHI_SO,
      donViTinh: 'm³',
      donGia: 200,
    });
    expect(mockCreateDichVu).toHaveBeenNthCalledWith(3, mockRequest, 10, {
      tenDichVu: 'Rác',
      loaiDichVu: LoaiDichVu.KHAC,
      cachTinh: CachTinhDichVu.CO_DINH_THANG,
      donViTinh: 'phòng',
      donGia: 500,
    });
    expect(mockCreateDichVu).toHaveBeenNthCalledWith(4, mockRequest, 10, {
      tenDichVu: 'Wifi',
      loaiDichVu: LoaiDichVu.KHAC,
      cachTinh: CachTinhDichVu.CO_DINH_THANG,
      donViTinh: 'phòng',
      donGia: 1200,
    });
  });

  test('chặn nhập trùng tên dịch vụ kể cả đổi thứ tự ghép hoặc chữ hoa/thường', async () => {
    mockListDichVu.mockResolvedValue({
      danhSach: [
        makeExistingService({
          maDichVu: 21,
          loaiDichVu: LoaiDichVu.KHAC,
          tenDichVu: 'Wifi + Rác',
          cachTinh: CachTinhDichVu.CO_DINH_THANG,
          donViTinh: 'phòng',
          donGia: 100000,
        }),
      ],
    });

    await render(<AddDichVuScreen />);

    await waitFor(() => {
      expect(screen.getByText('Dịch vụ khác')).toBeTruthy();
    });
    await fireEvent.press(screen.getByText('Dịch vụ khác'));

    await waitFor(() => {
      expect(screen.getByPlaceholderText('Ví dụ: Wifi, Rác, Giữ xe')).toBeTruthy();
    });

    await fireEvent.changeText(screen.getByPlaceholderText('Ví dụ: Wifi, Rác, Giữ xe'), 'rác , WIFI');
    await fireEvent.changeText(screen.getByPlaceholderText('Ví dụ: 100.000'), '100000');
    await fireEvent.press(screen.getByText('Lưu dịch vụ'));

    expect(
      screen.getByText('Dịch vụ "rác , WIFI" bị trùng với "Wifi + Rác" đã tồn tại trong nhà trọ.'),
    ).toBeTruthy();
    expect(mockCreateDichVu).not.toHaveBeenCalled();
  });
});
