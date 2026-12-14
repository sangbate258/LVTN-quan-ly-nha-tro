import {
  CachTinhDichVu,
  LoaiDichVu,
  TrangThaiDichVu,
} from '@lvtn/shared';
import { fireEvent, render, screen, waitFor } from '@testing-library/react-native';

import DichVuListScreen from '@/app/(app)/dich-vu/index';
import { ApiError } from '@/lib/api';
import type { ActiveRoomOptionDto, DichVuDto } from '@/lib/property-api';

const mockListDichVu = jest.fn();
const mockUpdateDichVu = jest.fn();
const mockDeleteDichVu = jest.fn();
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
      tenNhaTro: 'Sang',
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
    updateDichVu: (...args: unknown[]) => mockUpdateDichVu(...args),
    deleteDichVu: (...args: unknown[]) => mockDeleteDichVu(...args),
  };
});

const ROOM_OPTIONS: ActiveRoomOptionDto[] = [
  {
    maPhong: 101,
    maHopDong: 201,
    tenPhong: 'A9',
    khuDay: 'Dãy 1',
    nguoiDungTen: 'Lâm Bảo Châu',
    soThanhVien: 2,
    dangLapThanhLy: false,
    coChiSoDienBanDau: true,
    coChiSoNuocBanDau: false,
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
];

const WATER_ACTIVE: DichVuDto = {
  maDichVu: 2,
  maNhaTro: 10,
  tenDichVu: 'Nước theo số suất',
  loaiDichVu: LoaiDichVu.NUOC,
  cachTinh: CachTinhDichVu.THEO_SO_SUAT,
  donViTinh: 'người/tháng',
  donGia: 100000,
  trangThai: TrangThaiDichVu.DANG_DUNG,
  coTheXoa: true,
  soHopDongDangApDung: 1,
  danhSachPhongDangApDung: [
    { maPhong: 101, maHopDong: 201, tenPhong: 'A9', khuDay: 'Dãy 1' },
  ],
  soPhieuNhapLienQuan: 0,
};

const WIFI_ACTIVE: DichVuDto = {
  maDichVu: 3,
  maNhaTro: 10,
  tenDichVu: 'Wifi',
  loaiDichVu: LoaiDichVu.KHAC,
  cachTinh: CachTinhDichVu.CO_DINH_THANG,
  donViTinh: 'phòng/tháng',
  donGia: 100000,
  trangThai: TrangThaiDichVu.DANG_DUNG,
  coTheXoa: true,
  soHopDongDangApDung: 2,
  danhSachPhongDangApDung: [
    { maPhong: 101, maHopDong: 201, tenPhong: 'A9', khuDay: 'Dãy 1' },
    { maPhong: 102, maHopDong: 202, tenPhong: 'A10', khuDay: 'Dãy 1' },
  ],
  soPhieuNhapLienQuan: 0,
};

describe('DichVuListScreen (SCR-17 & SCR-19)', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    mockRefreshHouses.mockResolvedValue(undefined);
    mockListDichVu.mockResolvedValue({
      danhSach: [WATER_ACTIVE, WIFI_ACTIVE],
      phongDangThue: ROOM_OPTIONS,
    });
  });

  test('chỉ hiển thị 2 nút Sửa và Xóa cho mỗi dịch vụ, hỗ trợ sửa tên/cách tính/chọn phòng và xóa tự gỡ phòng', async () => {
    mockUpdateDichVu.mockResolvedValue({
      ...WATER_ACTIVE,
      tenDichVu: 'Nước',
      cachTinh: CachTinhDichVu.THEO_CHI_SO,
      donViTinh: 'm³',
      donGia: 18000,
      phongThieuChiSoBanDau: ['Phòng A9'],
    });
    mockDeleteDichVu.mockResolvedValue({ ok: true, maDichVu: 3, soHopDongDaGo: 2 });

    await render(<DichVuListScreen />);

    await waitFor(() => {
      expect(screen.getByText('Nước theo số suất')).toBeTruthy();
      expect(screen.getByText('Áp dụng: 1 phòng (Phòng A9)')).toBeTruthy();
      expect(screen.getByText('Wifi')).toBeTruthy();
    });

    expect(screen.getAllByText('Sửa')).toHaveLength(2);
    expect(screen.getAllByText('Xóa')).toHaveLength(2);
    expect(screen.queryByText('Tạm ngừng')).toBeNull();
    expect(screen.queryByText('Dùng lại')).toBeNull();

    // Mở Sửa dịch vụ -> đổi tên "Nước", đổi sang Theo chỉ số công tơ, chọn tất cả phòng
    await fireEvent.press(screen.getAllByText('Sửa')[0]!);
    expect(screen.getByText('Chỉnh sửa dịch vụ')).toBeTruthy();

    await fireEvent.changeText(screen.getByDisplayValue('Nước theo số suất'), 'Nước');
    await fireEvent.press(screen.getByText('Theo chỉ số công tơ'));
    expect(screen.getByDisplayValue('m³')).toBeTruthy();
    await fireEvent.changeText(screen.getByDisplayValue('100.000'), '18000');
    await fireEvent.press(screen.getByText('Chọn tất cả'));

    // Đổi đơn giá/cách tính mà chưa nhập lý do -> chặn
    await fireEvent.press(screen.getByText('Lưu thay đổi'));
    expect(
      screen.getByText('Vui lòng nhập lý do khi thay đổi đơn giá hoặc cách tính dịch vụ.'),
    ).toBeTruthy();
    expect(mockUpdateDichVu).not.toHaveBeenCalled();

    await fireEvent.changeText(
      screen.getByLabelText('Lý do điều chỉnh giá *'),
      'Cập nhật biểu giá nước mới',
    );
    await fireEvent.press(screen.getByText('Lưu thay đổi'));

    await waitFor(() => {
      expect(mockUpdateDichVu).toHaveBeenCalledWith(mockRequest, 2, {
        tenDichVu: 'Nước',
        cachTinh: CachTinhDichVu.THEO_CHI_SO,
        donViTinh: 'm³',
        donGia: 18000,
        apDungMaHopDong: [201, 202],
        lyDo: 'Cập nhật biểu giá nước mới',
      });
    });

    // Bấm Xóa trên thẻ Wifi (đang gắn 2 phòng A9, A10) -> hộp thoại liệt kê rõ A9, A10 và gợi ý Sửa
    const deleteButtons = screen.getAllByText('Xóa');
    await fireEvent.press(deleteButtons[1]!);
    expect(
      screen.getByText(/đang áp dụng cho 2 phòng đang thuê \(Phòng A9, Phòng A10\)/),
    ).toBeTruthy();
    expect(screen.getByText(/hãy chọn Sửa để bỏ tích từng phòng/)).toBeTruthy();
    expect(screen.queryByText(/Tạm ngừng/)).toBeNull();

    await fireEvent.press(screen.getByText('Xóa dịch vụ'));
    await waitFor(() => {
      expect(mockDeleteDichVu).toHaveBeenCalledWith(mockRequest, 3);
    });
  });

  test('hiển thị cảnh báo + nút thử lại khi tải lại danh sách dịch vụ thất bại sau thao tác', async () => {
    mockListDichVu
      .mockResolvedValueOnce({
        danhSach: [WATER_ACTIVE, WIFI_ACTIVE],
        phongDangThue: ROOM_OPTIONS,
      })
      .mockRejectedValueOnce(new ApiError(500, 'SERVER_ERROR', 'Lỗi tải lại dịch vụ'))
      .mockResolvedValueOnce({
        danhSach: [WIFI_ACTIVE],
        phongDangThue: ROOM_OPTIONS,
      });
    mockDeleteDichVu.mockResolvedValueOnce({ ok: true, maDichVu: 2, soHopDongDaGo: 1 });

    await render(<DichVuListScreen />);

    await waitFor(() => {
      expect(screen.getByText('Nước theo số suất')).toBeTruthy();
    });

    await fireEvent.press(screen.getAllByText('Xóa')[0]!);
    await fireEvent.press(screen.getByText('Xóa dịch vụ'));

    await waitFor(() => {
      expect(
        screen.getByText(
          'Đã xóa dịch vụ "Nước theo số suất" và gỡ khỏi 1 hợp đồng đang thuê. (Không thể tải lại danh sách mới nhất.)',
        ),
      ).toBeTruthy();
      expect(screen.getByText('Lỗi tải lại dịch vụ')).toBeTruthy();
      expect(screen.getByText('Thử lại tải dịch vụ')).toBeTruthy();
    });
    expect(screen.getByText('Nước theo số suất')).toBeTruthy();

    await fireEvent.press(screen.getByText('Thử lại tải dịch vụ'));
    await waitFor(() => {
      expect(mockListDichVu).toHaveBeenCalledTimes(3);
      expect(screen.queryByText('Thử lại tải dịch vụ')).toBeNull();
    });
  });
});
