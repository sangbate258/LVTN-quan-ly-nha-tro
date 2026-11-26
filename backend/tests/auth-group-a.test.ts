import './helpers/test-env.js';
import assert from 'node:assert/strict';
import { after, before, beforeEach, describe, it } from 'node:test';
import type { AddressInfo } from 'node:net';
import type http from 'node:http';
import { VaiTro } from '@lvtn/shared';
import { createApp } from '../src/app.js';
import { env } from '../src/lib/env.js';
import { clearRevokedJtisForTest } from '../src/lib/jwt.js';
import { hashPassword, verifyPassword } from '../src/lib/password.js';
import { prisma } from '../src/lib/prisma.js';
import { resetSmsSender, setSmsSenderForTest } from '../src/lib/sms.js';
import { clearPendingRegistrationsForTest } from '../src/modules/tai-khoan/pending-register.store.js';

const TEST_PHONES = [
  '0922220001',
  '0922220002',
  '0922220003',
  '0922220004',
  '0922220005',
  '0922220006',
  '0922220007',
  '0922220008',
  '0922220009',
  '0922220010',
];

async function cleanupTestData(): Promise<void> {
  const accounts = await prisma.taiKhoan.findMany({
    where: { soDienThoai: { in: TEST_PHONES } },
    select: { maTaiKhoan: true },
  });
  const accountIds = accounts.map((a) => a.maTaiKhoan);

  if (accountIds.length > 0) {
    await prisma.thanhVienHopDong.deleteMany({
      where: { maTaiKhoan: { in: accountIds } },
    });
    const contracts = await prisma.hopDong.findMany({
      where: { phong: { nhaTro: { maTaiKhoan: { in: accountIds } } } },
      select: { maHopDong: true },
    });
    const contractIds = contracts.map((c) => c.maHopDong);
    if (contractIds.length > 0) {
      await prisma.thanhVienHopDong.deleteMany({
        where: { maHopDong: { in: contractIds } },
      });
      await prisma.hopDong.deleteMany({
        where: { maHopDong: { in: contractIds } },
      });
    }
    await prisma.phong.deleteMany({
      where: { nhaTro: { maTaiKhoan: { in: accountIds } } },
    });
    await prisma.nhaTro.deleteMany({
      where: { maTaiKhoan: { in: accountIds } },
    });
    await prisma.taiKhoan.deleteMany({
      where: { maTaiKhoan: { in: accountIds } },
    });
  }

  await prisma.maOtp.deleteMany({
    where: { soDienThoai: { in: TEST_PHONES } },
  });
}

async function apiJson(
  baseUrl: string,
  method: string,
  path: string,
  body?: unknown,
  token?: string,
) {
  const res = await fetch(`${baseUrl}${path}`, {
    method,
    headers: {
      ...(body !== undefined ? { 'Content-Type': 'application/json' } : {}),
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
    },
    ...(body !== undefined ? { body: JSON.stringify(body) } : {}),
  });
  const data = (await res.json()) as Record<string, unknown>;
  return { status: res.status, data };
}

describe('Nhóm A API tích hợp trên quan_ly_nha_tro_test', () => {
  let server: http.Server;
  let baseUrl = '';
  let lastOtp = '';

  before(async () => {
    assert.equal(env.DATABASE_NAME, 'quan_ly_nha_tro_test');
    assert.notEqual(env.DATABASE_PORT, 3306);
    const rows = await prisma.$queryRaw<Array<{ db: string | null }>>`SELECT DATABASE() AS db`;
    assert.equal(rows[0]?.db, 'quan_ly_nha_tro_test');

    await cleanupTestData();
    const app = createApp();
    server = await new Promise((resolve) => {
      const s = app.listen(0, '127.0.0.1', () => resolve(s));
    });
    const { port } = server.address() as AddressInfo;
    baseUrl = `http://127.0.0.1:${port}`;
  });

  beforeEach(async () => {
    lastOtp = '';
    clearPendingRegistrationsForTest();
    clearRevokedJtisForTest();
    setSmsSenderForTest({
      async sendOtp(_phone, maOtp) {
        lastOtp = maOtp;
      },
    });
    await cleanupTestData();
  });

  after(async () => {
    resetSmsSender();
    clearPendingRegistrationsForTest();
    clearRevokedJtisForTest();
    await cleanupTestData();
    if (server) {
      await new Promise<void>((resolve, reject) => {
        server.close((err) => (err ? reject(err) : resolve()));
      });
    }
    await prisma.$disconnect();
  });

  it('TC 1 + kiểm tra hoTen bắt buộc + otpToken không chứa mật khẩu: đăng ký Chủ trọ mới thành công', async () => {
    const missingName = await apiJson(baseUrl, 'POST', '/api/auth/register/request-otp', {
      soDienThoai: '0922220001',
      matKhau: 'MatKhau123',
      xacNhanMatKhau: 'MatKhau123',
    });
    assert.equal(missingName.status, 400);

    const reqOtp = await apiJson(baseUrl, 'POST', '/api/auth/register/request-otp', {
      soDienThoai: '+84 922-220-001',
      hoTen: 'Nguyễn Văn Chủ',
      matKhau: 'MatKhau123',
      xacNhanMatKhau: 'MatKhau123',
    });
    assert.equal(reqOtp.status, 200);
    assert.equal(reqOtp.data.canXacMinhOtp, true);
    assert.match(lastOtp, /^\d{6}$/);

    const otpToken = String(reqOtp.data.otpToken);
    const payloadStr = Buffer.from(otpToken.split('.')[1] ?? '', 'base64url').toString('utf8');
    assert.equal(payloadStr.includes('MatKhau123'), false);
    assert.equal(payloadStr.includes('$2'), false);
    assert.equal(payloadStr.includes('matKhau'), false);

    const verifyRes = await apiJson(baseUrl, 'POST', '/api/auth/otp/verify', {
      otpToken,
      maOtp: lastOtp,
    });
    assert.equal(verifyRes.status, 200);
    assert.equal(verifyRes.data.vaiTro, VaiTro.CHU_TRO);
    assert.equal(verifyRes.data.canTaoNhaTroDauTien, true);
    assert.ok(verifyRes.data.accessToken);
    assert.ok(verifyRes.data.refreshToken);

    const tk = verifyRes.data.taiKhoan as Record<string, unknown>;
    assert.equal(tk.soDienThoai, '0922220001');
    assert.equal(tk.hoTen, 'Nguyễn Văn Chủ');
    assert.equal(tk.laChuTro, true);
    assert.equal(tk.daXacMinhSoDienThoai, true);
    assert.equal('matKhau' in tk, false);

    const dbRow = await prisma.taiKhoan.findUnique({ where: { soDienThoai: '0922220001' } });
    assert.ok(dbRow);
    assert.ok(dbRow.matKhau.startsWith('$2'));
    assert.equal(await verifyPassword('MatKhau123', dbRow.matKhau), true);
  });

  it('TC 2: SĐT đã có tài khoản Chủ trọ -> từ chối đăng ký và không gửi OTP', async () => {
    await prisma.taiKhoan.create({
      data: {
        soDienThoai: '0922220002',
        hoTen: 'Chủ Trọ Cũ',
        matKhau: await hashPassword('MatKhau123'),
        laChuTro: true,
        daXacMinhSoDienThoai: true,
      },
    });

    const res = await apiJson(baseUrl, 'POST', '/api/auth/register/request-otp', {
      soDienThoai: '0922220002',
      hoTen: 'Chủ Mới',
      matKhau: 'MatKhau456',
      xacNhanMatKhau: 'MatKhau456',
    });
    assert.equal(res.status, 409);
    assert.equal((res.data.error as { code: string }).code, 'SO_DIEN_THOAI_DA_LA_CHU_TRO');
    assert.equal(lastOtp, '');
  });

  it('TC 3: tài khoản Khách thuê chưa xác minh SĐT bổ sung vai trò Chủ trọ -> gửi OTP, giữ nguyên mật khẩu', async () => {
    const oldHash = await hashPassword('Khach123');
    const tenant = await prisma.taiKhoan.create({
      data: {
        soDienThoai: '0922220003',
        hoTen: 'Trần Khách Thuê',
        matKhau: oldHash,
        laChuTro: false,
        daXacMinhSoDienThoai: false,
      },
    });

    const reqReg = await apiJson(baseUrl, 'POST', '/api/auth/register/request-otp', {
      soDienThoai: '0922220003',
      hoTen: 'Trần Khách Thuê',
      matKhau: 'Khach123',
      xacNhanMatKhau: 'Khach123',
    });
    assert.equal(reqReg.status, 409);
    assert.equal((reqReg.data.error as { code: string }).code, 'TAI_KHOAN_KHACH_THUE_CAN_BO_SUNG_CHU_TRO');
    assert.equal(lastOtp, '');

    const wrongPass = await apiJson(baseUrl, 'POST', '/api/auth/register/upgrade-landlord', {
      soDienThoai: '0922220003',
      matKhauHienTai: 'SaiMatKhau',
    });
    assert.equal(wrongPass.status, 401);

    const upgrade = await apiJson(baseUrl, 'POST', '/api/auth/register/upgrade-landlord', {
      soDienThoai: '0922220003',
      matKhauHienTai: 'Khach123',
    });
    assert.equal(upgrade.status, 200);
    assert.equal(upgrade.data.canXacMinhOtp, true);
    assert.match(lastOtp, /^\d{6}$/);

    const verify = await apiJson(baseUrl, 'POST', '/api/auth/otp/verify', {
      otpToken: upgrade.data.otpToken,
      maOtp: lastOtp,
    });
    assert.equal(verify.status, 200);
    assert.equal(verify.data.vaiTro, VaiTro.CHU_TRO);

    const updated = await prisma.taiKhoan.findUnique({ where: { maTaiKhoan: tenant.maTaiKhoan } });
    assert.ok(updated);
    assert.equal(updated.laChuTro, true);
    assert.equal(updated.daXacMinhSoDienThoai, true);
    assert.equal(updated.matKhau, oldHash);
  });

  it('TC 4 + gửi lại OTP: nhập sai 5 lần vô hiệu mã, gửi lại mã mới sau cooldown xác minh thành công', async () => {
    const reqOtp = await apiJson(baseUrl, 'POST', '/api/auth/register/request-otp', {
      soDienThoai: '0922220004',
      hoTen: 'Lê Thử Sai',
      matKhau: 'MatKhau123',
      xacNhanMatKhau: 'MatKhau123',
    });
    assert.equal(reqOtp.status, 200);
    const firstOtp = lastOtp;
    const wrongOtp = firstOtp === '000000' ? '999999' : '000000';
    const otpToken = String(reqOtp.data.otpToken);

    for (let i = 1; i <= 4; i += 1) {
      const failRes = await apiJson(baseUrl, 'POST', '/api/auth/otp/verify', {
        otpToken,
        maOtp: wrongOtp,
      });
      assert.equal(failRes.status, 400);
      assert.equal((failRes.data.error as { code: string }).code, 'OTP_KHONG_DUNG');
    }

    const fifthFail = await apiJson(baseUrl, 'POST', '/api/auth/otp/verify', {
      otpToken,
      maOtp: wrongOtp,
    });
    assert.equal(fifthFail.status, 400);
    assert.equal((fifthFail.data.error as { code: string }).code, 'OTP_VO_HIEU');

    const sixthRight = await apiJson(baseUrl, 'POST', '/api/auth/otp/verify', {
      otpToken,
      maOtp: firstOtp,
    });
    assert.equal(sixthRight.status, 400);
    assert.equal((sixthRight.data.error as { code: string }).code, 'OTP_VO_HIEU');

    await prisma.maOtp.updateMany({
      where: { soDienThoai: '0922220004' },
      data: { ngayTao: new Date(Date.now() - 65_000) },
    });

    const resend = await apiJson(baseUrl, 'POST', '/api/auth/otp/resend', { otpToken });
    assert.equal(resend.status, 200);
    assert.notEqual(lastOtp, '');

    const verifyNew = await apiJson(baseUrl, 'POST', '/api/auth/otp/verify', {
      otpToken,
      maOtp: lastOtp,
    });
    assert.equal(verifyNew.status, 200);
    assert.equal(verifyNew.data.vaiTro, VaiTro.CHU_TRO);
  });
});
