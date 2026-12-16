import {
  CachTinhDichVu,
  LoaiDichVu,
  LoaiGhiNhanChiSo,
  LoaiYeuCauThanhVien,
  TrangThaiDichVu,
  TrangThaiDuyet,
  TrangThaiHopDong,
  TrangThaiPhong,
  VaiTro,
} from '@lvtn/shared';
import { fireEvent, render, screen, waitFor } from '@testing-library/react-native';

import HomeScreen from '@/app/(app)/(tabs)/trang-chu';
import HopDongDetailScreen from '@/app/(app)/hop-dong/[maHopDong]/index';
import RoomChiSoDetailScreen from '@/app/(app)/thu-phi/chi-so/[maPhong]';
import BatchChiSoScreen from '@/app/(app)/thu-phi/chi-so/hang-loat';
import { ChiSoTabView } from '@/components/thu-phi/chi-so-tab-view';
import { ApiError } from '@/lib/api';
import { currentKyThangVN, type ChiSoHistoryItemDto } from '@/lib/billing-api';
import { type HopDongDetailDto, type YeuCauThanhVienDto } from '@/lib/contract-api';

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
        hoTen: 'Khách Thuê Wave 4',
        soDienThoai: '0900000002',
      },
      vaiTro: mockRole,
      vaiTroCoTheChuyen: [],
    },
  }),
}));

jest.mock('@/lib/nha-tro-context', () => ({
  useNhaTro: () => ({
    selectedHouse: {
      maNhaTro: 10,
      tenNhaTro: 'Nhà trọ Wave 4',
      diaChi: '40 Đường Mới',
      ngayLapPhieu: 1,
      soNgayHanThanhToan: 5,
    },
    selectedHouseId: 10,
    houses: [{ maNhaTro: 10, tenNhaTro: 'Nhà trọ Wave 4' }],
    loading: false,
    error: '',
    refreshHouses: jest.fn().mockResolvedValue(true),
    openSwitcher: jest.fn(),
  }),
}));

const mockSubmitTenantChiSo = jest.fn();
const mockCreateYeuCauThanhVien = jest.fn();
const mockCancelYeuCauThanhVien = jest.fn();
const mockApproveYeuCauThanhVien = jest.fn();
const mockRejectYeuCauThanhVien = jest.fn();
const mockListChiSoByHopDong = jest.fn();
const mockGetHopDongDetail = jest.fn();
const mockListYeuCauThanhVienByHopDong = jest.fn();
const mockListYeuCauThanhVienByNhaTro = jest.fn();
const mockListChiSo = jest.fn();
const mockGetChiSoDetail = jest.fn();
const mockUpsertChiSoBatch = jest.fn();
const mockListPhong = jest.fn();
const mockGetPhongDetail = jest.fn();
const mockListDichVu = jest.fn();
const mockGetBankAccount = jest.fn();
const mockListCongNo = jest.fn();
const mockListPendingTransferReports = jest.fn();
const mockListBankTransactions = jest.fn();
const mockListHopDongKhachThue = jest.fn();
const mockListPhieuKhachThue = jest.fn();

jest.mock('@/lib/billing-api', () => {
  const actual = jest.requireActual('@/lib/billing-api');
  return {
    ...actual,
    listChiSo: (...args: unknown[]) => mockListChiSo(...args),
    getChiSoDetail: (...args: unknown[]) => mockGetChiSoDetail(...args),
    upsertChiSoBatch: (...args: unknown[]) => mockUpsertChiSoBatch(...args),
    listChiSoByHopDong: (...args: unknown[]) => mockListChiSoByHopDong(...args),
    submitTenantChiSo: (...args: unknown[]) => mockSubmitTenantChiSo(...args),
    listCongNo: (...args: unknown[]) => mockListCongNo(...args),
    listPendingTransferReports: (...args: unknown[]) => mockListPendingTransferReports(...args),
    listBankTransactions: (...args: unknown[]) => mockListBankTransactions(...args),
    listPhieuKhachThue: (...args: unknown[]) => mockListPhieuKhachThue(...args),
  };
});

jest.mock('@/lib/contract-api', () => {
  const actual = jest.requireActual('@/lib/contract-api');
  return {
    ...actual,
    getHopDongDetail: (...args: unknown[]) => mockGetHopDongDetail(...args),
    listHopDongKhachThue: (...args: unknown[]) => mockListHopDongKhachThue(...args),
    listYeuCauThanhVienByHopDong: (...args: unknown[]) => mockListYeuCauThanhVienByHopDong(...args),
    listYeuCauThanhVienByNhaTro: (...args: unknown[]) => mockListYeuCauThanhVienByNhaTro(...args),
    createYeuCauThanhVien: (...args: unknown[]) => mockCreateYeuCauThanhVien(...args),
    cancelYeuCauThanhVien: (...args: unknown[]) => mockCancelYeuCauThanhVien(...args),
    approveYeuCauThanhVien: (...args: unknown[]) => mockApproveYeuCauThanhVien(...args),
    rejectYeuCauThanhVien: (...args: unknown[]) => mockRejectYeuCauThanhVien(...args),
  };
});

jest.mock('@/lib/property-api', () => {
  const actual = jest.requireActual('@/lib/property-api');
  return {
    ...actual,
    listPhong: (...args: unknown[]) => mockListPhong(...args),
    getPhongDetail: (...args: unknown[]) => mockGetPhongDetail(...args),
    listDichVu: (...args: unknown[]) => mockListDichVu(...args),
    getBankAccount: (...args: unknown[]) => mockGetBankAccount(...args),
  };
});

function buildContractDetail(roleView: 'CHU_TRO' | 'KHACH_THUE'): HopDongDetailDto {
  return {
    vaiTroXem: roleView,
    maHopDong: 55,
    maPhong: 101,
    phong: {
      maPhong: 101,
      maNhaTro: 10,
      tenPhong: '401',
      khuDay: 'Tầng 4',
      soNguoiToiDa: 2,
      trangThai: TrangThaiPhong.DANG_THUE,
      tenNhaTro: 'Nhà trọ Wave 4',
      diaChiNhaTro: '40 Đường Mới',
    },
    chuTro: { hoTen: 'Chủ trọ Tâm', soDienThoai: '0900000001' },
    ngayBatDau: '2026-10-01',
    ngayKetThuc: '2027-10-01',
    giaThue: 3000000,
    tienCoc: 3000000,
    ngayNhanCoc: null,
    dieuKhoanKhac: null,
    ghiChuBanGiaoNhan: null,
    ngayChamDut: null,
    ngayDuKienTra: null,
    ngayBanGiaoTra: null,
    ghiChuBanGiaoTra: null,
    trangThai: TrangThaiHopDong.DANG_HIEU_LUC,
    ngayTao: '2026-10-01T00:00:00.000Z',
    ngayCapNhat: '2026-10-01T00:00:00.000Z',
    coTheSuaChiSoDienBanDau: false,
    coTheSuaChiSoNuocBanDau: false,
    dichVu: [
      {
        maDichVu: 1,
        tenDichVu: 'Điện',
        loaiDichVu: LoaiDichVu.DIEN,
        cachTinh: CachTinhDichVu.THEO_CHI_SO,
        donViTinh: 'kWh',
        donGia: 3500,
        trangThai: TrangThaiDichVu.DANG_DUNG,
        soSuat: 1,
      },
    ],
    chiSoBanDau: {
      maChiSo: 1,
      ngayGhi: '2026-10-01',
      chiSoDien: 100,
      chiSoNuoc: null,
      hinhAnhDien: [],
      hinhAnhNuoc: [],
    },
    chiSoTraPhong: null,
    phieuThanhLy: null,
    coPhieuThanhLyNhap: false,
    thanhVien: [
      {
        maThanhVien: 11,
        maTaiKhoan: 2,
        laBanThan: roleView === 'KHACH_THUE',
        hoTen: 'Khách Thuê Wave 4',
        soDienThoai: '0900000002',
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

describe('Đợt 4 Mobile — Khách gửi chỉ số & yêu cầu thành viên', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    mockParams = { maHopDong: '55' };
    mockRole = VaiTro.KHACH_THUE;
  });

  it('ChiSoTabView hiển thị badge Khách gửi · Chờ duyệt và Đã từ chối cùng số chờ duyệt', async () => {
    const ky = currentKyThangVN();
    await render(
      <ChiSoTabView
        kyThang={ky}
        items={[
          {
            maPhong: 101,
            tenPhong: '401',
            khuDay: 'Tầng 4',
            maHopDong: 55,
            nguoiDungTen: 'Nguyễn An',
            canDien: true,
            canNuoc: false,
            chiSoDienTruoc: 100,
            chiSoNuocTruoc: null,
            daChot: false,
            banGhi: {
              maChiSo: 88,
              maPhong: 101,
              maHopDong: null,
              loaiGhiNhan: LoaiGhiNhanChiSo.DINH_KY,
              kyThang: ky,
              ngayGhi: '2026-12-09',
              chiSoDien: 140,
              chiSoNuoc: null,
              hinhAnhDien: [],
              hinhAnhNuoc: [],
              trangThai: TrangThaiDuyet.CHO_DUYET,
              maNguoiGui: 2,
              tenNguoiGui: 'Nguyễn An',
              lyDoTuChoi: null,
              thoiDiemDuyet: null,
              coTheSua: true,
            },
          },
        ]}
        onOpenRoom={jest.fn()}
      />,
    );

    expect(screen.getByText(/1 chờ duyệt/)).toBeTruthy();
    expect(screen.getByText('Khách gửi · Chờ duyệt')).toBeTruthy();
    expect(screen.getByText(/Khách gửi: Nguyễn An/)).toBeTruthy();
  });

  it('SCR-60 Khách thuê gửi chỉ số & gửi yêu cầu thêm thành viên', async () => {
    mockRole = VaiTro.KHACH_THUE;
    mockGetHopDongDetail.mockResolvedValue(buildContractDetail('KHACH_THUE'));
    const history: ChiSoHistoryItemDto[] = [
      {
        maChiSo: 1,
        maPhong: 101,
        maHopDong: 55,
        loaiGhiNhan: LoaiGhiNhanChiSo.BAN_DAU,
        kyThang: null,
        ngayGhi: '2026-10-01',
        chiSoDien: 100,
        chiSoNuoc: null,
        chiSoDienTruoc: null,
        chiSoNuocTruoc: null,
        tieuThuDien: null,
        tieuThuNuoc: null,
        hinhAnhDien: [],
        hinhAnhNuoc: [],
        trangThai: TrangThaiDuyet.DA_DUYET,
        coTheSua: false,
      },
    ];
    mockListChiSoByHopDong.mockResolvedValue({ danhSach: history });
    mockListYeuCauThanhVienByHopDong.mockResolvedValue({ danhSach: [] });
    mockSubmitTenantChiSo.mockResolvedValue({ maChiSo: 90, trangThai: TrangThaiDuyet.CHO_DUYET });
    mockCreateYeuCauThanhVien.mockResolvedValue({
      yeuCau: {
        maYeuCau: 20,
        maHopDong: 55,
        maPhong: 101,
        tenPhong: '401',
        maNguoiGui: 2,
        tenNguoiGui: 'Khách Thuê Wave 4',
        loaiYeuCau: LoaiYeuCauThanhVien.THEM,
        maThanhVienMucTieu: null,
        tenThanhVienMucTieu: null,
        hoTen: 'Trần Bình',
        soDienThoai: '0911223344',
        ngaySinh: null,
        soGiayTo: null,
        queQuan: null,
        trangThai: TrangThaiDuyet.CHO_DUYET,
        lyDoTuChoi: null,
        thoiDiemTao: '2026-12-09T03:00:00.000Z',
        thoiDiemXuLy: null,
        coTheHuy: true,
      },
    });

    await render(<HopDongDetailScreen />);

    const sendMeterBtn = await screen.findByText('Gửi chỉ số');
    await fireEvent.press(sendMeterBtn);

    const dienInput = await screen.findByPlaceholderText('Nhập số công tơ điện');
    await fireEvent.changeText(dienInput, '155');
    await fireEvent.press(screen.getByText('Gửi chỉ số chờ duyệt'));

    await waitFor(() => {
      expect(mockSubmitTenantChiSo).toHaveBeenCalledWith(
        mockRequest,
        55,
        expect.objectContaining({ chiSoDien: 155 }),
      );
    });

    await fireEvent.press(screen.getByText('+ Thêm người'));
    const nameInput = await screen.findByPlaceholderText('Ví dụ: Nguyễn Văn B');
    await fireEvent.changeText(nameInput, 'Trần Bình');
    await fireEvent.press(screen.getByText('Gửi yêu cầu thêm'));

    await waitFor(() => {
      expect(mockCreateYeuCauThanhVien).toHaveBeenCalledWith(
        mockRequest,
        55,
        expect.objectContaining({
          loaiYeuCau: LoaiYeuCauThanhVien.THEM,
          hoTen: 'Trần Bình',
        }),
      );
    });
  });

  it('SCR-27 Chủ trọ duyệt yêu cầu vượt số người (409 -> xác nhận -> mở modal tài khoản 123456)', async () => {
    mockRole = VaiTro.CHU_TRO;
    mockGetHopDongDetail.mockResolvedValue(buildContractDetail('CHU_TRO'));
    mockListChiSoByHopDong.mockResolvedValue({ danhSach: [] });
    const reqItem: YeuCauThanhVienDto = {
      maYeuCau: 21,
      maHopDong: 55,
      maPhong: 101,
      tenPhong: '401',
      maNguoiGui: 2,
      tenNguoiGui: 'Khách Thuê Wave 4',
      loaiYeuCau: LoaiYeuCauThanhVien.THEM,
      maThanhVienMucTieu: null,
      tenThanhVienMucTieu: null,
      hoTen: 'Người Thứ Ba',
      soDienThoai: '0933445566',
      ngaySinh: null,
      soGiayTo: null,
      queQuan: null,
      trangThai: TrangThaiDuyet.CHO_DUYET,
      lyDoTuChoi: null,
      thoiDiemTao: '2026-12-09T03:00:00.000Z',
      thoiDiemXuLy: null,
      coTheHuy: false,
    };
    mockListYeuCauThanhVienByHopDong.mockResolvedValue({ danhSach: [reqItem] });
    mockApproveYeuCauThanhVien
      .mockRejectedValueOnce(
        new ApiError(409, 'VUOT_SO_NGUOI_TOI_DA', 'Vượt quá giới hạn 2 người của phòng. Tiếp tục?'),
      )
      .mockResolvedValueOnce({
        yeuCau: { ...reqItem, trangThai: TrangThaiDuyet.DA_DUYET },
        thanhVien: {
          maThanhVien: 12,
          maTaiKhoan: 99,
          hoTen: 'Người Thứ Ba',
          soDienThoai: '0933445566',
          ngaySinh: null,
          soGiayTo: null,
          queQuan: null,
          laNguoiDungTen: false,
          ngayRoi: null,
        },
        taiKhoanKhachThue: {
          hoTen: 'Người Thứ Ba',
          soDienThoai: '0933445566',
          trangThai: 'TAO_MOI',
          matKhauBanDau: '123456',
        },
      });

    await render(<HopDongDetailScreen />);

    const approveBtn = await screen.findByText('Duyệt');
    await fireEvent.press(approveBtn);

    const confirmBtn = await screen.findByText('Vẫn duyệt');
    await fireEvent.press(confirmBtn);

    await waitFor(() => {
      expect(mockApproveYeuCauThanhVien).toHaveBeenNthCalledWith(1, mockRequest, 21, false);
      expect(mockApproveYeuCauThanhVien).toHaveBeenNthCalledWith(2, mockRequest, 21, true);
    });
    expect(await screen.findByText('Mật khẩu ban đầu: 123456')).toBeTruthy();
  });

  it('SCR-11 Chủ trọ & SCR-53 Khách thuê hiển thị đúng khối Yêu cầu từ khách thuê và lối tắt gửi chỉ số', async () => {
    mockRole = VaiTro.CHU_TRO;
    mockListPhong.mockResolvedValue({
      thongKeTrangThai: { tongSo: 4, TRONG: 1, DA_GIU_CHO: 0, DANG_THUE: 3, TAM_NGUNG: 0 },
      danhSach: [],
    });
    mockListDichVu.mockResolvedValue({ danhSach: [{ trangThai: TrangThaiDichVu.DANG_DUNG }] });
    mockGetBankAccount.mockResolvedValue({ daThietLap: true });
    mockListCongNo.mockResolvedValue({ tongCongNo: 0, soPhieuConNo: 0, soPhieuQuaHan: 0 });
    mockListPendingTransferReports.mockResolvedValue({ danhSach: [] });
    mockListBankTransactions.mockResolvedValue({
      demTrangThai: { CAN_DOI_CHIEU: 0, DA_KHOP: 0, KHONG_GHI_NHAN: 0 },
    });
    mockListChiSo.mockImplementation(async (_req: unknown, _houseId: number, kyThang: string) => ({
      kyThang,
      soChoDuyet: kyThang === currentKyThangVN() ? 2 : 0,
      danhSach: [],
    }));
    mockListYeuCauThanhVienByNhaTro.mockResolvedValue({
      soChoDuyet: 1,
      danhSach: [{ maYeuCau: 30, maHopDong: 55, tenPhong: '401' }],
    });

    const renderedLandlord = await render(<HomeScreen />);
    expect(await screen.findByText('2 chỉ số điện nước chờ duyệt')).toBeTruthy();
    expect(screen.getByText('1 yêu cầu thành viên chờ duyệt')).toBeTruthy();
    await renderedLandlord.unmount();

    mockRole = VaiTro.KHACH_THUE;
    mockListHopDongKhachThue.mockResolvedValue({
      danhSach: [
        {
          maHopDong: 55,
          maPhong: 101,
          tenPhong: '401',
          khuDay: 'Tầng 4',
          tenNhaTro: 'Nhà trọ Wave 4',
          tenChuTro: 'Chủ trọ Tâm',
          soDienThoaiChuTro: '0900000001',
          ngayBatDau: '2026-10-01',
          ngayKetThuc: '2027-10-01',
          ngayChamDut: null,
          ngayDuKienTra: null,
          giaThue: 3000000,
          tienCoc: 3000000,
          trangThai: TrangThaiHopDong.DANG_HIEU_LUC,
          nguoiDungTen: 'Khách Thuê Wave 4',
          soThanhVienDangO: 1,
        },
      ],
    });
    mockListPhieuKhachThue.mockResolvedValue({ danhSach: [] });

    await render(<HomeScreen />);
    const shortcut = await screen.findByText('Gửi chỉ số điện nước');
    await fireEvent.press(shortcut);
    expect(mockPush).toHaveBeenCalledWith('/hop-dong/55?action=gui-chi-so');
  });

  it('Chốt hàng loạt loại phòng CHO_DUYET kèm banner và bỏ qua phòng TU_CHOI để trống không chặn lưu', async () => {
    mockRole = VaiTro.CHU_TRO;
    mockParams = { kyThang: '2026-12' };
    mockListChiSo.mockResolvedValue({
      kyThang: '2026-12',
      soChoDuyet: 1,
      danhSach: [
        {
          maPhong: 401,
          tenPhong: 'P401',
          khuDay: 'Tầng 4',
          maHopDong: 55,
          nguoiDungTen: 'Khách A',
          canDien: true,
          canNuoc: true,
          chiSoDienTruoc: 100,
          chiSoNuocTruoc: 20,
          daChot: false,
          banGhi: {
            maChiSo: 701,
            kyThang: '2026-12',
            ngayGhi: '2026-12-08',
            chiSoDien: 120,
            chiSoNuoc: 24,
            hinhAnhDien: [],
            hinhAnhNuoc: [],
            coTheSua: true,
            trangThai: TrangThaiDuyet.CHO_DUYET,
            maNguoiGui: 2,
            tenNguoiGui: 'Khách A',
            lyDoTuChoi: null,
            thoiDiemDuyet: null,
          },
        },
        {
          maPhong: 402,
          tenPhong: 'P402',
          khuDay: 'Tầng 4',
          maHopDong: 56,
          nguoiDungTen: 'Khách B',
          canDien: true,
          canNuoc: true,
          chiSoDienTruoc: 140,
          chiSoNuocTruoc: 22,
          daChot: false,
          banGhi: {
            maChiSo: 702,
            kyThang: '2026-12',
            ngayGhi: '2026-12-08',
            chiSoDien: 150,
            chiSoNuoc: 25,
            hinhAnhDien: [],
            hinhAnhNuoc: [],
            coTheSua: true,
            trangThai: TrangThaiDuyet.TU_CHOI,
            maNguoiGui: 3,
            tenNguoiGui: 'Khách B',
            lyDoTuChoi: 'Mờ số',
            thoiDiemDuyet: '2026-12-08T05:00:00.000Z',
          },
        },
        {
          maPhong: 403,
          tenPhong: 'P403',
          khuDay: 'Tầng 4',
          maHopDong: 57,
          nguoiDungTen: 'Khách C',
          canDien: true,
          canNuoc: true,
          chiSoDienTruoc: 200,
          chiSoNuocTruoc: 30,
          daChot: false,
          banGhi: null,
        },
      ],
    });
    mockUpsertChiSoBatch.mockResolvedValue({ ok: true, soCapNhat: 1, kyThang: '2026-12' });

    await render(<BatchChiSoScreen />);

    expect(
      await screen.findByText(
        'Đã ẩn 1 phòng đang có chỉ số khách gửi chờ duyệt. Vui lòng mở từng phòng ở mục Chỉ số để kiểm tra và duyệt.',
      ),
    ).toBeTruthy();
    expect(screen.queryByText(/P401/)).toBeNull();
    expect(screen.getByText(/P402/)).toBeTruthy();

    await fireEvent.changeText(screen.getByLabelText('Chỉ số điện Phòng P403'), '220');
    await fireEvent.changeText(screen.getByLabelText('Chỉ số nước Phòng P403'), '35');
    await fireEvent.press(await screen.findByText('Lưu 1 phòng đã nhập'));

    await waitFor(() => {
      expect(mockUpsertChiSoBatch).toHaveBeenCalledWith(mockRequest, 10, {
        kyThang: '2026-12',
        danhSach: [{ maPhong: 403, chiSoDien: 220, chiSoNuoc: 35 }],
      });
    });
  });

  it('SCR-32 hiển thị chỉ số lịch sử phòng trống và xóa sạch ảnh/số cũ khi mở lại bản ghi TU_CHOI', async () => {
    mockRole = VaiTro.CHU_TRO;
    mockParams = { maPhong: '101', kyThang: '2026-12' };
    mockListChiSo.mockResolvedValue({
      kyThang: '2026-12',
      soChoDuyet: 0,
      danhSach: [
        {
          maPhong: 101,
          tenPhong: '401',
          khuDay: 'Tầng 4',
          maHopDong: null,
          nguoiDungTen: null,
          canDien: false,
          canNuoc: false,
          chiSoDienTruoc: 280,
          chiSoNuocTruoc: 38,
          daChot: true,
          banGhi: {
            maChiSo: 88,
            kyThang: '2026-12',
            ngayGhi: '2026-12-05',
            chiSoDien: 310,
            chiSoNuoc: 42,
            hinhAnhDien: [],
            hinhAnhNuoc: [],
            coTheSua: false,
            trangThai: TrangThaiDuyet.DA_DUYET,
            maNguoiGui: null,
            tenNguoiGui: null,
            lyDoTuChoi: null,
            thoiDiemDuyet: null,
          },
        },
      ],
    });
    mockGetChiSoDetail.mockResolvedValue({
      maChiSo: 88,
      maPhong: 101,
      tenPhong: '401',
      kyThang: '2026-12',
      ngayGhi: '2026-12-05',
      chiSoDien: 310,
      chiSoNuoc: 42,
      hinhAnhDien: [],
      hinhAnhNuoc: [],
      chiSoDienTruoc: 280,
      chiSoNuocTruoc: 38,
      chiSoDienSau: null,
      chiSoNuocSau: null,
      coTheSua: false,
      trangThai: TrangThaiDuyet.DA_DUYET,
      maNguoiGui: null,
      tenNguoiGui: null,
      lyDoTuChoi: null,
      thoiDiemDuyet: null,
      nhatKyThayDoi: [],
    });

    const vacantRender = await render(<RoomChiSoDetailScreen />);
    expect(await screen.findByDisplayValue('310')).toBeTruthy();
    expect(screen.getByDisplayValue('42')).toBeTruthy();
    await vacantRender.unmount();

    mockListChiSo.mockResolvedValue({
      kyThang: '2026-12',
      soChoDuyet: 0,
      danhSach: [
        {
          maPhong: 101,
          tenPhong: '401',
          khuDay: 'Tầng 4',
          maHopDong: 55,
          nguoiDungTen: 'Khách A',
          canDien: true,
          canNuoc: true,
          chiSoDienTruoc: 280,
          chiSoNuocTruoc: 38,
          daChot: false,
          banGhi: {
            maChiSo: 89,
            kyThang: '2026-12',
            ngayGhi: '2026-12-05',
            chiSoDien: 350,
            chiSoNuoc: 48,
            hinhAnhDien: ['/uploads/chi-so/old-e.jpg'],
            hinhAnhNuoc: ['/uploads/chi-so/old-w.jpg'],
            coTheSua: true,
            trangThai: TrangThaiDuyet.TU_CHOI,
            maNguoiGui: 2,
            tenNguoiGui: 'Khách A',
            lyDoTuChoi: 'Mờ số',
            thoiDiemDuyet: '2026-12-08T05:00:00.000Z',
          },
        },
      ],
    });
    mockGetChiSoDetail.mockResolvedValue({
      maChiSo: 89,
      maPhong: 101,
      tenPhong: '401',
      kyThang: '2026-12',
      ngayGhi: '2026-12-05',
      chiSoDien: 350,
      chiSoNuoc: 48,
      hinhAnhDien: ['/uploads/chi-so/old-e.jpg'],
      hinhAnhNuoc: ['/uploads/chi-so/old-w.jpg'],
      chiSoDienTruoc: 280,
      chiSoNuocTruoc: 38,
      chiSoDienSau: null,
      chiSoNuocSau: null,
      coTheSua: true,
      trangThai: TrangThaiDuyet.TU_CHOI,
      maNguoiGui: 2,
      tenNguoiGui: 'Khách A',
      lyDoTuChoi: 'Mờ số',
      thoiDiemDuyet: '2026-12-08T05:00:00.000Z',
      nhatKyThayDoi: [],
    });

    await render(<RoomChiSoDetailScreen />);
    expect(await screen.findAllByText('Thư viện (0/5)')).toHaveLength(2);
    expect(screen.queryByDisplayValue('350')).toBeNull();
    expect(screen.queryByDisplayValue('48')).toBeNull();
  });
});
