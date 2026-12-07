import {
  CachTinhDichVu,
  LoaiDichVu,
  LoaiPhieu,
  TrangThaiDichVu,
  TrangThaiPhieuBaoPhi,
} from '@lvtn/shared';

import {
  formatKyThangVi,
  getInvoiceRefundAmount,
  getPhieuStatusMeta,
  isLiquidationRefundInvoice,
  isLiquidationZeroSettlement,
  parseSignedInt,
  shiftKyThang,
} from '@/lib/billing-api';
import {
  addDaysIso,
  addMonthsIso,
  endOfCurrentMonthIso,
  formatDateVi,
  parseDateViToIso,
  toggleContractService,
} from '@/lib/contract-api';
import type { DichVuDto } from '@/lib/property-api';

describe('Date parsing, formatting & endOfCurrentMonthIso', () => {
  test('parseDateViToIso xử lý đúng năm nhuận và ngày cuối tháng không hợp lệ', () => {
    expect(parseDateViToIso('29/02/2024')).toBe('2024-02-29');
    expect(parseDateViToIso('29/02/2025')).toBeNull();
    expect(parseDateViToIso('31/04/2026')).toBeNull();
    expect(parseDateViToIso('11/12/2026')).toBe('2026-12-11');
    expect(parseDateViToIso('2026-01-05')).toBe('2026-01-05');
    expect(parseDateViToIso('')).toBeNull();
  });

  test('formatDateVi, addMonthsIso và addDaysIso chuyển đổi ổn định', () => {
    expect(formatDateVi('2026-03-09')).toBe('09/03/2026');
    expect(addMonthsIso('2026-01-31', 1)).toBe('2026-02-28');
    expect(addMonthsIso('2024-01-31', 1)).toBe('2024-02-29');
    expect(addDaysIso('2026-12-31', 1)).toBe('2027-01-01');
  });

  test('endOfCurrentMonthIso tôn trọng múi giờ VN và năm nhuận', () => {
    jest.useFakeTimers();
    try {
      jest.setSystemTime(new Date('2024-02-15T18:00:00.000Z'));
      expect(endOfCurrentMonthIso()).toBe('2024-02-29');

      jest.setSystemTime(new Date('2025-02-10T10:00:00.000Z'));
      expect(endOfCurrentMonthIso()).toBe('2025-02-28');

      // 2026-01-31 18:00 UTC tương đương 01/02/2026 01:00 giờ VN
      jest.setSystemTime(new Date('2026-01-31T18:00:00.000Z'));
      expect(endOfCurrentMonthIso()).toBe('2026-02-28');
    } finally {
      jest.useRealTimers();
    }
  });
});

describe('Billing cycles, signed amounts & invoice state meta', () => {
  test('shiftKyThang và formatKyThangVi xử lý ranh giới tháng 12 <-> tháng 1', () => {
    expect(shiftKyThang('2026-12', 1)).toBe('2027-01');
    expect(shiftKyThang('2026-01', -1)).toBe('2025-12');
    expect(shiftKyThang('2026-06', -2)).toBe('2026-04');
    expect(formatKyThangVi('2026-11')).toBe('Tháng 11/2026');
  });

  test('parseSignedInt nhận đúng số dương, số âm và từ chối ký tự rác', () => {
    expect(parseSignedInt('200.000')).toBe(200000);
    expect(parseSignedInt('-50.000 đ')).toBe(-50000);
    expect(parseSignedInt('-0')).toBe(0);
    expect(parseSignedInt('--50')).toBeNull();
    expect(parseSignedInt('')).toBeNull();
  });

  test('getPhieuStatusMeta phản ánh đủ trạng thái Nháp, Phát hành và Tất toán thanh lý (4A)', () => {
    expect(
      getPhieuStatusMeta({
        trangThai: TrangThaiPhieuBaoPhi.NHAP,
        loaiPhieu: LoaiPhieu.DINH_KY,
        tongTien: 0,
        thieuChiSo: true,
        soConThieu: 0,
        soTienDu: 0,
        daQuaHan: false,
      }).label,
    ).toBe('Nháp (thiếu chỉ số)');

    expect(
      getPhieuStatusMeta({
        trangThai: TrangThaiPhieuBaoPhi.NHAP,
        loaiPhieu: LoaiPhieu.DINH_KY,
        tongTien: 0,
        thieuChiSo: false,
        soConThieu: 0,
        soTienDu: 0,
        daQuaHan: false,
      }).label,
    ).toBe('Nháp');

    expect(
      getPhieuStatusMeta({
        trangThai: TrangThaiPhieuBaoPhi.DA_CHUYEN_THANH_LY,
        loaiPhieu: LoaiPhieu.DINH_KY,
        tongTien: 1500000,
        thieuChiSo: false,
        soConThieu: 1500000,
        soTienDu: 0,
        daQuaHan: true,
      }).label,
    ).toBe('Đã chuyển thanh lý');

    // Quyết định 4A: THANH_LY đã phát hành có tongTien < 0 hoặc === 0 (kèm trường hợp tongTien === 0 nhưng có soTienDu > 0)
    expect(
      getPhieuStatusMeta({
        trangThai: TrangThaiPhieuBaoPhi.DA_PHAT_HANH,
        loaiPhieu: LoaiPhieu.THANH_LY,
        tongTien: -555000,
        thieuChiSo: false,
        soConThieu: 0,
        soTienDu: 0,
        daQuaHan: false,
      }).label,
    ).toBe('Đã tất toán · Cần hoàn cọc');

    expect(
      getPhieuStatusMeta({
        trangThai: TrangThaiPhieuBaoPhi.DA_PHAT_HANH,
        loaiPhieu: LoaiPhieu.THANH_LY,
        tongTien: -500000,
        thieuChiSo: false,
        soConThieu: 0,
        soTienDu: 500000,
        daQuaHan: false,
      }).label,
    ).toBe('Đã tất toán · Cần hoàn cọc');

    expect(
      getPhieuStatusMeta({
        trangThai: TrangThaiPhieuBaoPhi.DA_PHAT_HANH,
        loaiPhieu: LoaiPhieu.THANH_LY,
        tongTien: 0,
        thieuChiSo: false,
        soConThieu: 0,
        soTienDu: 500000,
        daQuaHan: false,
      }).label,
    ).toBe('Đã tất toán · Cần hoàn tiền');

    expect(
      getPhieuStatusMeta({
        trangThai: TrangThaiPhieuBaoPhi.DA_PHAT_HANH,
        loaiPhieu: LoaiPhieu.THANH_LY,
        tongTien: 0,
        thieuChiSo: false,
        soConThieu: 0,
        soTienDu: 0,
        daQuaHan: false,
      }).label,
    ).toBe('Đã tất toán');

    // Phiếu định kỳ đã phát hành
    expect(
      getPhieuStatusMeta({
        trangThai: TrangThaiPhieuBaoPhi.DA_PHAT_HANH,
        loaiPhieu: LoaiPhieu.DINH_KY,
        tongTien: 2000000,
        thieuChiSo: false,
        soConThieu: 0,
        soTienDu: 0,
        daQuaHan: false,
      }).label,
    ).toBe('Đã thanh toán đủ');

    expect(
      getPhieuStatusMeta({
        trangThai: TrangThaiPhieuBaoPhi.DA_PHAT_HANH,
        loaiPhieu: LoaiPhieu.DINH_KY,
        tongTien: 2000000,
        thieuChiSo: false,
        soConThieu: 500000,
        soTienDu: 0,
        daQuaHan: true,
      }).label,
    ).toBe('Quá hạn thanh toán');

    expect(
      getPhieuStatusMeta({
        trangThai: TrangThaiPhieuBaoPhi.DA_PHAT_HANH,
        loaiPhieu: LoaiPhieu.DINH_KY,
        tongTien: 2000000,
        thieuChiSo: false,
        soConThieu: 500000,
        soTienDu: 0,
        daQuaHan: false,
      }).label,
    ).toBe('Chờ thanh toán');
  });

  test('toggleContractService chỉ giữ tối đa 1 dịch vụ nước và gắn số suất mặc định', () => {
    const nuocSuat: DichVuDto = {
      maDichVu: 1,
      maNhaTro: 1,
      tenDichVu: 'Nước',
      loaiDichVu: LoaiDichVu.NUOC,
      cachTinh: CachTinhDichVu.THEO_SO_SUAT,
      donViTinh: 'người/tháng',
      donGia: 100000,
      trangThai: TrangThaiDichVu.DANG_DUNG,
      soHopDongDangApDung: 0,
      coTheXoa: true,
    };
    const nuocCongTo: DichVuDto = {
      ...nuocSuat,
      maDichVu: 2,
      tenDichVu: 'Nước máy',
      cachTinh: CachTinhDichVu.THEO_CHI_SO,
      donViTinh: 'm³',
    };
    const all = [nuocSuat, nuocCongTo];

    const step1 = toggleContractService({}, nuocSuat, all, 3);
    expect(step1.next).toEqual({ 1: '3' });
    expect(step1.notice).toBe('');

    const step2 = toggleContractService(step1.next, nuocCongTo, all, 3);
    expect(step2.next).toEqual({ 2: '1' });
    expect(step2.notice).toContain('tối đa 1 dịch vụ nước');
  });

  test('phân biệt phiếu thanh lý hoàn cọc, tất toán 0 đ và tiền dư cần hoàn (2A)', () => {
    expect(isLiquidationRefundInvoice({ loaiPhieu: LoaiPhieu.THANH_LY, tongTien: -1500000 })).toBe(true);
    expect(
      isLiquidationRefundInvoice({ loaiPhieu: LoaiPhieu.THANH_LY, tongTien: 0, soTienDu: 500000 }),
    ).toBe(true);
    expect(
      isLiquidationRefundInvoice({ loaiPhieu: LoaiPhieu.THANH_LY, tongTien: -500000, soTienDu: 500000 }),
    ).toBe(true);
    expect(isLiquidationRefundInvoice({ loaiPhieu: LoaiPhieu.THANH_LY, tongTien: 0, soTienDu: 0 })).toBe(false);
    expect(
      isLiquidationRefundInvoice({ loaiPhieu: LoaiPhieu.THANH_LY, tongTien: 1000000, soTienDu: 500000 }),
    ).toBe(false);
    expect(isLiquidationRefundInvoice({ loaiPhieu: LoaiPhieu.DINH_KY, tongTien: -100000 })).toBe(false);

    expect(isLiquidationZeroSettlement({ loaiPhieu: LoaiPhieu.THANH_LY, tongTien: 0, soTienDu: 0 })).toBe(true);
    expect(
      isLiquidationZeroSettlement({ loaiPhieu: LoaiPhieu.THANH_LY, tongTien: 0, soTienDu: 500000 }),
    ).toBe(false);
    expect(
      isLiquidationZeroSettlement({ loaiPhieu: LoaiPhieu.THANH_LY, tongTien: 1000000, soTienDu: 500000 }),
    ).toBe(false);
    expect(
      getPhieuStatusMeta({
        trangThai: TrangThaiPhieuBaoPhi.DA_PHAT_HANH,
        loaiPhieu: LoaiPhieu.THANH_LY,
        tongTien: 1000000,
        thieuChiSo: false,
        soConThieu: 0,
        soTienDu: 500000,
        daQuaHan: false,
      }).label,
    ).toBe('Dư – cần hoàn');
    expect(
      getInvoiceRefundAmount({ loaiPhieu: LoaiPhieu.THANH_LY, tongTien: 1000000, soTienDu: 500000 }),
    ).toBe(500000);
    expect(
      isLiquidationZeroSettlement({ loaiPhieu: LoaiPhieu.THANH_LY, tongTien: -500000, soTienDu: 500000 }),
    ).toBe(false);
    expect(isLiquidationZeroSettlement({ loaiPhieu: LoaiPhieu.THANH_LY, tongTien: -1 })).toBe(false);
    expect(isLiquidationZeroSettlement({ loaiPhieu: LoaiPhieu.THANH_LY, tongTien: 50000 })).toBe(false);

    expect(
      getInvoiceRefundAmount({ loaiPhieu: LoaiPhieu.THANH_LY, tongTien: -1500000, soTienDu: 1500000 }),
    ).toBe(1500000);
    expect(
      getInvoiceRefundAmount({ loaiPhieu: LoaiPhieu.THANH_LY, tongTien: -1500000, soTienDu: 0 }),
    ).toBe(1500000);
    expect(
      getInvoiceRefundAmount({ loaiPhieu: LoaiPhieu.DINH_KY, tongTien: 1000000, soTienDu: 200000 }),
    ).toBe(200000);
  });
});
