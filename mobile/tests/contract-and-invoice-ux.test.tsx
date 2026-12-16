import {
  LoaiDoiTuongNhatKy,
  LoaiKhoan,
  LoaiPhieu,
  TrangThaiHopDong,
  TrangThaiPhieuBaoPhi,
  TrangThaiPhong,
  VaiTro,
} from '@lvtn/shared';
import { fireEvent, render, screen, waitFor } from '@testing-library/react-native';

import { AuditLogModal } from '@/components/audit-log-modal';
import HopDongDetailScreen from '@/app/(app)/hop-dong/[maHopDong]/index';
import SuaHopDongScreen from '@/app/(app)/hop-dong/[maHopDong]/sua';
import InvoiceDetailScreen from '@/app/(app)/thu-phi/phieu/[maPhieu]';
import type { PhieuDetailDto } from '@/lib/billing-api';
import type { HopDongDetailDto } from '@/lib/contract-api';

const mockRequest = jest.fn();
const mockGetHopDongDetail = jest.fn();
const mockUpdateHopDong = jest.fn();
const mockListDichVu = jest.fn();
const mockGetPhieuDetail = jest.fn();
const mockListChiSoByHopDong = jest.fn();
const mockSendDebtReminder = jest.fn();

let mockParams: Record<string, string> = { maHopDong: '12' };
let mockRole: VaiTro = VaiTro.CHU_TRO;

jest.mock('expo-router', () => ({
  useRouter: () => ({
    push: jest.fn(),
    replace: jest.fn(),
    back: jest.fn(),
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
    uploadImage: jest.fn(),
    session: {
      maTaiKhoan: 1,
      hoTen: 'Nguyễn Văn Sang',
      vaiTro: mockRole,
      vaiTroCoTheChuyen: [],
    },
  }),
}));

jest.mock('@/lib/contract-api', () => {
  const actual = jest.requireActual('@/lib/contract-api');
  return {
    ...actual,
    getHopDongDetail: (...args: unknown[]) => mockGetHopDongDetail(...args),
    updateHopDong: (...args: unknown[]) => mockUpdateHopDong(...args),
  };
});

jest.mock('@/lib/property-api', () => {
  const actual = jest.requireActual('@/lib/property-api');
  return {
    ...actual,
    listDichVu: (...args: unknown[]) => mockListDichVu(...args),
  };
});

jest.mock('@/lib/billing-api', () => {
  const actual = jest.requireActual('@/lib/billing-api');
  return {
    ...actual,
    getPhieuDetail: (...args: unknown[]) => mockGetPhieuDetail(...args),
    listChiSoByHopDong: (...args: unknown[]) => mockListChiSoByHopDong(...args),
    sendDebtReminder: (...args: unknown[]) => mockSendDebtReminder(...args),
  };
});

function buildContractDetail(vaiTroXem: 'CHU_TRO' | 'KHACH_THUE'): HopDongDetailDto {
  return {
    vaiTroXem,
    maHopDong: 12,
    maPhong: 5,
    phong: {
      maPhong: 5,
      maNhaTro: 2,
      tenPhong: 'A1',
      khuDay: 'Dãy 1',
      soNguoiToiDa: 2,
      trangThai: TrangThaiPhong.DANG_THUE,
      tenNhaTro: 'Sang',
      diaChiNhaTro: '123 Ninh Kiều',
    },
    ngayBatDau: '2026-12-05',
    ngayKetThuc: '2027-12-05',
    giaThue: 5000,
    tienCoc: 10000,
    ngayNhanCoc: '2026-12-05',
    dieuKhoanKhac: null,
    ghiChuBanGiaoNhan: null,
    ngayChamDut: null,
    ngayDuKienTra: null,
    ngayBanGiaoTra: null,
    ghiChuBanGiaoTra: null,
    trangThai: TrangThaiHopDong.DANG_HIEU_LUC,
    ngayTao: '2026-12-05T08:00:00.000Z',
    ngayCapNhat: '2026-12-05T08:00:00.000Z',
    coTheSuaChiSoDienBanDau: true,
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
        laBanThan: vaiTroXem === 'KHACH_THUE',
        hoTen: 'Nguyễn Minh Tuấn',
        soDienThoai: '0911111111',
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
}

function buildFirstMonthInvoice(dichVuCongToKySau: string[]): PhieuDetailDto {
  return {
    vaiTroXem: 'CHU_TRO',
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
    tongTien: 8000,
    soDaTra: 0,
    soConThieu: 8000,
    soTienDu: 0,
    daQuaHan: false,
    thieuChiSo: false,
    khoanThieuChiSo: [],
    daDieuChinh: false,
    coTheSuaDaPhatHanh: true,
    ngayBatDauHopDong: '2026-12-05',
    dichVuCongToKySau,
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
        noiDung: 'Tiền phòng kỳ lẻ (27 ngày × 5.000 đ / 31)',
        soLuong: 1,
        donGia: 4000,
        soTien: 4000,
        lyDoDieuChinh: null,
        thieuChiSo: false,
        hinhAnhCongTo: [],
      },
    ],
    thanhToan: [],
    nhatKyThayDoi: [],
  };
}

describe('SCR-27 room label & SCR-34 first-month metered service banner', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    mockListChiSoByHopDong.mockResolvedValue({ danhSach: [] });
  });

  test('SCR-27 Chủ trọ chỉ hiển thị "Phòng A1", không kèm tên nhà trọ sau tên phòng', async () => {
    mockRole = VaiTro.CHU_TRO;
    mockParams = { maHopDong: '12' };
    mockGetHopDongDetail.mockResolvedValue(buildContractDetail('CHU_TRO'));

    await render(<HopDongDetailScreen />);

    await waitFor(() => {
      expect(screen.getByText('Phòng A1')).toBeTruthy();
    });
    expect(screen.queryByText('Phòng A1 · Sang')).toBeNull();
    expect(screen.queryByText('Nhà trọ')).toBeNull();
  });

  test('SCR-27 Khách thuê vẫn thấy "Phòng A1" gọn và dòng Nhà trọ riêng', async () => {
    mockRole = VaiTro.KHACH_THUE;
    mockParams = { maHopDong: '12' };
    mockGetHopDongDetail.mockResolvedValue(buildContractDetail('KHACH_THUE'));

    await render(<HopDongDetailScreen />);

    await waitFor(() => {
      expect(screen.getByText('Phòng A1')).toBeTruthy();
    });
    expect(screen.queryByText('Phòng A1 · Sang')).toBeNull();
    expect(screen.getByText('Nhà trọ')).toBeTruthy();
    expect(screen.getByText('Sang')).toBeTruthy();
  });

  test('SCR-34 hiển thị thông báo giải thích dịch vụ công tơ sẽ tính ở kỳ sau trên phiếu tháng đầu và bỏ tên nhà trọ ở tiêu đề thẻ', async () => {
    mockRole = VaiTro.CHU_TRO;
    mockParams = { maPhieu: '16' };
    mockGetPhieuDetail.mockResolvedValue(buildFirstMonthInvoice(['Điện']));

    await render(<InvoiceDetailScreen />);

    await waitFor(() => {
      expect(
        screen.getByText(
          'Phiếu tháng đầu hợp đồng chỉ thu trước tiền phòng và các khoản cố định/theo suất. Điện (tính theo công tơ) sẽ chốt cuối tháng 12/2026 và tính vào phiếu tháng 01/2027 (hoặc khi thanh lý).',
        ),
      ).toBeTruthy();
    });
    expect(screen.getByText('Phòng A1')).toBeTruthy();
    expect(screen.queryByText('Sang')).toBeNull();
  });

  test('SCR-34 phiếu thanh lý hiển thị "Thanh lý hợp đồng" gọn, không ghép tên nhà trọ', async () => {
    mockRole = VaiTro.CHU_TRO;
    mockParams = { maPhieu: '16' };
    mockGetPhieuDetail.mockResolvedValue({
      ...buildFirstMonthInvoice([]),
      loaiPhieu: LoaiPhieu.THANH_LY,
    });

    await render(<InvoiceDetailScreen />);

    await waitFor(() => {
      expect(screen.getByText('Thanh lý hợp đồng')).toBeTruthy();
    });
    expect(screen.queryByText('Sang · Thanh lý hợp đồng')).toBeNull();
  });

  test('SCR-34 không hiển thị banner công tơ kỳ sau khi danh sách rỗng', async () => {
    mockRole = VaiTro.CHU_TRO;
    mockParams = { maPhieu: '16' };
    mockGetPhieuDetail.mockResolvedValue(buildFirstMonthInvoice([]));

    await render(<InvoiceDetailScreen />);

    await waitFor(() => {
      expect(screen.getByText('Chi tiết các khoản')).toBeTruthy();
    });
    expect(screen.queryByText(/Phiếu tháng đầu hợp đồng chỉ thu trước/)).toBeNull();
  });

  test('SCR-34 sau khi gửi Nhắc thanh toán đổi sang Đã gửi lời nhắc và khóa bấm đúp', async () => {
    mockRole = VaiTro.CHU_TRO;
    mockParams = { maPhieu: '16' };
    mockGetPhieuDetail.mockResolvedValue(buildFirstMonthInvoice([]));
    mockSendDebtReminder.mockResolvedValue({
      ok: true,
      maThongBao: 99,
      soNguoiNhan: 1,
      thoiDiemGui: '2026-12-06T09:30:00.000Z',
    });

    await render(<InvoiceDetailScreen />);

    await waitFor(() => {
      expect(screen.getByText('Nhắc thanh toán')).toBeTruthy();
    });

    await fireEvent.press(screen.getByText('Nhắc thanh toán'));
    await fireEvent.press(screen.getByText('Gửi nhắc'));

    await waitFor(() => {
      expect(mockSendDebtReminder).toHaveBeenCalledWith(mockRequest, 16);
      expect(screen.getByText('Đã gửi lời nhắc')).toBeTruthy();
    });

    expect(screen.queryByText('Nhắc thanh toán')).toBeNull();
    expect(screen.getByText(/Đã gửi lời nhắc lúc /)).toBeTruthy();
  });

  test('SCR-34 mở lại phiếu đã từng nhắc trước đó hiển thị Nhắc lại thanh toán và thời điểm gần nhất', async () => {
    mockRole = VaiTro.CHU_TRO;
    mockParams = { maPhieu: '16' };
    mockGetPhieuDetail.mockResolvedValue({
      ...buildFirstMonthInvoice([]),
      lanNhacNoGanNhat: '2026-12-06T09:30:00.000Z',
    });

    await render(<InvoiceDetailScreen />);

    await waitFor(() => {
      expect(screen.getByText('Nhắc lại thanh toán')).toBeTruthy();
    });
    expect(screen.getByText(/Đã gửi lời nhắc gần nhất: /)).toBeTruthy();
  });

  test('SCR-34 ẩn Mã tham chiếu VietQR ở trạng thái Nháp và hiển thị khi Đã phát hành cùng Còn thiếu', async () => {
    mockRole = VaiTro.CHU_TRO;
    mockParams = { maPhieu: '16' };
    mockGetPhieuDetail.mockResolvedValueOnce({
      ...buildFirstMonthInvoice([]),
      trangThai: TrangThaiPhieuBaoPhi.NHAP,
      ngayPhatHanh: null,
      soDaTra: 3000,
      soConThieu: 5000,
    });

    await render(<InvoiceDetailScreen />);

    await waitFor(() => {
      expect(screen.getAllByText('Còn thiếu').length).toBeGreaterThanOrEqual(1);
    });
    expect(screen.queryByText('Mã tham chiếu VietQR')).toBeNull();
    expect(screen.getAllByText('5.000 đ').length).toBeGreaterThanOrEqual(1);

    mockGetPhieuDetail.mockResolvedValueOnce({
      ...buildFirstMonthInvoice([]),
      trangThai: TrangThaiPhieuBaoPhi.DA_PHAT_HANH,
      soConThieu: 0,
      soDaTra: 8000,
    });

    await render(<InvoiceDetailScreen />);

    await waitFor(() => {
      expect(screen.getByText('Mã tham chiếu VietQR')).toBeTruthy();
    });
    expect(screen.getByText('PBP000016')).toBeTruthy();
    expect(screen.getAllByText('0 đ · Đã đủ').length).toBeGreaterThanOrEqual(1);
  });

  test('SCR-28 bắt buộc nhập lý do cập nhật hợp đồng và chặn trùng thành viên ở giao diện', async () => {
    mockRole = VaiTro.CHU_TRO;
    mockParams = { maHopDong: '12' };
    mockGetHopDongDetail.mockResolvedValue(buildContractDetail('CHU_TRO'));
    mockListDichVu.mockResolvedValue({ danhSach: [] });
    mockUpdateHopDong.mockResolvedValue({ hopDong: buildContractDetail('CHU_TRO'), ketQuaTaiKhoan: [] });

    await render(<SuaHopDongScreen />);

    await waitFor(() => {
      expect(screen.getByLabelText('Lý do cập nhật hợp đồng *')).toBeTruthy();
    });

    await fireEvent.press(screen.getByText('Lưu cập nhật hợp đồng'));
    expect(screen.getByText('Vui lòng nhập lý do cập nhật hợp đồng.')).toBeTruthy();
    expect(mockUpdateHopDong).not.toHaveBeenCalled();

    await fireEvent.changeText(
      screen.getByLabelText('Lý do cập nhật hợp đồng *'),
      'Cập nhật thông tin',
    );
    await fireEvent.press(screen.getByText('+ Thêm thành viên mới'));
    const nameInputs = screen.getAllByLabelText('Họ và tên *');
    await fireEvent.changeText(nameInputs[nameInputs.length - 1]!, '  nguyễn   minh tuấn ');
    await fireEvent.changeText(screen.getByLabelText('Số điện thoại (tùy chọn)'), '0911 111 111');
    await fireEvent.press(screen.getByText('Lưu cập nhật hợp đồng'));

    expect(screen.getByText(/Số điện thoại "0911111111" bị trùng/i)).toBeTruthy();
    expect(mockUpdateHopDong).not.toHaveBeenCalled();
  });

  test('SCR-62 AuditLogModal hiển thị chuyển đổi giữa ngày kết thúc và Không thời hạn', async () => {
    await render(
      <AuditLogModal
        visible
        onClose={jest.fn()}
        logs={[
          {
            maNhatKy: 1,
            maTaiKhoan: 1,
            tenNguoiThucHien: 'Nguyễn Văn Sang',
            loaiDoiTuong: LoaiDoiTuongNhatKy.HOP_DONG,
            lyDo: 'Chuyển sang không thời hạn',
            duLieuTruoc: { ngayKetThuc: '2027-12-05' },
            duLieuSau: { ngayKetThuc: null },
            ngayTao: '2026-12-13T08:00:00.000Z',
          },
          {
            maNhatKy: 2,
            maTaiKhoan: 1,
            tenNguoiThucHien: 'Nguyễn Văn Sang',
            loaiDoiTuong: LoaiDoiTuongNhatKy.HOP_DONG,
            lyDo: 'Chốt lại ngày kết thúc',
            duLieuTruoc: { ngayKetThuc: null },
            duLieuSau: { ngayKetThuc: '2028-12-05' },
            ngayTao: '2026-12-13T09:00:00.000Z',
          },
        ]}
      />,
    );

    expect(screen.getByText('• Ngày kết thúc: 05/12/2027 -> Không thời hạn')).toBeTruthy();
    expect(screen.getByText('• Ngày kết thúc: Không thời hạn -> 05/12/2028')).toBeTruthy();
  });
});
