import {
  BenChiuChiPhi,
  LoaiGhiNhanChiSo,
  LoaiKhoan,
  LoaiPhieu,
  TrangThaiHopDong,
  TrangThaiPhieuBaoPhi,
  TrangThaiPhong,
  TrangThaiSuCo,
  VaiTro,
} from '@lvtn/shared';
import { fireEvent, render, screen, waitFor } from '@testing-library/react-native';
import { Linking } from 'react-native';

import HomeScreen from '@/app/(app)/(tabs)/trang-chu';
import HopDongDetailScreen from '@/app/(app)/hop-dong/[maHopDong]/index';
import PhongDetailScreen from '@/app/(app)/phong/[maPhong]/index';
import RoomsScreen from '@/app/(app)/phong/index';
import VietQrPaymentScreen from '@/app/(app)/thu-phi/vietqr/[maPhieu]';
import { type ChiSoHistoryItemDto, type PhieuDetailDto, type VietQrDto } from '@/lib/billing-api';
import { ApiError } from '@/lib/api';
import { callPhoneNumber, formatInvoiceShareText } from '@/lib/contact-actions';
import {
  setSelectedTenantContract,
  subscribeSelectedTenantContract,
  type HopDongDetailDto,
  type HopDongSummaryDto,
} from '@/lib/contract-api';
import type { PhongDetailDto, PhongListResponse } from '@/lib/property-api';

const mockPush = jest.fn();
const mockRequest = jest.fn();
let mockParams: Record<string, string> = {};
let mockRole: VaiTro = VaiTro.CHU_TRO;

jest.mock('expo-router', () => {
  const { useEffect } = jest.requireActual('react') as typeof import('react');
  return {
    useRouter: () => ({
      push: mockPush,
      replace: jest.fn(),
      back: jest.fn(),
      canGoBack: () => true,
      setParams: jest.fn(),
      dismissTo: jest.fn(),
    }),
    useLocalSearchParams: () => mockParams,
    useFocusEffect: (effect: () => void | (() => void)) => {
      useEffect(() => effect(), [effect]);
    },
    Stack: {
      Screen: () => null,
    },
  };
});

jest.mock('@/lib/auth', () => ({
  useAuth: () => ({
    request: mockRequest,
    uploadImage: jest.fn(),
    session: {
      taiKhoan: {
        maTaiKhoan: 2,
        hoTen: 'Tài khoản E2E',
        soDienThoai: '0900000002',
      },
      vaiTro: mockRole,
      vaiTroCoTheChuyen: [],
    },
  }),
}));

jest.mock('@/lib/nha-tro-context', () => ({
  useNhaTro: () => ({
    selectedHouse: { maNhaTro: 10, tenNhaTro: 'Nhà trọ Bình An' },
    selectedHouseId: 10,
    houses: [{ maNhaTro: 10, tenNhaTro: 'Nhà trọ Bình An' }],
    loading: false,
    error: '',
    refreshHouses: jest.fn().mockResolvedValue(true),
    selectHouse: jest.fn(),
  }),
}));

const mockListPhong = jest.fn();
const mockGetPhongDetail = jest.fn();
const mockListHopDongByNhaTro = jest.fn();
const mockListHopDongKhachThue = jest.fn();
const mockGetHopDongDetail = jest.fn();
const mockCancelCheckoutNotice = jest.fn();
const mockListPhieuByHopDong = jest.fn();
const mockListPhieuKhachThue = jest.fn();
const mockListChiSoByPhong = jest.fn();
const mockListChiSoByHopDong = jest.fn();
const mockGetPhieuVietQr = jest.fn();
const mockGetPhieuDetail = jest.fn();
const mockListSuCoByNhaTro = jest.fn();

jest.mock('@/lib/property-api', () => {
  const actual = jest.requireActual('@/lib/property-api');
  return {
    ...actual,
    listPhong: (...args: unknown[]) => mockListPhong(...args),
    getPhongDetail: (...args: unknown[]) => mockGetPhongDetail(...args),
  };
});

jest.mock('@/lib/contract-api', () => {
  const actual = jest.requireActual('@/lib/contract-api');
  return {
    ...actual,
    listHopDongByNhaTro: (...args: unknown[]) => mockListHopDongByNhaTro(...args),
    listHopDongKhachThue: (...args: unknown[]) => mockListHopDongKhachThue(...args),
    getHopDongDetail: (...args: unknown[]) => mockGetHopDongDetail(...args),
    cancelCheckoutNotice: (...args: unknown[]) => mockCancelCheckoutNotice(...args),
  };
});

jest.mock('@/lib/billing-api', () => {
  const actual = jest.requireActual('@/lib/billing-api');
  return {
    ...actual,
    listPhieuByHopDong: (...args: unknown[]) => mockListPhieuByHopDong(...args),
    listPhieuKhachThue: (...args: unknown[]) => mockListPhieuKhachThue(...args),
    listChiSoByPhong: (...args: unknown[]) => mockListChiSoByPhong(...args),
    listChiSoByHopDong: (...args: unknown[]) => mockListChiSoByHopDong(...args),
    getPhieuVietQr: (...args: unknown[]) => mockGetPhieuVietQr(...args),
    getPhieuDetail: (...args: unknown[]) => mockGetPhieuDetail(...args),
  };
});

jest.mock('@/lib/operations-api', () => {
  const actual = jest.requireActual('@/lib/operations-api');
  return {
    ...actual,
    listSuCoByNhaTro: (...args: unknown[]) => mockListSuCoByNhaTro(...args),
  };
});

function sampleInvoice(): PhieuDetailDto {
  return {
    vaiTroXem: 'CHU_TRO',
    maPhieu: 16,
    maHopDong: 12,
    maPhong: 5,
    tenPhong: 'A101',
    khuDay: 'Dãy A - Tầng 1',
    maNhaTro: 10,
    tenNhaTro: 'Nhà trọ Bình An',
    nguoiDungTen: 'Nguyễn Văn An',
    coTaiKhoanNhanNhacNo: true,
    loaiPhieu: LoaiPhieu.DINH_KY,
    kyThang: '2026-12',
    trangThai: TrangThaiPhieuBaoPhi.DA_PHAT_HANH,
    ngayPhatHanh: '2026-12-05',
    hanThanhToan: '2026-12-10',
    ghiChu: null,
    maThamChieu: 'PBP000016',
    tongTien: 2_640_000,
    soDaTra: 0,
    soConThieu: 2_640_000,
    soTienDu: 0,
    daQuaHan: false,
    thieuChiSo: false,
    khoanThieuChiSo: [],
    daDieuChinh: false,
    coTheSuaDaPhatHanh: true,
    ngayBatDauHopDong: '2026-10-01',
    thongTinChuyenKhoan: {
      maNganHang: '970422',
      tenNganHang: 'MBBank',
      soTaiKhoan: '9108122004',
      tenChuTaiKhoan: 'DUONG BA SANG',
    },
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
        donGia: 2_500_000,
        soTien: 2_500_000,
        lyDoDieuChinh: null,
        thieuChiSo: false,
        hinhAnhCongTo: [],
      },
      {
        maChiTiet: 2,
        maDichVu: 1,
        maSuCo: null,
        maChiSo: 8,
        chiSoCu: 100,
        chiSoMoi: 140,
        loaiKhoan: LoaiKhoan.DICH_VU,
        cachTinh: null,
        loaiDichVu: null,
        donViTinh: 'kWh',
        noiDung: 'Tiền điện',
        soLuong: 40,
        donGia: 3_500,
        soTien: 140_000,
        lyDoDieuChinh: null,
        thieuChiSo: false,
        hinhAnhCongTo: [],
      },
    ],
    thanhToan: [],
    nhatKyThayDoi: [],
  };
}

describe('Đợt 3 — Tra cứu phòng/khách, SCR-22 3 tab, liên hệ & trải nghiệm Khách thuê', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    mockRole = VaiTro.CHU_TRO;
    mockParams = {};
    setSelectedTenantContract(2, null);
  });

  test('formatInvoiceShareText & callPhoneNumber định dạng bảng kê và gọi điện 1 chạm', async () => {
    const shareText = formatInvoiceShareText(sampleInvoice());
    expect(shareText).toContain('[Nhà trọ Bình An] Phòng A101 · Phiếu báo phí Tháng 12/2026');
    expect(shareText).toContain('100 -> 140, 40 kWh');
    expect(shareText).toContain('Còn thiếu: 2.640.000 đ');
    expect(shareText).toContain('MBBank · STK 9108122004 · DUONG BA SANG');
    expect(shareText).toContain('Nội dung CK: PBP000016');

    const refundText = formatInvoiceShareText({
      ...sampleInvoice(),
      loaiPhieu: LoaiPhieu.THANH_LY,
      tongTien: -500_000,
      soConThieu: 0,
      soTienDu: 500_000,
    });
    expect(refundText).toContain('Chủ trọ cần hoàn lại cho khách: 500.000 đ');
    expect(refundText).not.toContain('Nội dung CK:');

    const openSpy = jest.spyOn(Linking, 'openURL').mockResolvedValue(undefined);
    const dialRes = await callPhoneNumber('0912 345 678');
    expect(dialRes).toBe('dialer');
    expect(openSpy).toHaveBeenCalledWith('tel:0912345678');
    openSpy.mockRestore();
  });

  test('SCR-20 hiển thị tên khách đang thuê trên thẻ phòng và truyền từ khóa tìm khách', async () => {
    const listRes: PhongListResponse = {
      danhSach: [
        {
          maPhong: 5,
          maNhaTro: 10,
          tenPhong: 'A101',
          khuDay: 'Dãy A - Tầng 1',
          dienTich: 20,
          soNguoiToiDa: 2,
          giaThueNiemYet: 2_500_000,
          trangThai: TrangThaiPhong.DANG_THUE,
          ghiChu: null,
          ghiChuGiuCho: null,
          nguoiDungTen: 'Nguyễn Văn An',
          soThanhVienDangO: 2,
        },
      ],
      khuDayList: ['Dãy A - Tầng 1'],
      thongKeTrangThai: { TRONG: 0, DA_GIU_CHO: 0, DANG_THUE: 1, TAM_NGUNG: 0, tongSo: 1 },
    };
    mockListPhong.mockResolvedValue(listRes);

    await render(<RoomsScreen />);

    await waitFor(() => {
      expect(screen.getByText('Nguyễn Văn An · 2 người')).toBeTruthy();
    });

    const searchInput = screen.getByLabelText('Tìm kiếm theo tên phòng hoặc tên khách');
    fireEvent.changeText(searchInput, 'van an');

    await waitFor(() => {
      expect(mockListPhong).toHaveBeenCalledWith(mockRequest, 10, {
        trangThai: undefined,
        khuDay: undefined,
        tuKhoa: 'van an',
      });
    });
  });

  test('SCR-22 chuyển đủ 3 tab Tổng quan / Hóa đơn & Chỉ số / Sự cố & Lịch sử kèm nút Gọi', async () => {
    mockParams = { maPhong: '5' };
    const roomDetail: PhongDetailDto = {
      maPhong: 5,
      maNhaTro: 10,
      tenPhong: 'A101',
      khuDay: 'Dãy A - Tầng 1',
      dienTich: 20,
      soNguoiToiDa: 2,
      giaThueNiemYet: 2_500_000,
      trangThai: TrangThaiPhong.DANG_THUE,
      ghiChu: null,
      ghiChuGiuCho: null,
      coTheXoa: false,
      coDuLieuLichSu: true,
      thongKeDuLieuLichSu: { hopDong: 2, chiSo: 2, suCo: 1 },
      hopDongHienTai: {
        maHopDong: 12,
        ngayBatDau: '2026-10-01',
        ngayKetThuc: '2027-09-30',
        ngayChamDut: null,
        giaThue: 2_500_000,
        tienCoc: 2_500_000,
        trangThai: TrangThaiHopDong.DANG_HIEU_LUC,
        nguoiDungTen: 'Nguyễn Văn An',
        soDienThoaiNguoiDungTen: '0911111111',
        soThanhVien: 2,
      },
    };
    const meters: ChiSoHistoryItemDto[] = [
      {
        maChiSo: 20,
        maPhong: 5,
        maHopDong: null,
        loaiGhiNhan: LoaiGhiNhanChiSo.DINH_KY,
        kyThang: '2026-11',
        ngayGhi: '2026-11-28',
        chiSoDien: 140,
        chiSoNuoc: 26,
        chiSoDienTruoc: 100,
        chiSoNuocTruoc: 20,
        tieuThuDien: 40,
        tieuThuNuoc: 6,
        hinhAnhDien: [],
        hinhAnhNuoc: [],
        coTheSua: true,
      },
    ];
    mockGetPhongDetail.mockResolvedValue(roomDetail);
    mockListPhieuByHopDong.mockResolvedValue({
      kyThangHienTai: '2026-12',
      coTheLapPhieuKyHienTai: true,
      canChotChiSo: true,
      danhSach: [],
    });
    mockListChiSoByPhong.mockResolvedValue({ danhSach: meters });
    mockListSuCoByNhaTro.mockResolvedValue({
      danhSach: [
        {
          maSuCo: 88,
          maPhong: 5,
          maHopDong: 12,
          maTaiKhoan: 2,
          tenPhong: 'A101',
          khuDay: 'Dãy A - Tầng 1',
          tenNhaTro: 'Nhà trọ Bình An',
          nguoiBaoTen: 'Nguyễn Văn An',
          laToiTao: false,
          coTheHuy: false,
          moTa: 'Bóng đèn hành lang hỏng',
          trangThai: TrangThaiSuCo.HOAN_TAT,
          nguyenNhan: 'Cháy bóng',
          ketQua: 'Đã thay',
          chiPhi: 80_000,
          benChiuChiPhi: BenChiuChiPhi.CHU_TRO,
          ngayHoanTat: '2026-12-01T10:00:00.000Z',
          ngayTao: '2026-12-01T08:00:00.000Z',
          hinhAnh: [],
        },
      ],
    });
    mockListHopDongByNhaTro.mockResolvedValue({ danhSach: [] });

    await render(<PhongDetailScreen />);

    await waitFor(() => {
      expect(screen.getByText('0911111111')).toBeTruthy();
      expect(screen.getByText('Gọi')).toBeTruthy();
    });

    await fireEvent.press(screen.getByText('Hóa đơn & Chỉ số'));
    await waitFor(() => {
      expect(screen.getByText('Lịch sử chỉ số điện nước (1)')).toBeTruthy();
      expect(screen.getByText('Điện: 100 → 140 kWh (+40 kWh)')).toBeTruthy();
      expect(screen.getByText('Nước: 20 → 26 m³ (+6 m³)')).toBeTruthy();
    });

    await fireEvent.press(screen.getByText('Sự cố & Lịch sử'));
    await waitFor(() => {
      expect(screen.getByText('Sự cố của phòng (1)')).toBeTruthy();
      expect(screen.getByText('Bóng đèn hành lang hỏng')).toBeTruthy();
    });
  });

  test('SCR-60 Khách thuê xem Chủ trọ, Lịch sử điện nước, tự hủy báo trả trước khi xác nhận và bị ẩn nút sau khi xác nhận', async () => {
    mockRole = VaiTro.KHACH_THUE;
    mockParams = { maHopDong: '12' };

    const tenantContractPendingCheckout: HopDongDetailDto = {
      vaiTroXem: 'KHACH_THUE',
      maHopDong: 12,
      maPhong: 5,
      phong: {
        maPhong: 5,
        maNhaTro: 10,
        tenPhong: 'A101',
        khuDay: 'Dãy A - Tầng 1',
        soNguoiToiDa: 2,
        trangThai: TrangThaiPhong.DANG_THUE,
        tenNhaTro: 'Nhà trọ Bình An',
        diaChiNhaTro: '12 Nguyễn Văn Cừ',
      },
      chuTro: {
        hoTen: 'Chủ Trọ Bình An',
        soDienThoai: '0988881111',
      },
      ngayBatDau: '2026-10-01',
      ngayKetThuc: '2027-09-30',
      giaThue: 2_500_000,
      tienCoc: 2_500_000,
      ngayNhanCoc: '2026-10-01',
      dieuKhoanKhac: null,
      ghiChuBanGiaoNhan: null,
      ngayChamDut: null,
      ngayDuKienTra: '2099-01-15',
      ngayBanGiaoTra: null,
      ghiChuBanGiaoTra: null,
      trangThai: TrangThaiHopDong.DANG_HIEU_LUC,
      ngayTao: '2026-10-01T08:00:00.000Z',
      ngayCapNhat: '2026-10-01T08:00:00.000Z',
      coTheSuaChiSoDienBanDau: false,
      coTheSuaChiSoNuocBanDau: false,
      dichVu: [],
      chiSoBanDau: null,
      chiSoTraPhong: null,
      phieuThanhLy: null,
      coPhieuThanhLyNhap: false,
      thanhVien: [
        {
          maThanhVien: 1,
          maTaiKhoan: 2,
          laBanThan: true,
          hoTen: 'Khách Đứng Tên',
          soDienThoai: '0912345678',
          ngaySinh: null,
          soGiayTo: null,
          queQuan: null,
          laNguoiDungTen: true,
          ngayRoi: null,
        },
      ],
      hinhAnhChungTu: [],
      hinhAnhBanGiaoNhan: [],
      hinhAnhBanGiaoTra: [],
      nhatKyThayDoi: [],
    };
    mockGetHopDongDetail.mockResolvedValueOnce(tenantContractPendingCheckout);
    mockListChiSoByHopDong.mockResolvedValue({
      danhSach: [
        {
          maChiSo: 21,
          maPhong: 5,
          maHopDong: null,
          loaiGhiNhan: LoaiGhiNhanChiSo.DINH_KY,
          kyThang: '2026-11',
          ngayGhi: '2026-11-28',
          chiSoDien: 140,
          chiSoNuoc: 26,
          chiSoDienTruoc: 100,
          chiSoNuocTruoc: 20,
          tieuThuDien: 40,
          tieuThuNuoc: 6,
          hinhAnhDien: [],
          hinhAnhNuoc: [],
          coTheSua: false,
        },
      ],
    });
    mockCancelCheckoutNotice.mockResolvedValue({
      ...tenantContractPendingCheckout,
      ngayDuKienTra: null,
    });

    await render(<HopDongDetailScreen />);

    await waitFor(() => {
      expect(screen.getByText('Chủ Trọ Bình An · 0988881111')).toBeTruthy();
      expect(screen.getByText('Lịch sử chỉ số điện nước (1)')).toBeTruthy();
      expect(screen.getByText('Điện: 100 → 140 kWh (+40 kWh)')).toBeTruthy();
      expect(screen.getByText('Hủy yêu cầu trả phòng')).toBeTruthy();
    });

    await fireEvent.press(screen.getByText('Hủy yêu cầu trả phòng'));
    await fireEvent.press(screen.getByText('Hủy báo trả'));

    await waitFor(() => {
      expect(mockCancelCheckoutNotice).toHaveBeenCalledWith(mockRequest, 12);
    });

    // Khi Chủ trọ đã xác nhận ngày chấm dứt -> không còn nút Báo/Hủy báo trả
    mockGetHopDongDetail.mockResolvedValueOnce({
      ...tenantContractPendingCheckout,
      ngayChamDut: '2026-12-30',
    });
    await render(<HopDongDetailScreen />);

    await waitFor(() => {
      expect(screen.getByText(/Chủ trọ đã xác nhận ngày chấm dứt hợp đồng/)).toBeTruthy();
    });
    expect(screen.queryByText('Hủy yêu cầu trả phòng')).toBeNull();

    // Thành viên ở ghép không phải người đứng tên -> ẩn nút Báo/Hủy báo trả và hiện thông báo
    mockGetHopDongDetail.mockResolvedValueOnce({
      ...tenantContractPendingCheckout,
      thanhVien: [
        {
          maThanhVien: 1,
          maTaiKhoan: 2,
          laBanThan: true,
          hoTen: 'Bạn Ở Ghép',
          soDienThoai: '0912345679',
          ngaySinh: null,
          soGiayTo: null,
          queQuan: null,
          laNguoiDungTen: false,
          ngayRoi: null,
        },
      ],
    });
    await render(<HopDongDetailScreen />);

    await waitFor(() => {
      expect(
        screen.getByText(/Chỉ người đứng tên hợp đồng mới có quyền đổi hoặc hủy yêu cầu trả phòng/),
      ).toBeTruthy();
    });
    expect(screen.queryByText('Hủy yêu cầu trả phòng')).toBeNull();
  });

  test('SCR-56 hiển thị Lưu ảnh QR / Chia sẻ mã QR & SCR-53 đồng bộ tên nhà trọ theo hợp đồng đang chọn', async () => {
    mockRole = VaiTro.KHACH_THUE;
    mockParams = { maPhieu: '16' };
    const qr: VietQrDto = {
      maPhieu: 16,
      maThamChieu: 'PBP000016',
      noiDungChuyenKhoan: 'PBP000016',
      tongTien: 100_000,
      soDaTra: 0,
      soConThieu: 100_000,
      maNganHang: '970422',
      nganHang: { bin: '970422', code: 'MB', shortName: 'MBBank', name: 'MBBank' },
      soTaiKhoan: '9108122004',
      tenChuTaiKhoan: 'DUONG BA SANG',
      qrUrl: 'https://img.vietqr.io/image/970422-9108122004-compact2.png',
    };
    mockGetPhieuVietQr.mockResolvedValue(qr);
    mockGetPhieuDetail.mockResolvedValue(sampleInvoice());

    await render(<VietQrPaymentScreen />);
    await waitFor(() => {
      expect(screen.getByText('Lưu ảnh QR')).toBeTruthy();
      expect(screen.getByText('Chia sẻ mã QR')).toBeTruthy();
    });

    // Chủ trọ chưa thiết lập ngân hàng -> hiện nút nhảy sang Thiết lập tài khoản nhận tiền
    mockRole = VaiTro.CHU_TRO;
    mockGetPhieuVietQr.mockRejectedValueOnce(
      new ApiError(
        400,
        'CHUA_CO_TAI_KHOAN_NGAN_HANG',
        'Chủ trọ chưa thiết lập tài khoản ngân hàng nhận tiền.',
      ),
    );
    await render(<VietQrPaymentScreen />);
    await waitFor(() => {
      expect(screen.getByText('Thiết lập tài khoản nhận tiền')).toBeTruthy();
    });
    mockRole = VaiTro.KHACH_THUE;

    const listener = jest.fn();
    const unsub = subscribeSelectedTenantContract(listener);

    const c1: HopDongSummaryDto = {
      maHopDong: 101,
      maPhong: 1,
      tenPhong: 'A101',
      khuDay: 'Dãy A',
      tenNhaTro: 'Nhà trọ A',
      tenChuTro: 'Chủ A',
      soDienThoaiChuTro: '0901111111',
      ngayBatDau: '2026-10-01',
      ngayKetThuc: '2027-09-30',
      ngayChamDut: null,
      ngayDuKienTra: null,
      giaThue: 2_500_000,
      tienCoc: 2_500_000,
      trangThai: TrangThaiHopDong.DANG_HIEU_LUC,
      nguoiDungTen: 'Tài khoản E2E',
      soThanhVienDangO: 1,
    };
    const c2: HopDongSummaryDto = {
      ...c1,
      maHopDong: 102,
      maPhong: 2,
      tenPhong: 'B202',
      tenNhaTro: 'Nhà trọ B',
      tenChuTro: 'Chủ B',
      soDienThoaiChuTro: '0902222222',
    };
    mockListHopDongKhachThue.mockResolvedValue({ danhSach: [c1, c2] });
    mockListPhieuKhachThue.mockResolvedValue({ danhSach: [] });

    await render(<HomeScreen />);

    await waitFor(() => {
      expect(screen.getByText('Chủ A · 0901111111')).toBeTruthy();
    });

    await fireEvent.press(screen.getByText('Phòng B202 · Nhà trọ B'));
    await waitFor(() => {
      expect(screen.getByText('Chủ B · 0902222222')).toBeTruthy();
      expect(listener).toHaveBeenLastCalledWith({
        userId: 2,
        maHopDong: 102,
        tenNhaTro: 'Nhà trọ B',
      });
    });

    unsub();
  });
});
