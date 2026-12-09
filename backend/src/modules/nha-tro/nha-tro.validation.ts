import {
  MAX_KHOI_TAO_PHONG_NHA_TRO,
  MAX_SO_DAY_KHOI_TAO_PHONG,
  MAX_SO_TANG_MOI_DAY_KHOI_TAO_PHONG,
  NHA_TRO_CONFIG,
  SO_NGUOI_TOI_DA_MAC_DINH,
} from '@lvtn/shared';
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
  .number({ error: 'Ngày lập phiếu thanh toán phải là số nguyên từ 1 đến 28.' })
  .int('Ngày lập phiếu thanh toán phải là số nguyên từ 1 đến 28.')
  .min(
    NHA_TRO_CONFIG.NGAY_LAP_PHIEU_MIN,
    `Ngày lập phiếu thanh toán phải từ ngày ${NHA_TRO_CONFIG.NGAY_LAP_PHIEU_MIN} đến ngày ${NHA_TRO_CONFIG.NGAY_LAP_PHIEU_MAX}.`,
  )
  .max(
    NHA_TRO_CONFIG.NGAY_LAP_PHIEU_MAX,
    `Ngày lập phiếu thanh toán phải từ ngày ${NHA_TRO_CONFIG.NGAY_LAP_PHIEU_MIN} đến ngày ${NHA_TRO_CONFIG.NGAY_LAP_PHIEU_MAX}.`,
  );

const soNgayHanThanhToanField = z
  .number({ error: 'Hạn thanh toán phải là số nguyên dương.' })
  .int('Hạn thanh toán phải là số nguyên dương.')
  .min(1, 'Hạn thanh toán phải lớn hơn 0.')
  .max(365, 'Hạn thanh toán tối đa 365 ngày.');

export const khoiTaoPhongSchema = z
  .object({
    soDay: z
      .number({ error: 'Số dãy phải là số nguyên dương.' })
      .int('Số dãy phải là số nguyên dương.')
      .min(1, 'Số dãy phải ít nhất là 1.')
      .max(MAX_SO_DAY_KHOI_TAO_PHONG, `Số dãy tối đa ${MAX_SO_DAY_KHOI_TAO_PHONG}.`),
    soTangMoiDay: z
      .number({ error: 'Số tầng mỗi dãy phải là số nguyên không âm.' })
      .int('Số tầng mỗi dãy phải là số nguyên không âm.')
      .min(0, 'Số tầng mỗi dãy phải từ 0 trở lên.')
      .max(
        MAX_SO_TANG_MOI_DAY_KHOI_TAO_PHONG,
        `Số tầng mỗi dãy tối đa ${MAX_SO_TANG_MOI_DAY_KHOI_TAO_PHONG}.`,
      ),
    soPhongMoiTang: z
      .number({ error: 'Số phòng mỗi tầng phải là số nguyên dương.' })
      .int('Số phòng mỗi tầng phải là số nguyên dương.')
      .min(1, 'Số phòng mỗi tầng phải từ 1 trở lên.')
      .max(
        MAX_KHOI_TAO_PHONG_NHA_TRO,
        `Số phòng mỗi tầng tối đa ${MAX_KHOI_TAO_PHONG_NHA_TRO}.`,
      ),
    dienTich: z
      .number({ error: 'Diện tích phải là số.' })
      .finite('Diện tích không hợp lệ.')
      .positive('Diện tích phải lớn hơn 0.')
      .max(9999.99, 'Diện tích tối đa 9999.99 m².')
      .refine((val) => Number(val.toFixed(2)) === val, {
        message: 'Diện tích tối đa 2 chữ số thập phân.',
      })
      .nullable()
      .optional(),
    giaThueNiemYet: z
      .number({ error: 'Giá thuê phải là số nguyên.' })
      .int('Giá thuê phải là số nguyên đồng.')
      .min(0, 'Giá thuê không được âm.')
      .max(999_999_999_999, 'Giá thuê vượt quá giới hạn.'),
    soNguoiToiDa: z
      .number({ error: 'Số người ở tối đa phải là số nguyên.' })
      .int('Số người ở tối đa phải là số nguyên.')
      .min(1, 'Số người ở tối đa phải từ 1 trở lên.')
      .max(999, 'Số người ở tối đa là 999.')
      .default(SO_NGUOI_TOI_DA_MAC_DINH),
  })
  .strict()
  .refine(
    (data) => data.soDay * (data.soTangMoiDay + 1) * data.soPhongMoiTang <= MAX_KHOI_TAO_PHONG_NHA_TRO,
    {
      message: `Tổng số phòng tạo nhanh tối đa ${MAX_KHOI_TAO_PHONG_NHA_TRO} phòng mỗi lần.`,
    },
  );

export type KhoiTaoPhongInput = z.infer<typeof khoiTaoPhongSchema>;

export const createNhaTroSchema = z.object({
  tenNhaTro: tenNhaTroField,
  diaChi: diaChiField,
  ngayLapPhieu: ngayLapPhieuField,
  soNgayHanThanhToan: soNgayHanThanhToanField.default(
    NHA_TRO_CONFIG.SO_NGAY_HAN_THANH_TOAN_MAC_DINH,
  ),
  khoiTaoPhong: khoiTaoPhongSchema.optional(),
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
