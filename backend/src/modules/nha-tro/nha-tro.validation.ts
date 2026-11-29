import { NHA_TRO_CONFIG } from '@lvtn/shared';
import { z } from 'zod';

const tenNhaTroField = z
  .string({ error: 'Vui lòng nhập tên nhà trọ.' })
  .trim()
  .min(1, 'Tên nhà trọ không được để trống.')
  .max(100, 'Tên nhà trọ tối đa 100 ký tự.');

const diaChiField = z
  .string({ error: 'Vui lòng nhập địa chỉ nhà trọ.' })
  .trim()
  .min(1, 'Địa chỉ nhà trọ không được để trống.')
  .max(255, 'Địa chỉ nhà trọ tối đa 255 ký tự.');

const ngayLapPhieuField = z
  .number({ error: 'Ngày dự kiến lập phiếu phải là số nguyên từ 1 đến 28.' })
  .int('Ngày dự kiến lập phiếu phải là số nguyên từ 1 đến 28.')
  .min(
    NHA_TRO_CONFIG.NGAY_LAP_PHIEU_MIN,
    `Ngày dự kiến lập phiếu phải từ ngày ${NHA_TRO_CONFIG.NGAY_LAP_PHIEU_MIN} đến ngày ${NHA_TRO_CONFIG.NGAY_LAP_PHIEU_MAX}.`,
  )
  .max(
    NHA_TRO_CONFIG.NGAY_LAP_PHIEU_MAX,
    `Ngày dự kiến lập phiếu phải từ ngày ${NHA_TRO_CONFIG.NGAY_LAP_PHIEU_MIN} đến ngày ${NHA_TRO_CONFIG.NGAY_LAP_PHIEU_MAX}.`,
  );

const soNgayHanThanhToanField = z
  .number({ error: 'Số ngày cho phép thanh toán phải là số nguyên dương.' })
  .int('Số ngày cho phép thanh toán phải là số nguyên dương.')
  .min(1, 'Số ngày cho phép thanh toán phải lớn hơn 0.')
  .max(365, 'Số ngày cho phép thanh toán tối đa 365 ngày.');

export const createNhaTroSchema = z.object({
  tenNhaTro: tenNhaTroField,
  diaChi: diaChiField,
  ngayLapPhieu: ngayLapPhieuField,
  soNgayHanThanhToan: soNgayHanThanhToanField.default(
    NHA_TRO_CONFIG.SO_NGAY_HAN_THANH_TOAN_MAC_DINH,
  ),
});

export const updateNhaTroSchema = z
  .object({
    tenNhaTro: tenNhaTroField.optional(),
    diaChi: diaChiField.optional(),
    ngayLapPhieu: ngayLapPhieuField.optional(),
    soNgayHanThanhToan: soNgayHanThanhToanField.optional(),
  })
  .refine((data) => Object.keys(data).length > 0, {
    message: 'Vui lòng cung cấp ít nhất một thông tin cần cập nhật.',
  });
