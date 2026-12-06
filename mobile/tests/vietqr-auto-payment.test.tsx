import { LoaiKhoan, LoaiPhieu, TrangThaiDoiChieu, TrangThaiPhieuBaoPhi } from '@lvtn/shared';
import { act, render, screen, waitFor } from '@testing-library/react-native';

import VietQrPaymentScreen from '@/app/(app)/thu-phi/vietqr/[maPhieu]';
import { getDoiChieuStatusMeta, type PhieuDetailDto, type VietQrDto } from '@/lib/billing-api';

const mockBack = jest.fn();
const mockReplace = jest.fn();
const mockRequest = jest.fn();
const mockGetPhieuVietQr = jest.fn();
const mockGetPhieuDetail = jest.fn();

jest.mock('expo-router', () => ({
  useRouter: () => ({
    push: jest.fn(),
    replace: mockReplace,
    back: mockBack,
    canGoBack: jest.fn(() => true),
  }),
  useLocalSearchParams: () => ({ maPhieu: '16' }),
  useFocusEffect: (effect: () => void | (() => void)) => {
    const { useEffect } = jest.requireActual('react') as typeof import('react');
    useEffect(() => effect(), [effect]);
  },
}));

jest.mock('@/lib/auth', () => ({
  useAuth: () => ({
    request: mockRequest,
    uploadImage: jest.fn(),
  }),
}));

jest.mock('@/lib/billing-api', () => {
  const actual = jest.requireActual('@/lib/billing-api');
  return {
    ...actual,
    getPhieuVietQr: (...args: unknown[]) => mockGetPhieuVietQr(...args),
    getPhieuDetail: (...args: unknown[]) => mockGetPhieuDetail(...args),
  };
});

function buildQrDto(soConThieu: number, soDaTra: number): VietQrDto {
  return {
    maPhieu: 16,
    maThamChieu: 'PBP000016',
    noiDungChuyenKhoan: 'PBP000016',
    tongTien: 10000,
    soDaTra,
    soConThieu,
    maNganHang: '970422',
    nganHang: { bin: '970422', code: 'MB', shortName: 'MBBank', name: 'MBBank' },
    soTaiKhoan: '9108122004',
    tenChuTaiKhoan: 'DUONG BA SANG',
    qrUrl: `https://img.vietqr.io/image/970422-9108122004-compact2.png?amount=${soConThieu}&addInfo=PBP000016`,
  };
}

function buildDetailDto(soConThieu: number, soDaTra: number, soTienDu = 0): PhieuDetailDto {
  return {
    vaiTroXem: 'KHACH_THUE',
    maPhieu: 16,
    maHopDong: 12,
    maPhong: 5,
    tenPhong: 'A1',
    khuDay: 'Dãy 1',
    maNhaTro: 2,
    tenNhaTro: 'Sang',
    nguoiDungTen: 'Nguyễn Minh Tuấn',
    coTaiKhoanNhanNhacNo: true,
    loaiPhieu: LoaiPhieu.DINH_KY,
    kyThang: '2026-12',
    trangThai: TrangThaiPhieuBaoPhi.DA_PHAT_HANH,
    ngayPhatHanh: '2026-12-05',
    hanThanhToan: '2026-12-10',
    ghiChu: null,
    maThamChieu: 'PBP000016',
    tongTien: 10000,
    soDaTra,
    soConThieu,
    soTienDu,
    daQuaHan: false,
    thieuChiSo: false,
    khoanThieuChiSo: [],
    daDieuChinh: false,
    coTheSuaDaPhatHanh: false,
    ngayBatDauHopDong: '2026-12-05',
    chiTietPhieu: [
      {
        maChiTiet: 1,
        maDichVu: null,
        maSuCo: null,
        maChiSo: null,
        chiSoCu: null,
        chiSoMoi: null,
        loaiKhoan: LoaiKhoan.TIEN_PHONG,
        cachTinh: null,
        loaiDichVu: null,
        donViTinh: null,
        noiDung: 'Tiền phòng tháng 12/2026',
        soLuong: 1,
        donGia: 10000,
        soTien: 10000,
        lyDoDieuChinh: null,
        thieuChiSo: false,
        hinhAnhCongTo: [],
      },
    ],
    thanhToan: [],
    nhatKyThayDoi: [],
  };
}

describe('Reconciliation labels & SCR-56 VietQR live auto-polling', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    jest.useFakeTimers();
  });

  afterEach(() => {
    jest.useRealTimers();
  });

  test('getDoiChieuStatusMeta hiển thị "Đã thanh toán" cho trạng thái DA_KHOP', () => {
    expect(getDoiChieuStatusMeta(TrangThaiDoiChieu.DA_KHOP).label).toBe('Đã thanh toán');
  });

  test('SCR-56 tự chuyển sang "Đã thanh toán thành công!" khi webhook xác nhận đủ tiền', async () => {
    mockGetPhieuVietQr.mockResolvedValueOnce(buildQrDto(10000, 0));
    mockGetPhieuDetail.mockResolvedValueOnce(buildDetailDto(0, 10000));

    await render(<VietQrPaymentScreen />);

    await waitFor(() => {
      expect(screen.getAllByText('10.000 đ').length).toBeGreaterThanOrEqual(1);
    });

    await act(async () => {
      jest.advanceTimersByTime(4000);
      await Promise.resolve();
    });

    await waitFor(() => {
      expect(screen.getByText('Đã thanh toán thành công!')).toBeTruthy();
    });
    expect(
      screen.getByText('Phiếu PBP000016 đã được xác nhận thanh toán đủ (10.000 đ).'),
    ).toBeTruthy();
  });

  test('SCR-56 tự cập nhật mã QR và thông báo khi nhận thanh toán một phần', async () => {
    mockGetPhieuVietQr
      .mockResolvedValueOnce(buildQrDto(10000, 0))
      .mockResolvedValueOnce(buildQrDto(6000, 4000));
    mockGetPhieuDetail.mockResolvedValueOnce(buildDetailDto(6000, 4000));

    await render(<VietQrPaymentScreen />);

    await waitFor(() => {
      expect(screen.getAllByText('10.000 đ').length).toBeGreaterThanOrEqual(1);
    });

    await act(async () => {
      jest.advanceTimersByTime(4000);
      await Promise.resolve();
    });

    await waitFor(() => {
      expect(
        screen.getByText(
          'Đã nhận 4.000 đ! Mã QR và số tiền đã cập nhật theo số còn thiếu mới (6.000 đ).',
        ),
      ).toBeTruthy();
    });
    expect(screen.getAllByText('6.000 đ').length).toBeGreaterThanOrEqual(1);
    expect(mockGetPhieuVietQr).toHaveBeenCalledTimes(2);
  });
});
