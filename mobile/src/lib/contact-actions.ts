import { LoaiKhoan, TrangThaiPhieuBaoPhi } from '@lvtn/shared';
import { Linking, Platform, Share } from 'react-native';

import { copyText } from '@/components/property-ui';
import {
  formatKyThangVi,
  getInvoiceRefundAmount,
  isLiquidationRefundInvoice,
  isLiquidationZeroSettlement,
  type PhieuDetailDto,
} from '@/lib/billing-api';
import { formatDateVi } from '@/lib/contract-api';
import { formatTenPhongDisplay, formatUnitDisplay, formatVnd } from '@/lib/property-api';

export async function callPhoneNumber(
  phone: string | null | undefined,
): Promise<'dialer' | 'copied' | 'unavailable'> {
  const cleaned = (phone ?? '').replace(/[\s.-]/g, '').trim();
  if (!cleaned) return 'unavailable';

  try {
    await Linking.openURL(`tel:${cleaned}`);
    return 'dialer';
  } catch {
    const fallback = await copyText(cleaned);
    return fallback === 'manual' ? 'unavailable' : 'copied';
  }
}

export async function shareTextMessage(
  text: string,
  title?: string,
): Promise<'shared' | 'copied' | 'manual'> {
  if (Platform.OS === 'web') {
    const mode = await copyText(text);
    return mode;
  }

  try {
    const res = await Share.share({ message: text, title });
    if (res.action === Share.dismissedAction) {
      return 'manual';
    }
    return 'shared';
  } catch {
    return copyText(text);
  }
}

export async function saveOrOpenQrImage(
  qrUrl: string,
  maThamChieu: string,
): Promise<'saved' | 'opened' | 'failed'> {
  if (Platform.OS === 'web' && typeof document !== 'undefined') {
    try {
      const response = await fetch(qrUrl);
      if (response.ok) {
        const blob = await response.blob();
        const objectUrl = URL.createObjectURL(blob);
        const anchor = document.createElement('a');
        anchor.href = objectUrl;
        anchor.download = `VietQR-${maThamChieu}.png`;
        document.body.appendChild(anchor);
        anchor.click();
        document.body.removeChild(anchor);
        setTimeout(() => URL.revokeObjectURL(objectUrl), 1000);
        return 'saved';
      }
    } catch {
      // Img CDN có thể chặn CORS fetch — chuyển sang mở trực tiếp ảnh QR để người dùng lưu
    }

    try {
      await Linking.openURL(qrUrl);
      return 'opened';
    } catch {
      return 'failed';
    }
  }

  try {
    await Linking.openURL(qrUrl);
    return 'opened';
  } catch {
    return 'failed';
  }
}

export function formatInvoiceShareText(invoice: PhieuDetailDto): string {
  const roomDisplay = formatTenPhongDisplay(invoice.tenPhong);
  const periodText = formatKyThangVi(invoice.kyThang);
  const isRefund = isLiquidationRefundInvoice(invoice);
  const isZeroLiq = isLiquidationZeroSettlement(invoice);

  const lines: string[] = [
    `[${invoice.tenNhaTro}] ${roomDisplay} · ${
      isRefund || isZeroLiq || invoice.loaiPhieu === 'THANH_LY' ? 'Phiếu thanh lý' : 'Phiếu báo phí'
    } ${periodText}`,
  ];

  if (invoice.nguoiDungTen) {
    lines.push(`Người đứng tên: ${invoice.nguoiDungTen}`);
  }

  lines.push('Chi tiết các khoản:');
  for (const ct of invoice.chiTietPhieu) {
    let detail = `- ${ct.noiDung}: ${formatVnd(ct.soTien)}`;
    if (ct.loaiKhoan === LoaiKhoan.DICH_VU && ct.chiSoCu !== null && ct.chiSoMoi !== null) {
      const unit = ct.donViTinh ? ` ${formatUnitDisplay(ct.donViTinh)}` : '';
      detail += ` (${ct.chiSoCu} -> ${ct.chiSoMoi}, ${ct.soLuong}${unit} × ${formatVnd(ct.donGia)})`;
    } else if (ct.soLuong !== 1 || ct.donGia !== ct.soTien) {
      const unit = ct.donViTinh ? `${formatUnitDisplay(ct.donViTinh)} ` : '';
      detail += ` (${ct.soLuong} ${unit}× ${formatVnd(ct.donGia)})`;
    }
    lines.push(detail);
  }

  if (isRefund) {
    lines.push(`Chủ trọ cần hoàn lại cho khách: ${formatVnd(getInvoiceRefundAmount(invoice))}`);
  } else if (isZeroLiq) {
    lines.push('Tổng quyết toán sau khấu trừ cọc: 0 đ (Đã tất toán)');
  } else {
    lines.push(`Tổng cộng: ${formatVnd(invoice.tongTien)}`);
    if (invoice.soDaTra > 0) {
      lines.push(`Đã thanh toán: ${formatVnd(invoice.soDaTra)}`);
    }
    if (invoice.soConThieu > 0) {
      lines.push(`Còn thiếu: ${formatVnd(invoice.soConThieu)}`);
    }
    if (invoice.soTienDu > 0) {
      lines.push(`Tiền dư cần hoàn: ${formatVnd(invoice.soTienDu)}`);
    }
  }

  if (invoice.hanThanhToan && !isRefund && !isZeroLiq) {
    lines.push(`Hạn thanh toán: ${formatDateVi(invoice.hanThanhToan)}`);
  }

  if (
    invoice.trangThai === TrangThaiPhieuBaoPhi.DA_PHAT_HANH &&
    !isRefund &&
    !isZeroLiq &&
    invoice.soConThieu > 0
  ) {
    if (invoice.thongTinChuyenKhoan) {
      lines.push(
        `Chuyển khoản: ${invoice.thongTinChuyenKhoan.tenNganHang} · STK ${invoice.thongTinChuyenKhoan.soTaiKhoan} · ${invoice.thongTinChuyenKhoan.tenChuTaiKhoan}`,
      );
    }
    lines.push(`Nội dung CK: ${invoice.maThamChieu}`);
  }

  return lines.join('\n');
}
