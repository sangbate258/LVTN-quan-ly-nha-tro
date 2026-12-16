import './helpers/test-env.js';
import assert from 'node:assert/strict';
import type http from 'node:http';
import type { AddressInfo } from 'node:net';
import { after, before, beforeEach, describe, it } from 'node:test';
import {
  CachTinhDichVu,
  LoaiDichVu,
  TrangThaiPhong,
  VaiTro,
} from '@lvtn/shared';
import { createApp } from '../src/app.js';
import { env } from '../src/lib/env.js';
import { signAccessToken } from '../src/lib/jwt.js';
import { hashPassword } from '../src/lib/password.js';
import { prisma } from '../src/lib/prisma.js';

const TEST_PHONES = ['0933330001', '0933330002', '0933330003', '0933330004', '0933330098'];

async function cleanupTestData(): Promise<void> {
  const accounts = await prisma.taiKhoan.findMany({
    where: { soDienThoai: { in: TEST_PHONES } },
    select: { maTaiKhoan: true },
  });
  const accountIds = accounts.map((a) => a.maTaiKhoan);
  if (accountIds.length === 0) {
    return;
  }

  const nhaTros = await prisma.nhaTro.findMany({
    where: { maTaiKhoan: { in: accountIds } },
    select: { maNhaTro: true },
  });
  const nhaTroIds = nhaTros.map((nt) => nt.maNhaTro);

  const contracts =
    nhaTroIds.length > 0
      ? await prisma.hopDong.findMany({
        where: { phong: { maNhaTro: { in: nhaTroIds } } },
        select: { maHopDong: true },
      })
      : [];
  const contractIds = contracts.map((c) => c.maHopDong);
  const phongIds =
    nhaTroIds.length > 0
      ? (
          await prisma.phong.findMany({
            where: { maNhaTro: { in: nhaTroIds } },
            select: { maPhong: true },
          })
        ).map((p) => p.maPhong)
      : [];

  await prisma.giaoDichNganHang.deleteMany({
    where: { maTaiKhoan: { in: accountIds } },
  });

  if (nhaTroIds.length > 0) {
    await prisma.thongBaoNguoiNhan.deleteMany({
      where: { thongBao: { maNhaTro: { in: nhaTroIds } } },
    });
    await prisma.thongBao.deleteMany({
      where: { maNhaTro: { in: nhaTroIds } },
    });
    await prisma.khoanThuChi.deleteMany({
      where: { maNhaTro: { in: nhaTroIds } },
    });
  }

  if (contractIds.length > 0) {
    await prisma.chiTietPhieu.deleteMany({
      where: { phieuBaoPhi: { maHopDong: { in: contractIds } } },
    });
    await prisma.thanhToan.deleteMany({
      where: { phieuBaoPhi: { maHopDong: { in: contractIds } } },
    });
    await prisma.phieuBaoPhi.deleteMany({
      where: { maHopDong: { in: contractIds } },
    });
    await prisma.hinhAnhHopDong.deleteMany({
      where: { maHopDong: { in: contractIds } },
    });
    await prisma.dichVuHopDong.deleteMany({
      where: { maHopDong: { in: contractIds } },
    });
  }

  if (phongIds.length > 0 || contractIds.length > 0) {
    await prisma.hinhAnhSuCo.deleteMany({
      where: {
        suCo: {
          OR: [
            ...(phongIds.length > 0 ? [{ maPhong: { in: phongIds } }] : []),
            ...(contractIds.length > 0 ? [{ maHopDong: { in: contractIds } }] : []),
          ],
        },
      },
    });
    await prisma.suCo.deleteMany({
      where: {
        OR: [
          ...(phongIds.length > 0 ? [{ maPhong: { in: phongIds } }] : []),
          ...(contractIds.length > 0 ? [{ maHopDong: { in: contractIds } }] : []),
        ],
      },
    });
    await prisma.chiSoDienNuoc.deleteMany({
      where: {
        OR: [
          ...(phongIds.length > 0 ? [{ maPhong: { in: phongIds } }] : []),
          ...(contractIds.length > 0 ? [{ maHopDong: { in: contractIds } }] : []),
        ],
      },
    });
  }

  await prisma.thanhVienHopDong.deleteMany({
    where: {
      OR: [
        { maTaiKhoan: { in: accountIds } },
        ...(contractIds.length > 0 ? [{ maHopDong: { in: contractIds } }] : []),
      ],
    },
  });

  if (contractIds.length > 0) {
    await prisma.hopDong.deleteMany({
      where: { maHopDong: { in: contractIds } },
    });
  }

  if (nhaTroIds.length > 0) {
    await prisma.dichVu.deleteMany({
      where: { maNhaTro: { in: nhaTroIds } },
    });
    await prisma.phong.deleteMany({
      where: { maNhaTro: { in: nhaTroIds } },
    });
  }

  await prisma.nhaTro.deleteMany({
    where: { maTaiKhoan: { in: accountIds } },
  });
  await prisma.nhatKyThayDoi.deleteMany({
    where: { maTaiKhoan: { in: accountIds } },
  });
  await prisma.taiKhoan.deleteMany({
    where: { maTaiKhoan: { in: accountIds } },
  });
}

async function createAccountWithToken(
  soDienThoai: string,
  hoTen: string,
  vaiTro: VaiTro,
) {
  const matKhau = await hashPassword('MatKhau123');
  const tk = await prisma.taiKhoan.create({
    data: {
      soDienThoai,
      hoTen,
      matKhau,
      laChuTro: vaiTro === VaiTro.CHU_TRO,
      daXacMinhSoDienThoai: true,
    },
  });
  const token = signAccessToken(tk.maTaiKhoan, vaiTro);
  return { tk, token };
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

async function obtainReAuthToken(baseUrl: string, token: string): Promise<string> {
  const res = await apiJson(
    baseUrl,
    'POST',
    '/api/account/re-auth',
    { matKhauHienTai: 'MatKhau123' },
    token,
  );
  assert.equal(res.status, 200);
  return res.data.reAuthToken as string;
}

describe('Nhóm B API tích hợp trên quan_ly_nha_tro_test', () => {
  let server: http.Server;
  let baseUrl = '';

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
    await cleanupTestData();
  });

  after(async () => {
    try {
      await cleanupTestData();
    } finally {
      if (server) {
        await new Promise<void>((resolve, reject) => {
          server.close((err) => (err ? reject(err) : resolve()));
        });
      }
      await prisma.$disconnect();
    }
  });

  it('2.3.1.7 Thiết lập tài khoản ngân hàng nhận tiền: kiểm tra reAuth, BIN VietQR, STK số và tên chủ TK', async () => {
    const { token } = await createAccountWithToken('0933330001', 'Chủ Trọ Ngân Hàng', VaiTro.CHU_TRO);
    const { token: otherToken } = await createAccountWithToken(
      '0933330002',
      'Chủ Trọ Khác',
      VaiTro.CHU_TRO,
    );

    const initialBank = await apiJson(baseUrl, 'GET', '/api/account/bank', undefined, token);
    assert.equal(initialBank.status, 200);
    assert.equal(initialBank.data.daThietLap, false);

    const missingReAuth = await apiJson(
      baseUrl,
      'PUT',
      '/api/account/bank',
      {
        maNganHang: '970436',
        soTaiKhoan: '0123456789',
        tenChuTaiKhoan: 'NGUYEN VAN A',
      },
      token,
    );
    assert.equal(missingReAuth.status, 400);

    const wrongReAuth = await apiJson(
      baseUrl,
      'PUT',
      '/api/account/bank',
      {
        reAuthToken: 'token-gia',
        maNganHang: '970436',
        soTaiKhoan: '0123456789',
        tenChuTaiKhoan: 'NGUYEN VAN A',
      },
      token,
    );
    assert.equal(wrongReAuth.status, 401);
    assert.equal((wrongReAuth.data.error as { code: string }).code, 'REAUTH_TOKEN_KHONG_HOP_LE');

    const otherReAuthToken = await obtainReAuthToken(baseUrl, otherToken);
    const mismatchedReAuth = await apiJson(
      baseUrl,
      'PUT',
      '/api/account/bank',
      {
        reAuthToken: otherReAuthToken,
        maNganHang: '970436',
        soTaiKhoan: '0123456789',
        tenChuTaiKhoan: 'NGUYEN VAN A',
      },
      token,
    );
    assert.equal(mismatchedReAuth.status, 401);

    const reAuthToken = await obtainReAuthToken(baseUrl, token);

    const invalidBin = await apiJson(
      baseUrl,
      'PUT',
      '/api/account/bank',
      {
        reAuthToken,
        maNganHang: 'VCB',
        soTaiKhoan: '0123456789',
        tenChuTaiKhoan: 'NGUYEN VAN A',
      },
      token,
    );
    assert.equal(invalidBin.status, 400);

    const invalidStk = await apiJson(
      baseUrl,
      'PUT',
      '/api/account/bank',
      {
        reAuthToken,
        maNganHang: '970436',
        soTaiKhoan: '0123-456-789',
        tenChuTaiKhoan: 'NGUYEN VAN A',
      },
      token,
    );
    assert.equal(invalidStk.status, 400);

    const lowercaseHolder = await apiJson(
      baseUrl,
      'PUT',
      '/api/account/bank',
      {
        reAuthToken,
        maNganHang: '970436',
        soTaiKhoan: '0123456789',
        tenChuTaiKhoan: 'nguyen van a',
      },
      token,
    );
    assert.equal(lowercaseHolder.status, 400);

    const accentedHolder = await apiJson(
      baseUrl,
      'PUT',
      '/api/account/bank',
      {
        reAuthToken,
        maNganHang: '970436',
        soTaiKhoan: '0123456789',
        tenChuTaiKhoan: 'NGUYỄN VĂN A',
      },
      token,
    );
    assert.equal(accentedHolder.status, 400);

    const saved = await apiJson(
      baseUrl,
      'PUT',
      '/api/account/bank',
      {
        reAuthToken,
        maNganHang: '970436',
        soTaiKhoan: '0123456789',
        tenChuTaiKhoan: '  NGUYEN   VAN   A  ',
      },
      token,
    );
    assert.equal(saved.status, 200);
    assert.equal(saved.data.daThietLap, true);
    assert.equal(saved.data.maNganHang, '970436');
    assert.equal((saved.data.nganHang as { shortName: string }).shortName, 'Vietcombank');
    assert.equal(saved.data.tenChuTaiKhoan, 'NGUYEN VAN A');

    const getAfterSave = await apiJson(baseUrl, 'GET', '/api/account/bank', undefined, token);
    assert.equal(getAfterSave.status, 200);
    assert.equal(getAfterSave.data.daThietLap, true);
    assert.equal(getAfterSave.data.soTaiKhoan, '0123456789');
  });

  it('2.3.1.8 Kết nối webhook biến động số dư (Cách B): yêu cầu ngân hàng trước, lưu ngay khi kết nối, che khóa khi GET, xóa khi ngắt', async () => {
    const { tk, token } = await createAccountWithToken(
      '0933330001',
      'Chủ Trọ Webhook',
      VaiTro.CHU_TRO,
    );
    const reAuthToken = await obtainReAuthToken(baseUrl, token);

    const connectWithoutBank = await apiJson(
      baseUrl,
      'POST',
      '/api/account/webhook/connect',
      { reAuthToken },
      token,
    );
    assert.equal(connectWithoutBank.status, 400);
    assert.equal(
      (connectWithoutBank.data.error as { code: string }).code,
      'CHUA_CO_TAI_KHOAN_NGAN_HANG',
    );

    const setupBank = await apiJson(
      baseUrl,
      'PUT',
      '/api/account/bank',
      {
        reAuthToken,
        maNganHang: '970422',
        soTaiKhoan: '0987654321',
        tenChuTaiKhoan: 'TRAN THI B',
      },
      token,
    );
    assert.equal(setupBank.status, 200);

    const connected = await apiJson(
      baseUrl,
      'POST',
      '/api/account/webhook/connect',
      { reAuthToken },
      token,
    );
    assert.equal(connected.status, 200);
    assert.equal(connected.data.daKetNoi, true);
    assert.match(String(connected.data.webhookUrl), new RegExp(`/api/webhooks/bank/${tk.maTaiKhoan}$`));
    const secret = String(connected.data.khoaXacThucWebhook);
    assert.match(secret, /^[a-f0-9]{64}$/);

    const dbAfterConnect = await prisma.taiKhoan.findUniqueOrThrow({
      where: { maTaiKhoan: tk.maTaiKhoan },
    });
    assert.equal(dbAfterConnect.khoaXacThucWebhook, secret);

    const getWebhook = await apiJson(baseUrl, 'GET', '/api/account/webhook', undefined, token);
    assert.equal(getWebhook.status, 200);
    assert.equal(getWebhook.data.daThietLapNganHang, true);
    assert.equal(getWebhook.data.daKetNoi, true);
    assert.equal('khoaXacThucWebhook' in getWebhook.data, false);

    const disconnected = await apiJson(
      baseUrl,
      'POST',
      '/api/account/webhook/disconnect',
      { reAuthToken },
      token,
    );
    assert.equal(disconnected.status, 200);
    assert.equal(disconnected.data.daKetNoi, false);

    const dbAfterDisconnect = await prisma.taiKhoan.findUniqueOrThrow({
      where: { maTaiKhoan: tk.maTaiKhoan },
    });
    assert.equal(dbAfterDisconnect.khoaXacThucWebhook, null);
  });

  it('2.3.1.9 & 4.1.2 TC 1 Quản lý nhà trọ: tạo nhiều nhà trọ, mặc định hạn 5 ngày, chống trùng tên, từ chối ngày lập phiếu 29', async () => {
    const { token: tokenA } = await createAccountWithToken(
      '0933330001',
      'Chủ Trọ A',
      VaiTro.CHU_TRO,
    );
    const { token: tokenB } = await createAccountWithToken(
      '0933330002',
      'Chủ Trọ B',
      VaiTro.CHU_TRO,
    );

    const createA = await apiJson(
      baseUrl,
      'POST',
      '/api/nha-tro',
      {
        tenNhaTro: 'Nhà trọ A',
        diaChi: '12 Nguyễn Văn Bảo, Gò Vấp',
        ngayLapPhieu: 1,
        soNgayHanThanhToan: 7,
      },
      tokenA,
    );
    assert.equal(createA.status, 201);
    assert.equal(createA.data.soNgayHanThanhToan, 7);

    const createBDefault = await apiJson(
      baseUrl,
      'POST',
      '/api/nha-tro',
      {
        tenNhaTro: 'Nhà trọ B',
        diaChi: '99 Lê Lợi, Quận 1',
        ngayLapPhieu: 5,
      },
      tokenA,
    );
    assert.equal(createBDefault.status, 201);
    assert.equal(createBDefault.data.soNgayHanThanhToan, 5);
    const maNhaTroB = createBDefault.data.maNhaTro as number;

    const duplicateForSameLandlord = await apiJson(
      baseUrl,
      'POST',
      '/api/nha-tro',
      {
        tenNhaTro: 'Nhà trọ B',
        diaChi: 'Địa chỉ khác',
        ngayLapPhieu: 10,
      },
      tokenA,
    );
    assert.equal(duplicateForSameLandlord.status, 409);

    const sameNameOtherLandlord = await apiJson(
      baseUrl,
      'POST',
      '/api/nha-tro',
      {
        tenNhaTro: 'Nhà trọ B',
        diaChi: 'Địa chỉ của Chủ trọ B',
        ngayLapPhieu: 15,
      },
      tokenB,
    );
    assert.equal(sameNameOtherLandlord.status, 201);

    const invalidDay29 = await apiJson(
      baseUrl,
      'PATCH',
      `/api/nha-tro/${maNhaTroB}`,
      { ngayLapPhieu: 29 },
      tokenA,
    );
    assert.equal(invalidDay29.status, 400);

    const dbCheckStill5 = await apiJson(
      baseUrl,
      'GET',
      `/api/nha-tro/${maNhaTroB}`,
      undefined,
      tokenA,
    );
    assert.equal(dbCheckStill5.status, 200);
    assert.equal(dbCheckStill5.data.ngayLapPhieu, 5);

    const validUpdate = await apiJson(
      baseUrl,
      'PATCH',
      `/api/nha-tro/${maNhaTroB}`,
      { ngayLapPhieu: 15, soNgayHanThanhToan: 10 },
      tokenA,
    );
    assert.equal(validUpdate.status, 200);
    assert.equal(validUpdate.data.ngayLapPhieu, 15);
    assert.equal(validUpdate.data.soNgayHanThanhToan, 10);

    const listA = await apiJson(baseUrl, 'GET', '/api/nha-tro', undefined, tokenA);
    assert.equal(listA.status, 200);
    assert.equal((listA.data.danhSach as unknown[]).length, 2);

    const maNhaTroA = createA.data.maNhaTro as number;
    const createdRoomRes = await apiJson(
      baseUrl,
      'POST',
      `/api/nha-tro/${maNhaTroA}/phong`,
      { tenPhong: 'P01', khuDay: 'Dãy 1', soNguoiToiDa: 2, giaThueNiemYet: 2_500_000 },
      tokenA,
    );
    const maPhongA01 = (createdRoomRes.data.danhSachPhong as Array<{ maPhong: number }>)[0]!
      .maPhong;
    await apiJson(
      baseUrl,
      'POST',
      `/api/nha-tro/${maNhaTroA}/dich-vu`,
      {
        tenDichVu: 'Điện',
        loaiDichVu: LoaiDichVu.DIEN,
        cachTinh: CachTinhDichVu.THEO_CHI_SO,
        donViTinh: 'kWh',
        donGia: 3_500,
      },
      tokenA,
    );

    // Nhà trọ chỉ có phòng trống & dịch vụ -> coTheXoa = true; khi giữ chỗ phòng -> bị chặn xóa
    const beforeHoldHouse = await apiJson(
      baseUrl,
      'GET',
      `/api/nha-tro/${maNhaTroA}`,
      undefined,
      tokenA,
    );
    assert.equal(beforeHoldHouse.data.coTheXoa, true);

    await apiJson(
      baseUrl,
      'POST',
      `/api/phong/${maPhongA01}/giu-cho`,
      { ghiChuGiuCho: 'Giữ chỗ test' },
      tokenA,
    );
    const deleteWhileHeld = await apiJson(
      baseUrl,
      'DELETE',
      `/api/nha-tro/${maNhaTroA}`,
      undefined,
      tokenA,
    );
    assert.equal(deleteWhileHeld.status, 409);
    assert.equal(
      (deleteWhileHeld.data.error as { code: string }).code,
      'NHA_TRO_CON_PHONG_HOAT_DONG',
    );

    await apiJson(baseUrl, 'POST', `/api/phong/${maPhongA01}/bo-giu-cho`, undefined, tokenA);
    const deleteHouseWithEmptyData = await apiJson(
      baseUrl,
      'DELETE',
      `/api/nha-tro/${maNhaTroA}`,
      undefined,
      tokenA,
    );
    assert.equal(deleteHouseWithEmptyData.status, 200);
    assert.equal(deleteHouseWithEmptyData.data.ok, true);

    const deleteEmpty = await apiJson(
      baseUrl,
      'DELETE',
      `/api/nha-tro/${maNhaTroB}`,
      undefined,
      tokenA,
    );
    assert.equal(deleteEmpty.status, 200);
    assert.equal(deleteEmpty.data.ok, true);

    const getDeleted = await apiJson(
      baseUrl,
      'GET',
      `/api/nha-tro/${maNhaTroB}`,
      undefined,
      tokenA,
    );
    assert.equal(getDeleted.status, 404);
  });

  it('2.3.1.10–2.3.1.12 & 4.1.2 TC 2–3 Quản lý phòng: tạo hàng loạt nguyên khối, lọc/sắp xếp, giữ chỗ, tạm ngừng & hợp đồng hiện tại', async () => {
    const { token } = await createAccountWithToken('0933330001', 'Chủ Trọ Phòng', VaiTro.CHU_TRO);
    const house = await apiJson(
      baseUrl,
      'POST',
      '/api/nha-tro',
      { tenNhaTro: 'Trọ Hoa Mai', diaChi: '45 Quang Trung', ngayLapPhieu: 1 },
      token,
    );
    assert.equal(house.status, 201);
    const maNhaTro = house.data.maNhaTro as number;

    const bulk10 = await apiJson(
      baseUrl,
      'POST',
      `/api/nha-tro/${maNhaTro}/phong`,
      {
        tenPhong: 'Phòng',
        khuDay: 'Dãy A',
        dienTich: 20,
        soNguoiToiDa: 2,
        giaThueNiemYet: 3_000_000,
        ghiChu: 'Cửa sổ hướng đông',
        soLuong: 10,
      },
      token,
    );
    assert.equal(bulk10.status, 201);
    assert.equal(bulk10.data.soLuongDaTao, 10);
    const createdList = bulk10.data.danhSachPhong as Array<{
      maPhong: number;
      tenPhong: string;
      trangThai: string;
    }>;
    assert.deepEqual(
      createdList.map((p) => p.tenPhong),
      [
        'Phòng 1',
        'Phòng 2',
        'Phòng 3',
        'Phòng 4',
        'Phòng 5',
        'Phòng 6',
        'Phòng 7',
        'Phòng 8',
        'Phòng 9',
        'Phòng 10',
      ],
    );
    assert.ok(createdList.every((p) => p.trangThai === TrangThaiPhong.TRONG));

    const dupBulk = await apiJson(
      baseUrl,
      'POST',
      `/api/nha-tro/${maNhaTro}/phong`,
      {
        tenPhong: 'Phòng',
        khuDay: 'Dãy A',
        soNguoiToiDa: 2,
        giaThueNiemYet: 3_000_000,
        soLuong: 5,
      },
      token,
    );
    assert.equal(dupBulk.status, 409);

    const singleA2 = await apiJson(
      baseUrl,
      'POST',
      `/api/nha-tro/${maNhaTro}/phong`,
      {
        tenPhong: 'A2',
        khuDay: 'Dãy B',
        soNguoiToiDa: 2,
        giaThueNiemYet: 2_800_000,
      },
      token,
    );
    assert.equal(singleA2.status, 201);

    const partialOverlap = await apiJson(
      baseUrl,
      'POST',
      `/api/nha-tro/${maNhaTro}/phong`,
      {
        tenPhong: 'A1',
        khuDay: 'Dãy B',
        soNguoiToiDa: 2,
        giaThueNiemYet: 2_800_000,
        soLuong: 3,
      },
      token,
    );
    assert.equal(partialOverlap.status, 409);
    assert.deepEqual(
      ((partialOverlap.data.error as { details: { tenPhongTrung: string[] } }).details)
        .tenPhongTrung,
      ['A2'],
    );
    const a1Check = await prisma.phong.findFirst({
      where: { maNhaTro, tenPhong: { in: ['A1', 'A3'] } },
    });
    assert.equal(a1Check, null);

    const phong1 = createdList[0]!;
    const phong2 = createdList[1]!;

    const moneyInHold = await apiJson(
      baseUrl,
      'POST',
      `/api/phong/${phong1.maPhong}/giu-cho`,
      { ghiChuGiuCho: 'Anh Nam', tienGiuCho: 500_000 },
      token,
    );
    assert.equal(moneyInHold.status, 400);

    const holdOk = await apiJson(
      baseUrl,
      'POST',
      `/api/phong/${phong1.maPhong}/giu-cho`,
      { ghiChuGiuCho: 'Anh Nam, hẹn 05/12' },
      token,
    );
    assert.equal(holdOk.status, 200);
    assert.equal(holdOk.data.trangThai, TrangThaiPhong.DA_GIU_CHO);
    assert.equal(holdOk.data.ghiChu, 'Cửa sổ hướng đông');
    assert.equal(holdOk.data.ghiChuGiuCho, 'Anh Nam, hẹn 05/12');

    const unholdOk = await apiJson(
      baseUrl,
      'POST',
      `/api/phong/${phong1.maPhong}/bo-giu-cho`,
      undefined,
      token,
    );
    assert.equal(unholdOk.status, 200);
    assert.equal(unholdOk.data.trangThai, TrangThaiPhong.TRONG);
    assert.equal(unholdOk.data.ghiChu, 'Cửa sổ hướng đông');
    assert.equal(unholdOk.data.ghiChuGiuCho, null);

    const suspendOk = await apiJson(
      baseUrl,
      'POST',
      `/api/phong/${phong1.maPhong}/tam-ngung`,
      undefined,
      token,
    );
    assert.equal(suspendOk.status, 200);
    assert.equal(suspendOk.data.trangThai, TrangThaiPhong.TAM_NGUNG);

    const reopenOk = await apiJson(
      baseUrl,
      'POST',
      `/api/phong/${phong1.maPhong}/mo-lai`,
      undefined,
      token,
    );
    assert.equal(reopenOk.status, 200);
    assert.equal(reopenOk.data.trangThai, TrangThaiPhong.TRONG);

    const directStatusEdit = await apiJson(
      baseUrl,
      'PATCH',
      `/api/phong/${phong2.maPhong}`,
      { trangThai: TrangThaiPhong.DANG_THUE },
      token,
    );
    assert.equal(directStatusEdit.status, 400);

    await prisma.phong.update({
      where: { maPhong: phong2.maPhong },
      data: { trangThai: TrangThaiPhong.DANG_THUE },
    });
    const hopDong = await prisma.hopDong.create({
      data: {
        maPhong: phong2.maPhong,
        ngayBatDau: new Date('2026-11-01'),
        ngayKetThuc: new Date('2027-10-31'),
        giaThue: 3_000_000,
        tienCoc: 3_000_000,
        trangThai: 'DANG_HIEU_LUC',
      },
    });
    await prisma.thanhVienHopDong.create({
      data: {
        maHopDong: hopDong.maHopDong,
        hoTen: 'Lê Thị Khách',
        laNguoiDungTen: true,
      },
    });

    const suspendRented = await apiJson(
      baseUrl,
      'POST',
      `/api/phong/${phong2.maPhong}/tam-ngung`,
      undefined,
      token,
    );
    assert.equal(suspendRented.status, 409);
    assert.equal((suspendRented.data.error as { code: string }).code, 'PHONG_DANG_THUE');
    assert.match((suspendRented.data.error as { message: string }).message, /hợp đồng/i);

    const editPriceOnRented = await apiJson(
      baseUrl,
      'PATCH',
      `/api/phong/${phong2.maPhong}`,
      { giaThueNiemYet: 3_500_000 },
      token,
    );
    assert.equal(editPriceOnRented.status, 200);
    assert.equal(editPriceOnRented.data.giaThueNiemYet, 3_500_000);

    const detailRented = await apiJson(
      baseUrl,
      'GET',
      `/api/phong/${phong2.maPhong}`,
      undefined,
      token,
    );
    assert.equal(detailRented.status, 200);
    assert.equal(
      (detailRented.data.hopDongHienTai as { giaThue: number; nguoiDungTen: string }).giaThue,
      3_000_000,
    );
    assert.equal(
      (detailRented.data.hopDongHienTai as { nguoiDungTen: string }).nguoiDungTen,
      'Lê Thị Khách',
    );

    const filterRented = await apiJson(
      baseUrl,
      'GET',
      `/api/nha-tro/${maNhaTro}/phong?trangThai=DANG_THUE&khuDay=D%C3%A3y%20A&tuKhoa=2`,
      undefined,
      token,
    );
    assert.equal(filterRented.status, 200);
    assert.equal((filterRented.data.danhSach as Array<{ maPhong: number }>).length, 1);
    assert.equal(
      (filterRented.data.danhSach as Array<{ maPhong: number }>)[0]!.maPhong,
      phong2.maPhong,
    );
    assert.deepEqual(filterRented.data.khuDayList, ['Dãy A', 'Dãy B']);
  });

  it('2.3.1.13–2.3.1.14 & 4.1.3 TC 1–2 Dịch vụ & đơn giá: kiểm tra cặp tính, duy nhất DIEN/NUOC công tơ (kể cả song song), cập nhật giá không ghi nhật ký, ngừng không xóa', async () => {
    const { tk, token } = await createAccountWithToken(
      '0933330001',
      'Chủ Trọ Dịch Vụ',
      VaiTro.CHU_TRO,
    );
    const house = await apiJson(
      baseUrl,
      'POST',
      '/api/nha-tro',
      { tenNhaTro: 'Trọ Bình Minh', diaChi: '88 Võ Oanh', ngayLapPhieu: 1 },
      token,
    );
    const maNhaTro = house.data.maNhaTro as number;

    const invalidKhac = await apiJson(
      baseUrl,
      'POST',
      `/api/nha-tro/${maNhaTro}/dich-vu`,
      {
        tenDichVu: 'Giữ xe',
        loaiDichVu: LoaiDichVu.KHAC,
        cachTinh: CachTinhDichVu.THEO_CHI_SO,
        donViTinh: 'xe',
        donGia: 100_000,
      },
      token,
    );
    assert.equal(invalidKhac.status, 400);

    const invalidDien = await apiJson(
      baseUrl,
      'POST',
      `/api/nha-tro/${maNhaTro}/dich-vu`,
      {
        tenDichVu: 'Điện khoán',
        loaiDichVu: LoaiDichVu.DIEN,
        cachTinh: CachTinhDichVu.CO_DINH_THANG,
        donViTinh: 'tháng',
        donGia: 200_000,
      },
      token,
    );
    assert.equal(invalidDien.status, 400);

    const dien1 = await apiJson(
      baseUrl,
      'POST',
      `/api/nha-tro/${maNhaTro}/dich-vu`,
      {
        loaiDichVu: LoaiDichVu.DIEN,
        cachTinh: CachTinhDichVu.THEO_CHI_SO,
        donViTinh: 'kWh',
        donGia: 3_500,
      },
      token,
    );
    assert.equal(dien1.status, 201);
    assert.equal(dien1.data.tenDichVu, 'Điện');
    const maDichVuDien = dien1.data.maDichVu as number;

    const dien2 = await apiJson(
      baseUrl,
      'POST',
      `/api/nha-tro/${maNhaTro}/dich-vu`,
      {
        tenDichVu: 'Điện máy lạnh',
        loaiDichVu: LoaiDichVu.DIEN,
        cachTinh: CachTinhDichVu.THEO_CHI_SO,
        donViTinh: 'kWh',
        donGia: 4_000,
      },
      token,
    );
    assert.equal(dien2.status, 409);
    assert.equal((dien2.data.error as { code: string }).code, 'DA_CO_DICH_VU_DIEN');

    const nuocChiSo1 = await apiJson(
      baseUrl,
      'POST',
      `/api/nha-tro/${maNhaTro}/dich-vu`,
      {
        loaiDichVu: LoaiDichVu.NUOC,
        cachTinh: CachTinhDichVu.THEO_CHI_SO,
        donViTinh: 'm3',
        donGia: 18_000,
      },
      token,
    );
    assert.equal(nuocChiSo1.status, 201);
    assert.equal(nuocChiSo1.data.tenDichVu, 'Nước');

    const nuocChiSo2 = await apiJson(
      baseUrl,
      'POST',
      `/api/nha-tro/${maNhaTro}/dich-vu`,
      {
        tenDichVu: 'Nước đồng hồ phụ',
        loaiDichVu: LoaiDichVu.NUOC,
        cachTinh: CachTinhDichVu.THEO_CHI_SO,
        donViTinh: 'm3',
        donGia: 20_000,
      },
      token,
    );
    assert.equal(nuocChiSo2.status, 409);
    assert.equal((nuocChiSo2.data.error as { code: string }).code, 'DA_CO_DICH_VU_NUOC');

    // Phương án 3A: mỗi nhà trọ chỉ có tối đa 1 dịch vụ Nước đang dùng dù khác cách tính
    const nuocSuatSameHouse = await apiJson(
      baseUrl,
      'POST',
      `/api/nha-tro/${maNhaTro}/dich-vu`,
      {
        loaiDichVu: LoaiDichVu.NUOC,
        cachTinh: CachTinhDichVu.THEO_SO_SUAT,
        donViTinh: 'người/tháng',
        donGia: 80_000,
      },
      token,
    );
    assert.equal(nuocSuatSameHouse.status, 409);
    assert.equal((nuocSuatSameHouse.data.error as { code: string }).code, 'DA_CO_DICH_VU_NUOC');

    const houseConcurrent = await apiJson(
      baseUrl,
      'POST',
      '/api/nha-tro',
      { tenNhaTro: 'Trọ Song Song', diaChi: '10 Phan Xích Long', ngayLapPhieu: 1 },
      token,
    );
    const maNhaTroConcurrent = houseConcurrent.data.maNhaTro as number;
    const nuocSuatConcurrentHouse = await apiJson(
      baseUrl,
      'POST',
      `/api/nha-tro/${maNhaTroConcurrent}/dich-vu`,
      {
        loaiDichVu: LoaiDichVu.NUOC,
        cachTinh: CachTinhDichVu.THEO_SO_SUAT,
        donViTinh: 'người/tháng',
        donGia: 80_000,
      },
      token,
    );
    assert.equal(nuocSuatConcurrentHouse.status, 201);
    assert.equal(nuocSuatConcurrentHouse.data.tenDichVu, 'Nước');
    const [race1, race2] = await Promise.all([
      apiJson(
        baseUrl,
        'POST',
        `/api/nha-tro/${maNhaTroConcurrent}/dich-vu`,
        {
          tenDichVu: 'Điện 1',
          loaiDichVu: LoaiDichVu.DIEN,
          cachTinh: CachTinhDichVu.THEO_CHI_SO,
          donViTinh: 'kWh',
          donGia: 3_500,
        },
        token,
      ),
      apiJson(
        baseUrl,
        'POST',
        `/api/nha-tro/${maNhaTroConcurrent}/dich-vu`,
        {
          tenDichVu: 'Điện 2',
          loaiDichVu: LoaiDichVu.DIEN,
          cachTinh: CachTinhDichVu.THEO_CHI_SO,
          donViTinh: 'kWh',
          donGia: 3_600,
        },
        token,
      ),
    ]);
    assert.deepEqual([race1.status, race2.status].sort(), [201, 409]);

    const room = await apiJson(
      baseUrl,
      'POST',
      `/api/nha-tro/${maNhaTro}/phong`,
      { tenPhong: 'P101', khuDay: 'Dãy 1', soNguoiToiDa: 2, giaThueNiemYet: 3_000_000 },
      token,
    );
    const maPhong = (room.data.danhSachPhong as Array<{ maPhong: number }>)[0]!.maPhong;
    const hopDong = await prisma.hopDong.create({
      data: {
        maPhong,
        ngayBatDau: new Date('2026-11-01'),
        ngayKetThuc: new Date('2027-10-31'),
        giaThue: 3_000_000,
        tienCoc: 3_000_000,
        trangThai: 'DANG_HIEU_LUC',
      },
    });
    const phieu = await prisma.phieuBaoPhi.create({
      data: {
        maHopDong: hopDong.maHopDong,
        loaiPhieu: 'DINH_KY',
        kyThang: '2026-12',
        trangThai: 'NHAP',
      },
    });
    const chiTiet = await prisma.chiTietPhieu.create({
      data: {
        maPhieu: phieu.maPhieu,
        maDichVu: maDichVuDien,
        loaiKhoan: 'DICH_VU',
        noiDung: 'Điện sinh hoạt (100 kWh)',
        soLuong: 100,
        donGia: 3_500,
        soTien: 350_000,
      },
    });

    const updatePrice = await apiJson(
      baseUrl,
      'PATCH',
      `/api/dich-vu/${maDichVuDien}`,
      { donGia: 4_000, lyDo: 'Điều chỉnh giá điện' },
      token,
    );
    assert.equal(updatePrice.status, 200);
    assert.equal(updatePrice.data.donGia, 4_000);

    const chiTietAfter = await prisma.chiTietPhieu.findUniqueOrThrow({
      where: { maChiTiet: chiTiet.maChiTiet },
    });
    assert.equal(Number(chiTietAfter.donGia.toString()), 3_500);
    assert.equal(Number(chiTietAfter.soTien.toString()), 350_000);

    const auditCount = await prisma.nhatKyThayDoi.count({
      where: { maTaiKhoan: tk.maTaiKhoan },
    });
    assert.equal(auditCount, 0);

    // Không còn API Tạm ngừng / Dùng lại dịch vụ; tạo thêm dịch vụ Điện vẫn bị chặn tối đa 1
    const [ngungRes, moLaiRes, dupDienRes] = await Promise.all([
      apiJson(baseUrl, 'POST', `/api/dich-vu/${maDichVuDien}/ngung`, undefined, token),
      apiJson(baseUrl, 'POST', `/api/dich-vu/${maDichVuDien}/mo-lai`, undefined, token),
      apiJson(
        baseUrl,
        'POST',
        `/api/nha-tro/${maNhaTro}/dich-vu`,
        {
          loaiDichVu: LoaiDichVu.DIEN,
          cachTinh: CachTinhDichVu.THEO_CHI_SO,
          donViTinh: 'kWh',
          donGia: 4_000,
        },
        token,
      ),
    ]);
    assert.equal(ngungRes.status, 404);
    assert.equal(moLaiRes.status, 404);
    assert.equal(dupDienRes.status, 409);
    assert.equal((dupDienRes.data.error as { code: string }).code, 'DA_CO_DICH_VU_DIEN');
  });

  it('4.1.13 TC 1 Phân quyền & cô lập dữ liệu: Chủ trọ B và Khách thuê không truy cập được API/dữ liệu Nhóm B của Chủ trọ A', async () => {
    const { token: landlordAToken } = await createAccountWithToken(
      '0933330001',
      'Chủ Trọ A',
      VaiTro.CHU_TRO,
    );
    const { token: landlordBToken } = await createAccountWithToken(
      '0933330002',
      'Chủ Trọ B',
      VaiTro.CHU_TRO,
    );
    const { token: tenantToken } = await createAccountWithToken(
      '0933330003',
      'Khách Thuê',
      VaiTro.KHACH_THUE,
    );

    const houseA = await apiJson(
      baseUrl,
      'POST',
      '/api/nha-tro',
      { tenNhaTro: 'Nhà của A', diaChi: '1 Đường A', ngayLapPhieu: 1 },
      landlordAToken,
    );
    const maNhaTroA = houseA.data.maNhaTro as number;

    const roomA = await apiJson(
      baseUrl,
      'POST',
      `/api/nha-tro/${maNhaTroA}/phong`,
      { tenPhong: 'A101', khuDay: 'Dãy 1', soNguoiToiDa: 2, giaThueNiemYet: 2_500_000 },
      landlordAToken,
    );
    const maPhongA = (roomA.data.danhSachPhong as Array<{ maPhong: number }>)[0]!.maPhong;

    const serviceA = await apiJson(
      baseUrl,
      'POST',
      `/api/nha-tro/${maNhaTroA}/dich-vu`,
      {
        tenDichVu: 'Wifi',
        loaiDichVu: LoaiDichVu.KHAC,
        cachTinh: CachTinhDichVu.CO_DINH_THANG,
        donViTinh: 'phòng/tháng',
        donGia: 100_000,
      },
      landlordAToken,
    );
    const maDichVuA = serviceA.data.maDichVu as number;

    const crossLandlordChecks = await Promise.all([
      apiJson(baseUrl, 'GET', `/api/nha-tro/${maNhaTroA}`, undefined, landlordBToken),
      apiJson(baseUrl, 'PATCH', `/api/nha-tro/${maNhaTroA}`, { diaChi: 'Sửa lậu' }, landlordBToken),
      apiJson(baseUrl, 'DELETE', `/api/nha-tro/${maNhaTroA}`, undefined, landlordBToken),
      apiJson(baseUrl, 'GET', `/api/nha-tro/${maNhaTroA}/phong`, undefined, landlordBToken),
      apiJson(
        baseUrl,
        'POST',
        `/api/nha-tro/${maNhaTroA}/phong`,
        { tenPhong: 'Hack', khuDay: 'Dãy 1', soNguoiToiDa: 1, giaThueNiemYet: 1_000_000 },
        landlordBToken,
      ),
      apiJson(baseUrl, 'GET', `/api/phong/${maPhongA}`, undefined, landlordBToken),
      apiJson(baseUrl, 'PATCH', `/api/phong/${maPhongA}`, { tenPhong: 'B101' }, landlordBToken),
      apiJson(baseUrl, 'POST', `/api/phong/${maPhongA}/giu-cho`, {}, landlordBToken),
      apiJson(baseUrl, 'POST', `/api/phong/${maPhongA}/tam-ngung`, undefined, landlordBToken),
      apiJson(baseUrl, 'GET', `/api/nha-tro/${maNhaTroA}/dich-vu`, undefined, landlordBToken),
      apiJson(
        baseUrl,
        'POST',
        `/api/nha-tro/${maNhaTroA}/dich-vu`,
        {
          tenDichVu: 'Rác',
          loaiDichVu: LoaiDichVu.KHAC,
          cachTinh: CachTinhDichVu.CO_DINH_THANG,
          donViTinh: 'tháng',
          donGia: 30_000,
        },
        landlordBToken,
      ),
      apiJson(baseUrl, 'PATCH', `/api/dich-vu/${maDichVuA}`, { donGia: 1 }, landlordBToken),
      apiJson(baseUrl, 'DELETE', `/api/dich-vu/${maDichVuA}`, undefined, landlordBToken),
      apiJson(baseUrl, 'DELETE', `/api/phong/${maPhongA}`, undefined, landlordBToken),
    ]);
    for (const res of crossLandlordChecks) {
      assert.equal(res.status, 403);
    }

    const tenantChecks = await Promise.all([
      apiJson(baseUrl, 'GET', '/api/account/bank', undefined, tenantToken),
      apiJson(baseUrl, 'GET', '/api/account/webhook', undefined, tenantToken),
      apiJson(baseUrl, 'GET', '/api/nha-tro', undefined, tenantToken),
      apiJson(baseUrl, 'GET', `/api/phong/${maPhongA}`, undefined, tenantToken),
      apiJson(baseUrl, 'GET', `/api/nha-tro/${maNhaTroA}/dich-vu`, undefined, tenantToken),
    ]);
    for (const res of tenantChecks) {
      assert.equal(res.status, 403);
    }
  });

  it('Quyết định 1 & 2 + BVA: bắt buộc tên phòng, giới hạn diện tích 2 chữ số thập phân, xóa phòng chưa dùng và sửa ghi chú giữ chỗ', async () => {
    const { token } = await createAccountWithToken('0933330001', 'Chủ Trọ BVA', VaiTro.CHU_TRO);
    const { token: otherLandlordToken } = await createAccountWithToken(
      '0933330002',
      'Chủ Trọ Khác',
      VaiTro.CHU_TRO,
    );
    const house = await apiJson(
      baseUrl,
      'POST',
      '/api/nha-tro',
      { tenNhaTro: 'Trọ BVA', diaChi: '12 Lê Lợi', ngayLapPhieu: 1 },
      token,
    );
    const maNhaTro = house.data.maNhaTro as number;

    // Quyết định 2: tên phòng trống -> 400
    for (const badName of ['', '   ']) {
      const emptyRes = await apiJson(
        baseUrl,
        'POST',
        `/api/nha-tro/${maNhaTro}/phong`,
        { tenPhong: badName, khuDay: 'Dãy 1', soNguoiToiDa: 2, giaThueNiemYet: 2_500_000 },
        token,
      );
      assert.equal(emptyRes.status, 400);
    }

    // Bắt buộc khu hoặc dãy khi tạo phòng -> 400
    for (const badZone of [undefined, '', '   ']) {
      const emptyZoneRes = await apiJson(
        baseUrl,
        'POST',
        `/api/nha-tro/${maNhaTro}/phong`,
        {
          tenPhong: 'Z01',
          ...(badZone !== undefined ? { khuDay: badZone } : {}),
          soNguoiToiDa: 2,
          giaThueNiemYet: 2_500_000,
        },
        token,
      );
      assert.equal(emptyZoneRes.status, 400);
    }

    // Diện tích BVA (2 chữ số thập phân & trần 9999.99)
    for (const badArea of [0, 15.123, 10_000]) {
      const badAreaRes = await apiJson(
        baseUrl,
        'POST',
        `/api/nha-tro/${maNhaTro}/phong`,
        { tenPhong: `Bad-${badArea}`, khuDay: 'Dãy 1', dienTich: badArea, soNguoiToiDa: 1, giaThueNiemYet: 1_000_000 },
        token,
      );
      assert.equal(badAreaRes.status, 400);
    }

    const okRooms = await apiJson(
      baseUrl,
      'POST',
      `/api/nha-tro/${maNhaTro}/phong`,
      { tenPhong: 'B1', khuDay: 'Dãy 1', dienTich: 15.25, soNguoiToiDa: 2, giaThueNiemYet: 2_500_000 },
      token,
    );
    assert.equal(okRooms.status, 201);
    const maPhong1 = (okRooms.data.danhSachPhong as Array<{ maPhong: number }>)[0]!.maPhong;

    const maxAreaRoom = await apiJson(
      baseUrl,
      'POST',
      `/api/nha-tro/${maNhaTro}/phong`,
      { tenPhong: 'B2', khuDay: 'Dãy 1', dienTich: 9999.99, soNguoiToiDa: 2, giaThueNiemYet: 2_500_000 },
      token,
    );
    assert.equal(maxAreaRoom.status, 201);
    const maPhong2 = (maxAreaRoom.data.danhSachPhong as Array<{ maPhong: number }>)[0]!.maPhong;

    // Chi tiết phòng chưa dùng có coTheXoa = true; không phải chủ sở hữu -> 403
    const detailUnused = await apiJson(baseUrl, 'GET', `/api/phong/${maPhong1}`, undefined, token);
    assert.equal(detailUnused.status, 200);
    assert.equal(detailUnused.data.coTheXoa, true);

    const denyDelete = await apiJson(baseUrl, 'DELETE', `/api/phong/${maPhong1}`, undefined, otherLandlordToken);
    assert.equal(denyDelete.status, 403);

    // Chặn sửa khuDay thành rỗng/null, nhưng vẫn cho PATCH một phần không gửi khuDay
    for (const badZone of ['', '   ', null]) {
      const badPatch = await apiJson(
        baseUrl,
        'PATCH',
        `/api/phong/${maPhong1}`,
        { khuDay: badZone },
        token,
      );
      assert.equal(badPatch.status, 400);
    }
    const partialPatchOk = await apiJson(
      baseUrl,
      'PATCH',
      `/api/phong/${maPhong1}`,
      { ghiChu: 'Sửa một phần giữ khu cũ' },
      token,
    );
    assert.equal(partialPatchOk.status, 200);
    assert.equal(partialPatchOk.data.khuDay, 'Dãy 1');

    // Không được sửa ghi chú giữ chỗ khi đang TRONG -> 409
    const editHoldWhileEmpty = await apiJson(
      baseUrl,
      'PATCH',
      `/api/phong/${maPhong2}/giu-cho`,
      { ghiChuGiuCho: 'Sai trạng thái' },
      token,
    );
    assert.equal(editHoldWhileEmpty.status, 409);
    assert.equal((editHoldWhileEmpty.data.error as { code: string }).code, 'PHONG_KHONG_GIU_CHO');

    // Giữ chỗ -> sửa ghi chú giữ chỗ -> chuyển sang TAM_NGUNG -> 409 sửa giữ chỗ
    const holdRes = await apiJson(
      baseUrl,
      'POST',
      `/api/phong/${maPhong2}/giu-cho`,
      { ghiChuGiuCho: 'Cọc 500k' },
      token,
    );
    assert.equal(holdRes.status, 200);

    const editHoldOk = await apiJson(
      baseUrl,
      'PATCH',
      `/api/phong/${maPhong2}/giu-cho`,
      { ghiChuGiuCho: 'Cọc 1 triệu - hẹn T7' },
      token,
    );
    assert.equal(editHoldOk.status, 200);
    assert.equal(editHoldOk.data.ghiChuGiuCho, 'Cọc 1 triệu - hẹn T7');

    // Xóa phòng chưa dùng thành công
    const delUnused = await apiJson(baseUrl, 'DELETE', `/api/phong/${maPhong1}`, undefined, token);
    assert.equal(delUnused.status, 200);
    assert.equal(delUnused.data.ok, true);
    const afterDel = await apiJson(baseUrl, 'GET', `/api/phong/${maPhong1}`, undefined, token);
    assert.equal(afterDel.status, 404);

    // Phòng đang thuê -> coTheXoa = false và chặn xóa 409 PHONG_DANG_THUE; đang giữ chỗ -> 409 PHONG_DA_GIU_CHO
    const delHeld = await apiJson(baseUrl, 'DELETE', `/api/phong/${maPhong2}`, undefined, token);
    assert.equal(delHeld.status, 409);
    assert.equal((delHeld.data.error as { code: string }).code, 'PHONG_DA_GIU_CHO');

    await apiJson(baseUrl, 'POST', `/api/phong/${maPhong2}/bo-giu-cho`, undefined, token);
    await prisma.phong.update({
      where: { maPhong: maPhong2 },
      data: { trangThai: TrangThaiPhong.DANG_THUE },
    });
    const activeHd = await prisma.hopDong.create({
      data: {
        maPhong: maPhong2,
        ngayBatDau: new Date('2026-11-01'),
        ngayKetThuc: new Date('2027-10-31'),
        giaThue: 2_500_000,
        tienCoc: 2_500_000,
        trangThai: 'DANG_HIEU_LUC',
      },
    });
    const detailUsed = await apiJson(baseUrl, 'GET', `/api/phong/${maPhong2}`, undefined, token);
    assert.equal(detailUsed.status, 200);
    assert.equal(detailUsed.data.coTheXoa, false);

    const delRented = await apiJson(baseUrl, 'DELETE', `/api/phong/${maPhong2}`, undefined, token);
    assert.equal(delRented.status, 409);
    assert.equal((delRented.data.error as { code: string }).code, 'PHONG_DANG_THUE');

    // Phòng đã thanh lý (TRONG) nhưng có hợp đồng cũ, chỉ số, sự cố, thanh toán & giao dịch ngân hàng -> xóa cascade sạch và giữ GIAODICHNGANHANG
    const tkChu = await prisma.taiKhoan.findFirstOrThrow({
      where: { nhaTro: { some: { maNhaTro } } },
      select: { maTaiKhoan: true },
    });
    await prisma.hopDong.update({
      where: { maHopDong: activeHd.maHopDong },
      data: { trangThai: 'DA_THANH_LY', ngayChamDut: new Date('2026-12-01') },
    });
    await prisma.phong.update({
      where: { maPhong: maPhong2 },
      data: { trangThai: TrangThaiPhong.TRONG },
    });
    const cs = await prisma.chiSoDienNuoc.create({
      data: {
        maPhong: maPhong2,
        maHopDong: activeHd.maHopDong,
        loaiGhiNhan: 'BAN_DAU',
        ngayGhi: new Date('2026-11-01'),
        chiSoDien: 100,
      },
    });
    const sc = await prisma.suCo.create({
      data: {
        maPhong: maPhong2,
        maHopDong: activeHd.maHopDong,
        maTaiKhoan: tkChu.maTaiKhoan,
        moTa: 'Hỏng ổ khóa',
        trangThai: 'MOI',
      },
    });
    const inv = await prisma.phieuBaoPhi.create({
      data: {
        maHopDong: activeHd.maHopDong,
        loaiPhieu: 'DINH_KY',
        kyThang: '2026-11',
        trangThai: 'DA_PHAT_HANH',
      },
    });
    const tt = await prisma.thanhToan.create({
      data: {
        maPhieu: inv.maPhieu,
        hinhThuc: 'CHUYEN_KHOAN',
        soTien: 2_500_000,
        trangThai: 'DA_XAC_NHAN',
        thoiDiemXacNhan: new Date('2026-11-05'),
      },
    });
    const bankTx = await prisma.giaoDichNganHang.create({
      data: {
        maTaiKhoan: tkChu.maTaiKhoan,
        maThanhToan: tt.maThanhToan,
        maGiaoDichNganHang: 'BANK-KEEP-ROOM-DEL',
        soTien: 2_500_000,
        thoiDiemGiaoDich: new Date('2026-11-05'),
        noiDungChuyenKhoan: 'TT phong B2',
        trangThaiDoiChieu: 'DA_KHOP',
      },
    });

    const detailAfterLiquidation = await apiJson(
      baseUrl,
      'GET',
      `/api/phong/${maPhong2}`,
      undefined,
      token,
    );
    assert.equal(detailAfterLiquidation.status, 200);
    assert.equal(detailAfterLiquidation.data.coTheXoa, true);
    assert.equal(detailAfterLiquidation.data.coDuLieuLichSu, true);
    assert.ok(cs.maChiSo > 0 && sc.maSuCo > 0);

    const delLiquidatedRoom = await apiJson(
      baseUrl,
      'DELETE',
      `/api/phong/${maPhong2}`,
      undefined,
      token,
    );
    assert.equal(delLiquidatedRoom.status, 200);
    assert.equal(delLiquidatedRoom.data.ok, true);

    const bankTxAfter = await prisma.giaoDichNganHang.findUnique({
      where: { maGiaoDich: bankTx.maGiaoDich },
    });
    assert.ok(bankTxAfter);
    assert.equal(bankTxAfter.maThanhToan, null);
  });

  it('CRUD dịch vụ đầy đủ: sửa trực tiếp tên/cách tính (đồng bộ hợp đồng & phiếu nháp), chọn hàng loạt phòng, dùng lại & xóa giữ lịch sử công tơ', async () => {
    const { tk, token } = await createAccountWithToken(
      '0933330001',
      'Chủ Trọ Dịch Vụ CRUD',
      VaiTro.CHU_TRO,
    );
    const { tk: tenantTk } = await createAccountWithToken(
      '0933330003',
      'Khách Thuê A9',
      VaiTro.KHACH_THUE,
    );
    const { token: otherToken } = await createAccountWithToken(
      '0933330002',
      'Chủ Trọ Khác 2',
      VaiTro.CHU_TRO,
    );
    const house = await apiJson(
      baseUrl,
      'POST',
      '/api/nha-tro',
      { tenNhaTro: 'Trọ Đầy Đủ', diaChi: '1 Trần Hưng Đạo', ngayLapPhieu: 1 },
      token,
    );
    const maNhaTro = house.data.maNhaTro as number;
    assert.equal(house.data.soPhong, 0);
    assert.equal(house.data.soDichVu, 0);
    assert.equal(house.data.soKhoanThuChi, 0);
    assert.equal(house.data.soThongBao, 0);
    assert.equal(house.data.soPhongDangThue, 0);
    assert.equal(house.data.soPhongGiuCho, 0);
    assert.equal(house.data.coTheXoa, true);

    const otherHouse = await apiJson(
      baseUrl,
      'POST',
      '/api/nha-tro',
      { tenNhaTro: 'Trọ Ngoài', diaChi: '2 Lê Lợi', ngayLapPhieu: 1 },
      otherToken,
    );
    const otherRoomRes = await apiJson(
      baseUrl,
      'POST',
      `/api/nha-tro/${otherHouse.data.maNhaTro as number}/phong`,
      { tenPhong: 'X1', khuDay: 'Dãy 1', soNguoiToiDa: 2, giaThueNiemYet: 2_000_000 },
      otherToken,
    );
    const otherHd = await prisma.hopDong.create({
      data: {
        maPhong: (otherRoomRes.data.danhSachPhong as Array<{ maPhong: number }>)[0]!.maPhong,
        ngayBatDau: new Date('2026-10-01'),
        ngayKetThuc: new Date('2027-10-01'),
        giaThue: 2_000_000,
        tienCoc: 2_000_000,
        trangThai: 'DANG_HIEU_LUC',
      },
    });

    const roomRes = await apiJson(
      baseUrl,
      'POST',
      `/api/nha-tro/${maNhaTro}/phong`,
      { tenPhong: 'A9', khuDay: 'Dãy 1', soNguoiToiDa: 3, giaThueNiemYet: 2_500_000, soLuong: 2 },
      token,
    );
    const rooms = roomRes.data.danhSachPhong as Array<{ maPhong: number; tenPhong: string }>;
    const phong1Id = rooms[0]!.maPhong;
    const phong2Id = rooms[1]!.maPhong;

    await prisma.phong.updateMany({
      where: { maPhong: { in: [phong1Id, phong2Id] } },
      data: { trangThai: TrangThaiPhong.DANG_THUE },
    });

    const hd1 = await prisma.hopDong.create({
      data: {
        maPhong: phong1Id,
        ngayBatDau: new Date('2026-10-01'),
        ngayKetThuc: new Date('2027-10-01'),
        giaThue: 2_500_000,
        tienCoc: 2_500_000,
        trangThai: 'DANG_HIEU_LUC',
        thanhVien: {
          create: [
            { maTaiKhoan: tenantTk.maTaiKhoan, hoTen: 'Khách A9 1', laNguoiDungTen: true },
            { hoTen: 'Khách A9 2', laNguoiDungTen: false },
          ],
        },
      },
    });
    const hd2 = await prisma.hopDong.create({
      data: {
        maPhong: phong2Id,
        ngayBatDau: new Date('2026-10-01'),
        ngayKetThuc: new Date('2027-10-01'),
        giaThue: 2_500_000,
        tienCoc: 2_500_000,
        trangThai: 'DANG_HIEU_LUC',
        thanhVien: {
          create: [{ hoTen: 'Khách A10', laNguoiDungTen: true }],
        },
      },
    });

    // Từ chối nếu chọn hợp đồng thuộc nhà trọ khác (400 HOP_DONG_KHONG_HOP_LE)
    const crossContractCreate = await apiJson(
      baseUrl,
      'POST',
      `/api/nha-tro/${maNhaTro}/dich-vu`,
      {
        tenDichVu: 'Điện',
        loaiDichVu: LoaiDichVu.DIEN,
        cachTinh: CachTinhDichVu.THEO_CHI_SO,
        donViTinh: 'kWh',
        donGia: 3_500,
        apDungMaHopDong: [otherHd.maHopDong],
      },
      token,
    );
    assert.equal(crossContractCreate.status, 400);
    assert.equal(
      (crossContractCreate.data.error as { code: string }).code,
      'HOP_DONG_KHONG_HOP_LE',
    );

    // Tạo Nước theo số suất & áp dụng hàng loạt cho cả hd1, hd2
    const nuocCreate = await apiJson(
      baseUrl,
      'POST',
      `/api/nha-tro/${maNhaTro}/dich-vu`,
      {
        tenDichVu: 'Nước theo số suất',
        loaiDichVu: LoaiDichVu.NUOC,
        cachTinh: CachTinhDichVu.THEO_SO_SUAT,
        donViTinh: 'người/tháng',
        donGia: 100_000,
        apDungMaHopDong: [hd1.maHopDong, hd2.maHopDong],
      },
      token,
    );
    assert.equal(nuocCreate.status, 201);
    const maNuoc = nuocCreate.data.maDichVu as number;
    assert.equal(nuocCreate.data.soHopDongDangApDung, 2);

    // Kiểm tra hd1 được gán đúng soSuat = 2 người, ghi nhật ký + thông báo cho tenantTk
    const hd1Link = await prisma.dichVuHopDong.findUniqueOrThrow({
      where: { maHopDong_maDichVu: { maHopDong: hd1.maHopDong, maDichVu: maNuoc } },
    });
    assert.equal(hd1Link.soSuat, 2);
    const tenantNotiCount = await prisma.thongBaoNguoiNhan.count({
      where: { maTaiKhoan: tenantTk.maTaiKhoan },
    });
    assert.equal(tenantNotiCount, 1);

    // Lập 1 phiếu ĐÃ PHÁT HÀNH và 1 phiếu NHÁP dùng Nước theo số suất
    const issuedWaterInv = await prisma.phieuBaoPhi.create({
      data: {
        maHopDong: hd1.maHopDong,
        loaiPhieu: 'DINH_KY',
        kyThang: '2026-11',
        trangThai: 'DA_PHAT_HANH',
        ngayPhatHanh: new Date('2026-11-01'),
        chiTietPhieu: {
          create: {
            maDichVu: maNuoc,
            loaiKhoan: 'DICH_VU',
            noiDung: 'Nước theo số suất',
            soLuong: 2,
            donGia: 100_000,
            soTien: 200_000,
          },
        },
      },
    });
    const draftWaterInv = await prisma.phieuBaoPhi.create({
      data: {
        maHopDong: hd1.maHopDong,
        loaiPhieu: 'DINH_KY',
        kyThang: '2026-12',
        trangThai: 'NHAP',
        chiTietPhieu: {
          create: {
            maDichVu: maNuoc,
            loaiKhoan: 'DICH_VU',
            noiDung: 'Nước theo số suất',
            soLuong: 2,
            donGia: 100_000,
            soTien: 200_000,
          },
        },
      },
    });

    // Sửa trực tiếp tên ("Nước"), cách tính (THEO_CHI_SO), giá (18_000), và bỏ chọn hd2 ([hd1])
    const editedNuoc = await apiJson(
      baseUrl,
      'PATCH',
      `/api/dich-vu/${maNuoc}`,
      {
        tenDichVu: 'Nước',
        cachTinh: CachTinhDichVu.THEO_CHI_SO,
        donViTinh: 'm3',
        donGia: 18_000,
        lyDo: 'Chuyển nước sang công tơ',
        apDungMaHopDong: [hd1.maHopDong],
      },
      token,
    );
    assert.equal(editedNuoc.status, 200);
    assert.equal(editedNuoc.data.tenDichVu, 'Nước');
    assert.equal(editedNuoc.data.cachTinh, CachTinhDichVu.THEO_CHI_SO);
    assert.equal(editedNuoc.data.donViTinh, 'm³');
    assert.equal(editedNuoc.data.soHopDongDangApDung, 1);
    assert.ok(Array.isArray(editedNuoc.data.phongThieuChiSoBanDau));
    assert.equal((editedNuoc.data.phongThieuChiSoBanDau as string[]).length, 1);

    // Phiếu NHÁP được đồng bộ tên mới ("Nước") và KHÔNG bị ghi đè về 0đ dù cách tính dịch vụ vừa đổi sang công tơ
    const draftAfterEdit = await apiJson(
      baseUrl,
      'GET',
      `/api/phieu-bao-phi/${draftWaterInv.maPhieu}`,
      undefined,
      token,
    );
    assert.equal(draftAfterEdit.status, 200);
    const draftLines = draftAfterEdit.data.chiTietPhieu as Array<{
      noiDung: string;
      soTien: number;
      thieuChiSo: boolean;
    }>;
    assert.equal(draftLines[0]!.noiDung, 'Nước');
    assert.equal(draftLines[0]!.soTien, 200_000);
    assert.equal(draftLines[0]!.thieuChiSo, false);

    // Phiếu ĐÃ PHÁT HÀNH vẫn giữ nguyên tên lịch sử
    const issuedLineAfter = await prisma.chiTietPhieu.findFirstOrThrow({
      where: { maPhieu: issuedWaterInv.maPhieu },
    });
    assert.equal(issuedLineAfter.noiDung, 'Nước theo số suất');

    // Kiểm tra xóa Điện đã phát hành phiếu có chỉ số công tơ: giữ lịch sử, không mất ảnh & không mất chỉ số cũ/khóa BAN_DAU
    const dienCreate = await apiJson(
      baseUrl,
      'POST',
      `/api/nha-tro/${maNhaTro}/dich-vu`,
      {
        tenDichVu: 'Điện',
        loaiDichVu: LoaiDichVu.DIEN,
        cachTinh: CachTinhDichVu.THEO_CHI_SO,
        donViTinh: 'kWh',
        donGia: 3_500,
        apDungMaHopDong: [hd1.maHopDong],
      },
      token,
    );
    assert.equal(dienCreate.status, 201);
    const maDien = dienCreate.data.maDichVu as number;

    const meterRec = await prisma.chiSoDienNuoc.create({
      data: {
        maPhong: phong1Id,
        loaiGhiNhan: 'DINH_KY',
        kyThang: '2026-10',
        ngayGhi: new Date('2026-10-31'),
        chiSoDien: 150,
        hinhAnhDien: ['/uploads/chi-so/test-dien.jpg'],
      },
    });
    const issuedDienInv = await prisma.phieuBaoPhi.create({
      data: {
        maHopDong: hd1.maHopDong,
        loaiPhieu: 'DINH_KY',
        kyThang: '2026-10',
        trangThai: 'DA_PHAT_HANH',
        ngayPhatHanh: new Date('2026-11-01'),
        chiTietPhieu: {
          create: {
            maDichVu: maDien,
            maChiSo: meterRec.maChiSo,
            chiSoCu: 100,
            chiSoMoi: 150,
            loaiKhoan: 'DICH_VU',
            noiDung: 'Điện - Tháng 10/2026',
            soLuong: 50,
            donGia: 3_500,
            soTien: 175_000,
          },
        },
      },
    });

    const delDien = await apiJson(baseUrl, 'DELETE', `/api/dich-vu/${maDien}`, undefined, token);
    assert.equal(delDien.status, 200);
    assert.equal(delDien.data.ok, true);
    assert.equal(delDien.data.soHopDongDaGo, 1);

    // Chi tiết phiếu đã phát hành giữ nguyên số tiền + suy luận được loaiDichVu = DIEN + ảnh công tơ
    const issuedDienDetail = await apiJson(
      baseUrl,
      'GET',
      `/api/phieu-bao-phi/${issuedDienInv.maPhieu}`,
      undefined,
      token,
    );
    assert.equal(issuedDienDetail.status, 200);
    const issuedDienLine = (
      issuedDienDetail.data.chiTietPhieu as Array<{
        maDichVu: number | null;
        loaiDichVu: string | null;
        soTien: number;
        hinhAnhCongTo: string[];
      }>
    )[0]!;
    assert.equal(issuedDienLine.maDichVu, null);
    assert.equal(issuedDienLine.loaiDichVu, LoaiDichVu.DIEN);
    assert.equal(issuedDienLine.soTien, 175_000);
    assert.deepEqual(issuedDienLine.hinhAnhCongTo, ['/uploads/chi-so/test-dien.jpg']);

    // Chỉ số ban đầu vẫn khóa và chỉ số cũ kỳ tiếp theo vẫn là 150 dù dịch vụ Điện cũ đã xóa
    const hdDetail = await apiJson(baseUrl, 'GET', `/api/hop-dong/${hd1.maHopDong}`, undefined, token);
    assert.equal(hdDetail.status, 200);
    assert.equal(hdDetail.data.coTheSuaChiSoDienBanDau, false);

    const { resolveContractOldMeterReadingInTx } = await import(
      '../src/modules/phieu-bao-phi/phieu-bao-phi.calc.js'
    );
    const prevMeterAfterDelete = await resolveContractOldMeterReadingInTx(
      prisma,
      hd1.maHopDong,
      LoaiDichVu.DIEN,
    );
    assert.equal(prevMeterAfterDelete, 150);

    // Kiểm tra listDichVu trả đủ danhSach và phongDangThue
    const listRes = await apiJson(
      baseUrl,
      'GET',
      `/api/nha-tro/${maNhaTro}/dich-vu`,
      undefined,
      token,
    );
    assert.equal(listRes.status, 200);
    assert.equal((listRes.data.phongDangThue as unknown[]).length, 2);
    assert.ok(tk.maTaiKhoan > 0);
  });

  it('đồng thời tạo 2 dịch vụ Điện chỉ cho 1 thành công, xóa dịch vụ công tơ dọn dòng nháp chưa chốt và chặn 403 xóa chéo phòng/nhà trọ', async () => {
    const owner = await createAccountWithToken('0933330001', 'Chủ trọ Race B', VaiTro.CHU_TRO);
    const stranger = await createAccountWithToken('0933330002', 'Chủ trọ Ngoài B', VaiTro.CHU_TRO);

    const houseRes = await apiJson(
      baseUrl,
      'POST',
      '/api/nha-tro',
      { tenNhaTro: 'Nhà B2', diaChi: '12 Đường B2', ngayLapPhieu: 1, soNgayHanThanhToan: 5 },
      owner.token,
    );
    assert.equal(houseRes.status, 201);
    const maNhaTro = Number(houseRes.data.maNhaTro);

    const roomRes = await apiJson(
      baseUrl,
      'POST',
      `/api/nha-tro/${maNhaTro}/phong`,
      { tenPhong: 'B201', khuDay: 'Dãy B', soNguoiToiDa: 2, giaThueNiemYet: 2_500_000 },
      owner.token,
    );
    assert.equal(roomRes.status, 201);
    const maPhong = Number((roomRes.data.danhSachPhong as Array<{ maPhong: number }>)[0]!.maPhong);

    // Đồng thời tạo 2 dịch vụ Điện -> đúng 1 cái 201, 1 cái 409
    const [dien1, dien2] = await Promise.all([
      apiJson(
        baseUrl,
        'POST',
        `/api/nha-tro/${maNhaTro}/dich-vu`,
        {
          tenDichVu: 'Điện 1',
          loaiDichVu: LoaiDichVu.DIEN,
          cachTinh: CachTinhDichVu.THEO_CHI_SO,
          donViTinh: 'kWh',
          donGia: 3_500,
        },
        owner.token,
      ),
      apiJson(
        baseUrl,
        'POST',
        `/api/nha-tro/${maNhaTro}/dich-vu`,
        {
          tenDichVu: 'Điện 2',
          loaiDichVu: LoaiDichVu.DIEN,
          cachTinh: CachTinhDichVu.THEO_CHI_SO,
          donViTinh: 'kWh',
          donGia: 3_800,
        },
        owner.token,
      ),
    ]);
    assert.deepEqual([dien1.status, dien2.status].sort((a, b) => a - b), [201, 409]);

    const activeDienId = Number((dien1.status === 201 ? dien1 : dien2).data.maDichVu);
    await prisma.phong.update({ where: { maPhong }, data: { trangThai: TrangThaiPhong.DANG_THUE } });
    const hd = await prisma.hopDong.create({
      data: {
        maPhong,
        ngayBatDau: new Date('2026-09-01'),
        ngayKetThuc: new Date('2027-09-01'),
        giaThue: 2_500_000,
        tienCoc: 2_500_000,
        trangThai: 'DANG_HIEU_LUC',
        dichVuHopDong: { create: [{ maDichVu: activeDienId, soSuat: 1 }] },
      },
    });
    await prisma.chiSoDienNuoc.createMany({
      data: [
        {
          maPhong,
          maHopDong: hd.maHopDong,
          loaiGhiNhan: 'BAN_DAU',
          ngayGhi: new Date('2026-09-01'),
          chiSoDien: 100,
        },
        {
          maPhong,
          maHopDong: hd.maHopDong,
          loaiGhiNhan: 'DINH_KY',
          kyThang: '2026-10',
          ngayGhi: new Date('2026-10-31'),
          chiSoDien: 140,
        },
      ],
    });
    const draftMeasured = await prisma.phieuBaoPhi.create({
      data: {
        maHopDong: hd.maHopDong,
        loaiPhieu: 'DINH_KY',
        kyThang: '2026-11',
        trangThai: 'NHAP',
        chiTietPhieu: {
          create: {
            maDichVu: activeDienId,
            loaiKhoan: 'DICH_VU',
            noiDung: 'Điện',
            chiSoCu: 100,
            chiSoMoi: 140,
            soLuong: 40,
            donGia: 3_500,
            soTien: 140_000,
          },
        },
      },
    });
    const draftUnmeasured = await prisma.phieuBaoPhi.create({
      data: {
        maHopDong: hd.maHopDong,
        loaiPhieu: 'DINH_KY',
        kyThang: '2026-12',
        trangThai: 'NHAP',
        chiTietPhieu: {
          create: {
            maDichVu: activeDienId,
            loaiKhoan: 'DICH_VU',
            noiDung: 'Điện',
            chiSoCu: 140,
            chiSoMoi: null,
            soLuong: 0,
            donGia: 3_500,
            soTien: 0,
          },
        },
      },
    });

    const delActive = await apiJson(baseUrl, 'DELETE', `/api/dich-vu/${activeDienId}`, undefined, owner.token);
    assert.equal(delActive.status, 200);

    const measuredLinesAfter = await prisma.chiTietPhieu.findMany({
      where: { maPhieu: draftMeasured.maPhieu },
    });
    assert.equal(measuredLinesAfter.length, 1);
    assert.equal(measuredLinesAfter[0]!.maDichVu, null);
    assert.equal(Number(measuredLinesAfter[0]!.soTien), 140_000);

    const unmeasuredLinesAfter = await prisma.chiTietPhieu.findMany({
      where: { maPhieu: draftUnmeasured.maPhieu },
    });
    assert.equal(unmeasuredLinesAfter.length, 0);

    // Chặn 403 khi chủ trọ khác xóa phòng hoặc xóa nhà trọ
    const delRoom403 = await apiJson(baseUrl, 'DELETE', `/api/phong/${maPhong}`, undefined, stranger.token);
    assert.equal(delRoom403.status, 403);
    const delHouse403 = await apiJson(baseUrl, 'DELETE', `/api/nha-tro/${maNhaTro}`, undefined, stranger.token);
    assert.equal(delHouse403.status, 403);
  });

  it('2.3.1.10 Xóa hàng loạt phòng: nguyên khối, chặn phòng đang thuê/giữ chỗ/khác nhà trọ, xóa sạch lịch sử và giữ GIAODICHNGANHANG', async () => {
    const owner = await createAccountWithToken('0933330001', 'Chủ trọ Batch Delete', VaiTro.CHU_TRO);
    const stranger = await createAccountWithToken('0933330002', 'Chủ trọ Ngoài Batch', VaiTro.CHU_TRO);

    const houseARes = await apiJson(
      baseUrl,
      'POST',
      '/api/nha-tro',
      { tenNhaTro: 'Trọ Batch A', diaChi: '10 Đường Batch', ngayLapPhieu: 1 },
      owner.token,
    );
    assert.equal(houseARes.status, 201);
    const maNhaTroA = Number(houseARes.data.maNhaTro);

    const houseBRes = await apiJson(
      baseUrl,
      'POST',
      '/api/nha-tro',
      { tenNhaTro: 'Trọ Batch B', diaChi: '20 Đường Batch', ngayLapPhieu: 1 },
      owner.token,
    );
    assert.equal(houseBRes.status, 201);
    const maNhaTroB = Number(houseBRes.data.maNhaTro);

    const roomsARes = await apiJson(
      baseUrl,
      'POST',
      `/api/nha-tro/${maNhaTroA}/phong`,
      {
        tenPhong: 'B',
        khuDay: 'Dãy 1',
        soNguoiToiDa: 2,
        giaThueNiemYet: 2_000_000,
        soLuong: 5,
      },
      owner.token,
    );
    assert.equal(roomsARes.status, 201);
    const roomsA = roomsARes.data.danhSachPhong as Array<{ maPhong: number; tenPhong: string }>;
    const [r1, r2, r3, r4, r5] = roomsA.map((r) => r.maPhong) as [number, number, number, number, number];

    const roomsBRes = await apiJson(
      baseUrl,
      'POST',
      `/api/nha-tro/${maNhaTroB}/phong`,
      {
        tenPhong: 'KhacNha',
        khuDay: 'Dãy 1',
        soNguoiToiDa: 2,
        giaThueNiemYet: 2_000_000,
      },
      owner.token,
    );
    assert.equal(roomsBRes.status, 201);
    const rb1 = Number((roomsBRes.data.danhSachPhong as Array<{ maPhong: number }>)[0]!.maPhong);

    // R3: TAM_NGUNG có lịch sử thanh lý + GIAODICHNGANHANG
    const liqHd = await prisma.hopDong.create({
      data: {
        maPhong: r3,
        ngayBatDau: new Date('2026-08-01'),
        ngayKetThuc: new Date('2027-07-31'),
        ngayChamDut: new Date('2026-10-31'),
        giaThue: 2_000_000,
        tienCoc: 2_000_000,
        trangThai: 'DA_THANH_LY',
      },
    });
    const inv = await prisma.phieuBaoPhi.create({
      data: {
        maHopDong: liqHd.maHopDong,
        loaiPhieu: 'THANH_LY',
        kyThang: '2026-10',
        trangThai: 'DA_PHAT_HANH',
      },
    });
    const tt = await prisma.thanhToan.create({
      data: {
        maPhieu: inv.maPhieu,
        hinhThuc: 'CHUYEN_KHOAN',
        soTien: 1_500_000,
        trangThai: 'DA_XAC_NHAN',
        thoiDiemXacNhan: new Date('2026-10-31'),
      },
    });
    const bankTx = await prisma.giaoDichNganHang.create({
      data: {
        maTaiKhoan: owner.tk.maTaiKhoan,
        maThanhToan: tt.maThanhToan,
        maGiaoDichNganHang: 'BANK-BATCH-KEEP',
        soTien: 1_500_000,
        thoiDiemGiaoDich: new Date('2026-10-31'),
        noiDungChuyenKhoan: 'TT batch phong B3',
        trangThaiDoiChieu: 'DA_KHOP',
      },
    });
    await prisma.phong.update({ where: { maPhong: r3 }, data: { trangThai: TrangThaiPhong.TAM_NGUNG } });

    // R4: DA_GIU_CHO, R5: DANG_THUE có hợp đồng hiệu lực
    await apiJson(
      baseUrl,
      'POST',
      `/api/phong/${r4}/giu-cho`,
      { ghiChuGiuCho: 'Giữ chỗ test batch' },
      owner.token,
    );
    await prisma.phong.update({ where: { maPhong: r5 }, data: { trangThai: TrangThaiPhong.DANG_THUE } });
    await prisma.hopDong.create({
      data: {
        maPhong: r5,
        ngayBatDau: new Date('2026-11-01'),
        ngayKetThuc: new Date('2027-10-31'),
        giaThue: 2_000_000,
        tienCoc: 2_000_000,
        trangThai: 'DANG_HIEU_LUC',
      },
    });

    // Kiểm tra listPhong gắn đúng coDuLieuLichSu
    const listBefore = await apiJson(
      baseUrl,
      'GET',
      `/api/nha-tro/${maNhaTroA}/phong`,
      undefined,
      owner.token,
    );
    assert.equal(listBefore.status, 200);
    const byId = new Map(
      (listBefore.data.danhSach as Array<{ maPhong: number; coDuLieuLichSu?: boolean }>).map((p) => [
        p.maPhong,
        p,
      ]),
    );
    assert.equal(byId.get(r1)?.coDuLieuLichSu, false);
    assert.equal(byId.get(r2)?.coDuLieuLichSu, false);
    assert.equal(byId.get(r3)?.coDuLieuLichSu, true);

    // Chặn khi có phòng DANG_THUE -> nguyên khối không xóa R1
    const failRented = await apiJson(
      baseUrl,
      'POST',
      `/api/nha-tro/${maNhaTroA}/phong/xoa-hang-loat`,
      { maPhongList: [r1, r5] },
      owner.token,
    );
    assert.equal(failRented.status, 409);
    assert.equal((failRented.data.error as { code: string }).code, 'PHONG_DANG_THUE');
    assert.ok(await prisma.phong.findUnique({ where: { maPhong: r1 } }));

    // Chặn khi có phòng DA_GIU_CHO -> nguyên khối không xóa R1
    const failHeld = await apiJson(
      baseUrl,
      'POST',
      `/api/nha-tro/${maNhaTroA}/phong/xoa-hang-loat`,
      { maPhongList: [r1, r4] },
      owner.token,
    );
    assert.equal(failHeld.status, 409);
    assert.equal((failHeld.data.error as { code: string }).code, 'PHONG_DA_GIU_CHO');
    assert.ok(await prisma.phong.findUnique({ where: { maPhong: r1 } }));

    // Chặn khi có phòng thuộc nhà trọ khác -> 404, không xóa R1
    const failOtherHouse = await apiJson(
      baseUrl,
      'POST',
      `/api/nha-tro/${maNhaTroA}/phong/xoa-hang-loat`,
      { maPhongList: [r1, rb1] },
      owner.token,
    );
    assert.equal(failOtherHouse.status, 404);
    assert.equal((failOtherHouse.data.error as { code: string }).code, 'KHONG_TIM_THAY_PHONG');
    assert.ok(await prisma.phong.findUnique({ where: { maPhong: r1 } }));

    // Chặn 403 khi chủ trọ khác gọi
    const fail403 = await apiJson(
      baseUrl,
      'POST',
      `/api/nha-tro/${maNhaTroA}/phong/xoa-hang-loat`,
      { maPhongList: [r1] },
      stranger.token,
    );
    assert.equal(fail403.status, 403);
    assert.ok(await prisma.phong.findUnique({ where: { maPhong: r1 } }));

    // Xóa thành công 3 phòng hợp lệ (R1, R2 TRONG + R3 TAM_NGUNG có lịch sử), khử trùng lặp R1
    const deleteOk = await apiJson(
      baseUrl,
      'POST',
      `/api/nha-tro/${maNhaTroA}/phong/xoa-hang-loat`,
      { maPhongList: [r3, r1, r2, r1] },
      owner.token,
    );
    assert.equal(deleteOk.status, 200);
    assert.equal(deleteOk.data.ok, true);
    assert.equal(deleteOk.data.deletedCount, 3);
    assert.deepEqual(deleteOk.data.deletedIds, [r1, r2, r3].sort((a, b) => a - b));

    const remainingA = await prisma.phong.findMany({
      where: { maNhaTro: maNhaTroA },
      select: { maPhong: true },
    });
    assert.deepEqual(
      remainingA.map((r) => r.maPhong).sort((a, b) => a - b),
      [r4, r5].sort((a, b) => a - b),
    );
    assert.equal(await prisma.hopDong.findUnique({ where: { maHopDong: liqHd.maHopDong } }), null);

    const bankTxAfter = await prisma.giaoDichNganHang.findUnique({
      where: { maGiaoDich: bankTx.maGiaoDich },
    });
    assert.ok(bankTxAfter);
    assert.equal(bankTxAfter.maThanhToan, null);
  });

  it('2.3.1.9 Tạo nhà trọ kèm tạo nhanh danh sách phòng tuần tự Dãy/Tầng/Phòng và lọc/xếp hạng Tầng trệt', async () => {
    const owner = await createAccountWithToken('0933330001', 'Chủ trọ Quick Rooms', VaiTro.CHU_TRO);

    // 1. Chỉ có tầng trệt (soTangMoiDay = 0): 2 dãy x 3 phòng = 6 phòng, mặc định soNguoiToiDa = 2
    const groundRes = await apiJson(
      baseUrl,
      'POST',
      '/api/nha-tro',
      {
        tenNhaTro: 'Trọ Tầng Trệt',
        diaChi: '12 Nguyễn Huệ, Q1',
        ngayLapPhieu: 1,
        soNgayHanThanhToan: 5,
        khoiTaoPhong: {
          soDay: 2,
          soTangMoiDay: 0,
          soPhongMoiTang: 3,
          dienTich: 20.5,
          giaThueNiemYet: 3_000_000,
        },
      },
      owner.token,
    );
    assert.equal(groundRes.status, 201);
    assert.equal(groundRes.data.soPhong, 6);
    const groundHouseId = Number(groundRes.data.maNhaTro);

    const groundRoomsRes = await apiJson(
      baseUrl,
      'GET',
      `/api/nha-tro/${groundHouseId}/phong`,
      undefined,
      owner.token,
    );
    assert.equal(groundRoomsRes.status, 200);
    const groundRooms = groundRoomsRes.data.danhSach as Array<{
      tenPhong: string;
      khuDay: string;
      dienTich: number | null;
      soNguoiToiDa: number;
      giaThueNiemYet: number;
      trangThai: TrangThaiPhong;
    }>;
    assert.deepEqual(
      groundRooms.map((r) => `${r.khuDay}:${r.tenPhong}`),
      ['Dãy A:A1', 'Dãy A:A2', 'Dãy A:A3', 'Dãy B:B1', 'Dãy B:B2', 'Dãy B:B3'],
    );
    assert.ok(
      groundRooms.every(
        (r) =>
          r.dienTich === 20.5 &&
          r.soNguoiToiDa === 2 &&
          r.giaThueNiemYet === 3_000_000 &&
          r.trangThai === TrangThaiPhong.TRONG,
      ),
    );

    // 2. Có tầng lầu (soTangMoiDay = 1 -> Tầng trệt + Tầng 1): 2 dãy x 2 tầng x 2 phòng = 8 phòng
    const multiRes = await apiJson(
      baseUrl,
      'POST',
      '/api/nha-tro',
      {
        tenNhaTro: 'Trọ Đa Tầng',
        diaChi: '34 Lê Lợi, Q1',
        ngayLapPhieu: 5,
        khoiTaoPhong: {
          soDay: 2,
          soTangMoiDay: 1,
          soPhongMoiTang: 2,
          dienTich: null,
          giaThueNiemYet: 2_500_000,
        },
      },
      owner.token,
    );
    assert.equal(multiRes.status, 201);
    assert.equal(multiRes.data.soPhong, 8);
    const multiHouseId = Number(multiRes.data.maNhaTro);

    const multiRoomsRes = await apiJson(
      baseUrl,
      'GET',
      `/api/nha-tro/${multiHouseId}/phong`,
      undefined,
      owner.token,
    );
    assert.equal(multiRoomsRes.status, 200);
    const multiRooms = multiRoomsRes.data.danhSach as Array<{
      tenPhong: string;
      khuDay: string;
      dienTich: number | null;
      soNguoiToiDa: number;
      giaThueNiemYet: number;
    }>;
    assert.deepEqual(multiRoomsRes.data.khuDayList, [
      'Dãy A - Tầng trệt',
      'Dãy A - Tầng 1',
      'Dãy B - Tầng trệt',
      'Dãy B - Tầng 1',
    ]);
    assert.deepEqual(
      multiRooms.map((r) => `${r.khuDay}:${r.tenPhong}`),
      [
        'Dãy A - Tầng trệt:A01',
        'Dãy A - Tầng trệt:A02',
        'Dãy A - Tầng 1:A03',
        'Dãy A - Tầng 1:A04',
        'Dãy B - Tầng trệt:B01',
        'Dãy B - Tầng trệt:B02',
        'Dãy B - Tầng 1:B03',
        'Dãy B - Tầng 1:B04',
      ],
    );
    assert.ok(
      multiRooms.every(
        (r) => r.dienTich === null && r.soNguoiToiDa === 2 && r.giaThueNiemYet === 2_500_000,
      ),
    );

    // Kiểm tra lọc phân cấp: lọc theo Dãy trả về cả Tầng trệt + Tầng 1; lọc cụ thể từng tầng trả đúng tầng
    const filterDayARes = await apiJson(
      baseUrl,
      'GET',
      `/api/nha-tro/${multiHouseId}/phong?khuDay=${encodeURIComponent('Dãy A')}`,
      undefined,
      owner.token,
    );
    assert.equal(filterDayARes.status, 200);
    assert.deepEqual(
      (filterDayARes.data.danhSach as Array<{ tenPhong: string }>).map((r) => r.tenPhong),
      ['A01', 'A02', 'A03', 'A04'],
    );

    const filterFloor1Res = await apiJson(
      baseUrl,
      'GET',
      `/api/nha-tro/${multiHouseId}/phong?khuDay=${encodeURIComponent('Dãy A - Tầng 1')}`,
      undefined,
      owner.token,
    );
    assert.equal(filterFloor1Res.status, 200);
    assert.deepEqual(
      (filterFloor1Res.data.danhSach as Array<{ tenPhong: string }>).map((r) => r.tenPhong),
      ['A03', 'A04'],
    );

    // 3. Vượt quá 200 phòng: 5 x (3 + 1) x 11 = 220 -> 400 và nguyên khối không tạo nhà trọ
    const overLimitRes = await apiJson(
      baseUrl,
      'POST',
      '/api/nha-tro',
      {
        tenNhaTro: 'Trọ Quá Giới Hạn',
        diaChi: '99 Hai Bà Trưng, Q1',
        ngayLapPhieu: 1,
        khoiTaoPhong: {
          soDay: 5,
          soTangMoiDay: 3,
          soPhongMoiTang: 11,
          giaThueNiemYet: 2_000_000,
        },
      },
      owner.token,
    );
    assert.equal(overLimitRes.status, 400);
    const orphanHouse = await prisma.nhaTro.findFirst({
      where: { maTaiKhoan: owner.tk.maTaiKhoan, tenNhaTro: 'Trọ Quá Giới Hạn' },
    });
    assert.equal(orphanHouse, null);

    // 4. Không gửi khoiTaoPhong -> tương thích ngược, soPhong = 0
    const emptyRes = await apiJson(
      baseUrl,
      'POST',
      '/api/nha-tro',
      {
        tenNhaTro: 'Trọ Trống Tương Thích',
        diaChi: '56 Pasteur, Q1',
        ngayLapPhieu: 1,
      },
      owner.token,
    );
    assert.equal(emptyRes.status, 201);
    assert.equal(emptyRes.data.soPhong, 0);
  });

  it('PATCH /api/nha-tro/:maNhaTro/phong/doi-ten-day đổi tên dãy nhiều tầng + tiền tố phòng an toàn & rollback khi trùng', async () => {
    const owner = await createAccountWithToken('0933330098', 'Chủ Trọ Đổi Dãy', VaiTro.CHU_TRO);
    const created = await apiJson(
      baseUrl,
      'POST',
      '/api/nha-tro',
      {
        tenNhaTro: 'Trọ Đổi Dãy',
        diaChi: '12 Nguyễn Văn Cừ, Q5',
        ngayLapPhieu: 5,
        khoiTaoPhong: {
          soDay: 2,
          soTangMoiDay: 1,
          soPhongMoiTang: 2,
          giaThueNiemYet: 2_500_000,
        },
      },
      owner.token,
    );
    assert.equal(created.status, 201);
    const maNhaTro = Number(created.data.maNhaTro);

    const listInit = await apiJson(
      baseUrl,
      'GET',
      `/api/nha-tro/${maNhaTro}/phong`,
      undefined,
      owner.token,
    );
    const roomsInit = listInit.data.danhSach as Array<{
      maPhong: number;
      tenPhong: string;
      khuDay: string;
    }>;
    const roomA01 = roomsInit.find((r) => r.tenPhong === 'A01')!;
    const roomA03 = roomsInit.find((r) => r.tenPhong === 'A03')!;

    // Đánh dấu A03 là đang thuê để đảm bảo đổi tên dãy & tiền tố vẫn giữ nguyên hợp đồng
    await prisma.phong.update({
      where: { maPhong: roomA03.maPhong },
      data: { trangThai: TrangThaiPhong.DANG_THUE },
    });
    await prisma.hopDong.create({
      data: {
        maPhong: roomA03.maPhong,
        ngayBatDau: new Date('2026-11-01'),
        ngayKetThuc: new Date('2027-10-31'),
        giaThue: 2_500_000,
        tienCoc: 2_500_000,
        trangThai: 'DANG_HIEU_LUC',
      },
    });

    // 1. Trùng tên với Dãy B -> 409 và rollback toàn bộ (Dãy A giữ nguyên)
    const conflictRes = await apiJson(
      baseUrl,
      'PATCH',
      `/api/nha-tro/${maNhaTro}/phong/doi-ten-day`,
      { tenDayCu: 'Dãy A', tenDayMoi: 'Khu Trước', tienToPhongMoi: 'B' },
      owner.token,
    );
    assert.equal(conflictRes.status, 409);
    assert.equal((conflictRes.data.error as { code: string }).code, 'TEN_PHONG_DA_TON_TAI');
    const a01Still = await prisma.phong.findUnique({ where: { maPhong: roomA01.maPhong } });
    assert.equal(a01Still?.khuDay, 'Dãy A - Tầng trệt');
    assert.equal(a01Still?.tenPhong, 'A01');

    // 2. Sai định dạng chứa " - " hoặc không đổi gì -> 400
    const badSepRes = await apiJson(
      baseUrl,
      'PATCH',
      `/api/nha-tro/${maNhaTro}/phong/doi-ten-day`,
      { tenDayCu: 'Dãy A', tenDayMoi: 'Khu A - Tầng 1' },
      owner.token,
    );
    assert.equal(badSepRes.status, 400);

    const noopRes = await apiJson(
      baseUrl,
      'PATCH',
      `/api/nha-tro/${maNhaTro}/phong/doi-ten-day`,
      { tenDayCu: 'Dãy A', tenDayMoi: 'Dãy A' },
      owner.token,
    );
    assert.equal(noopRes.status, 400);

    // 3. Dãy không tồn tại -> 404
    const notFoundRes = await apiJson(
      baseUrl,
      'PATCH',
      `/api/nha-tro/${maNhaTro}/phong/doi-ten-day`,
      { tenDayCu: 'Dãy Z', tenDayMoi: 'Dãy K' },
      owner.token,
    );
    assert.equal(notFoundRes.status, 404);

    // 4. Đổi tên Dãy A -> Khu Trước kèm đổi tiền tố phòng A -> K thành công đồng bộ cả 2 tầng
    const renameOk = await apiJson(
      baseUrl,
      'PATCH',
      `/api/nha-tro/${maNhaTro}/phong/doi-ten-day`,
      { tenDayCu: 'Dãy A', tenDayMoi: 'Khu Trước', tienToPhongMoi: 'K' },
      owner.token,
    );
    assert.equal(renameOk.status, 200);
    assert.equal(renameOk.data.soPhongCapNhat, 4);
    assert.equal(renameOk.data.soPhongDoiTen, 4);

    const listAfter = await apiJson(
      baseUrl,
      'GET',
      `/api/nha-tro/${maNhaTro}/phong`,
      undefined,
      owner.token,
    );
    const roomsAfter = listAfter.data.danhSach as Array<{
      maPhong: number;
      tenPhong: string;
      khuDay: string;
      trangThai: string;
    }>;
    assert.deepEqual(listAfter.data.khuDayList, [
      'Dãy B - Tầng trệt',
      'Dãy B - Tầng 1',
      'Khu Trước - Tầng trệt',
      'Khu Trước - Tầng 1',
    ]);
    assert.deepEqual(
      roomsAfter
        .filter((r) => r.khuDay.startsWith('Khu Trước'))
        .map((r) => `${r.khuDay}:${r.tenPhong}`),
      [
        'Khu Trước - Tầng trệt:K01',
        'Khu Trước - Tầng trệt:K02',
        'Khu Trước - Tầng 1:K03',
        'Khu Trước - Tầng 1:K04',
      ],
    );
    const k03 = roomsAfter.find((r) => r.tenPhong === 'K03')!;
    assert.equal(k03.trangThai, TrangThaiPhong.DANG_THUE);

    // 5. Đổi tiền tố nội bộ có trùng chéo trong cùng dãy (vd K01, K02 và một phòng chữ-số khác) không bị P2002:
    // Tạo thêm 1 phòng K05 ở Khu Trước rồi đổi tên ngược nhẹ bằng cách chỉ đổi K01 -> K02 thì không,
    // nhưng kiểm tra đổi chữ hoa/thường K -> KT- và ngược lại hoạt động sạch sẽ
    const caseSwitchOk = await apiJson(
      baseUrl,
      'PATCH',
      `/api/nha-tro/${maNhaTro}/phong/doi-ten-day`,
      { tenDayCu: 'Khu Trước', tenDayMoi: 'Khu Trước', tienToPhongMoi: 'KT-' },
      owner.token,
    );
    assert.equal(caseSwitchOk.status, 200);
    assert.equal(caseSwitchOk.data.soPhongDoiTen, 4);

    // 6. Test Va chạm nội bộ (phòng tên K04 tồn tại sẵn trong dãy khác/cùng dãy)
    const createSpecial = await apiJson(
      baseUrl,
      'POST',
      `/api/nha-tro/${maNhaTro}/phong`,
      {
        tenPhong: 'K04',
        khuDay: 'Khu Trước - Tầng trệt',
        soNguoiToiDa: 2,
        giaThueNiemYet: 2_500_000,
        soLuong: 1,
      },
      owner.token,
    );
    assert.equal(createSpecial.status, 201);
    // Đổi tiền tố từ KT- -> K khiến KT-04 -> K04 sẽ đụng chính phòng K04 đã tồn tại -> 409!
    const intraConflict = await apiJson(
      baseUrl,
      'PATCH',
      `/api/nha-tro/${maNhaTro}/phong/doi-ten-day`,
      { tenDayCu: 'Khu Trước', tenDayMoi: 'Khu Trước', tienToPhongMoi: 'K' },
      owner.token,
    );
    assert.equal(intraConflict.status, 409);

    const specialId = Number((createSpecial.data.danhSachPhong as Array<{ maPhong: number }>)[0]!.maPhong);
    await prisma.phong.delete({ where: { maPhong: specialId } });

    // 7. Chỉ đổi tên dãy mà không đổi tiền tố tên phòng
    const renameOnlyDay = await apiJson(
      baseUrl,
      'PATCH',
      `/api/nha-tro/${maNhaTro}/phong/doi-ten-day`,
      { tenDayCu: 'Khu Trước', tenDayMoi: 'Khu A' },
      owner.token,
    );
    assert.equal(renameOnlyDay.status, 200);
    assert.equal(renameOnlyDay.data.soPhongCapNhat, 4);
    assert.equal(renameOnlyDay.data.soPhongDoiTen, 0);
  });

  it('Đợt 1 — Điều chỉnh giá thuê hàng loạt (TANG_GIAM, DAT_GIA_MOI, cập nhật hợp đồng, bỏ qua thanh lý, thông báo & rollback)', async () => {
    const owner = await createAccountWithToken('0933330001', 'Chủ Trọ Giá', VaiTro.CHU_TRO);
    const tenant = await createAccountWithToken('0933330002', 'Khách Đang Thuê', VaiTro.KHACH_THUE);
    const liqTenant = await createAccountWithToken('0933330003', 'Khách Thanh Lý', VaiTro.KHACH_THUE);

    const created = await apiJson(
      baseUrl,
      'POST',
      '/api/nha-tro',
      {
        tenNhaTro: 'Nhà trọ Điều Chỉnh Giá',
        diaChi: '88 Lê Lợi',
        ngayLapPhieu: 5,
        khoiTaoPhong: {
          soDay: 1,
          soTangMoiDay: 0,
          soPhongMoiTang: 3,
          giaThueNiemYet: 2_500_000,
        },
      },
      owner.token,
    );
    assert.equal(created.status, 201);
    const maNhaTro = Number(created.data.maNhaTro);

    const listInit = await apiJson(baseUrl, 'GET', `/api/nha-tro/${maNhaTro}/phong`, undefined, owner.token);
    const rooms = listInit.data.danhSach as Array<{ maPhong: number; tenPhong: string }>;
    const p1 = rooms[0]!;
    const p2 = rooms[1]!;
    const p3 = rooms[2]!;

    // P1: đang thuê, hợp đồng hiệu lực; P2: đang thanh lý -> phải bị bỏ qua cập nhật HĐ & thông báo; P3: trống
    await prisma.phong.updateMany({
      where: { maPhong: { in: [p1.maPhong, p2.maPhong] } },
      data: { trangThai: TrangThaiPhong.DANG_THUE },
    });
    const activeHd = await prisma.hopDong.create({
      data: {
        maPhong: p1.maPhong,
        ngayBatDau: new Date('2026-10-01'),
        ngayKetThuc: new Date('2027-09-30'),
        giaThue: 2_500_000,
        tienCoc: 2_500_000,
        trangThai: 'DANG_HIEU_LUC',
        thanhVien: {
          create: {
            taiKhoan: { connect: { maTaiKhoan: tenant.tk.maTaiKhoan } },
            hoTen: tenant.tk.hoTen,
            laNguoiDungTen: true,
          },
        },
      },
    });
    const liqHd = await prisma.hopDong.create({
      data: {
        maPhong: p2.maPhong,
        ngayBatDau: new Date('2026-10-01'),
        ngayKetThuc: new Date('2027-09-30'),
        giaThue: 2_500_000,
        tienCoc: 2_500_000,
        trangThai: 'DANG_HIEU_LUC',
        thanhVien: {
          create: {
            taiKhoan: { connect: { maTaiKhoan: liqTenant.tk.maTaiKhoan } },
            hoTen: liqTenant.tk.hoTen,
            laNguoiDungTen: true,
          },
        },
      },
    });
    // Tạo phiếu thanh lý gắn với liqHd để đánh dấu hợp đồng đang thanh lý
    await prisma.phieuBaoPhi.create({
      data: {
        maHopDong: liqHd.maHopDong,
        loaiPhieu: 'THANH_LY',
        kyThang: '2026-12',
        hanThanhToan: new Date('2026-12-10'),
        trangThai: 'NHAP',
      },
    });

    // 1. Giảm sâu quá mức -> lỗi 400 và rollback hoàn toàn (không phòng nào đổi giá)
    const badRes = await apiJson(
      baseUrl,
      'PATCH',
      `/api/nha-tro/${maNhaTro}/phong/dieu-chinh-gia`,
      {
        maPhongList: [p1.maPhong, p2.maPhong, p3.maPhong],
        kieuDieuChinh: 'TANG_GIAM',
        giaTri: -3_000_000,
      },
      owner.token,
    );
    assert.equal(badRes.status, 400);
    const p1Still = await prisma.phong.findUnique({ where: { maPhong: p1.maPhong } });
    assert.equal(Number(p1Still?.giaThueNiemYet), 2_500_000);

    // 2. Tăng +200.000 đồng, áp dụng cho hợp đồng đang thuê & gửi thông báo
    const incRes = await apiJson(
      baseUrl,
      'PATCH',
      `/api/nha-tro/${maNhaTro}/phong/dieu-chinh-gia`,
      {
        maPhongList: [p1.maPhong, p2.maPhong, p3.maPhong],
        kieuDieuChinh: 'TANG_GIAM',
        giaTri: 200_000,
        apDungHopDongDangThue: true,
        lyDo: 'Điều chỉnh giá định kỳ',
        tieuDeThongBao: 'Thông báo giá thuê mới',
      },
      owner.token,
    );
    assert.equal(incRes.status, 200);
    assert.equal(incRes.data.soPhongCapNhat, 3);
    assert.equal(incRes.data.soHopDongCapNhat, 1);
    assert.equal(incRes.data.boQuaHopDongThanhLy, 1);
    assert.equal(incRes.data.soNguoiNhanThongBao, 1);

    const [p1After, p2After, p3After, activeHdAfter, liqHdAfter, logs, notifs, liqNotifs] = await Promise.all([
      prisma.phong.findUnique({ where: { maPhong: p1.maPhong } }),
      prisma.phong.findUnique({ where: { maPhong: p2.maPhong } }),
      prisma.phong.findUnique({ where: { maPhong: p3.maPhong } }),
      prisma.hopDong.findUnique({ where: { maHopDong: activeHd.maHopDong } }),
      prisma.hopDong.findUnique({ where: { maHopDong: liqHd.maHopDong } }),
      prisma.nhatKyThayDoi.findMany({ where: { maDoiTuong: activeHd.maHopDong } }),
      prisma.thongBaoNguoiNhan.findMany({ where: { maTaiKhoan: tenant.tk.maTaiKhoan } }),
      prisma.thongBaoNguoiNhan.findMany({ where: { maTaiKhoan: liqTenant.tk.maTaiKhoan } }),
    ]);
    assert.equal(Number(p1After?.giaThueNiemYet), 2_700_000);
    assert.equal(Number(p2After?.giaThueNiemYet), 2_700_000);
    assert.equal(Number(p3After?.giaThueNiemYet), 2_700_000);
    assert.equal(Number(activeHdAfter?.giaThue), 2_700_000);
    assert.equal(Number(liqHdAfter?.giaThue), 2_500_000);
    assert.ok(logs.length >= 1);
    assert.equal(notifs.length, 1);
    assert.equal(liqNotifs.length, 0);

    // 3. Đặt giá mới cho riêng phòng trống P3
    const setRes = await apiJson(
      baseUrl,
      'PATCH',
      `/api/nha-tro/${maNhaTro}/phong/dieu-chinh-gia`,
      {
        maPhongList: [p3.maPhong],
        kieuDieuChinh: 'DAT_GIA_MOI',
        giaTri: 3_100_000,
        apDungHopDongDangThue: false,
      },
      owner.token,
    );
    assert.equal(setRes.status, 200);
    assert.equal(setRes.data.soPhongCapNhat, 1);
    const p3Final = await prisma.phong.findUnique({ where: { maPhong: p3.maPhong } });
    assert.equal(Number(p3Final?.giaThueNiemYet), 3_100_000);
  });

  it('Đợt 3 — listPhong trả tên khách & số thành viên đang ở, tìm không dấu theo tên khách và getPhongDetail trả SĐT liên hệ', async () => {
    const owner = await createAccountWithToken('0933330001', 'Chủ Trọ Tra Cứu', VaiTro.CHU_TRO);
    const tenant = await createAccountWithToken('0933330002', 'Nguyễn Văn An', VaiTro.KHACH_THUE);

    const created = await apiJson(
      baseUrl,
      'POST',
      '/api/nha-tro',
      {
        tenNhaTro: 'Nhà trọ Tìm Khách',
        diaChi: '12 Nguyễn Văn Cừ',
        ngayLapPhieu: 1,
        khoiTaoPhong: {
          soDay: 1,
          soTangMoiDay: 0,
          soPhongMoiTang: 2,
          giaThueNiemYet: 2_400_000,
        },
      },
      owner.token,
    );
    assert.equal(created.status, 201);
    const maNhaTro = Number(created.data.maNhaTro);

    const listInit = await apiJson(baseUrl, 'GET', `/api/nha-tro/${maNhaTro}/phong`, undefined, owner.token);
    const rooms = listInit.data.danhSach as Array<{ maPhong: number; tenPhong: string }>;
    const p1 = rooms[0]!;
    const p2 = rooms[1]!;

    await prisma.phong.update({
      where: { maPhong: p1.maPhong },
      data: { trangThai: TrangThaiPhong.DANG_THUE },
    });
    await prisma.hopDong.create({
      data: {
        maPhong: p1.maPhong,
        ngayBatDau: new Date('2026-11-01'),
        ngayKetThuc: new Date('2027-10-31'),
        giaThue: 2_400_000,
        tienCoc: 2_400_000,
        trangThai: 'DANG_HIEU_LUC',
        thanhVien: {
          create: [
            {
              taiKhoan: { connect: { maTaiKhoan: tenant.tk.maTaiKhoan } },
              hoTen: 'Nguyễn Văn An',
              laNguoiDungTen: true,
            },
            {
              hoTen: 'Lê Văn Cường',
              laNguoiDungTen: false,
            },
          ],
        },
      },
    });

    const fullList = await apiJson(baseUrl, 'GET', `/api/nha-tro/${maNhaTro}/phong`, undefined, owner.token);
    assert.equal(fullList.status, 200);
    const listedRooms = fullList.data.danhSach as Array<{
      maPhong: number;
      nguoiDungTen?: string | null;
      soThanhVienDangO?: number;
    }>;
    const room1 = listedRooms.find((r) => r.maPhong === p1.maPhong)!;
    const room2 = listedRooms.find((r) => r.maPhong === p2.maPhong)!;
    assert.equal(room1.nguoiDungTen, 'Nguyễn Văn An');
    assert.equal(room1.soThanhVienDangO, 2);
    assert.equal(room2.nguoiDungTen, null);
    assert.equal(room2.soThanhVienDangO, 0);

    // Tìm tiếng Việt không dấu theo tên người đứng tên và thành viên ở cùng
    const bySigner = await apiJson(
      baseUrl,
      'GET',
      `/api/nha-tro/${maNhaTro}/phong?tuKhoa=${encodeURIComponent('van an')}`,
      undefined,
      owner.token,
    );
    assert.equal((bySigner.data.danhSach as Array<{ maPhong: number }>).length, 1);
    assert.equal((bySigner.data.danhSach as Array<{ maPhong: number }>)[0]!.maPhong, p1.maPhong);

    const byMember = await apiJson(
      baseUrl,
      'GET',
      `/api/nha-tro/${maNhaTro}/phong?tuKhoa=${encodeURIComponent('cuong')}`,
      undefined,
      owner.token,
    );
    assert.equal((byMember.data.danhSach as Array<{ maPhong: number }>).length, 1);
    assert.equal((byMember.data.danhSach as Array<{ maPhong: number }>)[0]!.maPhong, p1.maPhong);

    const detailRes = await apiJson(baseUrl, 'GET', `/api/phong/${p1.maPhong}`, undefined, owner.token);
    assert.equal(detailRes.status, 200);
    assert.equal(
      (detailRes.data.hopDongHienTai as { soDienThoaiNguoiDungTen?: string | null })
        .soDienThoaiNguoiDungTen,
      '0933330002',
    );
  });

  it('DELETE /api/nha-tro/:id xóa nhà trọ có lịch sử thanh lý, KHOANTHUCHI, THONGBAO và giữ GIAODICHNGANHANG', async () => {
    const owner = await createAccountWithToken('0933330001', 'Chủ trọ Xóa Nhà', VaiTro.CHU_TRO);
    const houseRes = await apiJson(
      baseUrl,
      'POST',
      '/api/nha-tro',
      { tenNhaTro: 'Nhà Trọ Sắp Xóa', diaChi: '99 Xóa Nhà', ngayLapPhieu: 15, soNgayHanThanhToan: 5 },
      owner.token,
    );
    assert.equal(houseRes.status, 201);
    const maNhaTro = Number(houseRes.data.maNhaTro);

    const roomRes = await apiJson(
      baseUrl,
      'POST',
      `/api/nha-tro/${maNhaTro}/phong`,
      { tenPhong: 'X1', khuDay: 'Dãy 1', soNguoiToiDa: 2, giaThueNiemYet: 2_000_000 },
      owner.token,
    );
    assert.equal(roomRes.status, 201);
    const maPhong = (roomRes.data.danhSachPhong as Array<{ maPhong: number }>)[0]!.maPhong;

    const hd = await prisma.hopDong.create({
      data: {
        maPhong,
        ngayBatDau: new Date('2026-10-01'),
        ngayKetThuc: new Date('2027-10-01'),
        giaThue: 2_000_000,
        tienCoc: 2_000_000,
        trangThai: 'DA_THANH_LY',
        ngayChamDut: new Date('2026-11-30'),
      },
    });
    const inv = await prisma.phieuBaoPhi.create({
      data: {
        maHopDong: hd.maHopDong,
        loaiPhieu: 'THANH_LY',
        kyThang: '2026-11',
        trangThai: 'DA_PHAT_HANH',
      },
    });
    const tt = await prisma.thanhToan.create({
      data: {
        maPhieu: inv.maPhieu,
        hinhThuc: 'CHUYEN_KHOAN',
        soTien: 2_000_000,
        trangThai: 'DA_XAC_NHAN',
        thoiDiemXacNhan: new Date('2026-11-30'),
      },
    });
    const bankTx = await prisma.giaoDichNganHang.create({
      data: {
        maTaiKhoan: owner.tk.maTaiKhoan,
        maThanhToan: tt.maThanhToan,
        maGiaoDichNganHang: 'BANK-HOUSE-DEL-01',
        soTien: 2_000_000,
        thoiDiemGiaoDich: new Date('2026-11-30'),
        noiDungChuyenKhoan: 'TT nha tro xoa',
        trangThaiDoiChieu: 'DA_KHOP',
      },
    });
    await prisma.khoanThuChi.create({
      data: {
        maNhaTro,
        loai: 'CHI',
        noiDung: 'Sửa ống nước trước khi xóa',
        soTien: 120_000,
        ngayPhatSinh: new Date('2026-11-15'),
      },
    });
    await prisma.thongBao.create({
      data: {
        maNhaTro,
        loaiThongBao: 'CHUNG',
        tieuDe: 'Thông báo cũ',
        noiDung: 'Sẽ xóa theo nhà trọ',
        nguoiNhan: { create: [{ maTaiKhoan: owner.tk.maTaiKhoan }] },
      },
    });

    const delHouse = await apiJson(baseUrl, 'DELETE', `/api/nha-tro/${maNhaTro}`, undefined, owner.token);
    assert.equal(delHouse.status, 200);
    assert.equal(delHouse.data.ok, true);

    assert.equal(await prisma.nhaTro.findUnique({ where: { maNhaTro } }), null);
    assert.equal(await prisma.khoanThuChi.count({ where: { maNhaTro } }), 0);
    assert.equal(await prisma.thongBao.count({ where: { maNhaTro } }), 0);

    const bankTxAfter = await prisma.giaoDichNganHang.findUnique({
      where: { maGiaoDich: bankTx.maGiaoDich },
    });
    assert.ok(bankTxAfter);
    assert.equal(bankTxAfter.maThanhToan, null);
  });

  it('kiểm tra trùng tên nhà trọ / dịch vụ thông minh, bắt buộc lý do sửa giá & thông báo khách thuê', async () => {
    const owner = await createAccountWithToken('0933330001', 'Chủ Trọ Kiểm Trùng', VaiTro.CHU_TRO);
    const tenant = await createAccountWithToken('0933330002', 'Khách Thuê B1', VaiTro.KHACH_THUE);
    const otherOwner = await createAccountWithToken('0933330003', 'Chủ Trọ Khác B', VaiTro.CHU_TRO);

    const hRes = await apiJson(
      baseUrl,
      'POST',
      '/api/nha-tro',
      { tenNhaTro: 'Nhà trọ Hoa Mai', diaChi: '12 Đường A', ngayLapPhieu: 15 },
      owner.token,
    );
    assert.equal(hRes.status, 201);
    const maNhaTro = hRes.data.maNhaTro as number;

    const dupHouseCreate = await apiJson(
      baseUrl,
      'POST',
      '/api/nha-tro',
      { tenNhaTro: '  nhà   TRỌ hoa mai ', diaChi: '34 Đường B', ngayLapPhieu: 10 },
      owner.token,
    );
    assert.equal(dupHouseCreate.status, 409);

    const h2Res = await apiJson(
      baseUrl,
      'POST',
      '/api/nha-tro',
      { tenNhaTro: 'Nhà trọ Hoa Lan', diaChi: '56 Đường C', ngayLapPhieu: 10 },
      owner.token,
    );
    assert.equal(h2Res.status, 201);
    const dupHouseUpdate = await apiJson(
      baseUrl,
      'PATCH',
      `/api/nha-tro/${h2Res.data.maNhaTro as number}`,
      { tenNhaTro: 'NHÀ   trọ hoa MAI' },
      owner.token,
    );
    assert.equal(dupHouseUpdate.status, 409);

    const roomRes = await apiJson(
      baseUrl,
      'POST',
      `/api/nha-tro/${maNhaTro}/phong`,
      { tenPhong: 'P101', khuDay: 'Dãy A - Tầng 1', soNguoiToiDa: 2, giaThueNiemYet: 2_000_000 },
      owner.token,
    );
    const maPhong = (roomRes.data.danhSachPhong as Array<{ maPhong: number }>)[0]!.maPhong;

    const svcWifiRac = await apiJson(
      baseUrl,
      'POST',
      `/api/nha-tro/${maNhaTro}/dich-vu`,
      {
        tenDichVu: 'Wifi + Rác',
        loaiDichVu: LoaiDichVu.KHAC,
        cachTinh: CachTinhDichVu.CO_DINH_THANG,
        donViTinh: 'phòng',
        donGia: 100_000,
      },
      owner.token,
    );
    assert.equal(svcWifiRac.status, 201);
    const maSvc1 = svcWifiRac.data.maDichVu as number;

    for (const duplicateName of ['rác , WIFI', 'Wifi và Rác', '  WIFI / rác ']) {
      const dupRes = await apiJson(
        baseUrl,
        'POST',
        `/api/nha-tro/${maNhaTro}/dich-vu`,
        {
          tenDichVu: duplicateName,
          loaiDichVu: LoaiDichVu.KHAC,
          cachTinh: CachTinhDichVu.CO_DINH_THANG,
          donViTinh: 'phòng',
          donGia: 50_000,
        },
        owner.token,
      );
      assert.equal(dupRes.status, 409);
      assert.equal((dupRes.data.error as { code: string }).code, 'TEN_DICH_VU_DA_TON_TAI');
    }

    const svcXe = await apiJson(
      baseUrl,
      'POST',
      `/api/nha-tro/${maNhaTro}/dich-vu`,
      {
        tenDichVu: 'Gửi xe',
        loaiDichVu: LoaiDichVu.KHAC,
        cachTinh: CachTinhDichVu.THEO_SO_SUAT,
        donViTinh: 'xe',
        donGia: 80_000,
      },
      owner.token,
    );
    assert.equal(svcXe.status, 201);
    const dupEditSvc = await apiJson(
      baseUrl,
      'PATCH',
      `/api/dich-vu/${svcXe.data.maDichVu as number}`,
      { tenDichVu: 'Rác & Wifi' },
      owner.token,
    );
    assert.equal(dupEditSvc.status, 409);

    const activeHd = await prisma.hopDong.create({
      data: {
        maPhong,
        ngayBatDau: new Date('2026-10-01'),
        ngayKetThuc: new Date('2027-09-30'),
        giaThue: 2_000_000,
        tienCoc: 2_000_000,
        trangThai: 'DANG_HIEU_LUC',
        dichVuHopDong: { create: [{ maDichVu: maSvc1, soSuat: 1 }] },
        thanhVien: {
          create: {
            taiKhoan: { connect: { maTaiKhoan: tenant.tk.maTaiKhoan } },
            hoTen: tenant.tk.hoTen,
            laNguoiDungTen: true,
          },
        },
      },
    });
    assert.ok(activeHd.maHopDong);

    // Chặn người khác vẫn giữ 403 trước khi đòi lý do
    const forbiddenEdit = await apiJson(
      baseUrl,
      'PATCH',
      `/api/dich-vu/${maSvc1}`,
      { donGia: 120_000 },
      otherOwner.token,
    );
    assert.equal(forbiddenEdit.status, 403);

    const missingReasonSvc = await apiJson(
      baseUrl,
      'PATCH',
      `/api/dich-vu/${maSvc1}`,
      { donGia: 120_000 },
      owner.token,
    );
    assert.equal(missingReasonSvc.status, 400);
    assert.equal(
      (missingReasonSvc.data.error as { code: string }).code,
      'THIEU_LY_DO_DIEU_CHINH',
    );

    const okEditSvc = await apiJson(
      baseUrl,
      'PATCH',
      `/api/dich-vu/${maSvc1}`,
      { donGia: 120_000, lyDo: 'Nhà mạng tăng gói cước' },
      owner.token,
    );
    assert.equal(okEditSvc.status, 200);

    const svcNotifs = await prisma.thongBaoNguoiNhan.findMany({
      where: { maTaiKhoan: tenant.tk.maTaiKhoan },
      include: { thongBao: true },
    });
    assert.equal(svcNotifs.length, 1);
    assert.match(svcNotifs[0]!.thongBao.noiDung, /Nhà mạng tăng gói cước/);
  });

  it('tạo nhiều tầng cùng lúc, CRUD dãy/tầng (đổi tên & xóa), và bắt buộc lý do + tự thông báo khi điều chỉnh giá thuê', async () => {
    const owner = await createAccountWithToken('0933330001', 'Chủ Trọ Dãy Tầng', VaiTro.CHU_TRO);
    const tenant = await createAccountWithToken('0933330002', 'Khách Thuê P1', VaiTro.KHACH_THUE);

    const hRes = await apiJson(
      baseUrl,
      'POST',
      '/api/nha-tro',
      { tenNhaTro: 'Nhà trọ Đa Tầng', diaChi: '88 Đường D', ngayLapPhieu: 15 },
      owner.token,
    );
    const maNhaTro = hRes.data.maNhaTro as number;

    const multiCreate = await apiJson(
      baseUrl,
      'POST',
      `/api/nha-tro/${maNhaTro}/phong`,
      {
        tenPhong: 'A01',
        khuDay: 'Dãy A - Tầng 1',
        danhSachKhuDay: ['Dãy A - Tầng 1', 'Dãy A - Tầng 2'],
        laDayMoi: true,
        laTangMoi: true,
        soLuong: 2,
        soNguoiToiDa: 2,
        giaThueNiemYet: 2_500_000,
      },
      owner.token,
    );
    assert.equal(multiCreate.status, 201);
    assert.equal(multiCreate.data.soLuongDaTao, 4);
    const createdRooms = multiCreate.data.danhSachPhong as Array<{
      maPhong: number;
      tenPhong: string;
      khuDay: string;
    }>;
    assert.deepEqual(
      createdRooms.map((r) => `${r.tenPhong}@${r.khuDay}`),
      [
        'A01@Dãy A - Tầng 1',
        'A02@Dãy A - Tầng 1',
        'A03@Dãy A - Tầng 2',
        'A04@Dãy A - Tầng 2',
      ],
    );

    const dupDay = await apiJson(
      baseUrl,
      'POST',
      `/api/nha-tro/${maNhaTro}/phong`,
      {
        tenPhong: 'B01',
        khuDay: '  dãy   a ',
        laDayMoi: true,
        soLuong: 1,
        soNguoiToiDa: 2,
        giaThueNiemYet: 2_500_000,
      },
      owner.token,
    );
    assert.equal(dupDay.status, 409);
    assert.equal((dupDay.data.error as { code: string }).code, 'TEN_DAY_DA_TON_TAI');

    const dupFloor = await apiJson(
      baseUrl,
      'POST',
      `/api/nha-tro/${maNhaTro}/phong`,
      {
        tenPhong: 'A05',
        khuDay: 'Dãy A - tầng   1',
        laTangMoi: true,
        soLuong: 1,
        soNguoiToiDa: 2,
        giaThueNiemYet: 2_500_000,
      },
      owner.token,
    );
    assert.equal(dupFloor.status, 409);
    assert.equal((dupFloor.data.error as { code: string }).code, 'TEN_TANG_DA_TON_TAI');

    const dupRoom = await apiJson(
      baseUrl,
      'POST',
      `/api/nha-tro/${maNhaTro}/phong`,
      {
        tenPhong: ' a01 ',
        khuDay: 'Dãy B - Tầng 1',
        laDayMoi: true,
        laTangMoi: true,
        soLuong: 1,
        soNguoiToiDa: 2,
        giaThueNiemYet: 2_500_000,
      },
      owner.token,
    );
    assert.equal(dupRoom.status, 409);
    assert.equal((dupRoom.data.error as { code: string }).code, 'TEN_PHONG_DA_TON_TAI');

    // Gán hợp đồng cho phòng A01 (Tầng 1) để kiểm tra chặn xóa tầng đang thuê và tự thông báo điều chỉnh giá
    await prisma.phong.update({
      where: { maPhong: createdRooms[0]!.maPhong },
      data: { trangThai: TrangThaiPhong.DANG_THUE },
    });
    await prisma.hopDong.create({
      data: {
        maPhong: createdRooms[0]!.maPhong,
        ngayBatDau: new Date('2026-10-01'),
        ngayKetThuc: new Date('2027-09-30'),
        giaThue: 2_500_000,
        tienCoc: 2_500_000,
        trangThai: 'DANG_HIEU_LUC',
        thanhVien: {
          create: {
            taiKhoan: { connect: { maTaiKhoan: tenant.tk.maTaiKhoan } },
            hoTen: tenant.tk.hoTen,
            laNguoiDungTen: true,
          },
        },
      },
    });

    const adjMissingReason = await apiJson(
      baseUrl,
      'PATCH',
      `/api/nha-tro/${maNhaTro}/phong/dieu-chinh-gia`,
      {
        maPhongList: [createdRooms[0]!.maPhong],
        kieuDieuChinh: 'TANG_GIAM',
        giaTri: 100_000,
        apDungHopDongDangThue: true,
      },
      owner.token,
    );
    assert.equal(adjMissingReason.status, 400);

    // Chỉ đổi giá niêm yết (apDungHopDongDangThue: false) -> không đổi hợp đồng và không gửi thông báo
    const adjListedOnly = await apiJson(
      baseUrl,
      'PATCH',
      `/api/nha-tro/${maNhaTro}/phong/dieu-chinh-gia`,
      {
        maPhongList: [createdRooms[0]!.maPhong],
        kieuDieuChinh: 'TANG_GIAM',
        giaTri: 100_000,
        apDungHopDongDangThue: false,
      },
      owner.token,
    );
    assert.equal(adjListedOnly.status, 200);
    assert.equal(adjListedOnly.data.soHopDongCapNhat, 0);
    assert.equal(adjListedOnly.data.soNguoiNhanThongBao, 0);
    const silentNotifsCount = await prisma.thongBaoNguoiNhan.count({
      where: { maTaiKhoan: tenant.tk.maTaiKhoan },
    });
    assert.equal(silentNotifsCount, 0);

    // Bật apDungHopDongDangThue: true -> tự động gửi thông báo cho khách thuê kèm lý do
    const adjAutoNotify = await apiJson(
      baseUrl,
      'PATCH',
      `/api/nha-tro/${maNhaTro}/phong/dieu-chinh-gia`,
      {
        maPhongList: [createdRooms[0]!.maPhong],
        kieuDieuChinh: 'TANG_GIAM',
        giaTri: 50_000,
        apDungHopDongDangThue: true,
        lyDo: 'Nâng cấp hành lang',
      },
      owner.token,
    );
    assert.equal(adjAutoNotify.status, 200);
    assert.equal(adjAutoNotify.data.soHopDongCapNhat, 1);
    assert.equal(adjAutoNotify.data.soNguoiNhanThongBao, 1);
    const rentNotifs = await prisma.thongBaoNguoiNhan.findMany({
      where: { maTaiKhoan: tenant.tk.maTaiKhoan },
      include: { thongBao: true },
    });
    assert.equal(rentNotifs.length, 1);
    assert.match(rentNotifs[0]!.thongBao.noiDung, /Nâng cấp hành lang/);

    // Đổi tên tầng: chặn trùng & cho phép đổi sang tên mới
    const conflictTang = await apiJson(
      baseUrl,
      'PATCH',
      `/api/nha-tro/${maNhaTro}/phong/doi-ten-tang`,
      { tenDay: 'Dãy A', tenTangCu: 'Tầng 2', tenTangMoi: ' tầng  1 ' },
      owner.token,
    );
    assert.equal(conflictTang.status, 409);

    const renameTangRes = await apiJson(
      baseUrl,
      'PATCH',
      `/api/nha-tro/${maNhaTro}/phong/doi-ten-tang`,
      { tenDay: 'Dãy A', tenTangCu: 'Tầng 2', tenTangMoi: 'Lầu 2' },
      owner.token,
    );
    assert.equal(renameTangRes.status, 200);
    assert.equal(renameTangRes.data.soPhongCapNhat, 2);

    // Xóa tầng có phòng đang thuê -> 409 PHONG_DANG_THUE; xóa tầng trống (Lầu 2) -> 200 (2 phòng)
    const delOccupiedFloor = await apiJson(
      baseUrl,
      'POST',
      `/api/nha-tro/${maNhaTro}/phong/xoa-khu-vuc`,
      { tenDay: 'Dãy A', tenTang: 'Tầng 1' },
      owner.token,
    );
    assert.equal(delOccupiedFloor.status, 409);
    assert.equal((delOccupiedFloor.data.error as { code: string }).code, 'PHONG_DANG_THUE');

    const delEmptyFloor = await apiJson(
      baseUrl,
      'POST',
      `/api/nha-tro/${maNhaTro}/phong/xoa-khu-vuc`,
      { tenDay: 'Dãy A', tenTang: 'Lầu 2' },
      owner.token,
    );
    assert.equal(delEmptyFloor.status, 200);
    assert.equal(delEmptyFloor.data.deletedCount, 2);

    // Tạo thêm Dãy B trống -> thử đổi tên trùng Dãy A -> 409; xóa toàn bộ Dãy B -> 200
    await apiJson(
      baseUrl,
      'POST',
      `/api/nha-tro/${maNhaTro}/phong`,
      { tenPhong: 'B01', khuDay: 'Dãy B', soLuong: 1, soNguoiToiDa: 2, giaThueNiemYet: 2_000_000 },
      owner.token,
    );
    const conflictDayRename = await apiJson(
      baseUrl,
      'PATCH',
      `/api/nha-tro/${maNhaTro}/phong/doi-ten-day`,
      { tenDayCu: 'Dãy B', tenDayMoi: ' dãy  a ' },
      owner.token,
    );
    assert.equal(conflictDayRename.status, 409);

    const delEmptyDay = await apiJson(
      baseUrl,
      'POST',
      `/api/nha-tro/${maNhaTro}/phong/xoa-khu-vuc`,
      { tenDay: 'Dãy B' },
      owner.token,
    );
    assert.equal(delEmptyDay.status, 200);
    assert.equal(delEmptyDay.data.deletedCount, 1);
  });

  it('W2-4 (#6-F11, #6-F13): kiểm tra laDayMoi trên mọi danhSachKhuDay, renameDay chuẩn hóa khoảng trắng kép, updateDichVu không gửi 2 thông báo cho phòng mới thêm & deleteDichVu bỏ qua HĐ thanh lý', async () => {
    const owner = await createAccountWithToken('0933330001', 'Chủ Trọ W2 B', VaiTro.CHU_TRO);
    const t1 = await createAccountWithToken('0933330002', 'Khách W2 B1', VaiTro.KHACH_THUE);
    const t2 = await createAccountWithToken('0933330003', 'Khách W2 B2', VaiTro.KHACH_THUE);
    const t3 = await createAccountWithToken('0933330004', 'Khách W2 B3', VaiTro.KHACH_THUE);

    const hRes = await apiJson(
      baseUrl,
      'POST',
      '/api/nha-tro',
      { tenNhaTro: 'Nhà W2 B', diaChi: '12 Đường B', ngayLapPhieu: 1, soNgayHanThanhToan: 5 },
      owner.token,
    );
    assert.equal(hRes.status, 201);
    const maNhaTro = hRes.data.maNhaTro as number;

    const r1 = await apiJson(
      baseUrl,
      'POST',
      `/api/nha-tro/${maNhaTro}/phong`,
      { tenPhong: 'A01', khuDay: 'Dãy A - Tầng trệt', soLuong: 1, soNguoiToiDa: 2, giaThueNiemYet: 2_000_000 },
      owner.token,
    );
    assert.equal(r1.status, 201);

    // 1. laDayMoi: true phải kiểm tra cả danhSachKhuDay[1], không chỉ [0]
    const dupSecondZone = await apiJson(
      baseUrl,
      'POST',
      `/api/nha-tro/${maNhaTro}/phong`,
      {
        tenPhong: 'M01',
        khuDay: 'Dãy Mới - Tầng trệt',
        danhSachKhuDay: ['Dãy Mới - Tầng trệt', 'dãy  a - Tầng 1'],
        laDayMoi: true,
        soLuong: 1,
        soNguoiToiDa: 2,
        giaThueNiemYet: 2_000_000,
      },
      owner.token,
    );
    assert.equal(dupSecondZone.status, 409);
    assert.equal((dupSecondZone.data.error as { code: string }).code, 'TEN_DAY_DA_TON_TAI');

    // 2. renameDay chuẩn hóa khoảng trắng kép ở tienToPhongMoi -> chặn trùng với "K M01"
    await apiJson(
      baseUrl,
      'POST',
      `/api/nha-tro/${maNhaTro}/phong`,
      { tenPhong: 'K M01', khuDay: 'Dãy K', soLuong: 1, soNguoiToiDa: 2, giaThueNiemYet: 2_000_000 },
      owner.token,
    );
    const dupPrefixSpaces = await apiJson(
      baseUrl,
      'PATCH',
      `/api/nha-tro/${maNhaTro}/phong/doi-ten-day`,
      { tenDayCu: 'Dãy A', tenDayMoi: 'Dãy X', tienToPhongMoi: 'K   M ' },
      owner.token,
    );
    assert.equal(dupPrefixSpaces.status, 409);
    assert.equal((dupPrefixSpaces.data.error as { code: string }).code, 'TEN_PHONG_DA_TON_TAI');

    // 3. updateDichVu đổi giá + thêm phòng mới không gửi 2 thông báo; deleteDichVu bỏ qua HĐ có thanh lý
    const pExtra = await apiJson(
      baseUrl,
      'POST',
      `/api/nha-tro/${maNhaTro}/phong`,
      {
        tenPhong: 'P201',
        khuDay: 'Dãy P',
        soLuong: 3,
        soNguoiToiDa: 2,
        giaThueNiemYet: 2_000_000,
      },
      owner.token,
    );
    assert.equal(pExtra.status, 201);
    const [roomA, roomB, roomC] = pExtra.data.danhSachPhong as Array<{ maPhong: number }>;

    const svcRes = await apiJson(
      baseUrl,
      'POST',
      `/api/nha-tro/${maNhaTro}/dich-vu`,
      {
        tenDichVu: 'Rác test',
        loaiDichVu: LoaiDichVu.KHAC,
        cachTinh: CachTinhDichVu.CO_DINH_THANG,
        donViTinh: 'phòng',
        donGia: 30_000,
      },
      owner.token,
    );
    assert.equal(svcRes.status, 201);
    const maDichVu = svcRes.data.maDichVu as number;

    const createActiveContract = async (maPhong: number, tenantId: number, hoTen: string) => {
      await prisma.phong.update({ where: { maPhong }, data: { trangThai: TrangThaiPhong.DANG_THUE } });
      return prisma.hopDong.create({
        data: {
          maPhong,
          ngayBatDau: new Date('2026-10-01'),
          ngayKetThuc: new Date('2027-09-30'),
          giaThue: 2_000_000,
          tienCoc: 2_000_000,
          trangThai: 'DANG_HIEU_LUC',
          thanhVien: {
            create: {
              taiKhoan: { connect: { maTaiKhoan: tenantId } },
              hoTen,
              laNguoiDungTen: true,
            },
          },
        },
      });
    };

    const hdA = await createActiveContract(roomA!.maPhong, t1.tk.maTaiKhoan, t1.tk.hoTen);
    const hdB = await createActiveContract(roomB!.maPhong, t2.tk.maTaiKhoan, t2.tk.hoTen);
    const hdC = await createActiveContract(roomC!.maPhong, t3.tk.maTaiKhoan, t3.tk.hoTen);
    await prisma.dichVuHopDong.createMany({
      data: [
        { maHopDong: hdA.maHopDong, maDichVu, soSuat: 1 },
        { maHopDong: hdC.maHopDong, maDichVu, soSuat: 1 },
      ],
    });
    await prisma.phieuBaoPhi.create({
      data: {
        maHopDong: hdC.maHopDong,
        loaiPhieu: 'THANH_LY',
        kyThang: '2026-12',
        trangThai: 'NHAP',
      },
    });

    // Cập nhật đơn giá + thêm hdB vào áp dụng
    const updSvc = await apiJson(
      baseUrl,
      'PATCH',
      `/api/dich-vu/${maDichVu}`,
      {
        donGia: 40_000,
        lyDo: 'Tăng phí vệ sinh',
        apDungMaHopDong: [hdA.maHopDong, hdB.maHopDong, hdC.maHopDong],
      },
      owner.token,
    );
    assert.equal(updSvc.status, 200);

    const [notifsA, notifsB] = await Promise.all([
      prisma.thongBaoNguoiNhan.findMany({
        where: { maTaiKhoan: t1.tk.maTaiKhoan },
        include: { thongBao: true },
      }),
      prisma.thongBaoNguoiNhan.findMany({
        where: { maTaiKhoan: t2.tk.maTaiKhoan },
        include: { thongBao: true },
      }),
    ]);
    assert.equal(notifsA.length, 1);
    assert.match(notifsA[0]!.thongBao.tieuDe, /^Điều chỉnh giá dịch vụ/);
    assert.equal(notifsB.length, 1);
    assert.match(notifsB[0]!.thongBao.tieuDe, /^Cập nhật dịch vụ/);

    // Xóa dịch vụ khi hdC đã có phiếu THANH_LY: chỉ gửi thông báo ngừng cho hdA/hdB, không gửi cho hdC
    const delSvc = await apiJson(
      baseUrl,
      'DELETE',
      `/api/dich-vu/${maDichVu}`,
      undefined,
      owner.token,
    );
    assert.equal(delSvc.status, 200);
    const notifsC = await prisma.thongBaoNguoiNhan.findMany({
      where: { maTaiKhoan: t3.tk.maTaiKhoan },
    });
    assert.equal(notifsC.length, 0);
  });
});
