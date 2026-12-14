import {
  BILLING_CONFIG,
  LoaiKhoan,
  LoaiPhieu,
  TrangThaiPhieuBaoPhi,
} from '@lvtn/shared';
import { fireEvent, render, screen, waitFor } from '@testing-library/react-native';

import { InvoiceAdjustModal } from '@/components/invoice-adjust-modal';
import type { PhieuDetailDto } from '@/lib/billing-api';

const mockAdjustIssuedPhieu = jest.fn();
const mockUpdateDraftPhieu = jest.fn();
const mockRequest = jest.fn();

jest.mock('@/lib/auth', () => ({
  useAuth: () => ({
    request: mockRequest,
  }),
}));

jest.mock('@/lib/billing-api', () => {
  const actual = jest.requireActual('@/lib/billing-api');
  return {
    ...actual,
    adjustIssuedPhieu: (...args: unknown[]) => mockAdjustIssuedPhieu(...args),
    updateDraftPhieu: (...args: unknown[]) => mockUpdateDraftPhieu(...args),
  };
});

function createIssuedInvoice(): PhieuDetailDto {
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
    tenPhong: 'Phòng A9',
    khuDay: 'Dãy 1',
    tenNhaTro: 'Nhà trọ An Bình',
    nguoiDungTen: 'Lâm Bảo Châu',
    coTaiKhoanNhanNhacNo: true,
    tongTien: 1500000,
    soDaTra: 0,
    soConThieu: 1500000,
    soTienDu: 0,
    daQuaHan: false,
    thieuChiSo: false,
    khoanThieuChiSo: [],
    daDieuChinh: false,
    coTheSuaDaPhatHanh: true,
    vaiTroXem: 'CHU_TRO',
    ngayBatDauHopDong: '2026-01-01',
    thanhToan: [],
    nhatKyThayDoi: [],
    chiTietPhieu: [
      {
        maChiTiet: 101,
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
        donGia: 1500000,
        soTien: 1500000,
        lyDoDieuChinh: null,
        thieuChiSo: false,
        hinhAnhCongTo: [],
      },
    ],
  };
}

describe('InvoiceAdjustModal validation & submission (RNTL)', () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  test('bắt buộc nhập lý do trên phiếu đã phát hành, kiểm tra số tiền 0 và gửi điều chỉnh âm hợp lệ', async () => {
    const invoice = createIssuedInvoice();
    const updatedInvoice: PhieuDetailDto = {
      ...invoice,
      tongTien: 1450000,
      soConThieu: 1450000,
      daDieuChinh: true,
    };
    mockAdjustIssuedPhieu.mockResolvedValue(updatedInvoice);

    const onClose = jest.fn();
    const onSaved = jest.fn();

    await render(
      <InvoiceAdjustModal
        visible
        invoice={invoice}
        onClose={onClose}
        onSaved={onSaved}
      />,
    );

    expect(screen.getByText('Phòng A9 · Tháng 12/2026')).toBeTruthy();

    // Thiếu lý do tổng thể khi chỉnh sửa phiếu đã phát hành
    await fireEvent.press(screen.getByText('Lưu thay đổi'));
    expect(screen.getByText('Chỉnh sửa phiếu đã phát hành bắt buộc phải nhập lý do.')).toBeTruthy();
    expect(mockAdjustIssuedPhieu).not.toHaveBeenCalled();

    // Nhập lý do tổng thể + thêm dòng điều chỉnh mới
    await fireEvent.changeText(
      screen.getByPlaceholderText('Ví dụ: Điều chỉnh nhầm chỉ số điện'),
      'Giảm trừ sự cố mất nước',
    );
    await fireEvent.press(screen.getByText('+ Dòng điều chỉnh mới'));

    const noiDungInput = screen.getByPlaceholderText('Ví dụ: Bù trừ tiền điện kỳ trước');
    const soTienInput = screen.getByPlaceholderText('Ví dụ: 200.000 hoặc -50.000');
    const lyDoDongInput = screen.getByPlaceholderText('Nhập lý do rõ ràng');

    // Kiểm tra biên số tiền = 0 bị từ chối
    await fireEvent.changeText(noiDungInput, 'Hỗ trợ tiền nước');
    await fireEvent.changeText(soTienInput, '0');
    await fireEvent.changeText(lyDoDongInput, 'Thỏa thuận hỗ trợ');
    await fireEvent.press(screen.getByText('Lưu thay đổi'));
    expect(
      screen.getByText('Số tiền của dòng "Hỗ trợ tiền nước" phải là số nguyên đồng khác 0.'),
    ).toBeTruthy();
    expect(mockAdjustIssuedPhieu).not.toHaveBeenCalled();

    // Điều chỉnh giảm hợp lệ -50.000 đ
    await fireEvent.changeText(soTienInput, '-50000');
    await fireEvent.press(screen.getByText('Lưu thay đổi'));

    await waitFor(() => {
      expect(mockAdjustIssuedPhieu).toHaveBeenCalledWith(mockRequest, 42, {
        lyDo: 'Giảm trừ sự cố mất nước',
        ghiChu: null,
        capNhatDong: undefined,
        dieuChinhXoa: undefined,
        dieuChinhThem: [
          {
            noiDung: 'Hỗ trợ tiền nước',
            soTien: -50000,
            lyDoDieuChinh: 'Thỏa thuận hỗ trợ',
          },
        ],
      });
    });
    expect(onSaved).toHaveBeenCalledWith(updatedInvoice);
  });

  test('tự dùng lý do của khoản điều chỉnh nếu để trống lý do chỉnh sửa phiếu', async () => {
    const invoice = createIssuedInvoice();
    const updatedInvoice: PhieuDetailDto = {
      ...invoice,
      tongTien: 1501000,
      soConThieu: 1501000,
      daDieuChinh: true,
    };
    mockAdjustIssuedPhieu.mockResolvedValue(updatedInvoice);

    const onSaved = jest.fn();
    await render(
      <InvoiceAdjustModal visible invoice={invoice} onClose={jest.fn()} onSaved={onSaved} />,
    );

    await fireEvent.press(screen.getByText('+ Công nợ tồn trước khi dùng app'));
    expect(
      screen.getByText('Lý do chỉnh sửa phiếu (tự lấy từ khoản điều chỉnh nếu để trống)'),
    ).toBeTruthy();

    await fireEvent.changeText(
      screen.getByPlaceholderText('Ví dụ: 200.000 hoặc -50.000'),
      '1000',
    );
    await fireEvent.press(screen.getByText('Lưu thay đổi'));

    await waitFor(() => {
      expect(mockAdjustIssuedPhieu).toHaveBeenCalledWith(mockRequest, 42, {
        lyDo: 'Chốt công nợ cũ từ sổ tay',
        ghiChu: null,
        capNhatDong: undefined,
        dieuChinhXoa: undefined,
        dieuChinhThem: [
          {
            noiDung: BILLING_CONFIG.EXISTING_DEBT_LABEL,
            soTien: 1000,
            lyDoDieuChinh: 'Chốt công nợ cũ từ sổ tay',
          },
        ],
      });
    });
    expect(onSaved).toHaveBeenCalledWith(updatedInvoice);
  });

  test('chỉ hiện ô Lý do thay đổi ở từng dòng khi số tiền thay đổi hoặc đã có lý do', async () => {
    const invoice = createIssuedInvoice();
    await render(
      <InvoiceAdjustModal visible invoice={invoice} onClose={jest.fn()} onSaved={jest.fn()} />,
    );

    expect(screen.queryByText('Lý do thay đổi (bắt buộc)')).toBeNull();

    await fireEvent.changeText(screen.getByDisplayValue('1.500.000'), '1200000');
    expect(screen.getByText('Lý do thay đổi (bắt buộc)')).toBeTruthy();
  });

  test('nháp thanh lý dùng 1 ScrollView duy nhất, không bắt buộc lý do sửa dịch vụ và hỗ trợ nút điền nhanh Phạt mất cọc', async () => {
    const draft: PhieuDetailDto = {
      ...createIssuedInvoice(),
      maPhieu: 99,
      loaiPhieu: LoaiPhieu.THANH_LY,
      trangThai: TrangThaiPhieuBaoPhi.NHAP,
      tongTien: -1500,
      soConThieu: 0,
      chiTietPhieu: [
        {
          maChiTiet: 201,
          maDichVu: 10,
          maSuCo: null,
          maChiSo: null,
          chiSoCu: null,
          chiSoMoi: null,
          loaiKhoan: LoaiKhoan.DICH_VU,
          cachTinh: null,
          loaiDichVu: null,
          donViTinh: 'phòng',
          noiDung: 'Wifi',
          soLuong: 1,
          donGia: 500,
          soTien: 500,
          lyDoDieuChinh: null,
          thieuChiSo: false,
          hinhAnhCongTo: [],
        },
        {
          maChiTiet: 202,
          maDichVu: null,
          maSuCo: null,
          maChiSo: null,
          chiSoCu: null,
          chiSoMoi: null,
          loaiKhoan: LoaiKhoan.KHAU_TRU_COC,
          cachTinh: null,
          loaiDichVu: null,
          donViTinh: null,
          noiDung: 'Khấu trừ tiền cọc',
          soLuong: 1,
          donGia: -2000,
          soTien: -2000,
          lyDoDieuChinh: null,
          thieuChiSo: false,
          hinhAnhCongTo: [],
        },
      ],
    };
    const updatedDraft: PhieuDetailDto = { ...draft, tongTien: 0, soConThieu: 0 };
    mockUpdateDraftPhieu.mockResolvedValue(updatedDraft);
    const onSaved = jest.fn();

    const view = await render(
      <InvoiceAdjustModal visible invoice={draft} onClose={jest.fn()} onSaved={onSaved} />,
    );

    const dragDismissScrolls = view.container.queryAll(
      (node) => node.props.keyboardDismissMode === 'on-drag',
    );
    expect(dragDismissScrolls).toHaveLength(1);

    await fireEvent.changeText(screen.getByDisplayValue('500'), '');
    await fireEvent.press(screen.getByText('Lưu thay đổi'));
    expect(screen.getByText('Số tiền của "Wifi" phải là số nguyên không âm.')).toBeTruthy();
    expect(mockUpdateDraftPhieu).not.toHaveBeenCalled();

    // Sửa về 0 đ trên phiếu nháp KHÔNG bắt buộc nhập lý do + bấm nút điền nhanh Phạt mất cọc
    await fireEvent.changeText(screen.getByLabelText('Số tiền mới (đồng)'), '0');
    expect(screen.getByLabelText('Lý do thay đổi (tùy chọn)')).toBeTruthy();
    await fireEvent.press(screen.getByText('+ Phạt mất cọc (2.000 đ)'));
    await fireEvent.press(screen.getByText('Lưu thay đổi'));

    await waitFor(() => {
      expect(mockUpdateDraftPhieu).toHaveBeenCalledWith(mockRequest, 99, {
        ghiChu: null,
        dichVuCapNhat: [
          {
            maChiTiet: 201,
            soTien: 0,
            lyDoDieuChinh: null,
          },
        ],
        dieuChinhCapNhat: undefined,
        dieuChinhThem: [
          {
            noiDung: 'Phạt mất cọc hợp đồng',
            soTien: 2000,
            lyDoDieuChinh: 'Khách vi phạm thỏa thuận hợp đồng, không hoàn trả tiền cọc',
          },
        ],
        dieuChinhXoa: undefined,
      });
    });
    expect(onSaved).toHaveBeenCalledWith(updatedDraft);
  });
});
