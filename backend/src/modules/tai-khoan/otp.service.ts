import crypto from 'node:crypto';
import { AUTH_LIMITS, MucDichOtp } from '@lvtn/shared';
import { MucDichOtp as PrismaMucDichOtp, Prisma } from '../../../generated/prisma/client.js';
import { AppError } from '../../lib/errors.js';
import { hashPassword, verifyPassword } from '../../lib/password.js';
import { prisma } from '../../lib/prisma.js';
import { getSmsSender } from '../../lib/sms.js';

const PRISMA_MUC_DICH: Record<MucDichOtp, PrismaMucDichOtp> = {
  [MucDichOtp.DANG_KY]: PrismaMucDichOtp.DANG_KY,
  [MucDichOtp.XAC_MINH]: PrismaMucDichOtp.XAC_MINH,
  [MucDichOtp.QUEN_MAT_KHAU]: PrismaMucDichOtp.QUEN_MAT_KHAU,
};

function generateSixDigitOtp(): string {
  return String(crypto.randomInt(100000, 1000000));
}

// shortcut: khóa tuần tự theo (SĐT, mục đích) trên RAM để giữ khóa qua thời điểm COMMIT; dùng khóa phân tán (Redis) khi chạy nhiều node.
const otpIssueQueues = new Map<string, Promise<void>>();

async function withOtpIssueLock<T>(key: string, fn: () => Promise<T>): Promise<T> {
  const prev = otpIssueQueues.get(key) ?? Promise.resolve();
  let release!: () => void;
  const gate = new Promise<void>((resolve) => {
    release = resolve;
  });
  const tail = prev.then(() => gate);
  otpIssueQueues.set(key, tail);
  await prev;
  try {
    return await fn();
  } finally {
    release();
    if (otpIssueQueues.get(key) === tail) {
      otpIssueQueues.delete(key);
    }
  }
}

export async function issueOtp(
  soDienThoai: string,
  mucDich: MucDichOtp,
): Promise<{ hetHanSauGiay: number; guiLaiSauGiay: number }> {
  const prismaMucDich = PRISMA_MUC_DICH[mucDich];
  const maOtp = generateSixDigitOtp();
  const maBam = await hashPassword(maOtp);
  const lockKey = `otp:${soDienThoai}:${prismaMucDich}`;

  const created = await withOtpIssueLock(lockKey, () =>
    prisma.$transaction(
      async (tx) => {
        const latest = await tx.maOtp.findFirst({
          where: { soDienThoai, mucDich: prismaMucDich },
          orderBy: { maOTP: 'desc' },
          select: { ngayTao: true },
        });

        if (latest) {
          const cooldownMs = AUTH_LIMITS.OTP_RESEND_COOLDOWN_SECONDS * 1000;
          const elapsedMs = Date.now() - latest.ngayTao.getTime();
          // DATETIME(0) làm tròn lên tối đa 0,5 giây nên elapsedMs có thể hơi âm; vẫn tính là trong thời gian chờ.
          if (elapsedMs < cooldownMs) {
            const guiLaiSauGiay = Math.max(1, Math.ceil((cooldownMs - elapsedMs) / 1000));
            throw new AppError(
              429,
              'GUI_OTP_QUA_NHANH',
              `Vui lòng chờ ${guiLaiSauGiay} giây trước khi yêu cầu mã OTP mới.`,
              { guiLaiSauGiay },
            );
          }
        }

        const thoiDiemHetHan = new Date(Date.now() + AUTH_LIMITS.OTP_TTL_SECONDS * 1000);
        const activeIds = (
          await tx.maOtp.findMany({
            where: { soDienThoai, mucDich: prismaMucDich, daSuDung: false },
            select: { maOTP: true },
          })
        ).map((row) => row.maOTP);

        if (activeIds.length > 0) {
          await tx.maOtp.updateMany({
            where: { maOTP: { in: activeIds } },
            data: { daSuDung: true },
          });
        }

        return tx.maOtp.create({
          data: {
            soDienThoai,
            maBam,
            mucDich: prismaMucDich,
            thoiDiemHetHan,
            soLanNhapSai: 0,
            daSuDung: false,
          },
          select: { maOTP: true },
        });
      },
      { isolationLevel: Prisma.TransactionIsolationLevel.ReadCommitted },
    ),
  );

  try {
    await getSmsSender().sendOtp(soDienThoai, maOtp, mucDich);
  } catch (error) {
    await prisma.maOtp.delete({ where: { maOTP: created.maOTP } }).catch(() => undefined);
    throw error;
  }

  return {
    hetHanSauGiay: AUTH_LIMITS.OTP_TTL_SECONDS,
    guiLaiSauGiay: AUTH_LIMITS.OTP_RESEND_COOLDOWN_SECONDS,
  };
}

export async function verifyAndConsumeOtpInTx<T>(
  soDienThoai: string,
  mucDich: MucDichOtp,
  maOtp: string,
  onSuccessInTx: (tx: Prisma.TransactionClient) => Promise<T>,
): Promise<T> {
  const prismaMucDich = PRISMA_MUC_DICH[mucDich];
  const latest = await prisma.maOtp.findFirst({
    where: { soDienThoai, mucDich: prismaMucDich },
    orderBy: { maOTP: 'desc' },
  });

  if (!latest) {
    throw new AppError(400, 'OTP_KHONG_TON_TAI', 'Chưa có mã OTP hợp lệ, vui lòng yêu cầu gửi mã mới.');
  }

  if (latest.soLanNhapSai >= AUTH_LIMITS.OTP_MAX_ATTEMPTS) {
    throw new AppError(
      400,
      'OTP_VO_HIEU',
      'Mã OTP đã bị vô hiệu do nhập sai quá 5 lần. Vui lòng yêu cầu gửi mã mới.',
    );
  }

  if (latest.daSuDung) {
    throw new AppError(400, 'OTP_DA_SU_DUNG', 'Mã OTP đã được sử dụng hoặc hết hiệu lực, vui lòng yêu cầu mã mới.');
  }

  if (latest.thoiDiemHetHan.getTime() <= Date.now()) {
    await prisma.maOtp.updateMany({
      where: { maOTP: latest.maOTP, daSuDung: false },
      data: { daSuDung: true },
    });
    throw new AppError(400, 'OTP_HET_HAN', 'Mã OTP đã hết hạn, vui lòng yêu cầu gửi mã mới.');
  }

  const isMatch = await verifyPassword(maOtp, latest.maBam);
  if (!isMatch) {
    const attemptsAfter = await prisma.$transaction(async (tx) => {
      const updated = await tx.maOtp.updateMany({
        where: {
          maOTP: latest.maOTP,
          daSuDung: false,
          soLanNhapSai: { lt: AUTH_LIMITS.OTP_MAX_ATTEMPTS },
        },
        data: { soLanNhapSai: { increment: 1 } },
      });

      if (updated.count === 0) {
        return AUTH_LIMITS.OTP_MAX_ATTEMPTS;
      }

      const current = await tx.maOtp.findUnique({
        where: { maOTP: latest.maOTP },
        select: { soLanNhapSai: true },
      });
      const count = current?.soLanNhapSai ?? AUTH_LIMITS.OTP_MAX_ATTEMPTS;

      if (count >= AUTH_LIMITS.OTP_MAX_ATTEMPTS) {
        await tx.maOtp.updateMany({
          where: { maOTP: latest.maOTP, daSuDung: false },
          data: { daSuDung: true },
        });
      }
      return count;
    });

    if (attemptsAfter >= AUTH_LIMITS.OTP_MAX_ATTEMPTS) {
      throw new AppError(
        400,
        'OTP_VO_HIEU',
        'Mã OTP đã bị vô hiệu do nhập sai 5 lần. Vui lòng yêu cầu gửi mã mới.',
      );
    }

    const soLanConLai = AUTH_LIMITS.OTP_MAX_ATTEMPTS - attemptsAfter;
    throw new AppError(
      400,
      'OTP_KHONG_DUNG',
      `Mã OTP không chính xác. Bạn còn ${soLanConLai} lần thử.`,
      { soLanConLai },
    );
  }

  return prisma.$transaction(async (tx) => {
    const consumed = await tx.maOtp.updateMany({
      where: {
        maOTP: latest.maOTP,
        daSuDung: false,
        soLanNhapSai: { lt: AUTH_LIMITS.OTP_MAX_ATTEMPTS },
        thoiDiemHetHan: { gt: new Date() },
      },
      data: { daSuDung: true },
    });

    if (consumed.count !== 1) {
      throw new AppError(
        400,
        'OTP_KHONG_HOP_LE',
        'Mã OTP đã được sử dụng, hết hạn hoặc bị vô hiệu. Vui lòng yêu cầu mã mới.',
      );
    }

    return onSuccessInTx(tx);
  });
}
