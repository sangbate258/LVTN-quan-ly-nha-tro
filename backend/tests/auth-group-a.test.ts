import './helpers/test-env.js';
import assert from 'node:assert/strict';
import { after, before, beforeEach, describe, it } from 'node:test';
import type { AddressInfo } from 'node:net';
import type http from 'node:http';
import {
  LoaiDoiTuongNhatKy,
  LoaiThongBao,
  TrangThaiDoiChieu,
  TrangThaiPhong,
  TrangThaiSuCo,
  VaiTro,
} from '@lvtn/shared';
import { createApp } from '../src/app.js';
import { env } from '../src/lib/env.js';
import { hashPassword, verifyPassword } from '../src/lib/password.js';
import { prisma } from '../src/lib/prisma.js';
import { resetSmsSender, setSmsSenderForTest } from '../src/lib/sms.js';
import { clearPendingRegistrationsForTest } from '../src/modules/tai-khoan/pending-register.store.js';
import { cascadeDeleteNhaTrosInTx } from '../src/modules/nha-tro/nha-tro.service.js';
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
      khuDay: 'Dãy 1',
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
    await prisma.$transaction(async (tx) => {
      const houses = await tx.nhaTro.findMany({
        where: { maTaiKhoan: { in: accountIds } },
        select: { maNhaTro: true },
      });
      await cascadeDeleteNhaTrosInTx(
        tx,
        houses.map((h) => h.maNhaTro),
      );
      await tx.hinhAnhSuCo.deleteMany({
        where: { suCo: { maTaiKhoan: { in: accountIds } } },
      });
      await tx.chiTietPhieu.deleteMany({
        where: { suCo: { maTaiKhoan: { in: accountIds } } },
      });
      await tx.suCo.deleteMany({
        where: { maTaiKhoan: { in: accountIds } },
      });
      await tx.thongBaoNguoiNhan.deleteMany({
        where: { maTaiKhoan: { in: accountIds } },
      });
      await tx.giaoDichNganHang.deleteMany({
        where: { maTaiKhoan: { in: accountIds } },
      });
      await tx.nhatKyThayDoi.deleteMany({
        where: { maTaiKhoan: { in: accountIds } },
      });
      await tx.thanhVienHopDong.deleteMany({
        where: { maTaiKhoan: { in: accountIds } },
      });
      await tx.taiKhoan.deleteMany({
        where: { maTaiKhoan: { in: accountIds } },
      });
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

  it('nhập sai OTP không giới hạn số lần vẫn cho thử lại và gửi lại mã mới sau cooldown thành công', async () => {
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

    for (let i = 1; i <= 6; i += 1) {
      const failRes = await apiJson(baseUrl, 'POST', '/api/auth/otp/verify', {
        otpToken,
        maOtp: wrongOtp,
      });
      assert.equal(failRes.status, 400);
      const errObj = failRes.data.error as { code: string; details?: unknown };
      assert.equal(errObj.code, 'OTP_KHONG_DUNG');
      assert.equal(errObj.details, undefined);
    }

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

    const unregisteredLogin = await apiJson(baseUrl, 'POST', '/api/auth/login', {
      soDienThoai: '0999888777',
      matKhau: 'MatKhauBatKy',
    });
    assert.equal(unregisteredLogin.status, 401);
    assert.equal(
      (unregisteredLogin.data.error as { code: string; message: string }).code,
      'TAI_KHOAN_CHUA_DANG_KY',
    );
    assert.equal(
      (unregisteredLogin.data.error as { code: string; message: string }).message,
      'Số điện thoại này chưa được đăng ký tài khoản.',
    );

    const wrongPass = await apiJson(baseUrl, 'POST', '/api/auth/login', {
      soDienThoai: '0922220006',
      matKhau: 'SaiMatKhau',
    });
    assert.equal(wrongPass.status, 401);
    assert.equal(
      (wrongPass.data.error as { code: string; message: string }).code,
      'THONG_TIN_DANG_NHAP_KHONG_DUNG',
    );
    assert.equal(
      (wrongPass.data.error as { code: string; message: string }).message,
      'Mật khẩu không đúng.',
    );

    const firstLogin = await apiJson(baseUrl, 'POST', '/api/auth/login', {
      soDienThoai: '0922220006',
      matKhau: 'MatKhauBanDau',
    });
    assert.equal(firstLogin.status, 200);
    assert.equal(firstLogin.data.canXacMinhOtp, true);
    assert.match(lastOtp, /^\d{6}$/);

    // Nhập sai 6 lần mã OTP hiện tại vẫn không bị khóa, lần 7 nhập đúng vẫn thành công
    const wrongLoginOtp = lastOtp === '000000' ? '999999' : '000000';
    for (let i = 1; i <= 6; i += 1) {
      const badOtp = await apiJson(baseUrl, 'POST', '/api/auth/otp/verify', {
        otpToken: firstLogin.data.otpToken,
        maOtp: wrongLoginOtp,
      });
      assert.equal(badOtp.status, 400);
      assert.equal((badOtp.data.error as { code: string }).code, 'OTP_KHONG_DUNG');
    }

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
    assert.equal(replaySwitch.status, 200);
    assert.equal(replaySwitch.data.vaiTro, VaiTro.CHU_TRO);
    const refreshed = await apiJson(baseUrl, 'POST', '/api/auth/refresh', {
      refreshToken: switchedBack.data.refreshToken,
    });
    assert.equal(refreshed.status, 200);
    assert.equal(refreshed.data.vaiTro, VaiTro.KHACH_THUE);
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

  it('TC 10 + Đăng xuất: đặt lại mật khẩu, làm mới phiên và xóa mã thiết bị', async () => {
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

    const replayRefresh = await apiJson(baseUrl, 'POST', '/api/auth/refresh', {
      refreshToken: oldRefresh,
    });
    assert.equal(replayRefresh.status, 200);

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

    // Đăng xuất xóa mã thiết bị và vẫn chấp nhận body từ app cũ.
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
    assert.equal(refreshAfterLogout.status, 200);
    const switchAfterLogout = await apiJson(baseUrl, 'POST', '/api/auth/switch-role',
      { vaiTro: VaiTro.CHU_TRO, refreshToken: loginNewPass.data.refreshToken }, String(loginNewPass.data.accessToken));
    assert.equal(switchAfterLogout.status, 200);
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

  it('Hai vai trò mất hợp đồng hiệu lực cuối: /api/auth/refresh tự fallback về CHU_TRO khi bỏ trống vaiTro, từ chối 403 khi giữ KHACH_THUE', async () => {
    const landlordOnly = await prisma.taiKhoan.create({
      data: {
        soDienThoai: '0922220001',
        hoTen: 'Chủ Trọ Tạo HĐ',
        matKhau: await hashPassword('MatKhau123'),
        laChuTro: true,
        daXacMinhSoDienThoai: true,
      },
    });
    const dual = await prisma.taiKhoan.create({
      data: {
        soDienThoai: '0922220002',
        hoTen: 'Hai Vai Trò Mất HĐ',
        matKhau: await hashPassword('MatKhau123'),
        laChuTro: true,
        daXacMinhSoDienThoai: true,
      },
    });
    await createTestContractForTenant(landlordOnly.maTaiKhoan, dual.maTaiKhoan, {
      roomName: 'P201',
    });

    const loginRes = await apiJson(baseUrl, 'POST', '/api/auth/login', {
      soDienThoai: '0922220002',
      matKhau: 'MatKhau123',
      vaiTroGanNhat: VaiTro.KHACH_THUE,
    });
    assert.equal(loginRes.status, 200);
    assert.equal(loginRes.data.vaiTro, VaiTro.KHACH_THUE);
    const refreshToken = String(loginRes.data.refreshToken);

    // Cho thành viên rời hợp đồng duy nhất
    await prisma.thanhVienHopDong.updateMany({
      where: { maTaiKhoan: dual.maTaiKhoan, ngayRoi: null },
      data: { ngayRoi: new Date('2026-12-01') },
    });

    // Yêu cầu tường minh vai trò KHACH_THUE -> 403
    const explicitDenied = await apiJson(
      baseUrl,
      'POST',
      '/api/auth/switch-role',
      {
        refreshToken,
        vaiTro: VaiTro.KHACH_THUE,
      },
      String(loginRes.data.accessToken),
    );
    assert.equal(explicitDenied.status, 403);

    // Làm mới phiên ngầm định (không truyền vaiTro) -> rơi về CHU_TRO thay vì 403
    const fallbackRefresh = await apiJson(baseUrl, 'POST', '/api/auth/refresh', {
      refreshToken,
    });
    assert.equal(fallbackRefresh.status, 200);
    assert.equal(fallbackRefresh.data.vaiTro, VaiTro.CHU_TRO);
    assert.equal((fallbackRefresh.data.taiKhoan as { laKhachThue: boolean }).laKhachThue, false);
  });

  it('Xóa tài khoản / vai trò Chủ trọ: chặn Khách thuê, chặn khi còn phòng hoạt động, giữ Khách thuê khi 2 vai trò, xóa hẳn khi thuần Chủ trọ', async () => {
    const pw = await hashPassword('MatKhau123');

    // 1. Tài khoản chỉ có vai trò Khách thuê -> bị từ chối 403
    const extLandlord = await prisma.taiKhoan.create({
      data: {
        soDienThoai: '0922220005',
        hoTen: 'Chủ Trọ Ngoài',
        matKhau: pw,
        laChuTro: true,
        daXacMinhSoDienThoai: true,
      },
    });
    const tenantOnly = await prisma.taiKhoan.create({
      data: {
        soDienThoai: '0922220004',
        hoTen: 'Khách Thuần',
        matKhau: pw,
        laChuTro: false,
        daXacMinhSoDienThoai: true,
      },
    });
    await createTestContractForTenant(extLandlord.maTaiKhoan, tenantOnly.maTaiKhoan, {
      roomName: 'T101',
    });

    const tenantLogin = await apiJson(baseUrl, 'POST', '/api/auth/login', {
      soDienThoai: '0922220004',
      matKhau: 'MatKhau123',
    });
    assert.equal(tenantLogin.status, 200);
    const tenantAccess = String(tenantLogin.data.accessToken);
    const tenantReAuth = await apiJson(
      baseUrl,
      'POST',
      '/api/account/re-auth',
      { matKhauHienTai: 'MatKhau123' },
      tenantAccess,
    );
    assert.equal(tenantReAuth.status, 200);

    const tenantPreview = await apiJson(
      baseUrl,
      'GET',
      '/api/account/delete-preview',
      undefined,
      tenantAccess,
    );
    assert.equal(tenantPreview.status, 403);
    const tenantDelete = await apiJson(
      baseUrl,
      'POST',
      '/api/account/delete',
      { reAuthToken: tenantReAuth.data.reAuthToken },
      tenantAccess,
    );
    assert.equal(tenantDelete.status, 403);

    // 2. Chủ trọ đang có phòng DANG_THUE & DA_GIU_CHO -> preview báo chặn, delete trả 409; sai/thiếu reAuth -> 400/401
    const extHouse = await prisma.nhaTro.findFirstOrThrow({
      where: { maTaiKhoan: extLandlord.maTaiKhoan },
    });
    await prisma.phong.create({
      data: {
        maNhaTro: extHouse.maNhaTro,
        tenPhong: 'T102',
        khuDay: 'Dãy 1',
        soNguoiToiDa: 2,
        giaThueNiemYet: 2_500_000,
        trangThai: TrangThaiPhong.DA_GIU_CHO,
        ghiChuGiuCho: 'Giữ test',
      },
    });
    const extLogin = await apiJson(baseUrl, 'POST', '/api/auth/login', {
      soDienThoai: '0922220005',
      matKhau: 'MatKhau123',
    });
    assert.equal(extLogin.status, 200);
    const extAccess = String(extLogin.data.accessToken);

    const blockedPreview = await apiJson(
      baseUrl,
      'GET',
      '/api/account/delete-preview',
      undefined,
      extAccess,
    );
    assert.equal(blockedPreview.status, 200);
    assert.equal(blockedPreview.data.coTheXoa, false);
    assert.match(String(blockedPreview.data.lyDoChan), /1 phòng đang thuê.*1 phòng đang giữ chỗ/);

    const missingReAuth = await apiJson(baseUrl, 'POST', '/api/account/delete', {}, extAccess);
    assert.equal(missingReAuth.status, 400);

    const badReAuth = await apiJson(
      baseUrl,
      'POST',
      '/api/account/delete',
      { reAuthToken: 'invalid-token' },
      extAccess,
    );
    assert.equal(badReAuth.status, 401);

    const extReAuth = await apiJson(
      baseUrl,
      'POST',
      '/api/account/re-auth',
      { matKhauHienTai: 'MatKhau123' },
      extAccess,
    );
    assert.equal(extReAuth.status, 200);
    const blockedDelete = await apiJson(
      baseUrl,
      'POST',
      '/api/account/delete',
      { reAuthToken: extReAuth.data.reAuthToken },
      extAccess,
    );
    assert.equal(blockedDelete.status, 409);
    assert.equal((blockedDelete.data.error as { code: string }).code, 'TAI_KHOAN_CON_PHONG_HOAT_DONG');

    // 3. Tài khoản 2 vai trò: xóa vai trò & dữ liệu Chủ trọ, giữ nguyên tài khoản & dữ liệu Khách thuê
    const dualUser = await prisma.taiKhoan.create({
      data: {
        soDienThoai: '0922220006',
        hoTen: 'Chủ Và Khách',
        matKhau: pw,
        laChuTro: true,
        daXacMinhSoDienThoai: true,
        maNganHang: '970422',
        soTaiKhoan: '0123456789',
        tenChuTaiKhoan: 'CHU VA KHACH',
        khoaXacThucWebhook: 'secret-hook-dual',
      },
    });
    const dualOwnHouse = await prisma.nhaTro.create({
      data: {
        maTaiKhoan: dualUser.maTaiKhoan,
        tenNhaTro: 'Nhà Của Dual',
        diaChi: '45 Lê Lợi',
        ngayLapPhieu: 1,
        soNgayHanThanhToan: 5,
      },
    });
    const dualOwnRoom = await prisma.phong.create({
      data: {
        maNhaTro: dualOwnHouse.maNhaTro,
        tenPhong: 'D101',
        khuDay: 'Dãy 1',
        soNguoiToiDa: 2,
        giaThueNiemYet: 2_000_000,
        trangThai: TrangThaiPhong.TRONG,
      },
    });
    const dualOldContract = await prisma.hopDong.create({
      data: {
        maPhong: dualOwnRoom.maPhong,
        ngayBatDau: new Date('2026-08-01'),
        ngayKetThuc: new Date('2026-10-01'),
        ngayChamDut: new Date('2026-10-01'),
        giaThue: 2_000_000,
        tienCoc: 2_000_000,
        trangThai: 'DA_THANH_LY',
      },
    });
    await prisma.giaoDichNganHang.create({
      data: {
        maTaiKhoan: dualUser.maTaiKhoan,
        maGiaoDichNganHang: 'TX-DUAL-1',
        soTien: 2_000_000,
        thoiDiemGiaoDich: new Date(),
        noiDungChuyenKhoan: 'PBP000001',
        trangThaiDoiChieu: TrangThaiDoiChieu.KHONG_GHI_NHAN,
        lyDo: 'Test dual delete',
      },
    });
    await prisma.nhatKyThayDoi.create({
      data: {
        maTaiKhoan: dualUser.maTaiKhoan,
        loaiDoiTuong: LoaiDoiTuongNhatKy.HOP_DONG,
        maDoiTuong: dualOldContract.maHopDong,
        duLieuTruoc: { ghiChu: 'cu' },
        duLieuSau: { ghiChu: 'moi' },
      },
    });

    // Đồng thời dualUser đang thuê phòng ở extHouse và có sự cố + thông báo tại extHouse
    const extRentedRoom = await prisma.phong.create({
      data: {
        maNhaTro: extHouse.maNhaTro,
        tenPhong: 'T103',
        khuDay: 'Dãy 2',
        soNguoiToiDa: 2,
        giaThueNiemYet: 3_000_000,
        trangThai: TrangThaiPhong.DANG_THUE,
      },
    });
    const extDualHd = await prisma.hopDong.create({
      data: {
        maPhong: extRentedRoom.maPhong,
        ngayBatDau: new Date('2026-10-01'),
        ngayKetThuc: new Date('2027-10-01'),
        giaThue: 3_000_000,
        tienCoc: 3_000_000,
        trangThai: 'DANG_HIEU_LUC',
        thanhVien: {
          create: {
            maTaiKhoan: dualUser.maTaiKhoan,
            hoTen: dualUser.hoTen,
            laNguoiDungTen: true,
          },
        },
      },
    });
    const extSuCo = await prisma.suCo.create({
      data: {
        maPhong: extRentedRoom.maPhong,
        maHopDong: extDualHd.maHopDong,
        maTaiKhoan: dualUser.maTaiKhoan,
        moTa: 'Hỏng khóa cửa',
        trangThai: TrangThaiSuCo.MOI,
      },
    });
    const extTb = await prisma.thongBao.create({
      data: {
        maNhaTro: extHouse.maNhaTro,
        loaiThongBao: LoaiThongBao.CHUNG,
        tieuDe: 'Thông báo từ Chủ Trọ Ngoài',
        noiDung: 'Nhắc giữ vệ sinh chung',
      },
    });
    await prisma.thongBaoNguoiNhan.create({
      data: {
        maThongBao: extTb.maThongBao,
        maTaiKhoan: dualUser.maTaiKhoan,
      },
    });

    const dualLogin = await apiJson(baseUrl, 'POST', '/api/auth/login', {
      soDienThoai: '0922220006',
      matKhau: 'MatKhau123',
    });
    assert.equal(dualLogin.status, 200);
    const dualAccess = String(dualLogin.data.accessToken);

    const dualPreview = await apiJson(
      baseUrl,
      'GET',
      '/api/account/delete-preview',
      undefined,
      dualAccess,
    );
    assert.equal(dualPreview.status, 200);
    assert.equal(dualPreview.data.cheDoXoa, 'XOA_VAI_TRO_CHU_TRO');
    assert.equal(dualPreview.data.giuTaiKhoanKhachThue, true);
    assert.equal(dualPreview.data.coTheXoa, true);
    assert.deepEqual(dualPreview.data.thongKe, {
      soNhaTro: 1,
      soPhong: 1,
      soPhongDangThue: 0,
      soPhongGiuCho: 0,
      soHopDongHieuLuc: 0,
      soHopDongCu: 1,
      soGiaoDichNganHang: 1,
    });

    const dualReAuth = await apiJson(
      baseUrl,
      'POST',
      '/api/account/re-auth',
      { matKhauHienTai: 'MatKhau123' },
      dualAccess,
    );
    assert.equal(dualReAuth.status, 200);

    const dualDeleteRes = await apiJson(
      baseUrl,
      'POST',
      '/api/account/delete',
      { reAuthToken: dualReAuth.data.reAuthToken },
      dualAccess,
    );
    assert.equal(dualDeleteRes.status, 200);
    assert.equal(dualDeleteRes.data.hanhDong, 'CHUYEN_KHACH_THUE');
    const dualNewSession = dualDeleteRes.data.session as {
      accessToken: string;
      vaiTro: VaiTro;
      taiKhoan: { laChuTro: boolean; laKhachThue: boolean };
    };
    assert.equal(dualNewSession.vaiTro, VaiTro.KHACH_THUE);
    assert.equal(dualNewSession.taiKhoan.laChuTro, false);
    assert.equal(dualNewSession.taiKhoan.laKhachThue, true);

    assert.equal(await prisma.nhaTro.count({ where: { maTaiKhoan: dualUser.maTaiKhoan } }), 0);
    assert.equal(
      await prisma.giaoDichNganHang.count({ where: { maTaiKhoan: dualUser.maTaiKhoan } }),
      0,
    );
    assert.equal(
      await prisma.nhatKyThayDoi.count({ where: { maTaiKhoan: dualUser.maTaiKhoan } }),
      0,
    );
    const dualAccountAfter = await prisma.taiKhoan.findUniqueOrThrow({
      where: { maTaiKhoan: dualUser.maTaiKhoan },
    });
    assert.equal(dualAccountAfter.laChuTro, false);
    assert.equal(dualAccountAfter.maNganHang, null);
    assert.equal(dualAccountAfter.khoaXacThucWebhook, null);
    assert.ok(await prisma.suCo.findUnique({ where: { maSuCo: extSuCo.maSuCo } }));

    const tenantContractsAfter = await apiJson(
      baseUrl,
      'GET',
      '/api/khach-thue/hop-dong',
      undefined,
      dualNewSession.accessToken,
    );
    assert.equal(tenantContractsAfter.status, 200);
    assert.equal((tenantContractsAfter.data.danhSach as unknown[]).length, 1);

    const landlordDeniedAfter = await apiJson(
      baseUrl,
      'GET',
      '/api/nha-tro',
      undefined,
      dualAccess,
    );
    assert.equal(landlordDeniedAfter.status, 403);

    // 4. Chủ trọ thuần (không thuê ngoài) -> xóa hẳn dòng TAIKHOAN, có thể đăng ký lại cùng SĐT
    const pureLandlord = await prisma.taiKhoan.create({
      data: {
        soDienThoai: '0922220007',
        hoTen: 'Chủ Thuần Xóa',
        matKhau: pw,
        laChuTro: true,
        daXacMinhSoDienThoai: true,
      },
    });
    const pureHouse = await prisma.nhaTro.create({
      data: {
        maTaiKhoan: pureLandlord.maTaiKhoan,
        tenNhaTro: 'Nhà Sắp Xóa',
        diaChi: '99 Nguyễn Trãi',
        ngayLapPhieu: 1,
        soNgayHanThanhToan: 5,
      },
    });
    await prisma.phong.create({
      data: {
        maNhaTro: pureHouse.maNhaTro,
        tenPhong: 'P1',
        khuDay: 'Dãy 1',
        soNguoiToiDa: 1,
        giaThueNiemYet: 1_500_000,
        trangThai: TrangThaiPhong.TRONG,
      },
    });
    await prisma.giaoDichNganHang.create({
      data: {
        maTaiKhoan: pureLandlord.maTaiKhoan,
        maGiaoDichNganHang: 'TX-PURE-1',
        soTien: 1_500_000,
        thoiDiemGiaoDich: new Date(),
        noiDungChuyenKhoan: 'KHONGMA',
        trangThaiDoiChieu: TrangThaiDoiChieu.KHONG_GHI_NHAN,
      },
    });

    const pureLogin = await apiJson(baseUrl, 'POST', '/api/auth/login', {
      soDienThoai: '0922220007',
      matKhau: 'MatKhau123',
    });
    assert.equal(pureLogin.status, 200);
    const pureAccess = String(pureLogin.data.accessToken);
    const pureRefresh = String(pureLogin.data.refreshToken);

    const purePreview = await apiJson(
      baseUrl,
      'GET',
      '/api/account/delete-preview',
      undefined,
      pureAccess,
    );
    assert.equal(purePreview.status, 200);
    assert.equal(purePreview.data.cheDoXoa, 'XOA_TAI_KHOAN');
    assert.equal(purePreview.data.giuTaiKhoanKhachThue, false);
    assert.equal(purePreview.data.coTheXoa, true);

    const pureReAuth = await apiJson(
      baseUrl,
      'POST',
      '/api/account/re-auth',
      { matKhauHienTai: 'MatKhau123' },
      pureAccess,
    );
    assert.equal(pureReAuth.status, 200);

    const pureDeleteRes = await apiJson(
      baseUrl,
      'POST',
      '/api/account/delete',
      { reAuthToken: pureReAuth.data.reAuthToken },
      pureAccess,
    );
    assert.equal(pureDeleteRes.status, 200);
    assert.equal(pureDeleteRes.data.hanhDong, 'DA_XOA_TAI_KHOAN');
    assert.equal(pureDeleteRes.data.session, null);
    assert.equal(
      await prisma.taiKhoan.findUnique({ where: { maTaiKhoan: pureLandlord.maTaiKhoan } }),
      null,
    );
    assert.equal(await prisma.nhaTro.count({ where: { maTaiKhoan: pureLandlord.maTaiKhoan } }), 0);

    const oldRefreshDenied = await apiJson(baseUrl, 'POST', '/api/auth/refresh', {
      refreshToken: pureRefresh,
    });
    assert.equal(oldRefreshDenied.status, 401);

    const reRegister = await apiJson(baseUrl, 'POST', '/api/auth/register/request-otp', {
      hoTen: 'Chủ Đăng Ký Lại',
      soDienThoai: '0922220007',
      matKhau: 'MatKhau123',
      xacNhanMatKhau: 'MatKhau123',
    });
    assert.equal(reRegister.status, 200);

    // 5. Đã rời hợp đồng ngoài (ngayRoi != null) nhưng từng báo SUCO ở nhà ngoài -> gộp vào nhánh CHUYEN_KHACH_THUE để bảo toàn SUCO.maTaiKhoan NOT NULL
    const edgeLandlord = await prisma.taiKhoan.create({
      data: {
        soDienThoai: '0922220008',
        hoTen: 'Chủ Có Sự Cố Ngoài',
        matKhau: pw,
        laChuTro: true,
        daXacMinhSoDienThoai: true,
        maThietBiNhanThongBao: 'ExponentPushToken[edge]',
      },
    });
    const leftRoom = await prisma.phong.create({
      data: {
        maNhaTro: extHouse.maNhaTro,
        tenPhong: 'T104',
        khuDay: 'Dãy 2',
        soNguoiToiDa: 1,
        giaThueNiemYet: 2_000_000,
        trangThai: TrangThaiPhong.TRONG,
      },
    });
    const leftHd = await prisma.hopDong.create({
      data: {
        maPhong: leftRoom.maPhong,
        ngayBatDau: new Date('2026-08-01'),
        ngayKetThuc: new Date('2026-10-01'),
        ngayChamDut: new Date('2026-10-01'),
        giaThue: 2_000_000,
        tienCoc: 2_000_000,
        trangThai: 'DA_THANH_LY',
        thanhVien: {
          create: {
            maTaiKhoan: edgeLandlord.maTaiKhoan,
            hoTen: edgeLandlord.hoTen,
            laNguoiDungTen: true,
            ngayRoi: new Date('2026-09-15'),
          },
        },
      },
    });
    const edgeSuCo = await prisma.suCo.create({
      data: {
        maPhong: leftRoom.maPhong,
        maHopDong: leftHd.maHopDong,
        maTaiKhoan: edgeLandlord.maTaiKhoan,
        moTa: 'Sự cố lưu lịch sử bên ngoài',
        trangThai: TrangThaiSuCo.HOAN_TAT,
      },
    });

    const edgeLogin = await apiJson(baseUrl, 'POST', '/api/auth/login', {
      soDienThoai: '0922220008',
      matKhau: 'MatKhau123',
    });
    assert.equal(edgeLogin.status, 200);
    const edgeAccess = String(edgeLogin.data.accessToken);
    const edgeReAuth = await apiJson(
      baseUrl,
      'POST',
      '/api/account/re-auth',
      { matKhauHienTai: 'MatKhau123' },
      edgeAccess,
    );
    assert.equal(edgeReAuth.status, 200);

    const edgeDeleteRes = await apiJson(
      baseUrl,
      'POST',
      '/api/account/delete',
      { reAuthToken: edgeReAuth.data.reAuthToken },
      edgeAccess,
    );
    assert.equal(edgeDeleteRes.status, 200);
    assert.equal(edgeDeleteRes.data.hanhDong, 'CHUYEN_KHACH_THUE');
    const edgeSession = edgeDeleteRes.data.session as {
      vaiTro: VaiTro;
      taiKhoan: { laChuTro: boolean; laKhachThue: boolean };
    };
    assert.equal(edgeSession.vaiTro, VaiTro.KHACH_THUE);
    assert.equal(edgeSession.taiKhoan.laChuTro, false);
    assert.equal(edgeSession.taiKhoan.laKhachThue, true);

    const edgeAfter = await prisma.taiKhoan.findUniqueOrThrow({
      where: { maTaiKhoan: edgeLandlord.maTaiKhoan },
    });
    assert.equal(edgeAfter.laChuTro, false);
    assert.ok(await prisma.suCo.findUnique({ where: { maSuCo: edgeSuCo.maSuCo } }));
  });

  it('cho phép nhập sai mật khẩu thoải mái không khóa 429 trên login, re-auth và change-password', async () => {
    const hash = await hashPassword('MatKhau123');
    await prisma.taiKhoan.create({
      data: {
        soDienThoai: '0922220009',
        hoTen: 'Test Unlimited Retry',
        matKhau: hash,
        laChuTro: true,
        daXacMinhSoDienThoai: true,
      },
    });

    for (let i = 0; i < 12; i += 1) {
      const fail = await apiJson(baseUrl, 'POST', '/api/auth/login', {
        soDienThoai: '0922220009',
        matKhau: 'SaiMatKhau999',
      });
      assert.equal(fail.status, 401);
    }

    const okLogin = await apiJson(baseUrl, 'POST', '/api/auth/login', {
      soDienThoai: '0922220009',
      matKhau: 'MatKhau123',
    });
    assert.equal(okLogin.status, 200);
    const token = String(okLogin.data.accessToken);

    for (let i = 0; i < 12; i += 1) {
      const failReauth = await apiJson(
        baseUrl,
        'POST',
        '/api/account/re-auth',
        { matKhauHienTai: 'SaiMatKhau999' },
        token,
      );
      assert.equal(failReauth.status, 401);
    }

    const okReauth = await apiJson(
      baseUrl,
      'POST',
      '/api/account/re-auth',
      { matKhauHienTai: 'MatKhau123' },
      token,
    );
    assert.equal(okReauth.status, 200);

    for (let i = 0; i < 12; i += 1) {
      const failChange = await apiJson(
        baseUrl,
        'POST',
        '/api/account/change-password',
        { matKhauHienTai: 'SaiMatKhau999', matKhauMoi: 'MatKhauMoi9', xacNhanMatKhauMoi: 'MatKhauMoi9' },
        token,
      );
      assert.equal(failChange.status, 400);
      assert.equal((failChange.data.error as Record<string, unknown>).code, 'MAT_KHAU_HIEN_TAI_SAI');
    }

    const okChange = await apiJson(
      baseUrl,
      'POST',
      '/api/account/change-password',
      { matKhauHienTai: 'MatKhau123', matKhauMoi: 'MatKhauMoi9', xacNhanMatKhauMoi: 'MatKhauMoi9' },
      token,
    );
    assert.equal(okChange.status, 200);
  });

  it('W2-3 & W2-4 (#6-F2, #6-F9, #6-F17): reAuthToken vô hiệu sau đổi/đặt lại MK, reset xóa push token, logout giữ máy khác & 413 JSON > 1MB', async () => {
    const tk = await prisma.taiKhoan.create({
      data: {
        soDienThoai: '0922220001',
        hoTen: 'Chủ Trọ W2',
        matKhau: await hashPassword('MatKhau123'),
        laChuTro: true,
        daXacMinhSoDienThoai: true,
        maThietBiNhanThongBao: 'ExponentPushToken[device-two-keep]',
      },
    });

    const loginRes = await apiJson(baseUrl, 'POST', '/api/auth/login', {
      soDienThoai: '0922220001',
      matKhau: 'MatKhau123',
    });
    assert.equal(loginRes.status, 200);
    const token = String(loginRes.data.accessToken);

    // 1. Lấy reAuthToken rồi đổi mật khẩu -> reAuthToken cũ phải bị 401 REAUTH_TOKEN_KHONG_HOP_LE
    const oldReauth = await apiJson(
      baseUrl,
      'POST',
      '/api/account/re-auth',
      { matKhauHienTai: 'MatKhau123' },
      token,
    );
    assert.equal(oldReauth.status, 200);
    const staleReAuthToken = String(oldReauth.data.reAuthToken);

    const changed = await apiJson(
      baseUrl,
      'POST',
      '/api/account/change-password',
      { matKhauHienTai: 'MatKhau123', matKhauMoi: 'MatKhauMoi2', xacNhanMatKhauMoi: 'MatKhauMoi2' },
      token,
    );
    assert.equal(changed.status, 200);
    const freshToken = String(changed.data.accessToken);

    const bankWithStale = await apiJson(
      baseUrl,
      'PUT',
      '/api/account/bank',
      {
        reAuthToken: staleReAuthToken,
        maNganHang: '970436',
        soTaiKhoan: '0123456789',
        tenChuTaiKhoan: 'NGUYEN VAN A',
      },
      freshToken,
    );
    assert.equal(bankWithStale.status, 401);
    assert.equal((bankWithStale.data.error as Record<string, unknown>).code, 'REAUTH_TOKEN_KHONG_HOP_LE');

    // 2. Đăng xuất gửi token thiết bị 1 không xóa token của thiết bị 2; gửi trùng token thiết bị 2 mới xóa
    const logoutDev1 = await apiJson(
      baseUrl,
      'POST',
      '/api/auth/logout',
      { maThietBiNhanThongBao: 'ExponentPushToken[device-one-old]' },
      freshToken,
    );
    assert.equal(logoutDev1.status, 200);
    const afterDev1 = await prisma.taiKhoan.findUnique({ where: { maTaiKhoan: tk.maTaiKhoan } });
    assert.equal(afterDev1?.maThietBiNhanThongBao, 'ExponentPushToken[device-two-keep]');

    // 3. Quên mật khẩu đặt lại: xóa maThietBiNhanThongBao và vô hiệu reAuthToken trước đó
    const newReauth = await apiJson(
      baseUrl,
      'POST',
      '/api/account/re-auth',
      { matKhauHienTai: 'MatKhauMoi2' },
      freshToken,
    );
    assert.equal(newReauth.status, 200);

    const forgotReq = await apiJson(baseUrl, 'POST', '/api/auth/forgot-password/request-otp', {
      soDienThoai: '0922220001',
    });
    assert.equal(forgotReq.status, 200);
    const forgotVerify = await apiJson(baseUrl, 'POST', '/api/auth/otp/verify', {
      otpToken: String(forgotReq.data.otpToken),
      maOtp: lastOtp,
    });
    assert.equal(forgotVerify.status, 200);

    const resetRes = await apiJson(baseUrl, 'POST', '/api/auth/forgot-password/reset', {
      resetToken: String(forgotVerify.data.resetToken),
      matKhauMoi: 'MatKhauMoi3',
      xacNhanMatKhauMoi: 'MatKhauMoi3',
    });
    assert.equal(resetRes.status, 200);

    const afterReset = await prisma.taiKhoan.findUnique({ where: { maTaiKhoan: tk.maTaiKhoan } });
    assert.equal(afterReset?.maThietBiNhanThongBao, null);

    const delWithPreResetReauth = await apiJson(
      baseUrl,
      'POST',
      '/api/account/delete',
      { reAuthToken: String(newReauth.data.reAuthToken) },
      freshToken,
    );
    assert.equal(delWithPreResetReauth.status, 401);
    assert.equal(
      (delWithPreResetReauth.data.error as Record<string, unknown>).code,
      'REAUTH_TOKEN_KHONG_HOP_LE',
    );

    // 4. Body JSON > 1 MB trả 413 PAYLOAD_QUA_LON thay vì 500
    const oversized = await apiJson(
      baseUrl,
      'PATCH',
      '/api/account/profile',
      { hoTen: 'A'.repeat(1_200_000) },
      freshToken,
    );
    assert.equal(oversized.status, 413);
    assert.equal((oversized.data.error as Record<string, unknown>).code, 'PAYLOAD_QUA_LON');
  });
});
