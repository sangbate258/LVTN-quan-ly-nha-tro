import './helpers/test-env.js';
import assert from 'node:assert/strict';
import { after, before, beforeEach, describe, it } from 'node:test';
import { AUTH_LIMITS, MucDichOtp } from '@lvtn/shared';
import { env } from '../src/lib/env.js';
import { AppError } from '../src/lib/errors.js';
import { prisma } from '../src/lib/prisma.js';
import { resetSmsSender, setSmsSenderForTest } from '../src/lib/sms.js';
import { issueOtp, verifyAndConsumeOtpInTx } from '../src/modules/tai-khoan/otp.service.js';

describe('Dịch vụ SMS và xử lý OTP (MAOTP)', () => {
  const testPhones = ['0911111111', '0911111112', '0911111113', '0911111114'];

  before(async () => {
    assert.equal(env.DATABASE_NAME, 'quan_ly_nha_tro_test');
    assert.notEqual(env.DATABASE_PORT, 3306);
    const rows = await prisma.$queryRaw<Array<{ db: string | null }>>`SELECT DATABASE() AS db`;
    assert.equal(rows[0]?.db, 'quan_ly_nha_tro_test');
  });

  beforeEach(async () => {
    resetSmsSender();
    await prisma.maOtp.deleteMany({
      where: { soDienThoai: { in: testPhones } },
    });
  });

  after(async () => {
    resetSmsSender();
    await prisma.maOtp.deleteMany({
      where: { soDienThoai: { in: testPhones } },
    });
    await prisma.$disconnect();
  });

  it('lưu maBam dạng băm bcrypt, gửi OTP giả lập và xác minh thành công trong transaction', async () => {
    let sentCode = '';
    setSmsSenderForTest({
      async sendOtp(_phone, maOtp) {
        sentCode = maOtp;
      },
    });

    const result = await issueOtp('0911111111', MucDichOtp.DANG_KY);
    assert.equal(result.hetHanSauGiay, AUTH_LIMITS.OTP_TTL_SECONDS);
    assert.equal(result.guiLaiSauGiay, AUTH_LIMITS.OTP_RESEND_COOLDOWN_SECONDS);
    assert.match(sentCode, /^\d{6}$/);

    const row = await prisma.maOtp.findFirst({
      where: { soDienThoai: '0911111111', mucDich: 'DANG_KY' },
      orderBy: { maOTP: 'desc' },
    });
    assert.ok(row);
    assert.ok(row.maBam.startsWith('$2'));
    assert.notEqual(row.maBam, sentCode);
    assert.equal(row.daSuDung, false);

    const txResult = await verifyAndConsumeOtpInTx('0911111111', MucDichOtp.DANG_KY, sentCode, async (tx) => {
      const checkRow = await tx.maOtp.findUnique({ where: { maOTP: row.maOTP } });
      assert.equal(checkRow?.daSuDung, true);
      return 'OK';
    });
    assert.equal(txResult, 'OK');
  });

  it('chặn gửi lại dưới 60 giây và vô hiệu mã cũ khi gửi mã mới sau cooldown', async () => {
    const codes: string[] = [];
    setSmsSenderForTest({
      async sendOtp(_phone, maOtp) {
        codes.push(maOtp);
      },
    });

    await issueOtp('0911111112', MucDichOtp.XAC_MINH);
    await assert.rejects(
      () => issueOtp('0911111112', MucDichOtp.XAC_MINH),
      (err: unknown) => err instanceof AppError && err.statusCode === 429 && err.code === 'GUI_OTP_QUA_NHANH',
    );

    await prisma.maOtp.updateMany({
      where: { soDienThoai: '0911111112' },
      data: { ngayTao: new Date(Date.now() - 65_000) },
    });

    await issueOtp('0911111112', MucDichOtp.XAC_MINH);
    assert.equal(codes.length, 2);

    const rows = await prisma.maOtp.findMany({
      where: { soDienThoai: '0911111112' },
      orderBy: { maOTP: 'asc' },
    });
    assert.equal(rows.length, 2);
    assert.equal(rows[0]?.daSuDung, true);
    assert.equal(rows[1]?.daSuDung, false);
  });

  it('nhập sai OTP nhiều lần không khóa mã; nhập đúng vẫn xác minh thành công (theo cập nhật mới)', async () => {
    let realCode = '';
    setSmsSenderForTest({
      async sendOtp(_phone, maOtp) {
        realCode = maOtp;
      },
    });

    await issueOtp('0911111113', MucDichOtp.DANG_KY);
    const wrongCode = realCode === '000000' ? '999999' : '000000';

    for (let i = 1; i <= 6; i += 1) {
      await assert.rejects(
        () => verifyAndConsumeOtpInTx('0911111113', MucDichOtp.DANG_KY, wrongCode, async () => 'NO'),
        (err: unknown) => err instanceof AppError && err.code === 'OTP_KHONG_DUNG',
      );
    }

    const result = await verifyAndConsumeOtpInTx(
      '0911111113',
      MucDichOtp.DANG_KY,
      realCode,
      async () => 'OK',
    );
    assert.equal(result, 'OK');
  });

  it('chống dùng lại cùng 1 mã OTP khi 2 yêu cầu gửi đồng thời và không ghi OTP ở production', async () => {
    let realCode = '';
    setSmsSenderForTest({
      async sendOtp(_phone, maOtp) {
        realCode = maOtp;
      },
    });

    await issueOtp('0911111114', MucDichOtp.QUEN_MAT_KHAU);

    const results = await Promise.allSettled([
      verifyAndConsumeOtpInTx('0911111114', MucDichOtp.QUEN_MAT_KHAU, realCode, async () => 'FIRST'),
      verifyAndConsumeOtpInTx('0911111114', MucDichOtp.QUEN_MAT_KHAU, realCode, async () => 'SECOND'),
    ]);

    const fulfilled = results.filter((r) => r.status === 'fulfilled');
    const rejected = results.filter((r) => r.status === 'rejected');
    assert.equal(fulfilled.length, 1);
    assert.equal(rejected.length, 1);

    resetSmsSender();
    const prevNodeEnv = process.env.NODE_ENV;
    const origInfo = console.info;
    const logged: string[] = [];
    console.info = (...args: unknown[]) => {
      logged.push(args.map(String).join(' '));
    };

    try {
      process.env.NODE_ENV = 'production';
      await assert.rejects(
        () => issueOtp('0911111111', MucDichOtp.DANG_KY),
        (err: unknown) => err instanceof AppError && err.statusCode === 503 && err.code === 'DICH_VU_SMS_KHONG_KHA_DUNG',
      );
      assert.equal(logged.length, 0);
      const countAfterFail = await prisma.maOtp.count({ where: { soDienThoai: '0911111111', daSuDung: false } });
      assert.equal(countAfterFail, 0);
    } finally {
      process.env.NODE_ENV = prevNodeEnv;
      console.info = origInfo;
    }
  });

  it('đồng thời gọi issueOtp cho cùng SĐT+mục đích chỉ cho 1 lần thành công và chặn cooldown GUI_OTP_QUA_NHANH', async () => {
    let sentCount = 0;
    setSmsSenderForTest({
      async sendOtp() {
        sentCount += 1;
        await new Promise((r) => setTimeout(r, 30));
      },
    });

    const results = await Promise.allSettled([
      issueOtp('0911111111', MucDichOtp.DANG_KY),
      issueOtp('0911111111', MucDichOtp.DANG_KY),
    ]);

    const fulfilled = results.filter((r) => r.status === 'fulfilled');
    const rejected = results.filter((r): r is PromiseRejectedResult => r.status === 'rejected');
    assert.equal(fulfilled.length, 1);
    assert.equal(rejected.length, 1);
    assert.equal(sentCount, 1);
    assert.ok(rejected[0]!.reason instanceof AppError);
    assert.equal((rejected[0]!.reason as AppError).code, 'GUI_OTP_QUA_NHANH');
  });

  it('lỗi gửi SMS khi gửi lại không làm mất hiệu lực mã OTP cũ còn hạn (#6-F18)', async () => {
    let firstCode = '';
    setSmsSenderForTest({
      async sendOtp(_phone, maOtp) {
        firstCode = maOtp;
      },
    });
    await issueOtp('0911111112', MucDichOtp.DANG_KY);

    // Lùi thời gian tạo để qua cooldown 60s
    await prisma.maOtp.updateMany({
      where: { soDienThoai: '0911111112' },
      data: { ngayTao: new Date(Date.now() - 90_000) },
    });

    setSmsSenderForTest({
      async sendOtp() {
        throw new AppError(503, 'SMS_TAM_LOI', 'Lỗi cổng SMS thử nghiệm.');
      },
    });

    await assert.rejects(
      () => issueOtp('0911111112', MucDichOtp.DANG_KY),
      (err: unknown) => err instanceof AppError && err.code === 'SMS_TAM_LOI',
    );

    const verifiedOld = await verifyAndConsumeOtpInTx(
      '0911111112',
      MucDichOtp.DANG_KY,
      firstCode,
      async () => 'OLD_STILL_VALID',
    );
    assert.equal(verifiedOld, 'OLD_STILL_VALID');
  });
});
