import {
  CachTinhDichVu,
  collapseSpaces,
  extractMaPhieuFromContent,
  findDuplicateContractMember,
  formatMaThamChieu,
  LoaiDichVu,
  normalizeCompareText,
  normalizeIdentityCode,
  normalizeServiceCompareKey,
  taoDanhSachPhongTheoDayTang,
} from '@lvtn/shared';

import {
  defaultServiceUnit,
  formatTenPhongDisplay,
  formatUnitDisplay,
  formatVnd,
  formatVndByUnit,
  formatVndInput,
  normalizeCardHolderPreview,
  parseNonNegativeInt,
  parseStrictNonNegativeInt,
  sanitizeCardHolderInput,
  taoTenPhong,
} from '@/lib/property-api';

describe('formatTenPhongDisplay & taoTenPhong', () => {
  test('chuẩn hóa tên phòng tránh lặp chữ Phòng', () => {
    expect(formatTenPhongDisplay('A9')).toBe('Phòng A9');
    expect(formatTenPhongDisplay('101')).toBe('Phòng 101');
    expect(formatTenPhongDisplay('Phòng 101')).toBe('Phòng 101');
    expect(formatTenPhongDisplay('phòng A2')).toBe('Phòng A2');
    expect(formatTenPhongDisplay('Phòng 101', false)).toBe('phòng 101');
    expect(formatTenPhongDisplay('')).toBe('Phòng');
    expect(formatTenPhongDisplay('', false)).toBe('phòng');
  });

  test('taoTenPhong sinh danh sách tên liên tiếp hợp lệ', () => {
    expect(taoTenPhong('A1', 3)).toEqual(['A1', 'A2', 'A3']);
    expect(taoTenPhong('Phòng 101', 2)).toEqual(['Phòng 101', 'Phòng 102']);
    expect(taoTenPhong('A', 3)).toEqual(['A1', 'A2', 'A3']);
    expect(taoTenPhong('Phòng', 2)).toEqual(['Phòng 1', 'Phòng 2']);
    expect(taoTenPhong('B9', 1)).toEqual(['B9']);
  });
});

describe('formatUnitDisplay & tiền tệ / parser số nguyên', () => {
  test('formatUnitDisplay chuẩn hóa m3 thành m³ và bỏ hậu tố /tháng', () => {
    expect(formatUnitDisplay('m3')).toBe('m³');
    expect(formatUnitDisplay(' M3 ')).toBe('m³');
    expect(formatUnitDisplay('kWh')).toBe('kWh');
    expect(formatUnitDisplay('người/tháng')).toBe('người');
    expect(formatUnitDisplay('phòng/tháng')).toBe('phòng');
    expect(formatUnitDisplay('suất / tháng')).toBe('suất');
    expect(formatUnitDisplay('tháng')).toBe('tháng');

    expect(defaultServiceUnit(LoaiDichVu.DIEN, CachTinhDichVu.THEO_CHI_SO)).toBe('kWh');
    expect(defaultServiceUnit(LoaiDichVu.NUOC, CachTinhDichVu.THEO_CHI_SO)).toBe('m³');
    expect(defaultServiceUnit(LoaiDichVu.NUOC, CachTinhDichVu.THEO_SO_SUAT)).toBe('người');
    expect(defaultServiceUnit(LoaiDichVu.NUOC, CachTinhDichVu.CO_DINH_THANG)).toBe('phòng');
    expect(defaultServiceUnit(LoaiDichVu.KHAC, CachTinhDichVu.THEO_SO_SUAT)).toBe('suất');
    expect(defaultServiceUnit(LoaiDichVu.KHAC, CachTinhDichVu.CO_DINH_THANG)).toBe('phòng');
  });

  test('formatVnd, formatVndInput và formatVndByUnit hiển thị đúng chuẩn Việt Nam', () => {
    expect(formatVnd(3500)).toBe('3.500 đ');
    expect(formatVnd(-555000)).toBe('-555.000 đ');
    expect(formatVnd(-0)).toBe('0 đ');

    expect(formatVndInput('3500', '')).toBe('3.500');
    expect(formatVndInput('1500000', '')).toBe('1.500.000');
    expect(formatVndInput('abc12x34', '')).toBe('1.234');
    expect(formatVndInput('-50000', '', true)).toBe('-50.000');

    // Xóa nhiều ký tự 0 cuối không bị cắt nhầm phần sau dấu chấm hàng nghìn
    expect(formatVndInput('10.0', '10.000')).toBe('100');
    expect(formatVndInput('100.0', '100.000')).toBe('1.000');
    expect(formatVndInput('1.0', '1.000')).toBe('10');
    expect(formatVndInput('10.', '10.000')).toBe('10');
    // Dán hàng loạt số có phần thập phân vẫn cắt 2 chữ số lẻ đúng cách
    expect(formatVndInput('1500000.00', '')).toBe('1.500.000');
    expect(formatVndInput('1,500,000.50', '10')).toBe('1.500.000');

    expect(formatVndByUnit(3500)).toBe('3 nghìn 500 đồng');
    expect(formatVndByUnit(1500000)).toBe('1 triệu 500 nghìn đồng');
    expect(formatVndByUnit(0)).toBe('0 đồng');
  });

  test('parseNonNegativeInt chấp nhận dấu ngăn cách tiền, parseStrictNonNegativeInt chỉ nhận chuỗi chữ số nguyên', () => {
    expect(parseNonNegativeInt('1.500.000')).toBe(1500000);
    expect(parseNonNegativeInt('0')).toBe(0);
    expect(parseNonNegativeInt('-1')).toBeNull();
    expect(parseNonNegativeInt('')).toBeNull();

    // BVA & EP cho parseStrictNonNegativeInt (dùng cho chỉ số công tơ, số suất, số người, ngày)
    expect(parseStrictNonNegativeInt('0')).toBe(0);
    expect(parseStrictNonNegativeInt('99999999')).toBe(99999999);
    expect(parseStrictNonNegativeInt(' 42 ')).toBe(42);
    expect(parseStrictNonNegativeInt('1.5')).toBeNull();
    expect(parseStrictNonNegativeInt('1.500')).toBeNull();
    expect(parseStrictNonNegativeInt('-1')).toBeNull();
    expect(parseStrictNonNegativeInt('12a')).toBeNull();
    expect(parseStrictNonNegativeInt('')).toBeNull();
    expect(parseStrictNonNegativeInt('   ')).toBeNull();
  });

  test('formatMaThamChieu và extractMaPhieuFromContent khớp mã VietQR PBP', () => {
    expect(formatMaThamChieu(7)).toBe('PBP000007');
    expect(formatMaThamChieu(123456)).toBe('PBP123456');
    expect(extractMaPhieuFromContent('CK PBP000042 THANH TOAN')).toBe(42);
    expect(extractMaPhieuFromContent('pbp42')).toBe(42);
    expect(extractMaPhieuFromContent('XPBP000042')).toBeNull();
    expect(extractMaPhieuFromContent('PBP000000')).toBeNull();
  });

  test('taoDanhSachPhongTheoDayTang đánh số tăng nối tiếp qua từng tầng trong cùng dãy', () => {
    expect(taoDanhSachPhongTheoDayTang(2, 0, 2)).toEqual([
      { khuDay: 'Dãy A', tenPhong: 'A1' },
      { khuDay: 'Dãy A', tenPhong: 'A2' },
      { khuDay: 'Dãy B', tenPhong: 'B1' },
      { khuDay: 'Dãy B', tenPhong: 'B2' },
    ]);

    expect(taoDanhSachPhongTheoDayTang(2, 1, 2)).toEqual([
      { khuDay: 'Dãy A - Tầng trệt', tenPhong: 'A01' },
      { khuDay: 'Dãy A - Tầng trệt', tenPhong: 'A02' },
      { khuDay: 'Dãy A - Tầng 1', tenPhong: 'A03' },
      { khuDay: 'Dãy A - Tầng 1', tenPhong: 'A04' },
      { khuDay: 'Dãy B - Tầng trệt', tenPhong: 'B01' },
      { khuDay: 'Dãy B - Tầng trệt', tenPhong: 'B02' },
      { khuDay: 'Dãy B - Tầng 1', tenPhong: 'B03' },
      { khuDay: 'Dãy B - Tầng 1', tenPhong: 'B04' },
    ]);

    expect(taoDanhSachPhongTheoDayTang(1, 2, 2).map((item) => item.tenPhong)).toEqual([
      'A01',
      'A02',
      'A03',
      'A04',
      'A05',
      'A06',
    ]);
  });

  test('sanitizeCardHolderInput bỏ dấu tức thì khi gõ và giữ dấu cách đang nhập giữa các từ', () => {
    expect(sanitizeCardHolderInput('Nguyễn Văn An')).toBe('NGUYEN VAN AN');
    expect(sanitizeCardHolderInput('đỗ thị ')).toBe('DO THI ');
    expect(sanitizeCardHolderInput('  Trần 123!@#  Lê ')).toBe('TRAN LE ');
    expect(normalizeCardHolderPreview('đỗ thị ')).toBe('DO THI');
  });

  test('normalizeServiceCompareKey & findDuplicateContractMember phát hiện trùng thông minh', () => {
    expect(collapseSpaces('  Dãy   A  ')).toBe('Dãy A');
    expect(normalizeCompareText('  Wifi   5G ')).toBe('wifi 5g');
    expect(normalizeServiceCompareKey('Wifi + Rác')).toBe('rác + wifi');
    expect(normalizeServiceCompareKey('  rác ,  WIFI ')).toBe('rác + wifi');
    expect(normalizeServiceCompareKey('Wifi và Rác')).toBe('rác + wifi');
    expect(normalizeServiceCompareKey('Wifi')).toBe('wifi');
    expect(normalizeIdentityCode(' 079-200 001.234 ')).toBe('079200001234');

    // Cho phép hai thành viên ở ghép trùng họ tên khi không trùng SĐT / CCCD
    expect(
      findDuplicateContractMember([
        { hoTen: 'Nguyễn  Văn C', soDienThoai: null, soGiayTo: null },
        { hoTen: 'nguyễn văn c', soDienThoai: null, soGiayTo: null },
      ]),
    ).toBeNull();

    expect(
      findDuplicateContractMember([
        { hoTen: 'Nguyễn Văn A', soDienThoai: '+84 901 234 567' },
        { hoTen: 'Trần Văn B', soDienThoai: '0901.234.567' },
      ])?.code,
    ).toBe('TRUNG_SO_DIEN_THOAI_THANH_VIEN');

    expect(
      findDuplicateContractMember([
        { hoTen: 'Nguyễn Văn A', soGiayTo: '079 090 000111' },
        { hoTen: 'Trần Văn B', soGiayTo: '079-090-000111' },
      ])?.code,
    ).toBe('TRUNG_SO_GIAY_TO_THANH_VIEN');
  });
});
