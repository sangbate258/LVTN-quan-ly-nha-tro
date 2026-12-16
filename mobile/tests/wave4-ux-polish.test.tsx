import {
  BenChiuChiPhi,
  LoaiGhiNhanChiSo,
  LoaiKhoan,
  LoaiPhieu,
  TrangThaiDuyet,
  TrangThaiHopDong,
  TrangThaiPhieuBaoPhi,
  TrangThaiSuCo,
  VaiTro,
} from '@lvtn/shared';
import { fireEvent, render, screen, waitFor } from '@testing-library/react-native';

import LandlordHomeScreen from '@/app/(app)/(tabs)/trang-chu';
import KhachThuePhieuPhiScreen from '@/app/(app)/(tabs)/phieu-phi';
import ThongKeScreen from '@/app/(app)/(tabs)/thong-ke';
import RoomsScreen from '@/app/(app)/phong/index';
import SuCoDetailScreen from '@/app/(app)/su-co/[maSuCo]';
import InvoiceDetailScreen from '@/app/(app)/thu-phi/phieu/[maPhieu]';
import VietQrPaymentScreen from '@/app/(app)/thu-phi/vietqr/[maPhieu]';
import WebhookScreen from '@/app/(app)/webhook';
import LandlordRegisterScreen from '@/app/(auth)/dang-ky';
import LoginScreen from '@/app/(auth)/dang-nhap';
import ForgotPasswordScreen from '@/app/(auth)/quen-mat-khau';
import { ChiSoTabView } from '@/components/thu-phi/chi-so-tab-view';
import type {
  ChiSoListItemDto,
  PhieuDetailDto,
  PhieuSummaryDto,
  VietQrDto,
} from '@/lib/billing-api';
import type { SuCoDto, ThongKeResponseDto } from '@/lib/operations-api';
import type { PhongListResponse } from '@/lib/property-api';

function collectTexts(node: unknown, out: string[] = []): string[] {
  if (typeof node === 'string' || typeof node === 'number') {
    out.push(String(node));
    return out;
  }
  if (Array.isArray(node)) {
    for (const item of node) collectTexts(item, out);
    return out;
  }
  if (node && typeof node === 'object' && 'children' in node) {
    collectTexts((node as { children?: unknown }).children, out);
  }
  return out;
}

const mockPush = jest.fn();
const mockReplace = jest.fn();
const mockBack = jest.fn();
const mockRequest = jest.fn();
const mockSelectHouse = jest.fn();
const mockRefreshHouses = jest.fn();
const mockGetThongKe = jest.fn();
const mockGetSuCoDetail = jest.fn();
const mockGetWebhookConfig = jest.fn();
const mockGetPhieuDetail = jest.fn();
const mockGetPhieuVietQr = jest.fn();
const mockListPhieuKhachThue = jest.fn();
const mockListHopDongKhachThue = jest.fn();
const mockListPhong = jest.fn();

let mockRole: VaiTro = VaiTro.CHU_TRO;
let mockParams: Record<string, string> = {};
let mockHouses = [
  {
    maNhaTro: 10,
    maTaiKhoan: 1,
    tenNhaTro: 'Khu Trọ QA Chính',
    diaChi: '12 Đường A',
    ngayLapPhieu: 1,
    soNgayHanThanhToan: 5,
    soPhong: 6,
    soDichVu: 3,
    soKhoanThuChi: 0,
    soThongBao: 0,
    soPhongDangThue: 4,
    soPhongGiuCho: 1,
    coTheXoa: false,
  },
  {
    maNhaTro: 20,
    maTaiKhoan: 1,
    tenNhaTro: 'Khu Trọ Phụ QA',
    diaChi: '45 Đường B',
    ngayLapPhieu: 10,
    soNgayHanThanhToan: 5,
    soPhong: 2,
    soDichVu: 1,
    soKhoanThuChi: 0,
    soThongBao: 0,
    soPhongDangThue: 1,
    soPhongGiuCho: 0,
    coTheXoa: false,
  },
];

jest.mock('expo-router', () => {
  const { createElement, useEffect } = jest.requireActual('react') as typeof import('react');
  const { Text } = jest.requireActual('react-native') as typeof import('react-native');
  return {
    Link: ({ children }: { children?: unknown }) => createElement(Text, null, children as string),
    Stack: { Screen: () => null },
    useRouter: () => ({
      push: mockPush,
      replace: mockReplace,
      back: mockBack,
      canGoBack: () => true,
      setParams: jest.fn(),
      dismissTo: jest.fn(),
    }),
    useLocalSearchParams: () => mockParams,
    useFocusEffect: (effect: () => void | (() => void)) => {
      useEffect(() => effect(), [effect]);
    },
  };
});

jest.mock('@/lib/auth', () => ({
  useAuth: () => ({
    request: mockRequest,
    uploadImage: jest.fn(),
    signIn: jest.fn(),
    startOtp: jest.fn(),
    setResetToken: jest.fn(),
    setOtp: jest.fn(),
    resetToken: null,
    pendingFirstHouseOnboarding: false,
    clearFirstHouseOnboarding: jest.fn(),
    session: {
      accessToken: 'acc-w4',
      refreshToken: 'ref-w4',
      vaiTro: mockRole,
      taiKhoan: {
        maTaiKhoan: 1,
        hoTen: 'Chủ trọ QA',
        soDienThoai: '0988000001',
        laChuTro: true,
        laKhachThue: false,
      },
    },
  }),
}));

jest.mock('@/lib/auth-storage', () => ({
  readLastRole: jest.fn(async () => null),
}));

jest.mock('@/lib/nha-tro-context', () => ({
  useNhaTro: () => ({
    houses: mockHouses,
    selectedHouse: mockHouses[0] ?? null,
    selectedHouseId: mockHouses[0]?.maNhaTro ?? null,
    loading: false,
    error: '',
    refreshHouses: mockRefreshHouses,
    selectHouse: mockSelectHouse,
  }),
}));

jest.mock('@/lib/operations-api', () => {
  const actual = jest.requireActual('@/lib/operations-api');
  return {
    ...actual,
    getThongKe: (...args: unknown[]) => mockGetThongKe(...args),
    getSuCoDetail: (...args: unknown[]) => mockGetSuCoDetail(...args),
    listThongBao: jest.fn(async () => ({ danhSach: [], soChuaDoc: 0 })),
  };
});

jest.mock('@/lib/property-api', () => {
  const actual = jest.requireActual('@/lib/property-api');
  return {
    ...actual,
    listPhong: (...args: unknown[]) => mockListPhong(...args),
    listDichVu: jest.fn(async () => ({ danhSach: [] })),
    getBankAccount: jest.fn(async () => ({ daThietLap: true, maNganHang: 'MB', soTaiKhoan: '123', tenChuTaiKhoan: 'QA' })),
    getWebhookConfig: (...args: unknown[]) => mockGetWebhookConfig(...args),
  };
});

jest.mock('@/lib/billing-api', () => {
  const actual = jest.requireActual('@/lib/billing-api');
  return {
    ...actual,
    getPhieuDetail: (...args: unknown[]) => mockGetPhieuDetail(...args),
    getPhieuVietQr: (...args: unknown[]) => mockGetPhieuVietQr(...args),
    listPhieuKhachThue: (...args: unknown[]) => mockListPhieuKhachThue(...args),
    listCongNo: jest.fn(async () => ({ tongCongNo: 0, soPhieuConNo: 0, soPhieuQuaHan: 0, danhSach: [] })),
    listPendingTransferReports: jest.fn(async () => ({ danhSach: [] })),
    listBankTransactions: jest.fn(async () => ({ danhSach: [], demTrangThai: { CAN_DOI_CHIEU: 0, DA_KHOP: 0, KHONG_GHI_NHAN: 0 } })),
    listChiSo: jest.fn(async () => ({ kyThang: '2026-12', danhSach: [], soChoDuyet: 0 })),
  };
});

jest.mock('@/lib/contract-api', () => {
  const actual = jest.requireActual('@/lib/contract-api');
  return {
    ...actual,
    listHopDongKhachThue: (...args: unknown[]) => mockListHopDongKhachThue(...args),
    listYeuCauThanhVienByNhaTro: jest.fn(async () => ({ danhSach: [] })),
  };
});

function makeThongKe(overrides?: Partial<ThongKeResponseDto>): ThongKeResponseDto {
  return {
    boLoc: {
      maNhaTro: 10,
      tenNhaTro: 'Khu Trọ QA Chính',
      tuNgay: '2026-12-01',
      denNgay: '2026-12-31',
    },
    trongKy: {
      thucThuPhieu: 2_000_000,
      thucThuTienMat: 1_000_000,
      thucThuChuyenKhoan: 1_000_000,
      tienCocDaDung: 0,
      hoanTienThanhLy: 0,
      thuKhac: 0,
      chiKhac: 0,
      chiPhiSuCo: 0,
      tongThu: 2_000_000,
      tongChi: 0,
      chenhLech: 2_000_000,
    },
    hienTai: {
      tongCongNo: 8_400,
      soPhieuConNo: 2,
      soPhieuQuaHan: 1,
      tienCocDangGiu: 4_000_000,
      soSuCoDangMo: 0,
      thongKePhong: {
        tongSoPhong: 6,
        trong: 1,
        daGiuCho: 1,
        dangThue: 4,
        tamNgung: 0,
        tyLeLapDay: 67,
      },
    },
    coCauThu: {
      tienPhong: 1_500_000,
      dien: 300_000,
      nuoc: 200_000,
      dichVuKhac: 0,
      suCoVaKhac: 0,
      tienCocDaDung: 0,
      thuKhac: 0,
    },
    xuHuong6Thang: [],
    theoNhaTro: [],
    ...overrides,
  };
}

function makeInvoiceDetail(overrides?: Partial<PhieuDetailDto>): PhieuDetailDto {
  return {
    maPhieu: 42,
    maHopDong: 7,
    maPhong: 1,
    maNhaTro: 10,
    kyThang: '2026-12',
    loaiPhieu: LoaiPhieu.DINH_KY,
    trangThai: TrangThaiPhieuBaoPhi.DA_PHAT_HANH,
    ngayPhatHanh: '2026-12-01',
    hanThanhToan: '2026-12-05',
    ghiChu: null,
    maThamChieu: 'PBP000042',
    tenPhong: 'P101',
    khuDay: 'Dãy A',
    tenNhaTro: 'Khu Trọ QA Chính',
    nguoiDungTen: 'Trần Minh An',
    coTaiKhoanNhanNhacNo: true,
    tongTien: 500_000,
    soDaTra: 0,
    soConThieu: 500_000,
    soTienDu: 0,
    daQuaHan: false,
    thieuChiSo: false,
    khoanThieuChiSo: [],
    daDieuChinh: false,
    coTheSuaDaPhatHanh: false,
    vaiTroXem: 'KHACH_THUE',
    ngayBatDauHopDong: '2026-01-01',
    lanNhacNoGanNhat: null,
    thongTinChuyenKhoan: null,
    thanhToan: [],
    nhatKyThayDoi: [],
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
        noiDung: 'Tiền thuê phòng',
        soLuong: 1,
        donGia: 500_000,
        soTien: 500_000,
        lyDoDieuChinh: null,
        thieuChiSo: false,
        hinhAnhCongTo: [],
      },
    ],
    ...overrides,
  };
}

describe('Đợt 4 — Tinh chỉnh UX/UI Mobile (/impeccable)', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    mockRole = VaiTro.CHU_TRO;
    mockParams = {};
    mockSelectHouse.mockResolvedValue(undefined);
    mockRefreshHouses.mockResolvedValue(true);
    mockGetThongKe.mockResolvedValue(makeThongKe());
    mockGetPhieuDetail.mockResolvedValue(makeInvoiceDetail());
    mockGetPhieuVietQr.mockResolvedValue({
      maPhieu: 42,
      maThamChieu: 'PBP000042',
      noiDungChuyenKhoan: 'PBP000042',
      tongTien: 500_000,
      soDaTra: 0,
      soConThieu: 500_000,
      maNganHang: '970422',
      nganHang: { bin: '970422', code: 'MB', shortName: 'MBBank', name: 'MBBank' },
      soTaiKhoan: '9108122004',
      tenChuTaiKhoan: 'CHU TRO QA',
      qrUrl: 'https://img.vietqr.io/image/970422-9108122004-compact2.png',
    } satisfies VietQrDto);
    mockGetWebhookConfig.mockResolvedValue({
      daThietLapNganHang: true,
      daKetNoi: true,
      webhookUrl: 'https://example.com/api/webhooks/sepay/abc',
    });
    mockGetSuCoDetail.mockResolvedValue({
      maSuCo: 88,
      maPhong: 1,
      tenPhong: 'P101',
      khuDay: 'Dãy A',
      maNhaTro: 10,
      tenNhaTro: 'Khu Trọ QA Chính',
      maHopDong: 7,
      hopDongTrangThai: TrangThaiHopDong.DANG_HIEU_LUC,
      maTaiKhoan: 3,
      nguoiBaoHoTen: 'Trần Minh An',
      moTa: 'Vòi nước rò rỉ',
      trangThai: TrangThaiSuCo.HOAN_TAT,
      nguyenNhan: 'Hỏng gioăng cao su',
      ketQua: 'Đã thay gioăng mới',
      chiPhi: 80_000,
      benChiuChiPhi: BenChiuChiPhi.CHU_TRO,
      ngayHoanTat: '2026-12-10T09:00:00.000Z',
      ngayTao: '2026-12-09T09:00:00.000Z',
      ngayCapNhat: '2026-12-10T09:00:00.000Z',
      hinhAnh: [],
      daTinhVaoPhieu: false,
      maPhieuLienQuan: null,
      coTheHuy: false,
      coTheCapNhat: true,
      laNguoiTao: false,
    } satisfies SuCoDto);
    mockListPhong.mockResolvedValue({
      danhSach: [],
      khuDayList: [],
      thongKeTrangThai: {
        tongSo: 12,
        TRONG: 4,
        DA_GIU_CHO: 1,
        DANG_THUE: 6,
        TAM_NGUNG: 1,
      },
    } satisfies PhongListResponse);
  });

  test('SCR-03, SCR-04, SCR-06 hiển thị hướng dẫn Khách thuê, bước OTP và nhãn rõ ràng', async () => {
    await render(<LoginScreen />);
    expect(
      screen.getByText('Khách thuê đăng nhập bằng số điện thoại và mật khẩu do Chủ trọ cung cấp.'),
    ).toBeTruthy();

    await render(<LandlordRegisterScreen />);
    expect(screen.getByText('Tiếp tục nhận mã OTP')).toBeTruthy();

    await render(<ForgotPasswordScreen />);
    expect(
      screen.getByText('Hệ thống sẽ gửi mã OTP qua SMS để xác minh và đặt lại mật khẩu mới.'),
    ).toBeTruthy();
  });

  test('SCR-47 mặc định theo nhà trọ Topbar và mở hộp thoại chọn nhà trọ khi xem công nợ ở phạm vi Tất cả', async () => {
    await render(<ThongKeScreen />);

    await waitFor(() => {
      expect(mockGetThongKe).toHaveBeenCalledWith(mockRequest, {
        maNhaTro: 10,
        tuNgay: '2026-12-01',
        denNgay: '2026-12-31',
      });
    });

    await fireEvent.press(screen.getByText('Tất cả nhà trọ'));
    await waitFor(() => {
      expect(mockGetThongKe).toHaveBeenCalledWith(mockRequest, {
        maNhaTro: null,
        tuNgay: '2026-12-01',
        denNgay: '2026-12-31',
      });
    });

    await fireEvent.press(screen.getByLabelText('Xem công nợ phải thu'));
    expect(mockPush).not.toHaveBeenCalled();
    expect(screen.getByText('Chọn nhà trọ để xem công nợ')).toBeTruthy();

    await fireEvent.press(screen.getByText('45 Đường B'));
    await waitFor(() => {
      expect(mockSelectHouse).toHaveBeenCalledWith(20);
      expect(mockPush).toHaveBeenCalledWith({
        pathname: '/thu-phi',
        params: { tab: 'cong-no' },
      });
    });
  });

  test('ChiSoTabView đưa phòng Chờ duyệt lên đầu và lọc đúng theo chip Chờ duyệt', async () => {
    const items: ChiSoListItemDto[] = [
      {
        maPhong: 1,
        tenPhong: 'P101',
        khuDay: 'Dãy A',
        maHopDong: 1,
        nguoiDungTen: 'Khách P101',
        canDien: true,
        canNuoc: false,
        chiSoDienTruoc: 100,
        chiSoNuocTruoc: null,
        daChot: true,
        banGhi: {
          maChiSo: 1,
          maPhong: 1,
          maHopDong: 1,
          loaiGhiNhan: LoaiGhiNhanChiSo.DINH_KY,
          kyThang: '2026-12',
          ngayGhi: '2026-12-02',
          chiSoDien: 120,
          chiSoNuoc: null,
          hinhAnhDien: [],
          hinhAnhNuoc: [],
          trangThai: TrangThaiDuyet.DA_DUYET,
          coTheSua: true,
        },
      },
      {
        maPhong: 2,
        tenPhong: 'P102',
        khuDay: 'Dãy A',
        maHopDong: 2,
        nguoiDungTen: 'Khách P102',
        canDien: true,
        canNuoc: false,
        chiSoDienTruoc: 200,
        chiSoNuocTruoc: null,
        daChot: false,
        banGhi: {
          maChiSo: 2,
          maPhong: 2,
          maHopDong: 2,
          loaiGhiNhan: LoaiGhiNhanChiSo.DINH_KY,
          kyThang: '2026-12',
          ngayGhi: '2026-12-03',
          chiSoDien: 230,
          chiSoNuoc: null,
          hinhAnhDien: [],
          hinhAnhNuoc: [],
          trangThai: TrangThaiDuyet.CHO_DUYET,
          tenNguoiGui: 'Khách P102',
          coTheSua: true,
        },
      },
    ];

    await render(
      <ChiSoTabView kyThang="2026-12" items={items} onOpenRoom={jest.fn()} onOpenBatch={jest.fn()} />,
    );

    expect(screen.getByText('Chờ duyệt (1)')).toBeTruthy();
    const jsonTree = JSON.stringify(screen.toJSON());
    expect(jsonTree.indexOf('Phòng P102')).toBeLessThan(jsonTree.indexOf('Phòng P101'));

    await fireEvent.press(screen.getByText('Chờ duyệt (1)'));
    expect(screen.getByText('Phòng P102 (Dãy A)')).toBeTruthy();
    expect(screen.queryByText('Phòng P101 (Dãy A)')).toBeNull();
  });

  test('SCR-54, SCR-55 và SCR-56 dùng đúng xưng hô vai trò và đưa Thanh toán VietQR lên đầu', async () => {
    mockRole = VaiTro.KHACH_THUE;
    mockParams = { maPhieu: '42' };

    const summaryList: PhieuSummaryDto[] = [
      {
        maPhieu: 42,
        maHopDong: 7,
        maPhong: 1,
        maNhaTro: 10,
        tenPhong: 'P101',
        khuDay: 'Dãy A',
        tenNhaTro: 'Khu Trọ QA Chính',
        nguoiDungTen: 'Trần Minh An',
        coTaiKhoanNhanNhacNo: true,
        loaiPhieu: LoaiPhieu.DINH_KY,
        kyThang: '2026-12',
        trangThai: TrangThaiPhieuBaoPhi.DA_PHAT_HANH,
        ngayPhatHanh: '2026-12-01',
        hanThanhToan: '2026-12-05',
        ghiChu: null,
        maThamChieu: 'PBP000042',
        tongTien: 500_000,
        soDaTra: 0,
        soConThieu: 500_000,
        soTienDu: 0,
        daQuaHan: false,
        thieuChiSo: false,
        khoanThieuChiSo: [],
        daDieuChinh: false,
        coTheSuaDaPhatHanh: false,
      },
    ];
    mockListHopDongKhachThue.mockResolvedValue({ danhSach: [] });
    mockListPhieuKhachThue.mockResolvedValue({ danhSach: summaryList });

    await render(<KhachThuePhieuPhiScreen />);
    await waitFor(() => {
      expect(screen.getByText('Còn phải đóng')).toBeTruthy();
    });
    expect(screen.queryByText('Khách cần đóng thêm')).toBeNull();

    await render(<InvoiceDetailScreen />);
    await waitFor(() => {
      expect(screen.getByText('Thanh toán VietQR (500.000 đ)')).toBeTruthy();
    });

    mockRole = VaiTro.CHU_TRO;
    mockGetPhieuDetail.mockResolvedValue(makeInvoiceDetail({ vaiTroXem: 'CHU_TRO' }));
    await render(<VietQrPaymentScreen />);
    await waitFor(() => {
      expect(screen.getByText(/gửi Khách thuê quét chuyển khoản/)).toBeTruthy();
    });
  });

  test('SCR-16 ở trạng thái Đã kết nối có nút sao chép URL Webhook và không nhắc bấm Hoàn tất thừa', async () => {
    await render(<WebhookScreen />);
    await waitFor(() => {
      expect(screen.getByText('Sao chép URL nhận Webhook')).toBeTruthy();
    });
    expect(screen.queryByText(/bấm Hoàn tất/)).toBeNull();
  });

  test('SCR-46 thu gọn form chỉnh sửa trên sự cố Đã hoàn tất cho đến khi Chủ trọ bấm Chỉnh sửa', async () => {
    mockParams = { maSuCo: '88' };
    await render(<SuCoDetailScreen />);
    await waitFor(() => {
      expect(screen.getByText('Chỉnh sửa kết quả xử lý')).toBeTruthy();
    });
    expect(screen.queryByText('Lưu cập nhật')).toBeNull();

    await fireEvent.press(screen.getByText('Chỉnh sửa kết quả xử lý'));
    expect(screen.getByText('Lưu cập nhật')).toBeTruthy();
    expect(screen.getByText('Hủy chỉnh sửa')).toBeTruthy();
  });

  test('SCR-20 hiển thị đủ cả phòng giữ chỗ và tạm ngừng trong dòng tổng số phòng', async () => {
    await render(<RoomsScreen />);
    await waitFor(() => {
      expect(
        screen.getByText('12 phòng · 6 đang thuê · 4 trống · 1 giữ chỗ · 1 tạm ngừng'),
      ).toBeTruthy();
    });
  });

  test('SCR-11 Trang chủ Chủ trọ đưa Tình hình thu phí lên trước Tình trạng phòng và bỏ nút Đổi nhà trọ trùng lặp', async () => {
    await render(<LandlordHomeScreen />);
    await waitFor(() => {
      expect(screen.getByText('Tình hình thu phí')).toBeTruthy();
      expect(screen.getByText('Tình trạng phòng')).toBeTruthy();
      expect(screen.getByText('Quản lý vận hành')).toBeTruthy();
    });
    expect(screen.queryByText('Đổi nhà trọ')).toBeNull();
    const texts = collectTexts(screen.toJSON());
    expect(texts.indexOf('Tình hình thu phí')).toBeLessThan(
      texts.indexOf('Tình trạng phòng'),
    );
  });
});
