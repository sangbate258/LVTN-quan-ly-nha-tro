import crypto from 'node:crypto';
import {
  HinhThucThanhToan,
  LoaiThongBao,
  TrangThaiDoiChieu,
  TrangThaiPhieuBaoPhi,
  TrangThaiThanhToan,
  extractAllMaPhieuFromContent,
  formatMaThamChieu,
  formatTenPhongDisplay,
} from '@lvtn/shared';
import { Prisma } from '../../../generated/prisma/client.js';
import { formatKyThangVi, parseVietnamDateTime } from '../../lib/date.js';
import { AppError } from '../../lib/errors.js';
import { formatVndPlain } from '../../lib/money.js';
import { prisma } from '../../lib/prisma.js';
import { createNotificationInTx } from '../thong-bao/thong-bao.helper.js';
import { confirmOrCreateTransferPaymentInTx } from './thanh-toan.service.js';

function keysEqualConstantTime(provided: string, expected: string): boolean {
  const a = crypto.createHash('sha256').update(provided, 'utf8').digest();
  const b = crypto.createHash('sha256').update(expected, 'utf8').digest();
  return crypto.timingSafeEqual(a, b);
}

export function extractWebhookKeyFromHeaders(headers: {
  authorization?: string | string[];
  'x-webhook-key'?: string | string[];
}): string | null {
  const authHeader = Array.isArray(headers.authorization)
    ? headers.authorization[0]
    : headers.authorization;
  if (typeof authHeader === 'string' && authHeader.trim().length > 0) {
    const trimmed = authHeader.trim();
    const match = /^(?:Apikey|Bearer)\s+(.+)$/i.exec(trimmed);
    return (match?.[1] ?? trimmed).trim();
  }

  const customHeader = Array.isArray(headers['x-webhook-key'])
    ? headers['x-webhook-key'][0]
    : headers['x-webhook-key'];
  if (typeof customHeader === 'string' && customHeader.trim().length > 0) {
    return customHeader.trim();
  }

  return null;
}

interface ParsedWebhookPayload {
  maGiaoDichNganHang: string;
  soTien: number;
  thoiDiemGiaoDich: Date;
  noiDungDayDu: string;
  noiDungTimMa: string;
  noiDungLuu: string;
}

function parsePositiveInteger(raw: unknown): number | null {
  if (typeof raw === 'number') {
    if (Number.isInteger(raw) && raw > 0 && raw <= 999_999_999_999) {
      return raw;
    }
    return null;
  }
  if (typeof raw === 'string' && /^\d+$/.test(raw.trim())) {
    const num = Number(raw.trim());
    if (Number.isSafeInteger(num) && num > 0 && num <= 999_999_999_999) {
      return num;
    }
  }
  return null;
}

function parseWebhookBody(rawBody: unknown, now: Date): ParsedWebhookPayload {
  if (!rawBody || typeof rawBody !== 'object') {
    throw new AppError(400, 'WEBHOOK_PAYLOAD_KHONG_HOP_LE', 'Dữ liệu webhook không hợp lệ.');
  }

  const body = rawBody as Record<string, unknown>;
  const rawTxId = body.maGiaoDichNganHang ?? body.id ?? body.referenceCode;
  const txId =
    rawTxId === undefined || rawTxId === null ? '' : String(rawTxId).trim().slice(0, 50);
  if (!txId) {
    throw new AppError(
      400,
      'THIEU_MA_GIAO_DICH',
      'Thông báo giao dịch thiếu mã giao dịch ngân hàng.',
    );
  }

  const amount = parsePositiveInteger(body.soTien ?? body.transferAmount);
  if (amount === null) {
    throw new AppError(400, 'SO_TIEN_KHONG_HOP_LE', 'Số tiền giao dịch phải là số nguyên dương.');
  }

  const contentCandidates = [body.noiDungChuyenKhoan, body.content, body.description]
    .map((v) => (v === undefined || v === null ? '' : String(v).trim()))
    .filter((s) => s.length > 0);
  const noiDungDayDu = contentCandidates[0] ?? '';
  const noiDungTimMa = contentCandidates.join(' ');
  const noiDungLuu = (noiDungDayDu || '(Không có nội dung)').slice(0, 255);

  const rawDate = body.thoiDiemGiaoDich ?? body.transactionDate;
  const parsedDate = typeof rawDate === 'string' ? parseVietnamDateTime(rawDate) : null;

  return {
    maGiaoDichNganHang: txId,
    soTien: amount,
    thoiDiemGiaoDich: parsedDate ?? now,
    noiDungDayDu,
    noiDungTimMa,
    noiDungLuu,
  };
}

export async function handleBankWebhook(
  maTaiKhoan: number,
  headers: {
    authorization?: string | string[];
    'x-webhook-key'?: string | string[];
  },
  rawBody: unknown,
  now = new Date(),
) {
  const providedKey = extractWebhookKeyFromHeaders(headers);
  const landlord = await prisma.taiKhoan.findUnique({
    where: { maTaiKhoan },
    select: { maTaiKhoan: true, khoaXacThucWebhook: true },
  });

  if (
    !landlord ||
    !landlord.khoaXacThucWebhook ||
    !providedKey ||
    !keysEqualConstantTime(providedKey, landlord.khoaXacThucWebhook)
  ) {
    throw new AppError(
      401,
      'KHOA_WEBHOOK_KHONG_HOP_LE',
      'Khóa xác thực thông báo biến động số dư không hợp lệ.',
    );
  }

  if (
    rawBody &&
    typeof rawBody === 'object' &&
    typeof (rawBody as Record<string, unknown>).transferType === 'string' &&
    (rawBody as Record<string, unknown>).transferType?.toString().trim().toLowerCase() === 'out'
  ) {
    return {
      ok: true,
      success: true,
      ignored: true,
      reason: 'Bỏ qua giao dịch tiền ra.',
    };
  }

  const parsed = parseWebhookBody(rawBody, now);
  const extractedIds = extractAllMaPhieuFromContent(parsed.noiDungTimMa);
  if (extractedIds.length === 0) {
    return {
      ok: true,
      success: true,
      ignored: true,
      reason: 'Bỏ qua giao dịch không chứa mã tham chiếu phiếu báo phí.',
    };
  }

  const existing = await prisma.giaoDichNganHang.findUnique({
    where: {
      maTaiKhoan_maGiaoDichNganHang: {
        maTaiKhoan,
        maGiaoDichNganHang: parsed.maGiaoDichNganHang,
      },
    },
    select: { maGiaoDich: true },
  });
  if (existing) {
    return { ok: true, success: true, duplicate: true, maGiaoDich: existing.maGiaoDich };
  }

  try {
    return await prisma.$transaction(async (tx) => {
      if (extractedIds.length >= 2) {
        const matchedInv = await tx.phieuBaoPhi.findFirst({
          where: {
            maPhieu: { in: extractedIds },
            hopDong: { phong: { nhaTro: { maTaiKhoan } } },
          },
          orderBy: { maPhieu: 'asc' },
          select: {
            maPhieu: true,
            hopDong: { select: { phong: { select: { maNhaTro: true } } } },
          },
        });
        const fallbackHouse = matchedInv
          ? null
          : await tx.nhaTro.findFirst({
              where: { maTaiKhoan },
              orderBy: { maNhaTro: 'asc' },
              select: { maNhaTro: true },
            });
        const maNhaTroForNotif = matchedInv?.hopDong.phong.maNhaTro ?? fallbackHouse?.maNhaTro ?? null;
        const maListText = extractedIds.map(formatMaThamChieu).join(', ');
        const lyDo = `Nội dung chuyển khoản chứa nhiều mã tham chiếu phiếu (${maListText}). Vui lòng đối chiếu thủ công.`;
        const created = await tx.giaoDichNganHang.create({
          data: {
            maTaiKhoan,
            maGiaoDichNganHang: parsed.maGiaoDichNganHang,
            soTien: parsed.soTien,
            thoiDiemGiaoDich: parsed.thoiDiemGiaoDich,
            noiDungChuyenKhoan: parsed.noiDungLuu,
            trangThaiDoiChieu: TrangThaiDoiChieu.CAN_DOI_CHIEU,
            lyDo: lyDo.slice(0, 255),
          },
        });

        if (maNhaTroForNotif !== null) {
          await createNotificationInTx(tx, {
            maNhaTro: maNhaTroForNotif,
            loaiThongBao: LoaiThongBao.THANH_TOAN,
            tieuDe: 'Giao dịch ngân hàng cần đối chiếu',
            noiDung: `Nhận ${formatVndPlain(parsed.soTien)} có nhiều mã phiếu (${maListText}). Vui lòng đối chiếu thủ công.`,
            maDoiTuong: matchedInv?.maPhieu ?? null,
            recipientAccountIds: [maTaiKhoan],
          });
        }

        return {
          ok: true,
          success: true,
          maGiaoDich: created.maGiaoDich,
          trangThaiDoiChieu: created.trangThaiDoiChieu,
          maThanhToan: null,
        };
      }

      const extractedMaPhieu = extractedIds[0]!;
      // Khóa bản ghi PHIEUBAOPHI làm truy vấn đầu tiên trong transaction để tuần tự với xác nhận tay
      const locked = await tx.$queryRaw<
        Array<{
          maPhieu: number;
          trangThai: string;
          kyThang: string;
          chuSoHuu: number;
          maNhaTro: number;
          tenPhong: string;
        }>
      >`SELECT pbp.maPhieu, pbp.trangThai, pbp.kyThang, nt.maTaiKhoan AS chuSoHuu, nt.maNhaTro, p.tenPhong
        FROM PHIEUBAOPHI pbp
        INNER JOIN HOPDONG hd ON hd.maHopDong = pbp.maHopDong
        INNER JOIN PHONG p ON p.maPhong = hd.maPhong
        INNER JOIN NHATRO nt ON nt.maNhaTro = p.maNhaTro
        WHERE pbp.maPhieu = ${extractedMaPhieu}
        FOR UPDATE OF pbp`;

      const inv = locked[0];
      if (
        !inv ||
        inv.chuSoHuu !== maTaiKhoan ||
        inv.trangThai === TrangThaiPhieuBaoPhi.NHAP ||
        inv.trangThai === TrangThaiPhieuBaoPhi.DA_BO
      ) {
        const created = await tx.giaoDichNganHang.create({
          data: {
            maTaiKhoan,
            maGiaoDichNganHang: parsed.maGiaoDichNganHang,
            soTien: parsed.soTien,
            thoiDiemGiaoDich: parsed.thoiDiemGiaoDich,
            noiDungChuyenKhoan: parsed.noiDungLuu,
            trangThaiDoiChieu: TrangThaiDoiChieu.KHONG_GHI_NHAN,
            lyDo: `Không tìm thấy phiếu báo phí hợp lệ cho mã tham chiếu ${formatMaThamChieu(extractedMaPhieu)}.`,
          },
        });
        return {
          ok: true,
          success: true,
          maGiaoDich: created.maGiaoDich,
          trangThaiDoiChieu: created.trangThaiDoiChieu,
          maThanhToan: null,
        };
      }

      if (inv.trangThai === TrangThaiPhieuBaoPhi.DA_CHUYEN_THANH_LY) {
        const phongDisplay = formatTenPhongDisplay(inv.tenPhong, false);
        const lyDo = `Phiếu ${formatMaThamChieu(inv.maPhieu)} (${formatTenPhongDisplay(inv.tenPhong)} - ${formatKyThangVi(inv.kyThang)}) đã được chuyển vào phiếu thanh lý.`;
        const created = await tx.giaoDichNganHang.create({
          data: {
            maTaiKhoan,
            maGiaoDichNganHang: parsed.maGiaoDichNganHang,
            soTien: parsed.soTien,
            thoiDiemGiaoDich: parsed.thoiDiemGiaoDich,
            noiDungChuyenKhoan: parsed.noiDungLuu,
            trangThaiDoiChieu: TrangThaiDoiChieu.CAN_DOI_CHIEU,
            lyDo: lyDo.slice(0, 255),
          },
        });

        await createNotificationInTx(tx, {
          maNhaTro: inv.maNhaTro,
          loaiThongBao: LoaiThongBao.THANH_TOAN,
          tieuDe: `Giao dịch ngân hàng cần đối chiếu (${formatTenPhongDisplay(inv.tenPhong)})`,
          noiDung: `Nhận ${formatVndPlain(parsed.soTien)} có mã ${formatMaThamChieu(inv.maPhieu)} nhưng phiếu ${phongDisplay} đã chuyển vào thanh lý. Vui lòng đối chiếu thủ công.`,
          maDoiTuong: inv.maPhieu,
          recipientAccountIds: [maTaiKhoan],
        });

        return {
          ok: true,
          success: true,
          maGiaoDich: created.maGiaoDich,
          trangThaiDoiChieu: created.trangThaiDoiChieu,
          maThanhToan: null,
        };
      }

      // Nhánh 1b: Đã có khoản chuyển khoản DA_XAC_NHAN cùng số tiền chưa gắn giao dịch -> nghi trùng xác nhận tay
      const unlinkedManualConfirm = await tx.thanhToan.findFirst({
        where: {
          maPhieu: inv.maPhieu,
          hinhThuc: HinhThucThanhToan.CHUYEN_KHOAN,
          trangThai: TrangThaiThanhToan.DA_XAC_NHAN,
          soTien: parsed.soTien,
          giaoDichNganHang: { is: null },
        },
        orderBy: [{ thoiDiemTao: 'asc' }],
      });

      if (unlinkedManualConfirm) {
        const lyDo = `Phiếu ${formatMaThamChieu(inv.maPhieu)} đã có khoản chuyển khoản ${formatVndPlain(parsed.soTien)} được xác nhận thủ công chưa gắn giao dịch ngân hàng.`;
        const created = await tx.giaoDichNganHang.create({
          data: {
            maTaiKhoan,
            maGiaoDichNganHang: parsed.maGiaoDichNganHang,
            soTien: parsed.soTien,
            thoiDiemGiaoDich: parsed.thoiDiemGiaoDich,
            noiDungChuyenKhoan: parsed.noiDungLuu,
            trangThaiDoiChieu: TrangThaiDoiChieu.CAN_DOI_CHIEU,
            lyDo: lyDo.slice(0, 255),
          },
        });

        await createNotificationInTx(tx, {
          maNhaTro: inv.maNhaTro,
          loaiThongBao: LoaiThongBao.THANH_TOAN,
          tieuDe: `Giao dịch ngân hàng cần đối chiếu (${formatTenPhongDisplay(inv.tenPhong)})`,
          noiDung: `Nhận ${formatVndPlain(parsed.soTien)} cho phiếu ${formatMaThamChieu(inv.maPhieu)} (${formatTenPhongDisplay(inv.tenPhong, false)}), trùng với khoản đã xác nhận thủ công. Vui lòng kiểm tra để khớp hoặc ghi nhận thêm.`,
          maDoiTuong: inv.maPhieu,
          recipientAccountIds: [maTaiKhoan],
        });

        return {
          ok: true,
          success: true,
          maGiaoDich: created.maGiaoDich,
          trangThaiDoiChieu: created.trangThaiDoiChieu,
          maThanhToan: null,
        };
      }

      // Nhánh 2 & 3: Khớp báo chuyển khoản CHO_XAC_NHAN cũ nhất cùng số tiền hoặc tạo thanh toán mới
      const confirmed = await confirmOrCreateTransferPaymentInTx(tx, {
        maPhieu: inv.maPhieu,
        amount: parsed.soTien,
        now,
        ghiChuFallback: null,
      });

      const createdTx = await tx.giaoDichNganHang.create({
        data: {
          maTaiKhoan,
          maThanhToan: confirmed.maThanhToan,
          maGiaoDichNganHang: parsed.maGiaoDichNganHang,
          soTien: parsed.soTien,
          thoiDiemGiaoDich: parsed.thoiDiemGiaoDich,
          noiDungChuyenKhoan: parsed.noiDungLuu,
          trangThaiDoiChieu: TrangThaiDoiChieu.DA_KHOP,
          lyDo: null,
        },
      });

      const activeMembers = await tx.thanhVienHopDong.findMany({
        where: {
          ngayRoi: null,
          maTaiKhoan: { not: null },
          hopDong: {
            phieuBaoPhi: { some: { maPhieu: inv.maPhieu } },
          },
        },
        select: { maTaiKhoan: true },
      });

      const recipientIds = [
        ...activeMembers.map((m) => m.maTaiKhoan as number),
        maTaiKhoan,
      ];

      await createNotificationInTx(tx, {
        maNhaTro: inv.maNhaTro,
        loaiThongBao: LoaiThongBao.THANH_TOAN,
        tieuDe: `Đã nhận chuyển khoản ${formatTenPhongDisplay(inv.tenPhong, false)} (${formatKyThangVi(inv.kyThang)})`,
        noiDung: `Hệ thống đã tự động xác nhận chuyển khoản ${formatVndPlain(parsed.soTien)} cho phiếu ${formatKyThangVi(inv.kyThang)} (${formatTenPhongDisplay(inv.tenPhong, false)}, ${formatMaThamChieu(inv.maPhieu)}).`,
        maDoiTuong: inv.maPhieu,
        recipientAccountIds: recipientIds,
      });

      return {
        ok: true,
        success: true,
        maGiaoDich: createdTx.maGiaoDich,
        trangThaiDoiChieu: createdTx.trangThaiDoiChieu,
        maThanhToan: createdTx.maThanhToan,
      };
    });
  } catch (err) {
    if (err instanceof Prisma.PrismaClientKnownRequestError && err.code === 'P2002') {
      const existingAfter = await prisma.giaoDichNganHang.findUnique({
        where: {
          maTaiKhoan_maGiaoDichNganHang: {
            maTaiKhoan,
            maGiaoDichNganHang: parsed.maGiaoDichNganHang,
          },
        },
        select: { maGiaoDich: true },
      });
      if (existingAfter) {
        return {
          ok: true,
          success: true,
          duplicate: true,
          maGiaoDich: existingAfter.maGiaoDich,
        };
      }
    }
    throw err;
  }
}
