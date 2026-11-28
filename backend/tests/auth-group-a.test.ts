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
import { requireAuth, requireRole } from '../src/middlewares/auth.js';
import { verifyReAuthToken } from '../src/lib/jwt.js';

async function createTestContractForTenant(
  landlordId: number,
  tenantId: number,
  options?: { ngayRoi?: Date | null; roomName?: string; trangThai?: 'DANG_HIEU_LUC' | 'DA_THANH_LY' },
) {
  const nhaTro = await prisma.nhaTro.create({
    data: {
      maTaiKhoan: landlordId,
      tenNhaTro: `Nhà trọ test ${Date.now()}-${Math.random()}`,
      diaChi: '123 Đường Test',
      ngayLapPhieu: 1,
      soNgayHanThanhToan: 5,
    },
  });
  const phong = await prisma.phong.create({
    data: {
      maNhaTro: nhaTro.maNhaTro,
      tenPhong: options?.roomName ?? 'P101',
      soNguoiToiDa: 2,
      giaThueNiemYet: 3000000,
      trangThai: 'DANG_THUE',
    },
  });
  const hopDong = await prisma.hopDong.create({
    data: {
      maPhong: phong.maPhong,
      ngayBatDau: new Date('2026-01-01'),
      ngayKetThuc: new Date('2026-12-31'),
      giaThue: 3000000,
      tienCoc: 3000000,
      trangThai: options?.trangThai ?? 'DANG_HIEU_LUC',
    },
  });
  await prisma.thanhVienHopDong.create({
    data: {
      maHopDong: hopDong.maHopDong,
      maTaiKhoan: tenantId,
      hoTen: 'Khách Test',
      laNguoiDungTen: true,
      ngayRoi: options?.ngayRoi ?? null,
    },
  });
}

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

  it('TC 5 & TC 6: đăng nhập sai mật khẩu bị 401; lần đầu Khách thuê đăng nhập bắt buộc OTP rồi vào giao diện Khách thuê', async () => {
    const landlord = await prisma.taiKhoan.create({
      data: {
        soDienThoai: '0922220005',
        hoTen: 'Chủ Trọ Test',
        matKhau: await hashPassword('MatKhau123'),
        laChuTro: true,
        daXacMinhSoDienThoai: true,
      },
    });
    const tenant = await prisma.taiKhoan.create({
      data: {
        soDienThoai: '0922220006',
        hoTen: 'Khách Thuê Mới',
        matKhau: await hashPassword('MatKhauBanDau'),
        laChuTro: false,
        daXacMinhSoDienThoai: false,
      },
    });
    await createTestContractForTenant(landlord.maTaiKhoan, tenant.maTaiKhoan);

    const wrongPass = await apiJson(baseUrl, 'POST', '/api/auth/login', {
      soDienThoai: '0922220006',
      matKhau: 'SaiMatKhau',
    });
    assert.equal(wrongPass.status, 401);

    const firstLogin = await apiJson(baseUrl, 'POST', '/api/auth/login', {
      soDienThoai: '0922220006',
      matKhau: 'MatKhauBanDau',
    });
    assert.equal(firstLogin.status, 200);
    assert.equal(firstLogin.data.canXacMinhOtp, true);
    assert.match(lastOtp, /^\d{6}$/);

    const verify = await apiJson(baseUrl, 'POST', '/api/auth/otp/verify', {
      otpToken: firstLogin.data.otpToken,
      maOtp: lastOtp,
    });
    assert.equal(verify.status, 200);
    assert.equal(verify.data.vaiTro, VaiTro.KHACH_THUE);
    assert.ok(verify.data.accessToken);

    const refreshedDb = await prisma.taiKhoan.findUnique({ where: { maTaiKhoan: tenant.maTaiKhoan } });
    assert.equal(refreshedDb?.daXacMinhSoDienThoai, true);
  });

  it('tự chọn vai trò theo tài khoản, ưu tiên gần nhất khi có hai vai trò; chuyển vai trò và refresh kiểm tra quyền', async () => {
    const landlordOnly = await prisma.taiKhoan.create({
      data: {
        soDienThoai: '0922220007',
        hoTen: 'Chỉ Chủ Trọ',
        matKhau: await hashPassword('MatKhau123'),
        laChuTro: true,
        daXacMinhSoDienThoai: true,
      },
    });
    const tenantLeft = await prisma.taiKhoan.create({
      data: {
        soDienThoai: '0922220008',
        hoTen: 'Khách Đã Rời',
        matKhau: await hashPassword('MatKhau123'),
        laChuTro: false,
        daXacMinhSoDienThoai: true,
      },
    });
    await createTestContractForTenant(landlordOnly.maTaiKhoan, tenantLeft.maTaiKhoan, {
      ngayRoi: new Date('2026-05-01'),
    });

    const bothRoles = await prisma.taiKhoan.create({
      data: {
        soDienThoai: '0922220009',
        hoTen: 'Hai Vai Trò',
        matKhau: await hashPassword('MatKhau123'),
        laChuTro: true,
        daXacMinhSoDienThoai: true,
      },
    });
    // Ở đến lúc thanh lý: ngayRoi vẫn rỗng nên vẫn có hai vai trò.
    await createTestContractForTenant(landlordOnly.maTaiKhoan, bothRoles.maTaiKhoan, {
      roomName: 'P102',
      trangThai: 'DA_THANH_LY',
    });

    // Có hai vai trò nhưng đã rời hết hợp đồng: không còn vai trò Khách thuê để chuyển, vào thẳng Chủ trọ.
    const bothLeft = await prisma.taiKhoan.create({
      data: {
        soDienThoai: '0922220010',
        hoTen: 'Hai Vai Trò Đã Rời',
        matKhau: await hashPassword('MatKhau123'),
        laChuTro: true,
        daXacMinhSoDienThoai: true,
      },
    });
    await createTestContractForTenant(landlordOnly.maTaiKhoan, bothLeft.maTaiKhoan, {
      roomName: 'P103',
      ngayRoi: new Date('2026-05-01'),
    });
    const bothLeftLogin = await apiJson(baseUrl, 'POST', '/api/auth/login', {
      soDienThoai: '0922220010',
      matKhau: 'MatKhau123',
      vaiTroGanNhat: VaiTro.KHACH_THUE,
    });
    assert.equal(bothLeftLogin.status, 200);
    assert.equal(bothLeftLogin.data.vaiTro, VaiTro.CHU_TRO);
    assert.equal((bothLeftLogin.data.taiKhoan as { laKhachThue: boolean }).laKhachThue, false);
    const bothLeftSwitch = await apiJson(baseUrl, 'POST', '/api/auth/switch-role',
      { vaiTro: VaiTro.KHACH_THUE, refreshToken: bothLeftLogin.data.refreshToken }, String(bothLeftLogin.data.accessToken));
    assert.equal(bothLeftSwitch.status, 403);

    const leftLogin = await apiJson(baseUrl, 'POST', '/api/auth/login', {
      soDienThoai: '0922220008',
      matKhau: 'MatKhau123',
      vaiTroGanNhat: VaiTro.CHU_TRO,
    });
    assert.equal(leftLogin.status, 200);
    assert.equal(leftLogin.data.vaiTro, VaiTro.KHACH_THUE);

    const landlordLogin = await apiJson(baseUrl, 'POST', '/api/auth/login', {
      soDienThoai: '0922220007',
      matKhau: 'MatKhau123',
      vaiTroGanNhat: VaiTro.KHACH_THUE,
    });
    assert.equal(landlordLogin.status, 200);
    assert.equal(landlordLogin.data.vaiTro, VaiTro.CHU_TRO);

    for (const preference of [{}, { vaiTroGanNhat: VaiTro.CHU_TRO }, { vaiTro: VaiTro.KHACH_THUE }]) {
      const defaultLogin = await apiJson(baseUrl, 'POST', '/api/auth/login', {
        soDienThoai: '0922220009',
        matKhau: 'MatKhau123',
        ...preference,
      });
      assert.equal(defaultLogin.status, 200);
      assert.equal(defaultLogin.data.vaiTro, VaiTro.CHU_TRO);
    }

    const tc9Login = await apiJson(baseUrl, 'POST', '/api/auth/login', {
      soDienThoai: '0922220009',
      matKhau: 'MatKhau123',
      vaiTroGanNhat: VaiTro.KHACH_THUE,
    });
    assert.equal(tc9Login.status, 200);
    assert.equal(tc9Login.data.vaiTro, VaiTro.KHACH_THUE);

    const invalidPreference = await apiJson(baseUrl, 'POST', '/api/auth/login', {
      soDienThoai: '0922220009',
      matKhau: 'MatKhau123',
      vaiTroGanNhat: 'ADMIN',
    });
    assert.equal(invalidPreference.status, 400);

    const noAuth = await apiJson(baseUrl, 'POST', '/api/auth/switch-role', { vaiTro: VaiTro.CHU_TRO });
    assert.equal(noAuth.status, 401);
    const invalidRole = await apiJson(baseUrl, 'POST', '/api/auth/switch-role',
      { vaiTro: 'ADMIN', refreshToken: tc9Login.data.refreshToken }, String(tc9Login.data.accessToken));
    assert.equal(invalidRole.status, 400);
    const missingRefresh = await apiJson(baseUrl, 'POST', '/api/auth/switch-role',
      { vaiTro: VaiTro.CHU_TRO }, String(tc9Login.data.accessToken));
    assert.equal(missingRefresh.status, 400);
    const wrongAccount = await apiJson(baseUrl, 'POST', '/api/auth/switch-role',
      { vaiTro: VaiTro.CHU_TRO, refreshToken: landlordLogin.data.refreshToken }, String(tc9Login.data.accessToken));
    assert.equal(wrongAccount.status, 401);
    const denyLandlord = await apiJson(baseUrl, 'POST', '/api/auth/switch-role',
      { vaiTro: VaiTro.CHU_TRO, refreshToken: leftLogin.data.refreshToken }, String(leftLogin.data.accessToken));
    assert.equal(denyLandlord.status, 403);
    assert.equal((denyLandlord.data.error as { code: string }).code, 'CHUA_CO_VAI_TRO_CHU_TRO');
    const denyTenant = await apiJson(baseUrl, 'POST', '/api/auth/switch-role',
      { vaiTro: VaiTro.KHACH_THUE, refreshToken: landlordLogin.data.refreshToken }, String(landlordLogin.data.accessToken));
    assert.equal(denyTenant.status, 403);
    assert.equal((denyTenant.data.error as { code: string }).code, 'CHUA_CO_VAI_TRO_KHACH_THUE');

    const switched = await apiJson(baseUrl, 'POST', '/api/auth/switch-role',
      { vaiTro: VaiTro.CHU_TRO, refreshToken: tc9Login.data.refreshToken }, String(tc9Login.data.accessToken));
    assert.equal(switched.status, 200);
    assert.equal(switched.data.vaiTro, VaiTro.CHU_TRO);
    const switchedBack = await apiJson(baseUrl, 'POST', '/api/auth/switch-role',
      { vaiTro: VaiTro.KHACH_THUE, refreshToken: switched.data.refreshToken }, String(switched.data.accessToken));
    assert.equal(switchedBack.status, 200);
    assert.equal(switchedBack.data.vaiTro, VaiTro.KHACH_THUE);
    const replaySwitch = await apiJson(baseUrl, 'POST', '/api/auth/switch-role',
      { vaiTro: VaiTro.CHU_TRO, refreshToken: tc9Login.data.refreshToken }, String(tc9Login.data.accessToken));
    assert.equal(replaySwitch.status, 401);
    const refreshed = await apiJson(baseUrl, 'POST', '/api/auth/refresh', {
      refreshToken: switchedBack.data.refreshToken,
    });
    assert.equal(refreshed.status, 200);
    assert.equal(refreshed.data.vaiTro, VaiTro.KHACH_THUE);

    const expressMod = await import('express');
    const roleTestApp = expressMod.default();
    roleTestApp.get('/chu-tro', requireAuth, requireRole(VaiTro.CHU_TRO), (_req, res) => {
      res.json({ ok: true });
    });
    const { errorHandler } = await import('../src/lib/errors.js');
    roleTestApp.use(errorHandler);
    const roleSrv: http.Server = await new Promise((resolve) => {
      const s = roleTestApp.listen(0, '127.0.0.1', () => resolve(s));
    });
    try {
      const rolePort = (roleSrv.address() as AddressInfo).port;
      const callLandlordApi = await apiJson(
        `http://127.0.0.1:${rolePort}`,
        'GET',
        '/chu-tro',
        undefined,
        String(tc9Login.data.accessToken),
      );
      assert.equal(callLandlordApi.status, 403);
    } finally {
      await new Promise<void>((resolve, reject) => roleSrv.close((e) => (e ? reject(e) : resolve())));
    }
  });

  it('OTP đăng nhập giữ tùy chọn gần nhất; không có tùy chọn thì mặc định Chủ trọ', async () => {
    const landlord = await prisma.taiKhoan.create({
      data: {
        soDienThoai: '0922220001', hoTen: 'Chủ trọ',
        matKhau: await hashPassword('MatKhau123'), laChuTro: true, daXacMinhSoDienThoai: true,
      },
    });
    for (const [phone, preference, expectedRole] of [
      ['0922220002', undefined, VaiTro.CHU_TRO],
      ['0922220003', VaiTro.KHACH_THUE, VaiTro.KHACH_THUE],
    ] as const) {
      const account = await prisma.taiKhoan.create({
        data: {
          soDienThoai: phone, hoTen: 'Hai vai trò chưa xác minh',
          matKhau: await hashPassword('MatKhau123'), laChuTro: true, daXacMinhSoDienThoai: false,
        },
      });
      await createTestContractForTenant(landlord.maTaiKhoan, account.maTaiKhoan);
      const login = await apiJson(baseUrl, 'POST', '/api/auth/login', {
        soDienThoai: phone, matKhau: 'MatKhau123',
        ...(preference ? { vaiTroGanNhat: preference } : {}),
      });
      assert.equal(login.status, 200);
      assert.equal(login.data.canXacMinhOtp, true);
      assert.equal('accessToken' in login.data, false);
      const verified = await apiJson(baseUrl, 'POST', '/api/auth/otp/verify', {
        otpToken: login.data.otpToken, maOtp: lastOtp,
      });
      assert.equal(verified.status, 200);
      assert.equal(verified.data.vaiTro, expectedRole);
    }
  });

  it('TC 10 + Refresh token rotation + Đăng xuất: quên mật khẩu, làm mới phiên và thu hồi token', async () => {
    await prisma.taiKhoan.create({
      data: {
        soDienThoai: '0922220010',
        hoTen: 'Quên Mật Khẩu',
        matKhau: await hashPassword('MatKhauCu1'),
        laChuTro: true,
        daXacMinhSoDienThoai: true,
        maThietBiNhanThongBao: 'ExponentPushToken[abc]',
      },
    });

    const loginOld = await apiJson(baseUrl, 'POST', '/api/auth/login', {
      soDienThoai: '0922220010',
      matKhau: 'MatKhauCu1',
    });
    assert.equal(loginOld.status, 200);
    const oldRefresh = String(loginOld.data.refreshToken);

    const refreshRes = await apiJson(baseUrl, 'POST', '/api/auth/refresh', {
      refreshToken: oldRefresh,
    });
    assert.equal(refreshRes.status, 200);
    const rotatedRefresh = String(refreshRes.data.refreshToken);
    assert.notEqual(rotatedRefresh, oldRefresh);

    // Refresh token cũ sau khi xoay vòng không dùng lại được
    const replayRefresh = await apiJson(baseUrl, 'POST', '/api/auth/refresh', {
      refreshToken: oldRefresh,
    });
    assert.equal(replayRefresh.status, 401);

    // Quên mật khẩu: SĐT chưa đăng ký -> 404
    const notFoundForgot = await apiJson(baseUrl, 'POST', '/api/auth/forgot-password/request-otp', {
      soDienThoai: '0999999999',
    });
    assert.equal(notFoundForgot.status, 404);

    // Quên mật khẩu TC 10
    const forgotReq = await apiJson(baseUrl, 'POST', '/api/auth/forgot-password/request-otp', {
      soDienThoai: '0922220010',
    });
    assert.equal(forgotReq.status, 200);
    assert.match(lastOtp, /^\d{6}$/);

    const verifyForgot = await apiJson(baseUrl, 'POST', '/api/auth/otp/verify', {
      otpToken: forgotReq.data.otpToken,
      maOtp: lastOtp,
    });
    assert.equal(verifyForgot.status, 200);
    const resetToken = String(verifyForgot.data.resetToken);

    const resetRes = await apiJson(baseUrl, 'POST', '/api/auth/forgot-password/reset', {
      resetToken,
      matKhauMoi: 'MatKhauMoi2',
      xacNhanMatKhauMoi: 'MatKhauMoi2',
    });
    assert.equal(resetRes.status, 200);

    // resetToken không dùng lại được
    const reuseReset = await apiJson(baseUrl, 'POST', '/api/auth/forgot-password/reset', {
      resetToken,
      matKhauMoi: 'MatKhauMoi3',
      xacNhanMatKhauMoi: 'MatKhauMoi3',
    });
    assert.equal(reuseReset.status, 401);

    // Refresh token trước khi đặt lại mật khẩu bị vô hiệu hóa do pwv thay đổi
    const refreshAfterReset = await apiJson(baseUrl, 'POST', '/api/auth/refresh', {
      refreshToken: rotatedRefresh,
    });
    assert.equal(refreshAfterReset.status, 401);
    const switchAfterReset = await apiJson(baseUrl, 'POST', '/api/auth/switch-role',
      { vaiTro: VaiTro.CHU_TRO, refreshToken: rotatedRefresh }, String(loginOld.data.accessToken));
    assert.equal(switchAfterReset.status, 401);

    // Mật khẩu cũ bị từ chối, mật khẩu mới đăng nhập thành công
    const loginOldPass = await apiJson(baseUrl, 'POST', '/api/auth/login', {
      soDienThoai: '0922220010',
      matKhau: 'MatKhauCu1',
    });
    assert.equal(loginOldPass.status, 401);

    const loginNewPass = await apiJson(baseUrl, 'POST', '/api/auth/login', {
      soDienThoai: '0922220010',
      matKhau: 'MatKhauMoi2',
    });
    assert.equal(loginNewPass.status, 200);

    // Đăng xuất: xóa maThietBiNhanThongBao và thu hồi refreshToken
    const logoutRes = await apiJson(
      baseUrl,
      'POST',
      '/api/auth/logout',
      { refreshToken: loginNewPass.data.refreshToken },
      String(loginNewPass.data.accessToken),
    );
    assert.equal(logoutRes.status, 200);

    const dbAfterLogout = await prisma.taiKhoan.findUnique({ where: { soDienThoai: '0922220010' } });
    assert.equal(dbAfterLogout?.maThietBiNhanThongBao, null);

    const refreshAfterLogout = await apiJson(baseUrl, 'POST', '/api/auth/refresh', {
      refreshToken: loginNewPass.data.refreshToken,
    });
    assert.equal(refreshAfterLogout.status, 401);
    const switchAfterLogout = await apiJson(baseUrl, 'POST', '/api/auth/switch-role',
      { vaiTro: VaiTro.CHU_TRO, refreshToken: loginNewPass.data.refreshToken }, String(loginNewPass.data.accessToken));
    assert.equal(switchAfterLogout.status, 401);
  });

  it('Hồ sơ, cập nhật họ tên, đổi mật khẩu, Re-Auth (SCR-10) và device token (2.3.1.5 - 2.3.1.6)', async () => {
    await prisma.taiKhoan.create({
      data: {
        soDienThoai: '0922220001',
        hoTen: 'Tên Ban Đầu',
        matKhau: await hashPassword('PassBanDau1'),
        laChuTro: true,
        daXacMinhSoDienThoai: true,
      },
    });

    // Thiết bị 1 đăng nhập
    const dev1 = await apiJson(baseUrl, 'POST', '/api/auth/login', {
      soDienThoai: '0922220001',
      matKhau: 'PassBanDau1',
    });
    assert.equal(dev1.status, 200);
    const dev1Refresh = String(dev1.data.refreshToken);

    // Thiết bị 2 đăng nhập
    const dev2 = await apiJson(baseUrl, 'POST', '/api/auth/login', {
      soDienThoai: '0922220001',
      matKhau: 'PassBanDau1',
    });
    assert.equal(dev2.status, 200);
    const dev2Access = String(dev2.data.accessToken);

    // GET /api/account/me
    const meRes = await apiJson(baseUrl, 'GET', '/api/account/me', undefined, dev2Access);
    assert.equal(meRes.status, 200);
    assert.equal(meRes.data.hoTen, 'Tên Ban Đầu');
    assert.equal('matKhau' in meRes.data, false);

    // Chặn sửa soDienThoai và họ tên rỗng
    const tryChangePhone = await apiJson(
      baseUrl,
      'PATCH',
      '/api/account/me',
      { hoTen: 'Tên Mới', soDienThoai: '0988888888' },
      dev2Access,
    );
    assert.equal(tryChangePhone.status, 400);
    assert.equal((tryChangePhone.data.error as { code: string }).code, 'KHONG_DUOC_SUA_SO_DIEN_THOAI');

    const emptyName = await apiJson(baseUrl, 'PATCH', '/api/account/me', { hoTen: '   ' }, dev2Access);
    assert.equal(emptyName.status, 400);

    // Cập nhật họ tên hợp lệ
    const updateName = await apiJson(
      baseUrl,
      'PATCH',
      '/api/account/me',
      { hoTen: 'Nguyễn Đã Sửa' },
      dev2Access,
    );
    assert.equal(updateName.status, 200);
    assert.equal(updateName.data.hoTen, 'Nguyễn Đã Sửa');
    assert.equal(updateName.data.soDienThoai, '0922220001');

    // Device token
    const saveDevice = await apiJson(
      baseUrl,
      'PATCH',
      '/api/account/device-token',
      { maThietBiNhanThongBao: 'ExponentPushToken[xyz]' },
      dev2Access,
    );
    assert.equal(saveDevice.status, 200);

    // Re-Auth (SCR-10)
    const reAuthWrong = await apiJson(
      baseUrl,
      'POST',
      '/api/account/re-auth',
      { matKhauHienTai: 'SaiPass' },
      dev2Access,
    );
    assert.equal(reAuthWrong.status, 401);

    const reAuthOk = await apiJson(
      baseUrl,
      'POST',
      '/api/account/re-auth',
      { matKhauHienTai: 'PassBanDau1' },
      dev2Access,
    );
    assert.equal(reAuthOk.status, 200);
    const reAuthClaims = verifyReAuthToken(String(reAuthOk.data.reAuthToken));
    assert.equal(reAuthClaims.vaiTro, VaiTro.CHU_TRO);

    // Đổi mật khẩu: sai mật khẩu hiện tại -> 400
    const changeWrong = await apiJson(
      baseUrl,
      'POST',
      '/api/account/change-password',
      {
        matKhauHienTai: 'SaiPass',
        matKhauMoi: 'PassMoi123',
        xacNhanMatKhauMoi: 'PassMoi123',
      },
      dev2Access,
    );
    assert.equal(changeWrong.status, 400);

    // Đổi mật khẩu thành công
    const changeOk = await apiJson(
      baseUrl,
      'POST',
      '/api/account/change-password',
      {
        matKhauHienTai: 'PassBanDau1',
        matKhauMoi: 'PassMoi123',
        xacNhanMatKhauMoi: 'PassMoi123',
      },
      dev2Access,
    );
    assert.equal(changeOk.status, 200);
    assert.ok(changeOk.data.accessToken);
    assert.ok(changeOk.data.refreshToken);

    // Thiết bị 2 dùng refreshToken mới vẫn làm mới được
    const dev2RefreshOk = await apiJson(baseUrl, 'POST', '/api/auth/refresh', {
      refreshToken: changeOk.data.refreshToken,
    });
    assert.equal(dev2RefreshOk.status, 200);

    // Thiết bị 1 dùng refreshToken cũ bị vô hiệu hóa
    const dev1SwitchFail = await apiJson(baseUrl, 'POST', '/api/auth/switch-role',
      { vaiTro: VaiTro.CHU_TRO, refreshToken: dev1Refresh }, String(dev1.data.accessToken));
    assert.equal(dev1SwitchFail.status, 401);
    const dev1RefreshFail = await apiJson(baseUrl, 'POST', '/api/auth/refresh', {
      refreshToken: dev1Refresh,
    });
    assert.equal(dev1RefreshFail.status, 401);

    // TC 6 mục 4.1.13: mật khẩu trong DB luôn băm, không lưu dạng rõ
    const dbRow = await prisma.taiKhoan.findUnique({ where: { soDienThoai: '0922220001' } });
    assert.ok(dbRow);
    assert.notEqual(dbRow.matKhau, 'PassMoi123');
    assert.ok(dbRow.matKhau.startsWith('$2'));
    assert.equal(dbRow.maThietBiNhanThongBao, 'ExponentPushToken[xyz]');
  });
});
