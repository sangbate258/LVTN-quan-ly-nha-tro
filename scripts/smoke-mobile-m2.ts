import assert from 'node:assert/strict';
import { randomInt } from 'node:crypto';
import { VaiTro } from '@lvtn/shared';

import '../backend/tests/helpers/test-env';
import { env } from '../backend/src/lib/env';
import { hashPassword } from '../backend/src/lib/password';
import { prisma } from '../backend/src/lib/prisma';
import { ApiError, authRequest, createSessionClient, type LoginResult, type Session } from '../mobile/src/lib/api';

async function run() {
  assert.equal(env.DATABASE_NAME, 'quan_ly_nha_tro_test');
  assert.equal(env.DATABASE_PORT, 3307);
  const [db] = await prisma.$queryRaw<{ name: string }[]>`SELECT DATABASE() AS name`;
  assert.equal(db?.name, 'quan_ly_nha_tro_test');
  process.env.EXPO_PUBLIC_API_URL = 'http://127.0.0.1:3001';

  const saved: { session: Session | null } = { session: null };
  const client = createSessionClient(async (session) => { saved.session = session; });
  const testPhone = `09${randomInt(10 ** 7, 10 ** 8)}`;
  const oldPassword = 'M2ThuBanDau123';
  const newPassword = 'M2ThuDaDoi456';
  const account = await prisma.taiKhoan.create({
    data: {
      soDienThoai: testPhone, hoTen: 'Tài khoản thử M2', matKhau: await hashPassword(oldPassword),
      laChuTro: true, daXacMinhSoDienThoai: true, maThietBiNhanThongBao: 'du-lieu-thu-m2',
    },
  });
  const maTaiKhoan = account.maTaiKhoan;
  let maNhaTro: number | undefined;

  try {
    const house = await prisma.nhaTro.create({
      data: {
        maTaiKhoan, tenNhaTro: 'Nhà trọ thử M2', diaChi: 'Địa chỉ thử',
        ngayLapPhieu: 1, soNgayHanThanhToan: 5,
        phong: { create: { tenPhong: 'P01', soNguoiToiDa: 2, giaThueNiemYet: 1000000, trangThai: 'DANG_THUE' } },
      },
      include: { phong: true },
    });
    maNhaTro = house.maNhaTro;
    const contract = await prisma.hopDong.create({
      data: {
        maPhong: house.phong[0].maPhong, ngayBatDau: new Date('2026-01-01'),
        ngayKetThuc: new Date('2026-12-31'), giaThue: 1000000, tienCoc: 1000000, trangThai: 'DANG_HIEU_LUC',
      },
    });
    await prisma.thanhVienHopDong.create({
      data: { maTaiKhoan, maHopDong: contract.maHopDong, hoTen: 'Người thuê thử', laNguoiDungTen: true },
    });

    const login = await authRequest<LoginResult>('/login', { soDienThoai: testPhone, matKhau: oldPassword });
    assert.equal(login.canXacMinhOtp, false);
    assert.equal(login.vaiTro, VaiTro.CHU_TRO);
    assert.equal(login.taiKhoan.laChuTro, true);
    assert.equal(login.taiKhoan.laKhachThue, true);
    await client.setSession(login);
    console.log('Đăng nhập tài khoản hai vai trò: đạt');

    assert.equal((await client.getAccount()).soDienThoai, testPhone);
    await client.updateProfile('Tài khoản thử đã cập nhật');
    assert.equal(saved.session?.taiKhoan.hoTen, 'Tài khoản thử đã cập nhật');
    assert.equal((await client.getAccount()).hoTen, 'Tài khoản thử đã cập nhật');
    console.log('Xem và sửa họ tên: đạt');

    await client.changePassword({
      matKhauHienTai: oldPassword, matKhauMoi: newPassword, xacNhanMatKhauMoi: newPassword,
    });
    const changed = saved.session;
    assert.ok(changed);
    assert.ok(changed.refreshToken !== login.refreshToken);
    await assert.rejects(
      authRequest('/refresh', { refreshToken: login.refreshToken }),
      (error) => error instanceof ApiError && error.status === 401,
    );
    const oldAccess = await fetch('http://127.0.0.1:3001/api/account/me', {
      headers: { Authorization: `Bearer ${login.accessToken}` },
    });
    assert.equal(oldAccess.status, 200);
    assert.equal((await client.getAccount()).maTaiKhoan, maTaiKhoan);
    console.log('Đổi mật khẩu: token mới dùng được, refresh token cũ bị từ chối, access token cũ chưa hết hạn vẫn dùng được');

    await client.switchRole(VaiTro.KHACH_THUE);
    assert.equal(saved.session?.vaiTro, VaiTro.KHACH_THUE);
    assert.ok(saved.session?.refreshToken !== changed.refreshToken);
    await client.switchRole(VaiTro.CHU_TRO);
    assert.equal(saved.session?.vaiTro, VaiTro.CHU_TRO);
    console.log('Chuyển vai trò hai chiều và lưu phiên: đạt');

    const beforeReAuth = saved.session;
    await assert.rejects(client.reAuth(oldPassword), { code: 'MAT_KHAU_HIEN_TAI_SAI' });
    assert.ok(saved.session === beforeReAuth);
    const reAuth = await client.reAuth(newPassword);
    assert.ok(reAuth.reAuthToken);
    assert.ok(reAuth.hetHanSauGiay > 0 && reAuth.hetHanSauGiay <= 300);
    console.log('Re-auth sai và đúng mật khẩu: đạt');

    await client.signOut();
    assert.ok(saved.session === null);
    const result = await prisma.taiKhoan.findUniqueOrThrow({ where: { maTaiKhoan } });
    assert.equal(result.maThietBiNhanThongBao, null);
    assert.ok(beforeReAuth);
    const afterLogout = await authRequest<Session>('/refresh', { refreshToken: beforeReAuth.refreshToken });
    assert.equal(afterLogout.taiKhoan.maTaiKhoan, maTaiKhoan);
    console.log('Đăng xuất xóa phiên cục bộ và mã thiết bị trên MySQL. Refresh token còn hạn vẫn dùng được.');
  } finally {
    await prisma.thanhVienHopDong.deleteMany({ where: { maTaiKhoan } });
    if (maNhaTro !== undefined) {
      await prisma.hopDong.deleteMany({ where: { phong: { maNhaTro } } });
      await prisma.phong.deleteMany({ where: { maNhaTro } });
      await prisma.nhaTro.delete({ where: { maNhaTro } });
    }
    await prisma.taiKhoan.delete({ where: { maTaiKhoan } });
  }
}

void run().catch((error: unknown) => {
  console.error(error instanceof Error ? error.message : 'Kiểm thử M2 thất bại.');
  process.exitCode = 1;
}).finally(() => prisma.$disconnect());
