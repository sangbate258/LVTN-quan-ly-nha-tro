import { LoaiKhoan, LoaiPhieu, TrangThaiDoiChieu, TrangThaiPhieuBaoPhi, TrangThaiThanhToan, HinhThucThanhToan } from '@lvtn/shared';
import { act, fireEvent, render, screen, waitFor } from '@testing-library/react-native';
import * as ImagePicker from 'expo-image-picker';

import BankAccountScreen from '@/app/(app)/tai-khoan-ngan-hang';
import { AddThuChiModal } from '@/components/add-thu-chi-modal';
import { BankPickerModal } from '@/components/bank-picker-modal';
import { CashPaymentModal } from '@/components/cash-payment-modal';
import { CheckoutDateModal } from '@/components/checkout-date-modal';
import { InvoiceAdjustModal } from '@/components/invoice-adjust-modal';
import { ReconcileTxModal } from '@/components/reconcile-tx-modal';
import { ReportTransferModal } from '@/components/report-transfer-modal';
import { DoiSoatTabView } from '@/components/thu-phi/doi-soat-tab-view';
import { PhieuPhiTabView } from '@/components/thu-phi/phieu-phi-tab-view';
import { TransferReviewModal } from '@/components/transfer-review-modal';
import { ApiError } from '@/lib/api';
import type {
  BankTransactionDto,
  PendingTransferReportDto,
  PhieuDetailDto,
  PhieuSummaryDto,
  ReconcileSuggestionsDto,
} from '@/lib/billing-api';

const mockRequest = jest.fn();
const mockUploadImage = jest.fn();
const mockReAuth = jest.fn();
const mockAdjustIssuedPhieu = jest.fn();
const mockConfirmTransferReport = jest.fn();
const mockRejectTransferReport = jest.fn();
const mockGetReconcileSuggestions = jest.fn();
const mockReconcileBankTransaction = jest.fn();
const mockReportTransferProof = jest.fn();
const mockSetLandlordTerminationDate = jest.fn();
const mockRecordCashPayment = jest.fn();
const mockCreateThuChi = jest.fn();

jest.mock('@/lib/auth', () => ({
  useAuth: () => ({
    request: mockRequest,
    uploadImage: mockUploadImage,
    account: {
      reAuth: (...args: unknown[]) => mockReAuth(...args),
    },
  }),
}));

jest.mock('@/lib/billing-api', () => {
  const actual = jest.requireActual('@/lib/billing-api');
  return {
    ...actual,
    adjustIssuedPhieu: (...args: unknown[]) => mockAdjustIssuedPhieu(...args),
    confirmTransferReport: (...args: unknown[]) => mockConfirmTransferReport(...args),
    rejectTransferReport: (...args: unknown[]) => mockRejectTransferReport(...args),
    getReconcileSuggestions: (...args: unknown[]) => mockGetReconcileSuggestions(...args),
    reconcileBankTransaction: (...args: unknown[]) => mockReconcileBankTransaction(...args),
    reportTransferProof: (...args: unknown[]) => mockReportTransferProof(...args),
    recordCashPayment: (...args: unknown[]) => mockRecordCashPayment(...args),
  };
});

jest.mock('@/lib/contract-api', () => {
  const actual = jest.requireActual('@/lib/contract-api');
  return {
    ...actual,
    setLandlordTerminationDate: (...args: unknown[]) => mockSetLandlordTerminationDate(...args),
  };
});

jest.mock('@/lib/operations-api', () => {
  const actual = jest.requireActual('@/lib/operations-api');
  return {
    ...actual,
    createThuChi: (...args: unknown[]) => mockCreateThuChi(...args),
  };
});

function sampleIssuedInvoice(): PhieuDetailDto {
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

function sampleTransferReport(): PendingTransferReportDto {
  return {
    maThanhToan: 77,
    maPhieu: 42,
    maThamChieu: 'PBP000042',
    kyThang: '2026-12',
    trangThaiPhieu: TrangThaiPhieuBaoPhi.DA_PHAT_HANH,
    tenPhong: 'A9',
    khuDay: 'Dãy 1',
    nguoiDungTen: 'Lâm Bảo Châu',
    tongTienPhieu: 1500000,
    soDaTraPhieu: 0,
    soConThieuPhieu: 1500000,
    hinhThuc: HinhThucThanhToan.CHUYEN_KHOAN,
    soTien: 1500000,
    trangThai: TrangThaiThanhToan.CHO_XAC_NHAN,
    thoiDiemTao: '2026-12-06T10:00:00.000Z',
    hinhAnhChungTu: null,
    tenNguoiTra: 'Lâm Bảo Châu',
    lyDoTuChoi: null,
    thoiDiemXacNhan: null,
    ghiChu: null,
  };
}

function sampleBankTx(): BankTransactionDto {
  return {
    maGiaoDich: 88,
    maGiaoDichNganHang: 'FT999888',
    soTien: 1500000,
    thoiDiemGiaoDich: '2026-12-06T10:05:00.000Z',
    noiDungChuyenKhoan: 'CHUYEN KHOAN PBP000042',
    maThamChieuGoiY: 'PBP000042',
    trangThaiDoiChieu: TrangThaiDoiChieu.CAN_DOI_CHIEU,
    lyDo: 'Trùng khoản đã xác nhận',
    maThanhToan: null,
    thanhToanLienKet: null,
  };
}

async function pressButtonTwiceSync(label: string) {
  type FiberNode = { memoizedProps?: { onPress?: () => void }; return?: FiberNode | null } | null | undefined;
  const btn = screen.getByRole('button', { name: label });
  let fiber = (btn as unknown as { unstable_fiber?: FiberNode }).unstable_fiber;
  while (fiber && typeof fiber.memoizedProps?.onPress !== 'function') {
    fiber = fiber.return;
  }
  const onPress = fiber?.memoizedProps?.onPress;
  if (!onPress) throw new Error(`Không tìm thấy onPress cho nút "${label}"`);
  await act(async () => {
    onPress();
    onPress();
  });
}

describe('Chặn bấm đúp đồng bộ trên các modal thanh toán / điều chỉnh', () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  test('InvoiceAdjustModal chỉ gọi API 1 lần khi bấm Lưu liên tiếp trước khi re-render', async () => {
    let resolveSave!: (inv: PhieuDetailDto) => void;
    const invoice = sampleIssuedInvoice();
    mockAdjustIssuedPhieu.mockImplementation(
      () =>
        new Promise<PhieuDetailDto>((resolve) => {
          resolveSave = resolve;
        }),
    );

    const onSaved = jest.fn();
    await render(
      <InvoiceAdjustModal visible invoice={invoice} onClose={jest.fn()} onSaved={onSaved} />,
    );

    await fireEvent.changeText(
      screen.getByPlaceholderText('Ví dụ: Điều chỉnh nhầm chỉ số điện'),
      'Cập nhật ghi chú',
    );
    await fireEvent.changeText(screen.getByPlaceholderText('Ghi chú hiển thị trên phiếu (không bắt buộc)'), 'Đã kiểm tra');

    await pressButtonTwiceSync('Lưu thay đổi');

    expect(mockAdjustIssuedPhieu).toHaveBeenCalledTimes(1);
    await act(async () => {
      resolveSave(invoice);
    });
    await waitFor(() => expect(onSaved).toHaveBeenCalledTimes(1));
  });

  test('TransferReviewModal chặn bấm đúp nút xác nhận và nút từ chối', async () => {
    let resolveConfirm!: () => void;
    mockConfirmTransferReport.mockImplementation(
      () =>
        new Promise<unknown>((resolve) => {
          resolveConfirm = () => resolve({});
        }),
    );

    const onDone = jest.fn();
    const view = await render(
      <TransferReviewModal
        visible
        report={sampleTransferReport()}
        onClose={jest.fn()}
        onDone={onDone}
      />,
    );

    await pressButtonTwiceSync('Xác nhận đã nhận 1.500.000 đ');
    expect(mockConfirmTransferReport).toHaveBeenCalledTimes(1);
    await act(async () => {
      resolveConfirm();
    });
    await waitFor(() => expect(onDone).toHaveBeenCalledTimes(1));
    await view.unmount();

    // Kiểm tra nhánh Từ chối
    let resolveReject!: () => void;
    mockRejectTransferReport.mockImplementation(
      () =>
        new Promise<unknown>((resolve) => {
          resolveReject = () => resolve({});
        }),
    );
    const onDoneReject = jest.fn();
    await render(
      <TransferReviewModal
        visible
        report={sampleTransferReport()}
        onClose={jest.fn()}
        onDone={onDoneReject}
      />,
    );
    await fireEvent.press(screen.getByText('Từ chối báo chuyển khoản'));
    await fireEvent.changeText(
      screen.getByPlaceholderText('Ví dụ: Chưa thấy tiền vào tài khoản hoặc trùng giao dịch tự động'),
      'Chưa nhận được tiền',
    );
    await pressButtonTwiceSync('Xác nhận từ chối');
    expect(mockRejectTransferReport).toHaveBeenCalledTimes(1);
    await act(async () => {
      resolveReject();
    });
    await waitFor(() => expect(onDoneReject).toHaveBeenCalledTimes(1));
  });

  test('ReconcileTxModal chặn bấm đúp nút Xác nhận đối chiếu', async () => {
    const suggestions: ReconcileSuggestionsDto = {
      giaoDich: {
        maGiaoDich: 88,
        maGiaoDichNganHang: 'FT999888',
        soTien: 1500000,
        thoiDiemGiaoDich: '2026-12-06T10:05:00.000Z',
        noiDungChuyenKhoan: 'CHUYEN KHOAN PBP000042',
        lyDo: 'Cần đối chiếu',
      },
      thanhToanHopLe: [],
      phieuHopLe: [
        {
          maPhieu: 42,
          maThamChieu: 'PBP000042',
          kyThang: '2026-12',
          tenPhong: 'A9',
          tenNhaTro: 'Nhà trọ An Bình',
          nguoiDungTen: 'Lâm Bảo Châu',
          tongTien: 1500000,
          soDaTra: 0,
          soConThieu: 1500000,
          khopMaThamChieu: true,
        },
      ],
    };
    mockGetReconcileSuggestions.mockResolvedValueOnce(suggestions);

    let resolveSubmit!: () => void;
    mockReconcileBankTransaction.mockImplementation(
      () =>
        new Promise<unknown>((resolve) => {
          resolveSubmit = () => resolve({});
        }),
    );

    const onDone = jest.fn();
    await render(
      <ReconcileTxModal visible tx={sampleBankTx()} onClose={jest.fn()} onDone={onDone} />,
    );

    await waitFor(() => {
      expect(screen.getByText('Xác nhận đối chiếu')).toBeTruthy();
    });

    await pressButtonTwiceSync('Xác nhận đối chiếu');

    expect(mockReconcileBankTransaction).toHaveBeenCalledTimes(1);
    await act(async () => {
      resolveSubmit();
    });
    await waitFor(() => expect(onDone).toHaveBeenCalledTimes(1));
  });

  test('ReportTransferModal chỉ gửi báo chuyển khoản 1 lần khi bấm đúp đồng bộ', async () => {
    (ImagePicker.requestMediaLibraryPermissionsAsync as jest.Mock).mockResolvedValue({
      granted: true,
    });
    (ImagePicker.launchImageLibraryAsync as jest.Mock).mockResolvedValue({
      canceled: false,
      assets: [{ uri: 'file:///proof.jpg', fileName: 'proof.jpg', mimeType: 'image/jpeg' }],
    });
    mockUploadImage.mockResolvedValueOnce({ duongDan: '/uploads/thanh-toan/proof.jpg' });

    let resolveSubmit!: () => void;
    mockReportTransferProof.mockImplementation(
      () =>
        new Promise<unknown>((resolve) => {
          resolveSubmit = () => resolve({});
        }),
    );

    const onSaved = jest.fn();
    await render(
      <ReportTransferModal
        visible
        maPhieu={42}
        tenPhong="A9"
        kyThang="2026-12"
        soConThieu={1500000}
        onClose={jest.fn()}
        onSaved={onSaved}
      />,
    );

    await fireEvent.press(screen.getByText('Thư viện (0/1)'));
    await waitFor(() => {
      expect(mockUploadImage).toHaveBeenCalledTimes(1);
      expect(screen.getByLabelText('Xóa ảnh 1')).toBeTruthy();
    });

    await pressButtonTwiceSync('Gửi báo đã chuyển');

    expect(mockReportTransferProof).toHaveBeenCalledTimes(1);
    await act(async () => {
      resolveSubmit();
    });
    await waitFor(() => expect(onSaved).toHaveBeenCalledTimes(1));
  });

  test('CheckoutDateModal chỉ gọi API 1 lần khi bấm đúp Xác nhận ngày chấm dứt', async () => {
    let resolveSave!: () => void;
    mockSetLandlordTerminationDate.mockImplementation(
      () =>
        new Promise<unknown>((resolve) => {
          resolveSave = () => resolve({ maHopDong: 7 });
        }),
    );

    const onSaved = jest.fn();
    await render(
      <CheckoutDateModal
        visible
        mode="LANDLORD_SET"
        maHopDong={7}
        tenPhong="A9"
        ngayBatDau="2026-01-01"
        ngayDuKienTra={null}
        ngayChamDut={null}
        onClose={jest.fn()}
        onSaved={onSaved}
      />,
    );

    await pressButtonTwiceSync('Xác nhận ngày chấm dứt');

    expect(mockSetLandlordTerminationDate).toHaveBeenCalledTimes(1);
    await act(async () => {
      resolveSave();
    });
    await waitFor(() => expect(onSaved).toHaveBeenCalledTimes(1));
  });

  test('CashPaymentModal chỉ gọi recordCashPayment 1 lần khi bấm đúp đồng bộ', async () => {
    let resolveSave!: () => void;
    mockRecordCashPayment.mockImplementation(
      () =>
        new Promise<unknown>((resolve) => {
          resolveSave = () => resolve({});
        }),
    );

    const onSaved = jest.fn();
    await render(
      <CashPaymentModal
        visible
        maPhieu={42}
        tenPhong="A9"
        kyThang="2026-12"
        soConThieu={1500000}
        defaultPayerName="Lâm Bảo Châu"
        onClose={jest.fn()}
        onSaved={onSaved}
      />,
    );

    await pressButtonTwiceSync('Xác nhận đã thu');

    expect(mockRecordCashPayment).toHaveBeenCalledTimes(1);
    await act(async () => {
      resolveSave();
    });
    await waitFor(() => expect(onSaved).toHaveBeenCalledTimes(1));
  });

  test('AddThuChiModal chỉ gọi createThuChi 1 lần khi bấm đúp đồng bộ', async () => {
    let resolveSave!: () => void;
    mockCreateThuChi.mockImplementation(
      () =>
        new Promise<unknown>((resolve) => {
          resolveSave = () => resolve({});
        }),
    );

    const onSaved = jest.fn();
    await render(
      <AddThuChiModal visible maNhaTro={10} editingItem={null} onClose={jest.fn()} onSaved={onSaved} />,
    );

    await fireEvent.changeText(
      screen.getByPlaceholderText('Ví dụ: Mua bóng đèn, bán phế liệu…'),
      'Thay bóng đèn',
    );
    await fireEvent.changeText(screen.getByPlaceholderText('Ví dụ: 150.000'), '120000');

    await pressButtonTwiceSync('Lưu khoản thu chi');

    expect(mockCreateThuChi).toHaveBeenCalledTimes(1);
    await act(async () => {
      resolveSave();
    });
    await waitFor(() => expect(onSaved).toHaveBeenCalledTimes(1));
  });

  test('DoiSoatTabView ẩn chip Không ghi nhận khi số lượng = 0 và chỉ hiện phụ đề nhiều nhà trọ khi >= 2', async () => {
    const { rerender } = await render(
      <DoiSoatTabView
        pendingReports={[]}
        bankTxData={{
          danhSach: [],
          demTrangThai: { CAN_DOI_CHIEU: 0, DA_KHOP: 1, KHONG_GHI_NHAN: 0 },
        }}
        doiChieuFilter={TrangThaiDoiChieu.CAN_DOI_CHIEU}
        houseCount={1}
        onSelectFilter={jest.fn()}
        onReviewReport={jest.fn()}
        onReconcileTx={jest.fn()}
      />,
    );

    expect(screen.getByText('Cần đối chiếu (0)')).toBeTruthy();
    expect(screen.getByText('Đã thanh toán (1)')).toBeTruthy();
    expect(screen.queryByText(/Không ghi nhận/)).toBeNull();
    expect(screen.queryByText('Dùng chung cho tất cả nhà trọ')).toBeNull();

    await rerender(
      <DoiSoatTabView
        pendingReports={[]}
        bankTxData={{
          danhSach: [],
          demTrangThai: { CAN_DOI_CHIEU: 0, DA_KHOP: 1, KHONG_GHI_NHAN: 2 },
        }}
        doiChieuFilter={TrangThaiDoiChieu.CAN_DOI_CHIEU}
        houseCount={2}
        onSelectFilter={jest.fn()}
        onReviewReport={jest.fn()}
        onReconcileTx={jest.fn()}
      />,
    );

    expect(screen.getByText('Không ghi nhận (2)')).toBeTruthy();
    expect(screen.getByText('Dùng chung cho tất cả nhà trọ')).toBeTruthy();
  });

  test('PhieuPhiTabView ẩn chip Thiếu chỉ số và Thanh lý khi số lượng = 0', async () => {
    const baseItem: PhieuSummaryDto = {
      maPhieu: 1,
      maHopDong: 10,
      maPhong: 101,
      tenPhong: 'A1',
      khuDay: 'A',
      maNhaTro: 1,
      tenNhaTro: 'Sang',
      nguoiDungTen: 'Nguyễn Văn A',
      coTaiKhoanNhanNhacNo: true,
      loaiPhieu: LoaiPhieu.DINH_KY,
      kyThang: '2026-12',
      trangThai: TrangThaiPhieuBaoPhi.DA_PHAT_HANH,
      ngayPhatHanh: '2026-12-05',
      hanThanhToan: '2026-12-10',
      ghiChu: null,
      maThamChieu: 'PBP000001',
      tongTien: 2000000,
      soDaTra: 0,
      soConThieu: 2000000,
      soTienDu: 0,
      daQuaHan: false,
      thieuChiSo: false,
      khoanThieuChiSo: [],
      daDieuChinh: false,
      coTheSuaDaPhatHanh: true,
    };

    const onCreateManual = jest.fn();
    const onSelectFilter = jest.fn();
    const onSelectKyThang = jest.fn();
    const uncreatedContract = {
      maHopDong: 99,
      maPhong: 105,
      tenPhong: 'P105',
      khuDay: 'Dãy A',
      nguoiDungTen: 'Trần Văn B',
    };

    const { rerender } = await render(
      <PhieuPhiTabView
        kyThang="2026-12"
        items={[baseItem]}
        eligibleContracts={[]}
        filter="ALL"
        onSelectFilter={onSelectFilter}
        onCreateManual={onCreateManual}
        onOpenInvoice={jest.fn()}
      />,
    );

    expect(screen.getByText('Tất cả (1)')).toBeTruthy();
    expect(screen.getByText('Chưa lập (0)')).toBeTruthy();
    expect(screen.queryByText(/Thiếu chỉ số/)).toBeNull();
    expect(screen.queryByText(/Thanh lý/)).toBeNull();

    await rerender(
      <PhieuPhiTabView
        kyThang="2026-12"
        items={[
          baseItem,
          {
            ...baseItem,
            maPhieu: 2,
            loaiPhieu: LoaiPhieu.THANH_LY,
            thieuChiSo: true,
          },
        ]}
        eligibleContracts={[uncreatedContract]}
        kyTruocConSot={[
          { kyThang: '2026-11', soChuaLap: 1, soNhap: 0, tongCanXuLy: 1 },
          { kyThang: '2026-12', soChuaLap: 1, soNhap: 0, tongCanXuLy: 1 },
        ]}
        filter="ALL"
        onSelectFilter={onSelectFilter}
        onSelectKyThang={onSelectKyThang}
        onCreateManual={onCreateManual}
        onOpenInvoice={jest.fn()}
      />,
    );

    expect(screen.getByText('Tất cả (3)')).toBeTruthy();
    expect(screen.getByText('Chưa lập (1)')).toBeTruthy();
    expect(screen.getByText('Thiếu chỉ số (1)')).toBeTruthy();
    expect(screen.getByText('Thanh lý (1)')).toBeTruthy();
    expect(screen.getByText('Tháng 11/2026 (1)')).toBeTruthy();
    expect(screen.queryByText('Tháng 12/2026 (1)')).toBeNull();

    await fireEvent.press(screen.getByText('Tháng 11/2026 (1)'));
    expect(onSelectKyThang).toHaveBeenCalledWith('2026-11');

    await fireEvent.press(screen.getByText('Chạm để lập phiếu nháp →'));
    expect(onCreateManual).toHaveBeenCalledWith(99);
  });

  test('BankPickerModal hiển thị danh sách qua FlatList và lọc theo từ khóa', async () => {
    const onSelect = jest.fn();
    await render(
      <BankPickerModal visible selectedBin="" onSelect={onSelect} onClose={jest.fn()} />,
    );

    await fireEvent.changeText(
      screen.getByPlaceholderText('Ví dụ: Vietcombank, MBBank, VCB...'),
      'VCB',
    );

    const vcbRow = await screen.findByText(/Vietcombank \(VCB\)/);
    expect(vcbRow).toBeTruthy();
    expect(screen.queryByText(/MBBank/)).toBeNull();

    await fireEvent.press(vcbRow);
    expect(onSelect).toHaveBeenCalledWith(expect.objectContaining({ code: 'VCB' }));
  });

  test('BankPickerModal ưu tiên ngân hàng khớp chính xác và đầu chuỗi lên đầu danh sách', async () => {
    await render(
      <BankPickerModal visible selectedBin="" onSelect={jest.fn()} onClose={jest.fn()} />,
    );

    const searchInput = screen.getByPlaceholderText('Ví dụ: Vietcombank, MBBank, VCB...');
    await fireEvent.changeText(searchInput, 'mb');

    await screen.findByText(/MBBank \(MB\)/);
    const mbTitles = screen.getAllByText(/\([A-Z0-9]+\)$/).map((node) => node.children.join(''));
    expect(mbTitles[0]).toBe('MBBank (MB)');
    expect(mbTitles).toContain('Vietcombank (VCB)');

    await fireEvent.changeText(searchInput, 'vp');
    const vpTitles = screen.getAllByText(/\([A-Z0-9]+\)$/).map((node) => node.children.join(''));
    expect(vpTitles[0]).toBe('VPBank (VPB)');
    expect(vpTitles).toContain('CAKE by VPBank (CAKE)');
  });

  test('SCR-15 bỏ dấu placeholder Tên chủ tài khoản và chặn/chuyển không dấu ngay khi gõ', async () => {
    mockRequest.mockResolvedValueOnce({
      daThietLap: false,
      maNganHang: null,
      nganHang: null,
      soTaiKhoan: null,
      tenChuTaiKhoan: null,
    });
    mockReAuth.mockResolvedValueOnce({ reAuthToken: 'reauth-ok' });

    await render(<BankAccountScreen />);

    await fireEvent.press(await screen.findByText('Thiết lập tài khoản nhận tiền'));
    await fireEvent.changeText(screen.getByLabelText('Mật khẩu hiện tại'), 'ChuTro@123');
    await fireEvent.press(screen.getByText('Xác thực'));

    const holderInput = await screen.findByPlaceholderText('Ví dụ: NGUYEN VAN AN');
    expect(holderInput).toBeTruthy();
    expect(screen.queryByPlaceholderText('Ví dụ: NGUYỄN VĂN AN')).toBeNull();

    await fireEvent.changeText(holderInput, 'Nguyễn Đỗ Văn An');
    expect(holderInput.props.value).toBe('NGUYEN DO VAN AN');
  });

  test('SCR-15 tự động lưu ngay sau khi xác thực lại mật khẩu khi phiên re-auth hết hạn và không hiện lỗi đỏ phía sau popup', async () => {
    mockRequest
      .mockResolvedValueOnce({
        daThietLap: false,
        maNganHang: null,
        nganHang: null,
        soTaiKhoan: null,
        tenChuTaiKhoan: null,
      })
      .mockRejectedValueOnce(
        new ApiError(
          401,
          'REAUTH_TOKEN_KHONG_HOP_LE',
          'Phiên xác thực mật khẩu đã hết hạn. Vui lòng nhập lại mật khẩu.',
        ),
      )
      .mockResolvedValueOnce({
        daThietLap: true,
        maNganHang: '970422',
        nganHang: {
          bin: '970422',
          code: 'MB',
          shortName: 'MBBank',
          name: 'Ngân hàng TMCP Quân đội',
        },
        soTaiKhoan: '9108122004',
        tenChuTaiKhoan: 'NGUYEN VAN AN',
      });
    mockReAuth
      .mockResolvedValueOnce({ reAuthToken: 'reauth-expired' })
      .mockResolvedValueOnce({ reAuthToken: 'reauth-fresh' });

    await render(<BankAccountScreen />);

    await fireEvent.press(await screen.findByText('Thiết lập tài khoản nhận tiền'));
    await fireEvent.changeText(screen.getByLabelText('Mật khẩu hiện tại'), 'ChuTro@123');
    await fireEvent.press(screen.getByText('Xác thực'));

    await fireEvent.press(await screen.findByText('Chạm để chọn ngân hàng…'));
    await fireEvent.press(await screen.findByText('MBBank (MB)'));
    await fireEvent.changeText(screen.getByPlaceholderText('Ví dụ: 0123456789'), '9108122004');
    await fireEvent.changeText(screen.getByPlaceholderText('Ví dụ: NGUYEN VAN AN'), 'NGUYEN VAN AN');
    await fireEvent.press(screen.getByText('Tiếp tục đối chiếu'));

    await fireEvent.press(await screen.findByText('Xác nhận lưu'));

    const reAuthPasswordInput = await screen.findByLabelText('Mật khẩu hiện tại');
    expect(
      screen.queryByText('Phiên xác thực mật khẩu đã hết hạn. Vui lòng nhập lại mật khẩu.'),
    ).toBeNull();

    await fireEvent.changeText(reAuthPasswordInput, 'ChuTro@123');
    await fireEvent.press(screen.getByText('Xác thực'));

    await waitFor(() => {
      expect(
        screen.getByText(
          'Đã lưu tài khoản ngân hàng nhận tiền. Thông tin này dùng chung cho tất cả nhà trọ của bạn.',
        ),
      ).toBeTruthy();
    });
    expect(mockRequest).toHaveBeenLastCalledWith(
      '/api/account/bank',
      {
        reAuthToken: 'reauth-fresh',
        maNganHang: '970422',
        soTaiKhoan: '9108122004',
        tenChuTaiKhoan: 'NGUYEN VAN AN',
      },
      'PUT',
    );
  });
});
