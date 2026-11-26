import assert from 'node:assert/strict';
import { after, before, describe, it } from 'node:test';
import type { AddressInfo } from 'node:net';
import type http from 'node:http';
import express from 'express';
import { MucDichOtp, VaiTro } from '@lvtn/shared';
import { hashPassword, verifyPassword } from '../src/lib/password.js';
import {
  clearRevokedJtisForTest,
  passwordVersion,
  revokeJti,
  signAccessToken,
  signOtpToken,
  signReAuthToken,
  signRefreshToken,
  signResetToken,
  verifyAccessToken,
  verifyOtpToken,
  verifyReAuthToken,
  verifyRefreshToken,
  verifyResetToken,
} from '../src/lib/jwt.js';
import { AppError, errorHandler } from '../src/lib/errors.js';
import { requireAuth, requireRole } from '../src/middlewares/auth.js';
import { createApp } from '../src/app.js';

describe('Nền tảng bảo mật Nhóm A', () => {
  before(() => {
    clearRevokedJtisForTest();
  });

  after(() => {
    clearRevokedJtisForTest();
  });

  it('băm mật khẩu bằng bcryptjs và đối chiếu chính xác', async () => {
    const hash = await hashPassword('MatKhau@123');
    assert.ok(hash.startsWith('$2'));
    assert.notEqual(hash, 'MatKhau@123');
    assert.equal(await verifyPassword('MatKhau@123', hash), true);
    assert.equal(await verifyPassword('SaiMatKhau', hash), false);
  });

  it('ký và kiểm tra các loại JWT tách biệt mục đích, không trộn lẫn token', async () => {
    const hash = await hashPassword('Secret123');
    const access = signAccessToken(10, VaiTro.CHU_TRO);
    const refresh = signRefreshToken(10, VaiTro.CHU_TRO, hash);
    const otp = signOtpToken({
      mucDich: MucDichOtp.DANG_KY,
      hanhDong: 'DANG_KY_CHU_TRO',
      soDienThoai: '0901234567',
      pendingId: 'pending-123',
    });
    const reset = signResetToken(10, hash);
    const reAuth = signReAuthToken(10, VaiTro.CHU_TRO);

    const accessClaims = verifyAccessToken(access);
    assert.equal(accessClaims.maTaiKhoan, 10);
    assert.equal(accessClaims.vaiTro, VaiTro.CHU_TRO);

    const refreshClaims = verifyRefreshToken(refresh);
    assert.equal(refreshClaims.pwv, passwordVersion(hash));

    assert.throws(() => verifyAccessToken(refresh), AppError);
    assert.throws(() => verifyRefreshToken(access), AppError);
    assert.throws(() => verifyResetToken(otp), AppError);
    assert.throws(() => verifyReAuthToken(access), AppError);

    // Kiểm tra otpToken chỉ chứa định danh tạm, không chứa mật khẩu gốc hay mật khẩu băm
    const otpPayloadJson = Buffer.from(otp.split('.')[1] ?? '', 'base64url').toString('utf8');
    assert.equal(otpPayloadJson.includes('Secret123'), false);
    assert.equal(otpPayloadJson.includes(hash), false);
    assert.equal(otpPayloadJson.includes('matKhau'), false);

    const otpClaims = verifyOtpToken(otp);
    assert.equal(otpClaims.pendingId, 'pending-123');
    assert.equal(verifyResetToken(reset).maTaiKhoan, 10);
    assert.equal(verifyReAuthToken(reAuth).maTaiKhoan, 10);

    revokeJti(refreshClaims.jti, refreshClaims.exp);
    assert.throws(() => verifyRefreshToken(refresh), AppError);
  });

  it('GET /health trả về { ok: true } và middleware phân quyền chặn sai vai trò', async () => {
    const app = createApp();
    const middlewareApp = express();
    middlewareApp.get('/_test/chu-tro-only', requireAuth, requireRole(VaiTro.CHU_TRO), (req, res) => {
      res.json({ maTaiKhoan: req.auth?.maTaiKhoan, vaiTro: req.auth?.vaiTro });
    });
    middlewareApp.use(errorHandler);

    const server: http.Server = await new Promise((resolve) => {
      const s = app.listen(0, '127.0.0.1', () => resolve(s));
    });
    const mwServer: http.Server = await new Promise((resolve) => {
      const s = middlewareApp.listen(0, '127.0.0.1', () => resolve(s));
    });

    try {
      const { port } = server.address() as AddressInfo;
      const baseUrl = `http://127.0.0.1:${port}`;
      const { port: mwPort } = mwServer.address() as AddressInfo;
      const mwBaseUrl = `http://127.0.0.1:${mwPort}`;

      const healthRes = await fetch(`${baseUrl}/health`);
      assert.equal(healthRes.status, 200);
      assert.deepEqual(await healthRes.json(), { ok: true });

      const unauthRes = await fetch(`${mwBaseUrl}/_test/chu-tro-only`);
      assert.equal(unauthRes.status, 401);

      const tenantToken = signAccessToken(7, VaiTro.KHACH_THUE);
      const forbiddenRes = await fetch(`${mwBaseUrl}/_test/chu-tro-only`, {
        headers: { Authorization: `Bearer ${tenantToken}` },
      });
      assert.equal(forbiddenRes.status, 403);

      const landlordToken = signAccessToken(7, VaiTro.CHU_TRO);
      const okRes = await fetch(`${mwBaseUrl}/_test/chu-tro-only`, {
        headers: { Authorization: `Bearer ${landlordToken}` },
      });
      assert.equal(okRes.status, 200);
      assert.deepEqual(await okRes.json(), { maTaiKhoan: 7, vaiTro: VaiTro.CHU_TRO });
    } finally {
      await Promise.all([
        new Promise<void>((resolve, reject) => server.close((err) => (err ? reject(err) : resolve()))),
        new Promise<void>((resolve, reject) => mwServer.close((err) => (err ? reject(err) : resolve()))),
      ]);
    }
  });
});
