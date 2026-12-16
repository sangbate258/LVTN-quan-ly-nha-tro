import {
  CachTinhDichVu,
  LoaiDichVu,
  LoaiGhiNhanChiSo,
  LoaiPhieu,
  TrangThaiPhieuBaoPhi,
  TrangThaiPhong,
  VaiTro,
} from '@lvtn/shared';
import { fireEvent, render, screen, waitFor } from '@testing-library/react-native';

import ThuPhiScreen from '@/app/(app)/(tabs)/thu-phi';
import AddDichVuScreen from '@/app/(app)/dich-vu/them';
import AdjustRentScreen from '@/app/(app)/phong/dieu-chinh-gia';
import BatchChiSoScreen from '@/app/(app)/thu-phi/chi-so/hang-loat';
import type { ChiSoListItemDto, PhieuSummaryDto } from '@/lib/billing-api';
import type { PhongDto } from '@/lib/property-api';

const mockPush = jest.fn();
const mockReplace = jest.fn();
const mockBack = jest.fn();
let mockParams: Record<string, string> = {};
const mockParamListeners = new Set<() => void>();

jest.mock('expo-router', () => {
  const { useEffect, useReducer } = jest.requireActual('react') as typeof import('react');
  return {
    useRouter: () => ({
      push: mockPush,
      replace: mockReplace,
      back: mockBack,
      canGoBack: () => true,
      setParams: (next: Record<string, string>) => {
        mockParams = { ...mockParams, ...next };
        mockParamListeners.forEach((cb) => cb());
      },
      dismissTo: jest.fn(),
    }),
    useLocalSearchParams: () => {
      const [, forceUpdate] = useReducer((x: number) => x + 1, 0);
      useEffect(() => {
        mockParamListeners.add(forceUpdate);
        return () => {
          mockParamListeners.delete(forceUpdate);
        };
      }, []);
      return mockParams;
    },
    useFocusEffect: (effect: () => void | (() => void)) => {
      useEffect(() => effect(), [effect]);
    },
    Stack: {
      Screen: () => null,
    },
  };
});

const mockRequest = jest.fn();
const mockRefreshHouses = jest.fn();
const mockLandlordRole: VaiTro = VaiTro.CHU_TRO;
let mockSelectedHouse = {
  maNhaTro: 10,
  tenNhaTro: 'Nhà trọ An Bình',
  diaChi: '12 Nguyễn Văn Cừ',
  ngayLapPhieu: 1,
  soNgayHanThanhToan: 5,
};

jest.mock('@/lib/auth', () => ({
  useAuth: () => ({
    session: {
      maTaiKhoan: 1,
      hoTen: 'Chủ Trọ Test',
      soDienThoai: '0900000001',
      vaiTro: mockLandlordRole,
      vaiTroCoTheChuyen: [],
    },
    request: mockRequest,
  }),
}));

jest.mock('@/lib/nha-tro-context', () => ({
  useNhaTro: () => ({
    houses: [mockSelectedHouse],
    selectedHouse: mockSelectedHouse,
    selectedHouseId: mockSelectedHouse.maNhaTro,
    loading: false,
    error: '',
    refreshHouses: mockRefreshHouses,
  }),
}));

const mockListChiSo = jest.fn();
const mockUpsertChiSoBatch = jest.fn();
const mockListPhieuByNhaTro = jest.fn();
const mockCreateManualPhieu = jest.fn();
const mockCreatePhieuBatch = jest.fn();
const mockPublishPhieuBatch = jest.fn();
const mockListCongNo = jest.fn();
const mockSendDebtReminderBatch = jest.fn();
const mockListPendingTransferReports = jest.fn();
const mockListBankTransactions = jest.fn();

jest.mock('@/lib/billing-api', () => {
  const actual = jest.requireActual('@/lib/billing-api');
  return {
    ...actual,
    currentKyThangVN: () => '2026-12',
    listChiSo: (...args: unknown[]) => mockListChiSo(...args),
    upsertChiSoBatch: (...args: unknown[]) => mockUpsertChiSoBatch(...args),
    listPhieuByNhaTro: (...args: unknown[]) => mockListPhieuByNhaTro(...args),
    createManualPhieu: (...args: unknown[]) => mockCreateManualPhieu(...args),
    createPhieuBatch: (...args: unknown[]) => mockCreatePhieuBatch(...args),
    publishPhieuBatch: (...args: unknown[]) => mockPublishPhieuBatch(...args),
    listCongNo: (...args: unknown[]) => mockListCongNo(...args),
    sendDebtReminderBatch: (...args: unknown[]) => mockSendDebtReminderBatch(...args),
    listPendingTransferReports: (...args: unknown[]) => mockListPendingTransferReports(...args),
    listBankTransactions: (...args: unknown[]) => mockListBankTransactions(...args),
  };
});

const mockListPhong = jest.fn();
const mockAdjustRentBatch = jest.fn();
const mockListDichVu = jest.fn();

jest.mock('@/lib/property-api', () => {
  const actual = jest.requireActual('@/lib/property-api');
  return {
    ...actual,
    listPhong: (...args: unknown[]) => mockListPhong(...args),
    adjustRentBatch: (...args: unknown[]) => mockAdjustRentBatch(...args),
    listDichVu: (...args: unknown[]) => mockListDichVu(...args),
  };
});

function makeChiSoItem(overrides: Partial<ChiSoListItemDto>): ChiSoListItemDto {
  return {
    maPhong: 101,
    tenPhong: 'P101',
    khuDay: 'Dãy A - Tầng 1',
    maHopDong: 201,
    nguoiDungTen: 'Nguyễn Văn A',
    canDien: true,
    canNuoc: true,
    chiSoDienTruoc: 100,
    chiSoNuocTruoc: 20,
    banGhi: null,
    daChot: false,
    ...overrides,
  };
}

function makeRoom(overrides: Partial<PhongDto>): PhongDto {
  return {
    maPhong: 1,
    maNhaTro: 10,
    tenPhong: 'P101',
    khuDay: 'Dãy A',
    dienTich: 20,
    giaThueNiemYet: 2_500_000,
    soNguoiToiDa: 2,
    trangThai: TrangThaiPhong.TRONG,
    ghiChu: null,
    ghiChuGiuCho: null,
    ...overrides,
  };
}

function makePhieu(overrides: Partial<PhieuSummaryDto>): PhieuSummaryDto {
  return {
    maPhieu: 1,
    maHopDong: 201,
    maPhong: 101,
    tenPhong: 'P101',
    khuDay: 'Dãy A',
    maNhaTro: 10,
    tenNhaTro: 'Nhà trọ An Bình',
    nguoiDungTen: 'Nguyễn Văn A',
    coTaiKhoanNhanNhacNo: true,
    loaiPhieu: LoaiPhieu.DINH_KY,
    kyThang: '2026-12',
    ngayPhatHanh: null,
    hanThanhToan: '2026-12-06',
    ghiChu: null,
    maThamChieu: 'PBP000001',
    tongTien: 3_150_000,
    soDaTra: 0,
    soConThieu: 3_150_000,
    soTienDu: 0,
    daQuaHan: false,
    trangThai: TrangThaiPhieuBaoPhi.NHAP,
    thieuChiSo: false,
    khoanThieuChiSo: [],
    daDieuChinh: false,
    coTheSuaDaPhatHanh: false,
    ...overrides,
  };
}

describe('Đợt 1: Thao tác hàng loạt & điều hướng sau tạo nhà trọ', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    mockParams = {};
    mockSelectedHouse = {
      maNhaTro: 10,
      tenNhaTro: 'Nhà trọ An Bình',
      diaChi: '12 Nguyễn Văn Cừ',
      ngayLapPhieu: 1,
      soNgayHanThanhToan: 5,
    };
    mockRefreshHouses.mockResolvedValue(undefined);
    mockUpsertChiSoBatch.mockResolvedValue({
      ok: true,
      kyThang: '2026-12',
      soTaoMoi: 1,
      soCapNhat: 0,
      tongDaLuu: 1,
    });
    mockAdjustRentBatch.mockResolvedValue({
      ok: true,
      soPhongCapNhat: 2,
      soHopDongCapNhat: 1,
      boQuaHopDongThanhLy: 0,
      soNguoiNhanThongBao: 1,
    });
    mockCreateManualPhieu.mockResolvedValue({ maPhieu: 99 });
    mockCreatePhieuBatch.mockResolvedValue({
      ok: true,
      kyThang: '2026-12',
      soDaTao: 2,
      maPhieuList: [11, 12],
      boQua: [],
    });
    mockPublishPhieuBatch.mockResolvedValue({
      ok: true,
      kyThang: '2026-12',
      soDaPhatHanh: 2,
      tongTienPhatHanh: 6_300_000,
      daPhatHanh: [11, 12],
      boQua: [],
    });
    mockSendDebtReminderBatch.mockResolvedValue({
      ok: true,
      soPhieuDaNhac: 2,
      soNguoiNhan: 2,
      maPhieuDaNhac: [11, 12],
      thoiDiemGui: '2026-12-06T09:00:00.000Z',
    });
    mockListChiSo.mockResolvedValue({ kyThang: '2026-12', danhSach: [] });
    mockListPhieuByNhaTro.mockResolvedValue({ danhSach: [], hopDongChuaCoPhieu: [] });
    mockListPendingTransferReports.mockResolvedValue({ danhSach: [] });
    mockListBankTransactions.mockResolvedValue({
      demTrangThai: { CAN_DOI_CHIEU: 0, DA_KHOP: 0, KHONG_GHI_NHAN: 0 },
      danhSach: [],
    });
  });

  test('BatchChiSoScreen tính sản lượng trực tiếp, chặn số nhỏ hơn cũ hoặc thiếu 1 loại, và chỉ gửi phòng hợp lệ', async () => {
    mockParams = { kyThang: '2026-12' };
    mockListChiSo.mockResolvedValue({
      kyThang: '2026-12',
      danhSach: [
        makeChiSoItem({ maPhong: 101, tenPhong: 'A01', chiSoDienTruoc: 100, chiSoNuocTruoc: 20 }),
        makeChiSoItem({ maPhong: 102, tenPhong: 'A02', chiSoDienTruoc: 200, chiSoNuocTruoc: 30 }),
        makeChiSoItem({
          maPhong: 103,
          tenPhong: 'A03',
          daChot: true,
          banGhi: {
            maChiSo: 1,
            maPhong: 103,
            maHopDong: 203,
            loaiGhiNhan: LoaiGhiNhanChiSo.DINH_KY,
            kyThang: '2026-12',
            ngayGhi: '2026-12-01',
            chiSoDien: 150,
            chiSoNuoc: 25,
            hinhAnhDien: [],
            hinhAnhNuoc: [],
            coTheSua: false,
          },
        }),
      ],
    });

    await render(<BatchChiSoScreen />);

    await waitFor(() => {
      expect(screen.getByText('Đã ẩn 1 phòng đã dùng chốt phiếu phát hành (khóa chỉnh sửa).')).toBeTruthy();
    });

    const a01Dien = screen.getByLabelText('Chỉ số điện Phòng A01');
    const a01Nuoc = screen.getByLabelText('Chỉ số nước Phòng A01');
    const a02Dien = screen.getByLabelText('Chỉ số điện Phòng A02');

    // Nhập số điện nhỏ hơn số cũ -> báo lỗi trực tiếp, nút lưu bị vô hiệu hóa
    await fireEvent.changeText(a01Dien, '90');
    await fireEvent.changeText(a01Nuoc, '25');
    expect(screen.getByText('Điện nhỏ hơn số cũ (100)')).toBeTruthy();

    // Sửa lại đúng cho A01 -> hiện delta +45 kWh, +5 m³
    await fireEvent.changeText(a01Dien, '145');
    expect(screen.getByText('+45 kWh')).toBeTruthy();
    expect(screen.getByText('+5 m³')).toBeTruthy();

    // Nhập dở dang A02 (chỉ điện, thiếu nước) -> khóa lưu và nhắc thiếu nước
    await fireEvent.changeText(a02Dien, '210');
    expect(screen.getByText('Nhập đủ cả điện và nước để lưu phòng này')).toBeTruthy();

    // Xóa trắng A02 để chỉ lưu A01
    await fireEvent.changeText(a02Dien, '');
    await fireEvent.press(screen.getByText('Lưu 1 phòng đã nhập'));

    await waitFor(() => {
      expect(mockUpsertChiSoBatch).toHaveBeenCalledWith(mockRequest, 10, {
        kyThang: '2026-12',
        danhSach: [{ maPhong: 101, chiSoDien: 145, chiSoNuoc: 25 }],
      });
    });
    expect(mockBack).toHaveBeenCalledTimes(1);
  });

  test('AdjustRentScreen hiển thị giá xem trước, chặn giá âm và gửi adjustRentBatch với hợp đồng đang thuê', async () => {
    mockListPhong.mockResolvedValue({
      danhSach: [
        makeRoom({ maPhong: 1, tenPhong: 'P101', giaThueNiemYet: 2_500_000, trangThai: TrangThaiPhong.TRONG }),
        makeRoom({
          maPhong: 2,
          tenPhong: 'P102',
          giaThueNiemYet: 3_000_000,
          trangThai: TrangThaiPhong.DANG_THUE,
        }),
      ],
    });

    await render(<AdjustRentScreen />);

    await waitFor(() => {
      expect(screen.getByText('Phòng P101 · Dãy A')).toBeTruthy();
    });

    await fireEvent.press(screen.getByText('Chọn tất cả (2)'));
    const moneyInput = screen.getByPlaceholderText('Ví dụ: 200.000 hoặc -100.000');

    // Giảm quá sâu dẫn tới âm trên P101 -> báo lỗi ngay trên preview và chặn submit
    await fireEvent.changeText(moneyInput, '-2600000');
    expect(screen.getByText('→ Giá âm không hợp lệ')).toBeTruthy();

    await fireEvent.press(screen.getByText('Lưu thay đổi (2 phòng)'));
    expect(screen.getByText('Phòng P101: Giá thuê sau điều chỉnh không được âm hoặc vượt giới hạn.')).toBeTruthy();
    expect(mockAdjustRentBatch).not.toHaveBeenCalled();

    // Tăng +200.000 hợp lệ -> cập nhật xem trước P101 -> 2.700.000 đ
    await fireEvent.changeText(moneyInput, '200000');
    expect(screen.getByText('→ 2.700.000 đ')).toBeTruthy();
    expect(screen.getByText('Phòng đang thuê (1)')).toBeTruthy();

    const switches = screen.getAllByRole('switch');
    expect(switches).toHaveLength(1);
    expect(screen.queryByText('Gửi thông báo cho khách thuê')).toBeNull();
    expect(screen.queryByLabelText('Tiêu đề thông báo')).toBeNull();

    await fireEvent(switches[0]!, 'valueChange', true);
    expect(screen.getByLabelText('Lý do điều chỉnh *')).toBeTruthy();
    expect(screen.getByLabelText('Tiêu đề thông báo')).toBeTruthy();

    await fireEvent.press(screen.getByText('Lưu thay đổi (2 phòng)'));
    expect(screen.getByText('Vui lòng nhập lý do điều chỉnh giá thuê.')).toBeTruthy();
    expect(mockAdjustRentBatch).not.toHaveBeenCalled();

    await fireEvent.changeText(screen.getByLabelText('Lý do điều chỉnh *'), 'Điều chỉnh theo mặt bằng');
    await fireEvent.press(screen.getByText('Lưu thay đổi (2 phòng)'));

    await waitFor(() => {
      expect(mockAdjustRentBatch).toHaveBeenCalledWith(mockRequest, 10, {
        maPhongList: [1, 2],
        kieuDieuChinh: 'TANG_GIAM',
        giaTri: 200000,
        apDungHopDongDangThue: true,
        lyDo: 'Điều chỉnh theo mặt bằng',
        tieuDeThongBao: 'Thông báo điều chỉnh giá thuê phòng',
      });
    });
    expect(mockRefreshHouses).toHaveBeenCalledWith(10);
    expect(mockBack).toHaveBeenCalledTimes(1);
  });

  test('ThuPhiScreen hỗ trợ mở Chốt hàng loạt, Lập nháp tất cả, Phát hành nhanh và Nhắc tất cả', async () => {
    mockListChiSo.mockResolvedValue({
      kyThang: '2026-12',
      danhSach: [
        makeChiSoItem({ maPhong: 101, tenPhong: 'P101' }),
        makeChiSoItem({ maPhong: 102, tenPhong: 'P102' }),
      ],
    });
    mockListPhieuByNhaTro.mockResolvedValue({
      kyThang: '2026-12',
      danhSach: [
        makePhieu({ maPhieu: 11, maHopDong: 201, maPhong: 101, tenPhong: 'P101', tongTien: 3_000_000 }),
        makePhieu({ maPhieu: 12, maHopDong: 202, maPhong: 102, tenPhong: 'P102', tongTien: 3_300_000 }),
        makePhieu({
          maPhieu: 13,
          maHopDong: 203,
          maPhong: 103,
          tenPhong: 'P103',
          tongTien: 2_000_000,
          thieuChiSo: true,
        }),
      ],
      hopDongChuaCoPhieu: [
        {
          maHopDong: 204,
          maPhong: 104,
          tenPhong: 'P104',
          khuDay: 'Dãy A',
          nguoiDungTen: 'Lê Thị C',
          giaThue: 2_500_000,
          ngayBatDau: '2026-10-01',
          coBanGhiChiSoKy: true,
          thieuChiSoBatBuoc: false,
          chiSoChuaKhoa: [],
        },
        {
          maHopDong: 205,
          maPhong: 105,
          tenPhong: 'P105',
          khuDay: 'Dãy A',
          nguoiDungTen: 'Phạm Văn D',
          giaThue: 2_500_000,
          ngayBatDau: '2026-10-01',
          coBanGhiChiSoKy: true,
          thieuChiSoBatBuoc: false,
          chiSoChuaKhoa: [],
        },
      ],
      kyTruocConSot: [{ kyThang: '2026-11', soChuaLap: 1, soNhap: 0, tongCanXuLy: 1 }],
    });
    mockListCongNo.mockResolvedValue({
      tongCongNo: 5_000_000,
      soPhieuConNo: 2,
      soPhieuQuaHan: 2,
      tongQuaHan: 5_000_000,
      danhSach: [
        {
          maPhieu: 21,
          maHopDong: 201,
          maPhong: 101,
          tenPhong: 'P101',
          khuDay: 'Dãy A',
          nguoiDungTen: 'Nguyễn Văn A',
          coTaiKhoanNhanNhacNo: true,
          kyThang: '2026-12',
          loaiPhieu: LoaiPhieu.DINH_KY,
          maThamChieu: 'PBP000021',
          ngayPhatHanh: '2026-12-01',
          hanThanhToan: '2026-12-06',
          tongTien: 2_500_000,
          soDaTra: 0,
          soConThieu: 2_500_000,
          daQuaHan: true,
        },
        {
          maPhieu: 22,
          maHopDong: 202,
          maPhong: 102,
          tenPhong: 'P102',
          khuDay: 'Dãy A',
          nguoiDungTen: 'Trần Văn B',
          coTaiKhoanNhanNhacNo: true,
          kyThang: '2026-12',
          loaiPhieu: LoaiPhieu.DINH_KY,
          maThamChieu: 'PBP000022',
          ngayPhatHanh: '2026-12-01',
          hanThanhToan: '2026-12-06',
          tongTien: 2_500_000,
          soDaTra: 0,
          soConThieu: 2_500_000,
          daQuaHan: true,
        },
      ],
    });

    await render(<ThuPhiScreen />);

    // 1. Tab Chỉ số -> nút Chốt hàng loạt
    await waitFor(() => {
      expect(screen.getByText('Chốt hàng loạt')).toBeTruthy();
    });
    await fireEvent.press(screen.getByText('Chốt hàng loạt'));
    expect(mockPush).toHaveBeenCalledWith({
      pathname: '/thu-phi/chi-so/hang-loat',
      params: { kyThang: '2026-12' },
    });

    // 2. Tab Phiếu phí (badge đếm riêng tháng 12 = 3 nháp + 2 chưa lập = 5) -> hiển thị trực tiếp Chưa lập, Lập nháp tất cả + Phát hành nhanh
    await fireEvent.press(screen.getByText('Phiếu phí (5)'));
    await waitFor(() => {
      expect(screen.getByText('Lập nháp tất cả (2 phòng)')).toBeTruthy();
      expect(screen.getByText('Phát hành nhanh (2 phiếu đủ chỉ số)')).toBeTruthy();
      expect(screen.getByText('Tất cả (5)')).toBeTruthy();
      expect(screen.getByText('Chưa lập (2)')).toBeTruthy();
      expect(screen.getByText('Tháng 11/2026 (1)')).toBeTruthy();
    });

    // Nhảy nhanh sang kỳ trước còn sót rồi quay lại tháng hiện tại
    await fireEvent.press(screen.getByText('Tháng 11/2026 (1)'));
    await waitFor(() => {
      expect(mockListPhieuByNhaTro).toHaveBeenCalledWith(mockRequest, 10, {
        kyThang: '2026-11',
      });
    });
    await fireEvent.press(screen.getByText('Về tháng này (Tháng 12/2026)'));
    await waitFor(() => {
      expect(screen.getByText('Lập nháp tất cả (2 phòng)')).toBeTruthy();
    });

    // Lọc Chưa lập & bấm trực tiếp thẻ phòng không qua popup
    await fireEvent.press(screen.getByText('Chưa lập (2)'));
    expect(screen.getByText('Phòng P104 (Dãy A)')).toBeTruthy();
    await fireEvent.press(screen.getByText('Phòng P104 (Dãy A)'));
    await waitFor(() => {
      expect(mockCreateManualPhieu).toHaveBeenCalledWith(mockRequest, 204, '2026-12');
    });
    expect(mockPush).toHaveBeenCalledWith('/thu-phi/phieu/99');

    await fireEvent.press(screen.getByText('Lập nháp tất cả (2 phòng)'));
    await waitFor(() => {
      expect(mockCreatePhieuBatch).toHaveBeenCalledWith(mockRequest, 10, {
        kyThang: '2026-12',
      });
    });

    await fireEvent.press(screen.getByText('Phát hành nhanh (2 phiếu đủ chỉ số)'));
    await waitFor(() => {
      expect(screen.getByText('Phát hành tất cả')).toBeTruthy();
    });
    await fireEvent.press(screen.getByText('Phát hành tất cả'));
    await waitFor(() => {
      expect(mockPublishPhieuBatch).toHaveBeenCalledWith(mockRequest, 10, {
        kyThang: '2026-12',
      });
    });

    // 3. Tab Công nợ -> Nhắc tất cả
    await fireEvent.press(screen.getByText(/^Công nợ/));
    await waitFor(() => {
      expect(screen.getByText('Nhắc tất cả (2 phiếu)')).toBeTruthy();
    });
    await fireEvent.press(screen.getByText('Nhắc tất cả (2 phiếu)'));
    await waitFor(() => {
      expect(screen.getByText('Gửi nhắc tất cả')).toBeTruthy();
    });
    await fireEvent.press(screen.getByText('Gửi nhắc tất cả'));
    await waitFor(() => {
      expect(mockSendDebtReminderBatch).toHaveBeenCalledWith(mockRequest, 10, [21, 22]);
    });
  });

  test('AddDichVuScreen chế độ onboarding=1 hiện nút Để sau đưa về Trang chủ', async () => {
    mockParams = { onboarding: '1' };
    mockListDichVu.mockResolvedValue({
      danhSach: [
        {
          maDichVu: 1,
          maNhaTro: 10,
          tenDichVu: 'Điện',
          loaiDichVu: LoaiDichVu.DIEN,
          cachTinh: CachTinhDichVu.THEO_CHI_SO,
          donViTinh: 'kWh',
          donGia: 3500,
          trangThai: 'DANG_DUNG',
          soHopDongDangApDung: 0,
          coTheXoa: true,
        },
      ],
    });

    await render(<AddDichVuScreen />);

    await waitFor(() => {
      expect(screen.getByText('Để sau')).toBeTruthy();
    });
    await fireEvent.press(screen.getByText('Để sau'));
    expect(mockReplace).toHaveBeenCalledWith('/trang-chu');
  });

  test('ThuPhiScreen hiển thị số đếm cho cả 4 tab (Chỉ số, Phiếu phí, Công nợ, Đối soát) ngay khi đứng ở tab Chỉ số', async () => {
    mockParams = {};
    mockListChiSo.mockResolvedValue({
      kyThang: '2026-12',
      danhSach: [
        makeChiSoItem({ maPhong: 101, tenPhong: 'P101', chiSoDienTruoc: 100, chiSoNuocTruoc: 20, daChot: false }),
        makeChiSoItem({ maPhong: 102, tenPhong: 'P102', chiSoDienTruoc: 120, chiSoNuocTruoc: 25, daChot: true }),
      ],
    });
    mockListPhieuByNhaTro.mockResolvedValue({
      danhSach: [
        makePhieu({ maPhieu: 11, trangThai: TrangThaiPhieuBaoPhi.NHAP }),
        makePhieu({ maPhieu: 12, maPhong: 102, tenPhong: 'P102', trangThai: TrangThaiPhieuBaoPhi.DA_PHAT_HANH }),
      ],
      hopDongChuaCoPhieu: [
        {
          maHopDong: 203,
          maPhong: 103,
          tenPhong: 'P103',
          khuDay: 'Dãy A',
          nguoiDungTen: 'Lê Văn C',
          kyPhieuTruocThangNhap: false,
        },
      ],
    });
    mockListCongNo.mockResolvedValue({
      tongCongNo: 3_700,
      soPhieuConNo: 1,
      soPhieuQuaHan: 1,
      danhSach: [],
    });
    mockListPendingTransferReports.mockResolvedValue({
      danhSach: [
        {
          maThanhToan: 901,
          maPhieu: 11,
          maThamChieu: 'PBP000011',
          kyThang: '2026-12',
          trangThaiPhieu: TrangThaiPhieuBaoPhi.DA_PHAT_HANH,
          tenPhong: 'P101',
          khuDay: 'Dãy A',
          nguoiDungTen: 'Nguyễn Văn A',
          tenNguoiTra: 'Nguyễn Văn A',
          soTien: 2_000,
          thoiDiemTao: '2026-12-10T05:00:00.000Z',
          tongTienPhieu: 2_000,
          soDaTraPhieu: 0,
          soConThieuPhieu: 2_000,
        },
      ],
    });
    mockListBankTransactions.mockResolvedValue({
      demTrangThai: { CAN_DOI_CHIEU: 1, DA_KHOP: 4, KHONG_GHI_NHAN: 0 },
      danhSach: [],
    });

    const firstRender = await render(<ThuPhiScreen />);

    await waitFor(() => {
      expect(screen.getByText('Chỉ số (1)')).toBeTruthy();
      expect(screen.getByText('Phiếu phí (2)')).toBeTruthy();
      expect(screen.getByText('Công nợ (1)')).toBeTruthy();
      expect(screen.getByText('Đối soát (2)')).toBeTruthy();
    });

    await fireEvent.press(screen.getByText('Đối soát (2)'));
    await waitFor(() => {
      expect(screen.getByText('Chỉ số (1)')).toBeTruthy();
      expect(screen.getByText('Phiếu phí (2)')).toBeTruthy();
      expect(screen.getByText('Đối soát (2)')).toBeTruthy();
      expect(screen.getByText('Báo chuyển khoản chờ duyệt (1)')).toBeTruthy();
      expect(screen.getByText('Cần đối chiếu (1)')).toBeTruthy();
    });
    await firstRender.unmount();

    mockParams = {};
    mockListChiSo.mockResolvedValue({ kyThang: '2026-12', danhSach: [] });
    mockListPhieuByNhaTro.mockResolvedValue({ danhSach: [], hopDongChuaCoPhieu: [] });
    mockListPendingTransferReports.mockResolvedValue({ danhSach: [] });
    mockListBankTransactions.mockResolvedValue({
      demTrangThai: { CAN_DOI_CHIEU: 1, DA_KHOP: 4, KHONG_GHI_NHAN: 0 },
      danhSach: [],
    });

    await render(<ThuPhiScreen />);
    await waitFor(() => {
      expect(screen.getByText('Chỉ số (0)')).toBeTruthy();
      expect(screen.getByText('Phiếu phí (0)')).toBeTruthy();
      expect(screen.getByText('Đối soát (1)')).toBeTruthy();
    });
  });
});
