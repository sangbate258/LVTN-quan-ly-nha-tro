import { LoaiDoiTuongNhatKy } from '@lvtn/shared';
import { render, screen } from '@testing-library/react-native';

import { AuditLogModal } from '@/components/audit-log-modal';
import type { NhatKyThayDoiDto } from '@/lib/contract-api';

describe('AuditLogModal dispatch & non-object JSON fallback (SCR-62)', () => {
  test('phân loại đúng theo loaiDoiTuong và không lỗi khi snapshot không phải object', async () => {
    const logs: NhatKyThayDoiDto[] = [
      {
        maNhatKy: 1,
        maTaiKhoan: 1,
        tenNguoiThucHien: 'Chủ trọ A',
        loaiDoiTuong: LoaiDoiTuongNhatKy.HOP_DONG,
        lyDo: 'Tăng giá gia hạn',
        duLieuTruoc: { giaThue: 2_000_000 },
        duLieuSau: { giaThue: 2_500_000 },
        ngayTao: '2026-12-01T08:00:00.000Z',
      },
      {
        maNhatKy: 2,
        maTaiKhoan: 1,
        tenNguoiThucHien: 'Chủ trọ A',
        loaiDoiTuong: LoaiDoiTuongNhatKy.PHIEU_BAO_PHI,
        lyDo: 'Bổ sung phí giữ xe',
        duLieuTruoc: {
          tongTien: 1_000_000,
          chiTiet: [{ maChiTiet: 10, noiDung: 'Tiền phòng', soTien: 1_000_000 }],
        },
        duLieuSau: {
          tongTien: 1_100_000,
          chiTiet: [
            { maChiTiet: 10, noiDung: 'Tiền phòng', soTien: 1_000_000 },
            { maChiTiet: 11, noiDung: 'Giữ xe', soTien: 100_000 },
          ],
        },
        ngayTao: '2026-12-02T09:00:00.000Z',
      },
      {
        maNhatKy: 3,
        maTaiKhoan: 1,
        tenNguoiThucHien: 'Chủ trọ A',
        loaiDoiTuong: LoaiDoiTuongNhatKy.CHI_SO,
        lyDo: 'Đọc lại công tơ',
        duLieuTruoc: { chiSoDien: 100, chiSoNuoc: 20 },
        duLieuSau: { chiSoDien: 150, chiSoNuoc: 20 },
        ngayTao: '2026-12-03T10:00:00.000Z',
      },
      {
        maNhatKy: 4,
        maTaiKhoan: 1,
        tenNguoiThucHien: 'Chủ trọ A',
        loaiDoiTuong: LoaiDoiTuongNhatKy.PHIEU_BAO_PHI,
        lyDo: 'Dữ liệu snapshot cũ',
        duLieuTruoc: null,
        duLieuSau: ['unexpected-array'],
        ngayTao: '2026-12-04T10:00:00.000Z',
      },
      {
        maNhatKy: 5,
        maTaiKhoan: 1,
        tenNguoiThucHien: 'Chủ trọ A',
        loaiDoiTuong: LoaiDoiTuongNhatKy.CHI_SO,
        lyDo: null,
        duLieuTruoc: 'primitive',
        duLieuSau: 123,
        ngayTao: '2026-12-05T10:00:00.000Z',
      },
    ];

    await render(<AuditLogModal visible logs={logs} onClose={jest.fn()} />);

    expect(screen.getByText(/Giá thuê: 2\.000\.000 đ -> 2\.500\.000 đ/)).toBeTruthy();
    expect(screen.getByText(/Tổng tiền phiếu: 1\.000\.000 đ -> 1\.100\.000 đ/)).toBeTruthy();
    expect(screen.getByText(/Thêm khoản “Giữ xe”: 100\.000 đ/)).toBeTruthy();
    expect(screen.getByText(/Chỉ số điện: 100 -> 150/)).toBeTruthy();
    expect(screen.getAllByText('• Đã cập nhật dữ liệu')).toHaveLength(2);
  });
});
