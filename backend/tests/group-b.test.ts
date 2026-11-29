import './helpers/test-env.js';
import assert from 'node:assert/strict';
import type http from 'node:http';
import type { AddressInfo } from 'node:net';
import { after, before, beforeEach, describe, it } from 'node:test';
import {
  CachTinhDichVu,
  LoaiDichVu,
  TrangThaiDichVu,
  TrangThaiPhong,
  VaiTro,
} from '@lvtn/shared';
import { createApp } from '../src/app.js';
import { env } from '../src/lib/env.js';
import { signAccessToken } from '../src/lib/jwt.js';
import { hashPassword } from '../src/lib/password.js';
import { prisma } from '../src/lib/prisma.js';

const TEST_PHONES = ['0933330001', '0933330002', '0933330003', '0933330004'];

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

  if (contractIds.length > 0) {
    await prisma.chiTietPhieu.deleteMany({
      where: { phieuBaoPhi: { maHopDong: { in: contractIds } } },
    });
    await prisma.phieuBaoPhi.deleteMany({
      where: { maHopDong: { in: contractIds } },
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
    await cleanupTestData();
    if (server) {
      await new Promise<void>((resolve, reject) => {
        server.close((err) => (err ? reject(err) : resolve()));
      });
    }
    await prisma.$disconnect();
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
    await apiJson(
      baseUrl,
      'POST',
      `/api/nha-tro/${maNhaTroA}/phong`,
      { tenPhong: 'P01', soNguoiToiDa: 2, giaThueNiemYet: 2_500_000 },
      tokenA,
    );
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

    const deleteNonEmpty = await apiJson(
      baseUrl,
      'DELETE',
      `/api/nha-tro/${maNhaTroA}`,
      undefined,
      tokenA,
    );
    assert.equal(deleteNonEmpty.status, 409);
    assert.equal((deleteNonEmpty.data.error as { code: string }).code, 'NHA_TRO_DA_CO_DU_LIEU');
    assert.deepEqual(
      (deleteNonEmpty.data.error as { details: { counts: Record<string, number> } }).details
        .counts,
      { phong: 1, dichVu: 1, khoanThuChi: 0, thongBao: 0 },
    );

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
        tenPhong: 'A 2',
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
        tenPhong: 'A',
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
      ['A 2'],
    );
    const a1Check = await prisma.phong.findFirst({
      where: { maNhaTro, tenPhong: { in: ['A 1', 'A 3'] } },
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
        tenDichVu: 'Điện sinh hoạt',
        loaiDichVu: LoaiDichVu.DIEN,
        cachTinh: CachTinhDichVu.THEO_CHI_SO,
        donViTinh: 'kWh',
        donGia: 3_500,
      },
      token,
    );
    assert.equal(dien1.status, 201);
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
        tenDichVu: 'Nước đồng hồ',
        loaiDichVu: LoaiDichVu.NUOC,
        cachTinh: CachTinhDichVu.THEO_CHI_SO,
        donViTinh: 'm3',
        donGia: 18_000,
      },
      token,
    );
    assert.equal(nuocChiSo1.status, 201);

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
    assert.equal((nuocChiSo2.data.error as { code: string }).code, 'DA_CO_DICH_VU_NUOC_CHI_SO');

    const nuocSuat = await apiJson(
      baseUrl,
      'POST',
      `/api/nha-tro/${maNhaTro}/dich-vu`,
      {
        tenDichVu: 'Nước theo người',
        loaiDichVu: LoaiDichVu.NUOC,
        cachTinh: CachTinhDichVu.THEO_SO_SUAT,
        donViTinh: 'người/tháng',
        donGia: 80_000,
      },
      token,
    );
    assert.equal(nuocSuat.status, 201);

    const houseConcurrent = await apiJson(
      baseUrl,
      'POST',
      '/api/nha-tro',
      { tenNhaTro: 'Trọ Song Song', diaChi: '10 Phan Xích Long', ngayLapPhieu: 1 },
      token,
    );
    const maNhaTroConcurrent = houseConcurrent.data.maNhaTro as number;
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
      { tenPhong: 'P101', soNguoiToiDa: 2, giaThueNiemYet: 3_000_000 },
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
      `/api/dich-vu/${maDichVuDien}/don-gia`,
      { donGia: 4_000 },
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

    const deactivated = await apiJson(
      baseUrl,
      'POST',
      `/api/dich-vu/${maDichVuDien}/ngung`,
      undefined,
      token,
    );
    assert.equal(deactivated.status, 200);
    assert.equal(deactivated.data.trangThai, TrangThaiDichVu.NGUNG);

    const dbService = await prisma.dichVu.findUnique({ where: { maDichVu: maDichVuDien } });
    assert.ok(dbService);
    assert.equal(dbService.trangThai, TrangThaiDichVu.NGUNG);

    const updateAfterNgung = await apiJson(
      baseUrl,
      'PATCH',
      `/api/dich-vu/${maDichVuDien}/don-gia`,
      { donGia: 4_200 },
      token,
    );
    assert.equal(updateAfterNgung.status, 409);

    const newDienAfterNgung = await apiJson(
      baseUrl,
      'POST',
      `/api/nha-tro/${maNhaTro}/dich-vu`,
      {
        tenDichVu: 'Điện giá mới',
        loaiDichVu: LoaiDichVu.DIEN,
        cachTinh: CachTinhDichVu.THEO_CHI_SO,
        donViTinh: 'kWh',
        donGia: 4_000,
      },
      token,
    );
    assert.equal(newDienAfterNgung.status, 201);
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
      { tenPhong: 'A101', soNguoiToiDa: 2, giaThueNiemYet: 2_500_000 },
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
        { tenPhong: 'Hack', soNguoiToiDa: 1, giaThueNiemYet: 1_000_000 },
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
      apiJson(baseUrl, 'PATCH', `/api/dich-vu/${maDichVuA}/don-gia`, { donGia: 1 }, landlordBToken),
      apiJson(baseUrl, 'POST', `/api/dich-vu/${maDichVuA}/ngung`, undefined, landlordBToken),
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
});
