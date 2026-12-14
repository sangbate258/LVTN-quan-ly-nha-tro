import './helpers/test-env.js';
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import type http from 'node:http';
import type { AddressInfo } from 'node:net';
import path from 'node:path';
import { after, before, beforeEach, describe, it } from 'node:test';
import {
  CachTinhDichVu,
  HOP_DONG_CONFIG,
  LoaiDichVu,
  LoaiDoiTuongNhatKy,
  LoaiGhiNhanChiSo,
  LoaiHinhAnhHopDong,
  LoaiThongBao,
  TrangThaiHopDong,
  TrangThaiPhong,
  VaiTro,
} from '@lvtn/shared';
import { createApp } from '../src/app.js';
import {
  addDaysDateOnly,
  addMonthsKyThang,
  dateToIsoDateOnly,
  todayVietnamDateOnly,
} from '../src/lib/date.js';
import { env } from '../src/lib/env.js';
import { signAccessToken } from '../src/lib/jwt.js';
import { hashPassword, verifyPassword } from '../src/lib/password.js';
import { prisma } from '../src/lib/prisma.js';
import { resetSmsSender, setSmsSenderForTest } from '../src/lib/sms.js';
import { UPLOADS_DIR } from '../src/lib/upload.js';
import {
  notifyExpiringContracts,
  notifyOverdueContractsMonthly,
} from '../src/modules/hop-dong/hop-dong.reminders.js';

const TEST_PHONES = [
  '0955550001',
  '0955550002',
  '0955550003',
  '0955550004',
  '0955550005',
  '0955550006',
  '0955550007',
  '0955550008',
  '0955550009',
  '0955550010',
];

const TINY_PNG_BYTES = Buffer.from(
  '89504e470d0a1a0a0000000d49484452000000010000000108060000001f15c4890000000a49444154789c63000100000500010d0a2db40000000049454e44ae426082',
  'hex',
);

const TINY_JPG_BYTES = Buffer.from([
  0xff, 0xd8, 0xff, 0xe0, 0x00, 0x10, 0x4a, 0x46, 0x49, 0x46, 0x00, 0x01, 0x01, 0x01, 0x00, 0x48,
  0xff, 0xd9,
]);

const uploadedFilesToClean = new Set<string>();

async function cleanupUploadedFiles(): Promise<void> {
  for (const relPath of uploadedFilesToClean) {
    const cleanRel = relPath.replace(/^\/uploads\//, '');
    const fullPath = path.join(UPLOADS_DIR, cleanRel);
    await fs.rm(fullPath, { force: true }).catch(() => undefined);
  }
  uploadedFilesToClean.clear();
}

async function cleanupTestData(): Promise<void> {
  await cleanupUploadedFiles();

  const accounts = await prisma.taiKhoan.findMany({
    where: { soDienThoai: { in: TEST_PHONES } },
    select: { maTaiKhoan: true },
  });
  const accountIds = accounts.map((a) => a.maTaiKhoan);

  if (accountIds.length > 0) {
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

    await prisma.thongBaoNguoiNhan.deleteMany({
      where: {
        OR: [
          { maTaiKhoan: { in: accountIds } },
          ...(nhaTroIds.length > 0 ? [{ thongBao: { maNhaTro: { in: nhaTroIds } } }] : []),
        ],
      },
    });
    if (nhaTroIds.length > 0) {
      await prisma.thongBao.deleteMany({
        where: { maNhaTro: { in: nhaTroIds } },
      });
    }

    await prisma.nhatKyThayDoi.deleteMany({
      where: {
        OR: [
          { maTaiKhoan: { in: accountIds } },
          ...(contractIds.length > 0
            ? [{ loaiDoiTuong: LoaiDoiTuongNhatKy.HOP_DONG, maDoiTuong: { in: contractIds } }]
            : []),
        ],
      },
    });

    if (contractIds.length > 0) {
      await prisma.chiTietPhieu.deleteMany({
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
      await prisma.chiSoDienNuoc.deleteMany({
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
      await prisma.nhaTro.deleteMany({
        where: { maNhaTro: { in: nhaTroIds } },
      });
    }

    await prisma.taiKhoan.deleteMany({
      where: { maTaiKhoan: { in: accountIds } },
    });
  }

  await prisma.maOtp.deleteMany({
    where: { soDienThoai: { in: TEST_PHONES } },
  });
}

async function createAccountWithToken(
  soDienThoai: string,
  hoTen: string,
  vaiTro: VaiTro,
  rawPassword = 'MatKhau123',
) {
  const matKhau = await hashPassword(rawPassword);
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
  urlPath: string,
  body?: unknown,
  token?: string,
) {
  const res = await fetch(`${baseUrl}${urlPath}`, {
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

async function uploadBuffer(
  baseUrl: string,
  bytes: Uint8Array,
  filename: string,
  mimeType: string,
  token: string,
  folder = 'hop-dong',
) {
  const form = new FormData();
  const copy = new Uint8Array(bytes.byteLength);
  copy.set(bytes);
  form.append('file', new Blob([copy], { type: mimeType }), filename);

  const res = await fetch(`${baseUrl}/api/uploads?loai=${folder}`, {
    method: 'POST',
    headers: { Authorization: `Bearer ${token}` },
    body: form,
  });
  const data = (await res.json()) as Record<string, unknown>;
  if (res.status === 201 && typeof data.duongDan === 'string') {
    uploadedFilesToClean.add(data.duongDan);
  }
  return { status: res.status, data };
}

async function seedHouseWithRoomsAndServices(maTaiKhoan: number) {
  const nhaTro = await prisma.nhaTro.create({
    data: {
      maTaiKhoan,
      tenNhaTro: 'Nhà trọ An Bình',
      diaChi: '12 Nguyễn Văn Cừ, TP.HCM',
      ngayLapPhieu: 15,
      soNgayHanThanhToan: 5,
    },
  });

  const phongTrong = await prisma.phong.create({
    data: {
      maNhaTro: nhaTro.maNhaTro,
      tenPhong: 'P101',
      khuDay: 'Dãy A',
      soNguoiToiDa: 2,
      giaThueNiemYet: 3_000_000,
      trangThai: TrangThaiPhong.TRONG,
    },
  });

  const phongGiuCho = await prisma.phong.create({
    data: {
      maNhaTro: nhaTro.maNhaTro,
      tenPhong: 'P102',
      khuDay: 'Dãy A',
      soNguoiToiDa: 3,
      giaThueNiemYet: 3_500_000,
      trangThai: TrangThaiPhong.DA_GIU_CHO,
      ghiChuGiuCho: 'Anh Hùng hẹn nhận phòng tuần sau',
    },
  });

  const phongTamNgung = await prisma.phong.create({
    data: {
      maNhaTro: nhaTro.maNhaTro,
      tenPhong: 'P103',
      khuDay: 'Dãy A',
      soNguoiToiDa: 2,
      giaThueNiemYet: 2_800_000,
      trangThai: TrangThaiPhong.TAM_NGUNG,
    },
  });

  const dvDien = await prisma.dichVu.create({
    data: {
      maNhaTro: nhaTro.maNhaTro,
      tenDichVu: 'Điện',
      loaiDichVu: LoaiDichVu.DIEN,
      cachTinh: CachTinhDichVu.THEO_CHI_SO,
      donViTinh: 'kWh',
      donGia: 3_500,
      trangThai: 'DANG_DUNG',
    },
  });

  const dvNuocChiSo = await prisma.dichVu.create({
    data: {
      maNhaTro: nhaTro.maNhaTro,
      tenDichVu: 'Nước máy công tơ',
      loaiDichVu: LoaiDichVu.NUOC,
      cachTinh: CachTinhDichVu.THEO_CHI_SO,
      donViTinh: 'm3',
      donGia: 18_000,
      trangThai: 'DANG_DUNG',
    },
  });

  const dvNuocCoDinh = await prisma.dichVu.create({
    data: {
      maNhaTro: nhaTro.maNhaTro,
      tenDichVu: 'Nước giếng cố định',
      loaiDichVu: LoaiDichVu.NUOC,
      cachTinh: CachTinhDichVu.CO_DINH_THANG,
      donViTinh: 'tháng',
      donGia: 100_000,
      trangThai: 'DANG_DUNG',
    },
  });

  const dvGiuXe = await prisma.dichVu.create({
    data: {
      maNhaTro: nhaTro.maNhaTro,
      tenDichVu: 'Giữ xe',
      loaiDichVu: LoaiDichVu.KHAC,
      cachTinh: CachTinhDichVu.THEO_SO_SUAT,
      donViTinh: 'xe',
      donGia: 100_000,
      trangThai: 'DANG_DUNG',
    },
  });

  return {
    nhaTro,
    phongTrong,
    phongGiuCho,
    phongTamNgung,
    dvDien,
    dvNuocChiSo,
    dvNuocCoDinh,
    dvGiuXe,
  };
}

describe('Nhóm C API tích hợp trên quan_ly_nha_tro_test', () => {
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
    setSmsSenderForTest({
      async sendOtp(_phone, maOtp) {
        lastOtp = maOtp;
      },
    });
    await cleanupTestData();
  });

  after(async () => {
    resetSmsSender();
    await cleanupTestData();
    if (server) {
      await new Promise<void>((resolve, reject) => {
        server.close((err) => (err ? reject(err) : resolve()));
      });
    }
    await prisma.$disconnect();
  });

  it('Upload ảnh (4.2): chấp nhận PNG/JPG hợp lệ và phục vụ tĩnh, từ chối sai định dạng và tệp > 5 MB', async () => {
    const landlord = await createAccountWithToken('0955550001', 'Chủ Upload', VaiTro.CHU_TRO);

    const pngUpload = await uploadBuffer(baseUrl, TINY_PNG_BYTES, 'bien-ban.png', 'image/png', landlord.token);
    assert.equal(pngUpload.status, 201);
    const pngPath = pngUpload.data.duongDan as string;
    assert.match(pngPath, /^\/uploads\/hop-dong\/[a-f0-9-]+\.png$/);

    const fetchStatic = await fetch(`${baseUrl}${pngPath}`);
    assert.equal(fetchStatic.status, 200);
    assert.equal(fetchStatic.headers.get('x-content-type-options'), 'nosniff');

    const jpgUpload = await uploadBuffer(baseUrl, TINY_JPG_BYTES, 'chung-tu.jpg', 'image/jpeg', landlord.token);
    assert.equal(jpgUpload.status, 201);
    assert.match(jpgUpload.data.duongDan as string, /\.jpg$/);

    // Tệp sai định dạng ảnh (text/plain) -> bị từ chối TEP_KHONG_HOP_LE
    const invalidMime = await uploadBuffer(
      baseUrl,
      Buffer.from('day la van ban'),
      'notes.txt',
      'text/plain',
      landlord.token,
    );
    assert.equal(invalidMime.status, 400);
    assert.equal((invalidMime.data.error as { code: string }).code, 'TEP_KHONG_HOP_LE');

    // Tệp vượt 5 MB -> bị từ chối TEP_QUA_LON
    const oversized = new Uint8Array(HOP_DONG_CONFIG.MAX_UPLOAD_BYTES + 1024);
    oversized.set(TINY_PNG_BYTES, 0);
    const overRes = await uploadBuffer(baseUrl, oversized, 'big.png', 'image/png', landlord.token);
    assert.equal(overRes.status, 400);
    assert.equal((overRes.data.error as { code: string }).code, 'TEP_QUA_LON');
  });

  it('4.1.4 TC 1 + phòng giữ chỗ: lập hợp đồng kèm chỉ số ban đầu & bàn giao, không gửi thông báo, Khách thuê mới OTP rồi xem được', async () => {
    const landlord = await createAccountWithToken('0955550001', 'Chủ Trọ A', VaiTro.CHU_TRO);
    const seed = await seedHouseWithRoomsAndServices(landlord.tk.maTaiKhoan);

    const chungTuUpload = await uploadBuffer(baseUrl, TINY_PNG_BYTES, 'hop-dong.png', 'image/png', landlord.token);
    const banGiaoUpload = await uploadBuffer(baseUrl, TINY_JPG_BYTES, 'ban-giao.jpg', 'image/jpeg', landlord.token);
    const dienUpload = await uploadBuffer(baseUrl, TINY_PNG_BYTES, 'dien.png', 'image/png', landlord.token, 'chi-so');
    assert.equal(chungTuUpload.status, 201);
    assert.equal(banGiaoUpload.status, 201);
    assert.equal(dienUpload.status, 201);

    const today = todayVietnamDateOnly();
    const nextYear = addDaysDateOnly(today, 365);

    const createRes = await apiJson(
      baseUrl,
      'POST',
      `/api/phong/${seed.phongTrong.maPhong}/hop-dong`,
      {
        ngayBatDau: today,
        ngayKetThuc: nextYear,
        giaThue: 3_000_000,
        tienCoc: 3_000_000,
        ngayNhanCoc: today,
        dieuKhoanKhac: 'Không nuôi thú cưng.',
        ghiChuBanGiaoNhan: '2 chìa khóa, 1 điều hòa',
        dichVu: [
          { maDichVu: seed.dvDien.maDichVu },
          { maDichVu: seed.dvNuocChiSo.maDichVu },
          { maDichVu: seed.dvGiuXe.maDichVu, soSuat: 2 },
        ],
        chiSoBanDau: {
          chiSoDien: 1200,
          chiSoNuoc: 300,
          hinhAnhDien: [dienUpload.data.duongDan],
        },
        thanhVien: [
          {
            hoTen: 'Nguyễn Văn Khách',
            soDienThoai: '0955550002',
            ngaySinh: '1999-05-12',
            soGiayTo: '079099001234',
            queQuan: 'Long An',
            laNguoiDungTen: true,
          },
        ],
        hinhAnhChungTu: [chungTuUpload.data.duongDan],
        hinhAnhBanGiaoNhan: [banGiaoUpload.data.duongDan],
      },
      landlord.token,
    );

    assert.equal(createRes.status, 201);
    const hd = createRes.data.hopDong as Record<string, unknown>;
    const maHopDong = hd.maHopDong as number;
    assert.equal(hd.trangThai, TrangThaiHopDong.DANG_HIEU_LUC);
    assert.equal(hd.giaThue, 3_000_000);
    assert.equal(hd.tienCoc, 3_000_000);
    assert.equal(hd.ghiChuBanGiaoNhan, '2 chìa khóa, 1 điều hòa');

    // Phòng chuyển sang DANG_THUE; chỉ số BAN_DAU được lưu; KHÔNG gửi thông báo bàn giao (4.1.4 TC 1)
    const phongSau = await prisma.phong.findUniqueOrThrow({ where: { maPhong: seed.phongTrong.maPhong } });
    assert.equal(phongSau.trangThai, TrangThaiPhong.DANG_THUE);

    const banDauRow = await prisma.chiSoDienNuoc.findFirst({
      where: { maHopDong, loaiGhiNhan: LoaiGhiNhanChiSo.BAN_DAU },
    });
    assert.ok(banDauRow);
    assert.equal(banDauRow.chiSoDien, 1200);
    assert.equal(banDauRow.chiSoNuoc, 300);
    assert.equal(dateToIsoDateOnly(banDauRow.ngayGhi), today);

    const notiCount = await prisma.thongBao.count({ where: { maNhaTro: seed.nhaTro.maNhaTro } });
    assert.equal(notiCount, 0);

    // Kết quả tạo tài khoản Khách thuê mới
    const accountsRes = createRes.data.ketQuaTaiKhoan as Array<Record<string, unknown>>;
    assert.equal(accountsRes.length, 1);
    assert.equal(accountsRes[0]!.trangThai, 'TAO_MOI');
    const matKhauBanDau = accountsRes[0]!.matKhauBanDau as string;
    assert.equal(matKhauBanDau, '123456');

    // Lần đầu Khách thuê đăng nhập bắt buộc OTP qua SMS (2.3.1.16)
    const firstLogin = await apiJson(baseUrl, 'POST', '/api/auth/login', {
      soDienThoai: '0955550002',
      matKhau: matKhauBanDau,
    });
    assert.equal(firstLogin.status, 200);
    assert.equal(firstLogin.data.canXacMinhOtp, true);
    assert.match(lastOtp, /^\d{6}$/);

    const verifyRes = await apiJson(baseUrl, 'POST', '/api/auth/otp/verify', {
      otpToken: firstLogin.data.otpToken,
      maOtp: lastOtp,
    });
    assert.equal(verifyRes.status, 200);
    assert.equal(verifyRes.data.vaiTro, VaiTro.KHACH_THUE);
    const tenantToken = verifyRes.data.accessToken as string;

    // Khách thuê mở hợp đồng thấy bàn giao & ảnh bàn giao
    const tenantDetail = await apiJson(baseUrl, 'GET', `/api/hop-dong/${maHopDong}`, undefined, tenantToken);
    assert.equal(tenantDetail.status, 200);
    assert.equal(tenantDetail.data.vaiTroXem, 'KHACH_THUE');
    assert.equal(tenantDetail.data.ghiChuBanGiaoNhan, '2 chìa khóa, 1 điều hòa');
    assert.deepEqual((tenantDetail.data.chiSoBanDau as Record<string, unknown>).hinhAnhDien, [
      dienUpload.data.duongDan,
    ]);
    assert.equal((tenantDetail.data.hinhAnhBanGiaoNhan as Array<unknown>).length, 1);

    // Lập hợp đồng trên phòng DA_GIU_CHO xóa ghiChuGiuCho và chuyển DANG_THUE
    const giuChoContractRes = await apiJson(
      baseUrl,
      'POST',
      `/api/phong/${seed.phongGiuCho.maPhong}/hop-dong`,
      {
        ngayBatDau: today,
        ngayKetThuc: nextYear,
        giaThue: 3_500_000,
        tienCoc: 3_500_000,
        dichVu: [{ maDichVu: seed.dvNuocCoDinh.maDichVu }],
        thanhVien: [{ hoTen: 'Trần Văn Hùng', laNguoiDungTen: true }],
      },
      landlord.token,
    );
    assert.equal(giuChoContractRes.status, 201);
    const phongGiuChoSau = await prisma.phong.findUniqueOrThrow({ where: { maPhong: seed.phongGiuCho.maPhong } });
    assert.equal(phongGiuChoSau.trangThai, TrangThaiPhong.DANG_THUE);
    assert.equal(phongGiuChoSau.ghiChuGiuCho, null);
  });

  it('4.1.4 TC 2 + CAN_SUA_LUAN_VAN + đồng thời: kiểm tra đủ lỗi đầu vào, tối đa 1 dịch vụ nước và khóa phòng FOR UPDATE', async () => {
    const landlord = await createAccountWithToken('0955550001', 'Chủ Trọ B', VaiTro.CHU_TRO);
    const seed = await seedHouseWithRoomsAndServices(landlord.tk.maTaiKhoan);
    const today = todayVietnamDateOnly();
    const futureStart = addDaysDateOnly(today, 5);
    const nextYear = addDaysDateOnly(today, 365);

    // (a) Có điện theo công tơ nhưng thiếu chỉ số điện ban đầu
    const missingMeter = await apiJson(
      baseUrl,
      'POST',
      `/api/phong/${seed.phongTrong.maPhong}/hop-dong`,
      {
        ngayBatDau: today,
        ngayKetThuc: nextYear,
        giaThue: 3_000_000,
        tienCoc: 3_000_000,
        dichVu: [{ maDichVu: seed.dvDien.maDichVu }],
        thanhVien: [{ hoTen: 'Khách A', laNguoiDungTen: true }],
      },
      landlord.token,
    );
    assert.equal(missingMeter.status, 400);
    assert.equal((missingMeter.data.error as { code: string }).code, 'THIEU_CHI_SO_BAN_DAU');

    // (b) 2 người đứng tên
    const twoSigners = await apiJson(
      baseUrl,
      'POST',
      `/api/phong/${seed.phongTrong.maPhong}/hop-dong`,
      {
        ngayBatDau: today,
        ngayKetThuc: nextYear,
        giaThue: 3_000_000,
        tienCoc: 3_000_000,
        thanhVien: [
          { hoTen: 'Khách A', laNguoiDungTen: true },
          { hoTen: 'Khách B', laNguoiDungTen: true },
        ],
      },
      landlord.token,
    );
    assert.equal(twoSigners.status, 400);
    assert.equal((twoSigners.data.error as { code: string }).code, 'NGUOI_DUNG_TEN_KHONG_HOP_LE');

    // (c) Ngày bắt đầu ở tương lai -> 400 + gợi ý Đánh dấu giữ chỗ
    const futureDateRes = await apiJson(
      baseUrl,
      'POST',
      `/api/phong/${seed.phongTrong.maPhong}/hop-dong`,
      {
        ngayBatDau: futureStart,
        ngayKetThuc: addDaysDateOnly(futureStart, 180),
        giaThue: 3_000_000,
        tienCoc: 3_000_000,
        thanhVien: [{ hoTen: 'Khách A', laNguoiDungTen: true }],
      },
      landlord.token,
    );
    assert.equal(futureDateRes.status, 400);
    const futureErr = futureDateRes.data.error as { code: string; message: string };
    assert.equal(futureErr.code, 'NGAY_BAT_DAU_O_TUONG_LAI');
    assert.match(futureErr.message, /Đánh dấu giữ chỗ/);

    // (d) Chọn 2 dịch vụ NUOC trong 1 hợp đồng -> 400 QUA_MOT_DICH_VU_NUOC
    const twoWatersRes = await apiJson(
      baseUrl,
      'POST',
      `/api/phong/${seed.phongTrong.maPhong}/hop-dong`,
      {
        ngayBatDau: today,
        ngayKetThuc: nextYear,
        giaThue: 3_000_000,
        tienCoc: 3_000_000,
        dichVu: [
          { maDichVu: seed.dvNuocChiSo.maDichVu },
          { maDichVu: seed.dvNuocCoDinh.maDichVu },
        ],
        chiSoBanDau: { chiSoNuoc: 10 },
        thanhVien: [{ hoTen: 'Khách A', laNguoiDungTen: true }],
      },
      landlord.token,
    );
    assert.equal(twoWatersRes.status, 400);
    assert.equal((twoWatersRes.data.error as { code: string }).code, 'QUA_MOT_DICH_VU_NUOC');

    // (e) Phòng TAM_NGUNG -> 409
    const suspendedRes = await apiJson(
      baseUrl,
      'POST',
      `/api/phong/${seed.phongTamNgung.maPhong}/hop-dong`,
      {
        ngayBatDau: today,
        ngayKetThuc: nextYear,
        giaThue: 2_800_000,
        tienCoc: 2_800_000,
        thanhVien: [{ hoTen: 'Khách A', laNguoiDungTen: true }],
      },
      landlord.token,
    );
    assert.equal(suspendedRes.status, 409);

    // (f) Đồng thời lập 2 hợp đồng trên cùng 1 phòng Trống -> đúng 1 cái thành công 201, 1 cái bị 409
    const [race1, race2] = await Promise.all([
      apiJson(
        baseUrl,
        'POST',
        `/api/phong/${seed.phongTrong.maPhong}/hop-dong`,
        {
          ngayBatDau: today,
          ngayKetThuc: nextYear,
          giaThue: 3_000_000,
          tienCoc: 3_000_000,
          thanhVien: [{ hoTen: 'Khách Race 1', laNguoiDungTen: true }],
        },
        landlord.token,
      ),
      apiJson(
        baseUrl,
        'POST',
        `/api/phong/${seed.phongTrong.maPhong}/hop-dong`,
        {
          ngayBatDau: today,
          ngayKetThuc: nextYear,
          giaThue: 3_000_000,
          tienCoc: 3_000_000,
          thanhVien: [{ hoTen: 'Khách Race 2', laNguoiDungTen: true }],
        },
        landlord.token,
      ),
    ]);

    const statuses = [race1.status, race2.status].sort();
    assert.deepEqual(statuses, [201, 409]);
    const activeContracts = await prisma.hopDong.count({
      where: { maPhong: seed.phongTrong.maPhong, trangThai: TrangThaiHopDong.DANG_HIEU_LUC },
    });
    assert.equal(activeContracts, 1);
  });

  it('4.1.4 TC 3 (2.3.1.16): cảnh báo vượt số người tối đa, liên kết Chủ trọ khác giữ nguyên MK/vai trò, người cư trú không SĐT, tạo mới tài khoản', async () => {
    const landlord = await createAccountWithToken('0955550001', 'Chủ Trọ Chính', VaiTro.CHU_TRO);
    const otherLandlord = await createAccountWithToken(
      '0955550003',
      'Chủ Trọ Đã Có',
      VaiTro.CHU_TRO,
      'MatKhauRieng99',
    );
    const seed = await seedHouseWithRoomsAndServices(landlord.tk.maTaiKhoan);
    const today = todayVietnamDateOnly();
    const nextYear = addDaysDateOnly(today, 365);

    const payload = {
      ngayBatDau: today,
      ngayKetThuc: nextYear,
      giaThue: 3_000_000,
      tienCoc: 3_000_000,
      thanhVien: [
        { hoTen: 'Thành viên A (Chủ trọ khác)', soDienThoai: '0955550003', laNguoiDungTen: true },
        { hoTen: 'Thành viên B (Không SĐT)', laNguoiDungTen: false },
        { hoTen: 'Thành viên C (Mới)', soDienThoai: '0955550004', laNguoiDungTen: false },
      ],
    };

    // Bước 1: phòng tối đa 2 người nhưng nhập 3 người -> trả 409 cảnh báo và KHÔNG lưu dở tài khoản C
    const warnRes = await apiJson(
      baseUrl,
      'POST',
      `/api/phong/${seed.phongTrong.maPhong}/hop-dong`,
      payload,
      landlord.token,
    );
    assert.equal(warnRes.status, 409);
    assert.equal((warnRes.data.error as { code: string }).code, 'CANH_BAO_VUOT_SO_NGUOI');
    assert.equal(await prisma.taiKhoan.findUnique({ where: { soDienThoai: '0955550004' } }), null);

    // Bước 2: Chủ trọ xác nhận lưu với xacNhanVuotSoNguoi: true
    const confirmedRes = await apiJson(
      baseUrl,
      'POST',
      `/api/phong/${seed.phongTrong.maPhong}/hop-dong`,
      { ...payload, xacNhanVuotSoNguoi: true },
      landlord.token,
    );
    assert.equal(confirmedRes.status, 201);

    const ketQua = confirmedRes.data.ketQuaTaiKhoan as Array<Record<string, unknown>>;
    assert.equal(ketQua.length, 2);
    const linked = ketQua.find((item) => item.soDienThoai === '0955550003');
    const created = ketQua.find((item) => item.soDienThoai === '0955550004');
    assert.equal(linked?.trangThai, 'DA_LIEN_KET');
    assert.equal(linked?.daCoVaiTroChuTro, true);
    assert.equal(created?.trangThai, 'TAO_MOI');
    assert.equal(created?.matKhauBanDau, '123456');

    // Tài khoản A giữ nguyên mật khẩu và quyền Chủ trọ, đồng thời đăng nhập thấy có thêm vai trò Khách thuê
    const tkA = await prisma.taiKhoan.findUniqueOrThrow({ where: { maTaiKhoan: otherLandlord.tk.maTaiKhoan } });
    assert.equal(tkA.laChuTro, true);
    assert.equal(await verifyPassword('MatKhauRieng99', tkA.matKhau), true);
    const loginA = await apiJson(baseUrl, 'POST', '/api/auth/login', {
      soDienThoai: '0955550003',
      matKhau: 'MatKhauRieng99',
    });
    assert.equal(loginA.status, 200);
    assert.equal((loginA.data.taiKhoan as { laKhachThue: boolean }).laKhachThue, true);

    // Thành viên B không có maTaiKhoan
    const hd = confirmedRes.data.hopDong as {
      thanhVien: Array<{ hoTen: string; maTaiKhoan: number | null }>;
    };
    const memberB = hd.thanhVien.find((m) => m.hoTen.includes('Thành viên B'));
    assert.equal(memberB?.maTaiKhoan, null);
  });

  it('4.1.4 TC 4: hợp đồng bắt đầu ở tháng trước tháng nhập lưu ngayGhi chỉ số BAN_DAU là ngày hôm nay', async () => {
    const landlord = await createAccountWithToken('0955550001', 'Chủ Trọ C', VaiTro.CHU_TRO);
    const seed = await seedHouseWithRoomsAndServices(landlord.tk.maTaiKhoan);
    const today = todayVietnamDateOnly();
    const firstOfCurrentMonth = `${today.slice(0, 7)}-01`;
    const pastMonthStart = addDaysDateOnly(firstOfCurrentMonth, -15);
    const nextYear = addDaysDateOnly(today, 365);

    const res = await apiJson(
      baseUrl,
      'POST',
      `/api/phong/${seed.phongTrong.maPhong}/hop-dong`,
      {
        ngayBatDau: pastMonthStart,
        ngayKetThuc: nextYear,
        giaThue: 3_000_000,
        tienCoc: 3_000_000,
        dichVu: [{ maDichVu: seed.dvDien.maDichVu }],
        chiSoBanDau: { chiSoDien: 1200 },
        thanhVien: [{ hoTen: 'Khách Ở Sẵn', laNguoiDungTen: true }],
      },
      landlord.token,
    );

    assert.equal(res.status, 201);
    const hd = res.data.hopDong as {
      ngayBatDau: string;
      chiSoBanDau: { ngayGhi: string; chiSoDien: number } | null;
    };
    assert.equal(hd.ngayBatDau, pastMonthStart);
    assert.ok(hd.chiSoBanDau);
    assert.equal(hd.chiSoBanDau.chiSoDien, 1200);
    assert.equal(hd.chiSoBanDau.ngayGhi, today);
  });

  it('2.3.1.30 + 4.1.13: gia hạn/sửa hợp đồng ghi nhật ký, thu hồi quyền thành viên rời, ẩn PII người khác, phân quyền theo dữ liệu & sửa bàn giao', async () => {
    const landlord = await createAccountWithToken('0955550001', 'Chủ Trọ D', VaiTro.CHU_TRO);
    const dualRole = await createAccountWithToken('0955550005', 'Chủ Trọ Kiêm Khách', VaiTro.CHU_TRO);
    const tenantStay = await createAccountWithToken('0955550006', 'Khách Ở Lại', VaiTro.KHACH_THUE);
    const tenantLeave = await createAccountWithToken('0955550007', 'Khách Sắp Rời', VaiTro.KHACH_THUE);

    // Tài khoản hai vai trò cũng có nhà trọ & phòng riêng của mình để test 4.1.13 TC 1 (d)
    const dualHouse = await prisma.nhaTro.create({
      data: {
        maTaiKhoan: dualRole.tk.maTaiKhoan,
        tenNhaTro: 'Nhà trọ Riêng Của A',
        diaChi: '99 Lê Lợi',
        ngayLapPhieu: 10,
        soNgayHanThanhToan: 5,
      },
    });
    const dualRoom = await prisma.phong.create({
      data: {
        maNhaTro: dualHouse.maNhaTro,
        tenPhong: 'P201',
        khuDay: 'Dãy 1',
        soNguoiToiDa: 2,
        giaThueNiemYet: 2_500_000,
        trangThai: TrangThaiPhong.TRONG,
      },
    });

    const seed = await seedHouseWithRoomsAndServices(landlord.tk.maTaiKhoan);
    const today = todayVietnamDateOnly();
    const oldEnd = addDaysDateOnly(today, 180);
    const newEnd = addDaysDateOnly(today, 365);

    const createRes = await apiJson(
      baseUrl,
      'POST',
      `/api/phong/${seed.phongTrong.maPhong}/hop-dong`,
      {
        ngayBatDau: today,
        ngayKetThuc: oldEnd,
        giaThue: 3_000_000,
        tienCoc: 3_000_000,
        dichVu: [{ maDichVu: seed.dvNuocCoDinh.maDichVu }],
        thanhVien: [
          {
            hoTen: 'Khách Sắp Rời',
            soDienThoai: '0955550007',
            ngaySinh: '1997-01-01',
            soGiayTo: '079097000111',
            queQuan: 'Bình Dương',
            laNguoiDungTen: true,
          },
          {
            hoTen: 'Khách Ở Lại',
            soDienThoai: '0955550006',
            ngaySinh: '1998-02-02',
            soGiayTo: '079098000222',
            queQuan: 'Cần Thơ',
            laNguoiDungTen: false,
          },
          {
            hoTen: 'Chủ Trọ Kiêm Khách',
            soDienThoai: '0955550005',
            ngaySinh: '1995-03-03',
            soGiayTo: '079095000333',
            queQuan: 'Đồng Nai',
            laNguoiDungTen: false,
          },
        ],
        xacNhanVuotSoNguoi: true,
      },
      landlord.token,
    );
    assert.equal(createRes.status, 201);
    const createdHd = createRes.data.hopDong as {
      maHopDong: number;
      thanhVien: Array<{ maThanhVien: number; hoTen: string }>;
    };
    const maHopDong = createdHd.maHopDong;
    const tvLeaveId = createdHd.thanhVien.find((tv) => tv.hoTen === 'Khách Sắp Rời')!.maThanhVien;
    const tvStayId = createdHd.thanhVien.find((tv) => tv.hoTen === 'Khách Ở Lại')!.maThanhVien;

    // 4.1.13 TC 1 (d): tài khoản hai vai trò chuyển sang giao diện KHACH_THUE vẫn xem được nhà trọ/phòng của chính mình
    const loginDual = await apiJson(baseUrl, 'POST', '/api/auth/login', {
      soDienThoai: '0955550005',
      matKhau: 'MatKhau123',
      vaiTroGanNhat: VaiTro.CHU_TRO,
    });
    assert.equal(loginDual.status, 200);
    const switchedToTenant = await apiJson(
      baseUrl,
      'POST',
      '/api/auth/switch-role',
      {
        vaiTro: VaiTro.KHACH_THUE,
        refreshToken: loginDual.data.refreshToken,
      },
      loginDual.data.accessToken as string,
    );
    assert.equal(switchedToTenant.status, 200);
    assert.equal(switchedToTenant.data.vaiTro, VaiTro.KHACH_THUE);
    const dualTenantUiToken = switchedToTenant.data.accessToken as string;

    const dualViewOwnHouse = await apiJson(baseUrl, 'GET', '/api/nha-tro', undefined, dualTenantUiToken);
    assert.equal(dualViewOwnHouse.status, 200);
    const dualViewOwnRoom = await apiJson(
      baseUrl,
      'GET',
      `/api/phong/${dualRoom.maPhong}`,
      undefined,
      dualTenantUiToken,
    );
    assert.equal(dualViewOwnRoom.status, 200);

    // Cập nhật hợp đồng: gia hạn, tăng giá, đổi người đứng tên sang Khách Ở Lại, đánh dấu Khách Sắp Rời rời đi, thêm Khách Mới
    const updateRes = await apiJson(
      baseUrl,
      'PATCH',
      `/api/hop-dong/${maHopDong}`,
      {
        ngayKetThuc: newEnd,
        giaThue: 3_200_000,
        dieuKhoanKhac: 'Gia hạn thêm 6 tháng, đổi người đứng tên.',
        thanhVienRoi: [tvLeaveId],
        thanhVienCapNhat: [{ maThanhVien: tvStayId, laNguoiDungTen: true }],
        thanhVienThem: [
          {
            hoTen: 'Khách Mới Vào',
            soDienThoai: '0955550008',
            ngaySinh: '2000-04-04',
            soGiayTo: '079200000444',
            queQuan: 'Đà Nẵng',
            laNguoiDungTen: false,
          },
        ],
        lyDo: 'Gia hạn và thay đổi thành viên',
        xacNhanVuotSoNguoi: true,
      },
      landlord.token,
    );
    assert.equal(updateRes.status, 200);
    assert.equal(updateRes.data.daThayDoi, true);
    const updatedHd = updateRes.data.hopDong as {
      nhatKyThayDoi: Array<{ lyDo: string | null }>;
      thanhVien: Array<{ hoTen: string; ngayRoi: string | null; laNguoiDungTen: boolean }>;
    };
    assert.equal(updatedHd.nhatKyThayDoi.length, 1);
    assert.equal(updatedHd.nhatKyThayDoi[0]!.lyDo, 'Gia hạn và thay đổi thành viên');
    assert.equal(updatedHd.thanhVien.find((m) => m.hoTen === 'Khách Sắp Rời')?.ngayRoi, today);

    // Thông báo cập nhật chỉ gửi cho thành viên đang ở (0006, 0005, 0008), KHÔNG gửi cho thành viên đã rời (0007)
    const recipients = await prisma.thongBaoNguoiNhan.findMany({
      where: {
        thongBao: {
          maNhaTro: seed.nhaTro.maNhaTro,
          loaiThongBao: LoaiThongBao.HOP_DONG,
          maDoiTuong: maHopDong,
        },
      },
      select: { maTaiKhoan: true },
    });
    const recipientIds = recipients.map((r) => r.maTaiKhoan);
    assert.equal(recipientIds.includes(tenantLeave.tk.maTaiKhoan), false);
    assert.equal(recipientIds.includes(tenantStay.tk.maTaiKhoan), true);
    assert.equal(recipientIds.includes(dualRole.tk.maTaiKhoan), true);

    // Thành viên đã rời mất quyền xem hợp đồng (4.1.13 TC 1 bước 2)
    const leftListRes = await apiJson(baseUrl, 'GET', '/api/khach-thue/hop-dong', undefined, tenantLeave.token);
    assert.equal(leftListRes.status, 200);
    assert.equal((leftListRes.data.danhSach as Array<unknown>).length, 0);

    const leftDetailRes = await apiJson(
      baseUrl,
      'GET',
      `/api/hop-dong/${maHopDong}`,
      undefined,
      tenantLeave.token,
    );
    assert.equal(leftDetailRes.status, 403);

    // Thành viên đang ở (tenantStay) thấy PII của chính mình nhưng PII của người khác bị ẩn thành null (2.3.1.21)
    const stayDetailRes = await apiJson(
      baseUrl,
      'GET',
      `/api/hop-dong/${maHopDong}`,
      undefined,
      tenantStay.token,
    );
    assert.equal(stayDetailRes.status, 200);
    const visibleMembers = stayDetailRes.data.thanhVien as Array<{
      hoTen: string;
      laBanThan: boolean;
      soDienThoai: string | null;
      ngaySinh: string | null;
      soGiayTo: string | null;
      queQuan: string | null;
    }>;
    assert.equal(visibleMembers.some((m) => m.hoTen === 'Khách Sắp Rời'), false);
    const selfRow = visibleMembers.find((m) => m.laBanThan);
    const otherRow = visibleMembers.find((m) => !m.laBanThan);
    assert.ok(selfRow);
    assert.equal(selfRow.soGiayTo, '079098000222');
    assert.equal(selfRow.queQuan, 'Cần Thơ');
    assert.ok(otherRow);
    assert.equal(otherRow.soDienThoai, null);
    assert.equal(otherRow.ngaySinh, null);
    assert.equal(otherRow.soGiayTo, null);
    assert.equal(otherRow.queQuan, null);

    // Sửa biên bản bàn giao nhận phòng (SCR-29)
    const handoverImg = await uploadBuffer(baseUrl, TINY_PNG_BYTES, 'handover2.png', 'image/png', landlord.token);
    const handoverRes = await apiJson(
      baseUrl,
      'PATCH',
      `/api/hop-dong/${maHopDong}/ban-giao-nhan`,
      {
        ghiChuBanGiaoNhan: 'Đã bổ sung bàn học và tủ lạnh',
        hinhAnhBanGiaoNhan: [handoverImg.data.duongDan],
      },
      landlord.token,
    );
    assert.equal(handoverRes.status, 200);
    assert.equal(handoverRes.data.daThayDoi, true);
    assert.equal((handoverRes.data.hopDong as { nhatKyThayDoi: Array<unknown> }).nhatKyThayDoi.length, 2);

    // Nếu hợp đồng đã thanh lý thì từ chối sửa bàn giao nhận phòng (409)
    await prisma.hopDong.update({
      where: { maHopDong },
      data: { trangThai: TrangThaiHopDong.DA_THANH_LY },
    });
    const handoverLocked = await apiJson(
      baseUrl,
      'PATCH',
      `/api/hop-dong/${maHopDong}/ban-giao-nhan`,
      {
        ghiChuBanGiaoNhan: 'Thử sửa sau thanh lý',
        hinhAnhBanGiaoNhan: [],
      },
      landlord.token,
    );
    assert.equal(handoverLocked.status, 409);

    // Hợp đồng đã thanh lý: thành viên chưa rời (ngayRoi IS NULL) vẫn xem được lịch sử (2.3.1.21)
    const liquidatedList = await apiJson(baseUrl, 'GET', '/api/khach-thue/hop-dong', undefined, tenantStay.token);
    assert.equal(liquidatedList.status, 200);
    assert.equal((liquidatedList.data.danhSach as Array<unknown>).length, 1);
  });

  it('Tác vụ nhắc hợp đồng (2.3.1.30): nhắc trước 30 ngày và nhắc hằng tháng khi quá hạn, chống gửi trùng', async () => {
    const landlord = await createAccountWithToken('0955550001', 'Chủ Trọ Cron', VaiTro.CHU_TRO);
    const seed = await seedHouseWithRoomsAndServices(landlord.tk.maTaiKhoan);

    // Chọn ngày chạy cố định trùng ngayLapPhieu (15) của nhà trọ để kiểm tra ổn định mọi ngày trong năm
    const runDate = new Date('2026-11-15T00:30:00+07:00');

    // Phòng P101: hợp đồng sắp hết hạn sau đúng 30 ngày (2026-12-15)
    const expiringHd = await prisma.hopDong.create({
      data: {
        maPhong: seed.phongTrong.maPhong,
        ngayBatDau: new Date('2026-06-15T00:00:00.000Z'),
        ngayKetThuc: new Date('2026-12-15T00:00:00.000Z'),
        giaThue: 3_000_000,
        tienCoc: 3_000_000,
        trangThai: TrangThaiHopDong.DANG_HIEU_LUC,
      },
    });

    // Phòng P102: hợp đồng đã quá ngày kết thúc (2026-10-31 < 2026-11-15) nhưng chưa gia hạn & chưa có ngayChamDut
    const overdueHd = await prisma.hopDong.create({
      data: {
        maPhong: seed.phongGiuCho.maPhong,
        ngayBatDau: new Date('2026-04-01T00:00:00.000Z'),
        ngayKetThuc: new Date('2026-10-31T00:00:00.000Z'),
        giaThue: 3_500_000,
        tienCoc: 3_500_000,
        trangThai: TrangThaiHopDong.DANG_HIEU_LUC,
      },
    });

    const expFirst = await notifyExpiringContracts(runDate);
    const expSecond = await notifyExpiringContracts(runDate);
    assert.equal(expFirst, 1);
    assert.equal(expSecond, 0);

    const overdueFirst = await notifyOverdueContractsMonthly(runDate);
    const overdueSecond = await notifyOverdueContractsMonthly(runDate);
    assert.equal(overdueFirst, 1);
    assert.equal(overdueSecond, 0);

    const landlordNotis = await prisma.thongBaoNguoiNhan.findMany({
      where: {
        maTaiKhoan: landlord.tk.maTaiKhoan,
        thongBao: { maNhaTro: seed.nhaTro.maNhaTro },
      },
      include: { thongBao: true },
    });
    const targetIds = landlordNotis.map((n) => n.thongBao.maDoiTuong).sort((a, b) => (a ?? 0) - (b ?? 0));
    assert.deepEqual(targetIds, [expiringHd.maHopDong, overdueHd.maHopDong].sort((a, b) => a - b));
  });

  it('BVA chỉ số ban đầu, ngày nhận cọc, khóa từng công tơ khi đã phát hành phiếu, chặn sửa khi có thanh lý và ẩn bàn giao trả nháp', async () => {
    const landlord = await createAccountWithToken('0955550001', 'Chủ Trọ C Extra', VaiTro.CHU_TRO);
    const tenant = await createAccountWithToken('0955550002', 'Khách C Extra', VaiTro.KHACH_THUE);
    const seed = await seedHouseWithRoomsAndServices(landlord.tk.maTaiKhoan);
    const todayVN = todayVietnamDateOnly();

    // 1. Chỉ số ban đầu 100_000_000 -> 400; ngày nhận cọc tương lai khi tienCoc > 0 -> 400
    const badMeterBva = await apiJson(
      baseUrl,
      'POST',
      `/api/phong/${seed.phongTrong.maPhong}/hop-dong`,
      {
        ngayBatDau: todayVN,
        ngayKetThuc: addDaysDateOnly(todayVN, 180),
        giaThue: 3_000_000,
        tienCoc: 3_000_000,
        dichVu: [{ maDichVu: seed.dvDien.maDichVu, soSuat: 1 }],
        chiSoBanDau: { chiSoDien: 100_000_000 },
        thanhVien: [{ hoTen: tenant.tk.hoTen, soDienThoai: tenant.tk.soDienThoai, laNguoiDungTen: true }],
      },
      landlord.token,
    );
    assert.equal(badMeterBva.status, 400);

    const badDepositDate = await apiJson(
      baseUrl,
      'POST',
      `/api/phong/${seed.phongTrong.maPhong}/hop-dong`,
      {
        ngayBatDau: todayVN,
        ngayKetThuc: addDaysDateOnly(todayVN, 180),
        giaThue: 3_000_000,
        tienCoc: 3_000_000,
        ngayNhanCoc: addDaysDateOnly(todayVN, 1),
        thanhVien: [{ hoTen: tenant.tk.hoTen, soDienThoai: tenant.tk.soDienThoai, laNguoiDungTen: true }],
      },
      landlord.token,
    );
    assert.equal(badDepositDate.status, 400);
    assert.equal((badDepositDate.data.error as { code: string }).code, 'NGAY_NHAN_COC_KHONG_HOP_LE');

    // 2. tienCoc === 0 tự xóa ngayNhanCoc thành null; chiSoBanDau BVA 99_999_999 hợp lệ
    const zeroDepositRes = await apiJson(
      baseUrl,
      'POST',
      `/api/phong/${seed.phongGiuCho.maPhong}/hop-dong`,
      {
        ngayBatDau: todayVN,
        ngayKetThuc: addDaysDateOnly(todayVN, 180),
        giaThue: 3_500_000,
        tienCoc: 0,
        ngayNhanCoc: todayVN,
        dichVu: [{ maDichVu: seed.dvDien.maDichVu, soSuat: 1 }],
        chiSoBanDau: { chiSoDien: 99_999_999 },
        thanhVien: [{ hoTen: 'Khách Không Cọc', laNguoiDungTen: true }],
      },
      landlord.token,
    );
    assert.equal(zeroDepositRes.status, 201);
    const hdZero = zeroDepositRes.data.hopDong as {
      ngayNhanCoc: string | null;
      chiSoBanDau: { chiSoDien: number | null };
    };
    assert.equal(hdZero.ngayNhanCoc, null);
    assert.equal(hdZero.chiSoBanDau.chiSoDien, 99_999_999);

    // 3. Khóa chiSoDienBanDau vs chiSoNuocBanDau độc lập theo phiếu đã phát hành
    const createOk = await apiJson(
      baseUrl,
      'POST',
      `/api/phong/${seed.phongTrong.maPhong}/hop-dong`,
      {
        ngayBatDau: todayVN,
        ngayKetThuc: addDaysDateOnly(todayVN, 180),
        giaThue: 3_000_000,
        tienCoc: 3_000_000,
        dichVu: [
          { maDichVu: seed.dvDien.maDichVu, soSuat: 1 },
          { maDichVu: seed.dvNuocChiSo.maDichVu, soSuat: 1 },
        ],
        chiSoBanDau: { chiSoDien: 100, chiSoNuoc: 20 },
        thanhVien: [{ hoTen: tenant.tk.hoTen, soDienThoai: tenant.tk.soDienThoai, laNguoiDungTen: true }],
      },
      landlord.token,
    );
    assert.equal(createOk.status, 201);
    const maHopDong = (createOk.data.hopDong as { maHopDong: number }).maHopDong;

    // Tạo 1 phiếu đã phát hành chỉ gắn dịch vụ Điện (chưa gắn Nước)
    const issuedDien = await prisma.phieuBaoPhi.create({
      data: {
        maHopDong,
        loaiPhieu: 'DINH_KY',
        kyThang: todayVN.slice(0, 7),
        trangThai: 'DA_PHAT_HANH',
      },
    });
    await prisma.chiTietPhieu.create({
      data: {
        maPhieu: issuedDien.maPhieu,
        maDichVu: seed.dvDien.maDichVu,
        loaiKhoan: 'DICH_VU',
        noiDung: 'Điện đã chốt',
        chiSoCu: 100,
        chiSoMoi: 110,
        soLuong: 10,
        donGia: 3_500,
        soTien: 35_000,
      },
    });

    const lockCheck = await apiJson(baseUrl, 'GET', `/api/hop-dong/${maHopDong}`, undefined, landlord.token);
    assert.equal(lockCheck.status, 200);
    assert.equal(lockCheck.data.coTheSuaChiSoDienBanDau, false);
    assert.equal(lockCheck.data.coTheSuaChiSoNuocBanDau, true);

    const editDienFail = await apiJson(
      baseUrl,
      'PATCH',
      `/api/hop-dong/${maHopDong}`,
      { chiSoBanDau: { chiSoDien: 105 }, lyDo: 'Thử sửa chỉ số điện đã khóa' },
      landlord.token,
    );
    assert.equal(editDienFail.status, 409);

    const editNuocOk = await apiJson(
      baseUrl,
      'PATCH',
      `/api/hop-dong/${maHopDong}`,
      { chiSoBanDau: { chiSoNuoc: 25 }, lyDo: 'Sửa chỉ số nước ban đầu chưa chốt phiếu' },
      landlord.token,
    );
    assert.equal(editNuocOk.status, 200);

    // 4. Khi có phiếu THANH_LY NHAP: chặn updateHopDong & updateBanGiaoNhan (409), ẩn thông tin trả phòng nháp với khách thuê
    const upCheckout = await uploadBuffer(baseUrl, TINY_PNG_BYTES, 'checkout.png', 'image/png', landlord.token);
    await prisma.phieuBaoPhi.create({
      data: {
        maHopDong,
        loaiPhieu: 'THANH_LY',
        kyThang: todayVN.slice(0, 7),
        trangThai: 'NHAP',
      },
    });
    await prisma.chiSoDienNuoc.create({
      data: {
        maPhong: seed.phongTrong.maPhong,
        maHopDong,
        loaiGhiNhan: LoaiGhiNhanChiSo.TRA_PHONG,
        ngayGhi: new Date(`${todayVN}T00:00:00.000Z`),
        chiSoDien: 150,
        chiSoNuoc: 30,
      },
    });
    await prisma.hinhAnhHopDong.create({
      data: {
        maHopDong,
        loaiHinhAnh: LoaiHinhAnhHopDong.BAN_GIAO_TRA,
        duongDan: String(upCheckout.data.duongDan),
      },
    });

    const tenantView = await apiJson(baseUrl, 'GET', `/api/hop-dong/${maHopDong}`, undefined, tenant.token);
    assert.equal(tenantView.status, 200);
    assert.equal(tenantView.data.coPhieuThanhLyNhap, true);
    assert.equal(tenantView.data.chiSoTraPhong, null);
    assert.deepEqual(tenantView.data.hinhAnhBanGiaoTra, []);

    const landlordUpdateBlocked = await apiJson(
      baseUrl,
      'PATCH',
      `/api/hop-dong/${maHopDong}`,
      { giaThue: 3_200_000, lyDo: 'Thử sửa khi đã lập thanh lý' },
      landlord.token,
    );
    assert.equal(landlordUpdateBlocked.status, 409);

    const handoverBlocked = await apiJson(
      baseUrl,
      'PATCH',
      `/api/hop-dong/${maHopDong}/ban-giao-nhan`,
      { ghiChuBanGiaoNhan: 'Thử sửa bàn giao', hinhAnhBanGiaoNhan: [] },
      landlord.token,
    );
    assert.equal(handoverBlocked.status, 409);
  });

  it('kiểm tra chiSoBanDau <= kỳ sau đã chốt, chặn trùng maThanhVien và xử lý race P2002 khi tạo tài khoản thành viên đồng thời', async () => {
    const landlord = await createAccountWithToken('0955550001', 'Chủ trọ C2', VaiTro.CHU_TRO);
    const seed = await seedHouseWithRoomsAndServices(landlord.tk.maTaiKhoan);
    const todayVN = todayVietnamDateOnly();
    const curMonth = todayVN.slice(0, 7);
    const prevMonth = addMonthsKyThang(curMonth, -1);

    // Đồng thời tạo 2 hợp đồng trên 2 phòng với CÙNG một SĐT khách thuê mới chưa từng có tài khoản -> 1 giao dịch phục hồi từ P2002
    const sharedNewPhone = '0955550009';
    const [res1, res2] = await Promise.all([
      apiJson(
        baseUrl,
        'POST',
        `/api/phong/${seed.phongTrong.maPhong}/hop-dong`,
        {
          ngayBatDau: `${prevMonth}-01`,
          ngayKetThuc: addDaysDateOnly(todayVN, 180),
          giaThue: 3_000_000,
          tienCoc: 3_000_000,
          dichVu: [{ maDichVu: seed.dvDien.maDichVu }],
          chiSoBanDau: { chiSoDien: 100 },
          thanhVien: [
            { hoTen: 'Khách Race', soDienThoai: sharedNewPhone, laNguoiDungTen: true },
          ],
        },
        landlord.token,
      ),
      apiJson(
        baseUrl,
        'POST',
        `/api/phong/${seed.phongGiuCho.maPhong}/hop-dong`,
        {
          ngayBatDau: `${prevMonth}-01`,
          ngayKetThuc: addDaysDateOnly(todayVN, 180),
          giaThue: 3_500_000,
          tienCoc: 3_500_000,
          dichVu: [{ maDichVu: seed.dvDien.maDichVu }],
          chiSoBanDau: { chiSoDien: 200 },
          thanhVien: [
            { hoTen: 'Khách Race', soDienThoai: sharedNewPhone, laNguoiDungTen: true },
          ],
        },
        landlord.token,
      ),
    ]);
    assert.equal(res1.status, 201);
    assert.equal(res2.status, 201);

    const accountsForPhone = await prisma.taiKhoan.findMany({
      where: { soDienThoai: sharedNewPhone },
      select: { maTaiKhoan: true },
    });
    assert.equal(accountsForPhone.length, 1);

    const maHopDong1 = Number((res1.data.hopDong as Record<string, unknown>).maHopDong);
    const members = await prisma.thanhVienHopDong.findMany({
      where: { maHopDong: maHopDong1 },
      select: { maThanhVien: true, maTaiKhoan: true },
    });
    assert.equal(members[0]?.maTaiKhoan, accountsForPhone[0]!.maTaiKhoan);

    // Chặn trùng maThanhVien trong thanhVienCapNhat
    const maThanhVien = members[0]!.maThanhVien;
    const dupMemberRes = await apiJson(
      baseUrl,
      'PATCH',
      `/api/hop-dong/${maHopDong1}`,
      {
        thanhVienCapNhat: [
          { maThanhVien, hoTen: 'Tên Một' },
          { maThanhVien, hoTen: 'Tên Hai' },
        ],
        lyDo: 'Thử gửi trùng maThanhVien',
      },
      landlord.token,
    );
    assert.equal(dupMemberRes.status, 400);

    // Có chỉ số DINH_KY kỳ curMonth (120 kWh) -> cập nhật chiSoBanDau điện = 125 phải bị chặn 400
    await prisma.chiSoDienNuoc.create({
      data: {
        maPhong: seed.phongTrong.maPhong,
        maHopDong: maHopDong1,
        loaiGhiNhan: LoaiGhiNhanChiSo.DINH_KY,
        kyThang: curMonth,
        ngayGhi: new Date(`${todayVN}T00:00:00.000Z`),
        chiSoDien: 120,
      },
    });
    const overBoundRes = await apiJson(
      baseUrl,
      'PATCH',
      `/api/hop-dong/${maHopDong1}`,
      { chiSoBanDau: { chiSoDien: 125 }, lyDo: 'Sửa ban đầu lớn hơn kỳ sau' },
      landlord.token,
    );
    assert.equal(overBoundRes.status, 400);
    assert.equal(
      (overBoundRes.data.error as Record<string, unknown>).code,
      'CHI_SO_LON_HON_KY_SAU',
    );
  });

  it('bắt buộc lý do khi cập nhật hợp đồng, hỗ trợ hợp đồng không thời hạn (ngayKetThuc = null), cho phép trùng họ tên và chặn trùng SĐT / CCCD', async () => {
    const landlord = await createAccountWithToken('0955550001', 'Chủ Trọ HD Trùng', VaiTro.CHU_TRO);
    const seed = await seedHouseWithRoomsAndServices(landlord.tk.maTaiKhoan);

    const dupPhoneCreate = await apiJson(
      baseUrl,
      'POST',
      `/api/phong/${seed.phongTrong.maPhong}/hop-dong`,
      {
        ngayBatDau: '2026-10-01',
        ngayKetThuc: null,
        giaThue: 3_000_000,
        tienCoc: 3_000_000,
        dichVu: [{ maDichVu: seed.dvNuocCoDinh.maDichVu, soSuat: 1 }],
        thanhVien: [
          { hoTen: 'Nguyễn Văn An', soDienThoai: '0955550002', soGiayTo: '079200000111', laNguoiDungTen: true },
          { hoTen: 'Trần Văn Nam', soDienThoai: '+84955550002', soGiayTo: '079200000222', laNguoiDungTen: false },
        ],
      },
      landlord.token,
    );
    assert.equal(dupPhoneCreate.status, 400);
    assert.equal((dupPhoneCreate.data.error as { code: string }).code, 'TRUNG_SO_DIEN_THOAI_THANH_VIEN');

    const dupIdCreate = await apiJson(
      baseUrl,
      'POST',
      `/api/phong/${seed.phongTrong.maPhong}/hop-dong`,
      {
        ngayBatDau: '2026-10-01',
        ngayKetThuc: '2027-09-30',
        giaThue: 3_000_000,
        tienCoc: 3_000_000,
        dichVu: [{ maDichVu: seed.dvNuocCoDinh.maDichVu, soSuat: 1 }],
        thanhVien: [
          { hoTen: 'Nguyễn Văn An', soDienThoai: '0955550002', soGiayTo: '079200000111', laNguoiDungTen: true },
          { hoTen: 'Trần Thị Bình', soDienThoai: '0955550003', soGiayTo: ' 079-200-000-111 ', laNguoiDungTen: false },
        ],
      },
      landlord.token,
    );
    assert.equal(dupIdCreate.status, 400);
    assert.equal((dupIdCreate.data.error as { code: string }).code, 'TRUNG_SO_GIAY_TO_THANH_VIEN');

    const okCreate = await apiJson(
      baseUrl,
      'POST',
      `/api/phong/${seed.phongTrong.maPhong}/hop-dong`,
      {
        ngayBatDau: '2026-10-01',
        ngayKetThuc: null,
        giaThue: 3_000_000,
        tienCoc: 3_000_000,
        dichVu: [{ maDichVu: seed.dvNuocCoDinh.maDichVu, soSuat: 1 }],
        thanhVien: [
          { hoTen: 'Nguyễn Văn An', soDienThoai: '0955550002', soGiayTo: '079200000111', laNguoiDungTen: true },
        ],
      },
      landlord.token,
    );
    assert.equal(okCreate.status, 201);
    const hd = okCreate.data.hopDong as {
      maHopDong: number;
      ngayKetThuc: string | null;
      thanhVien: Array<{ maThanhVien: number; maTaiKhoan: number }>;
    };
    assert.equal(hd.ngayKetThuc, null);
    await prisma.taiKhoan.update({
      where: { maTaiKhoan: hd.thanhVien[0]!.maTaiKhoan },
      data: { daXacMinhSoDienThoai: true },
    });
    const tenantToken = signAccessToken(hd.thanhVien[0]!.maTaiKhoan, VaiTro.KHACH_THUE);

    const missingReasonUpdate = await apiJson(
      baseUrl,
      'PATCH',
      `/api/hop-dong/${hd.maHopDong}`,
      { dieuKhoanKhac: 'Thiếu lý do' },
      landlord.token,
    );
    assert.equal(missingReasonUpdate.status, 400);

    // Hai thành viên ở ghép trùng họ tên (khác SĐT/không trùng CCCD) được phép lưu hợp lệ
    const sameNameUpdate = await apiJson(
      baseUrl,
      'PATCH',
      `/api/hop-dong/${hd.maHopDong}`,
      {
        lyDo: 'Thêm bạn cùng phòng trùng tên',
        xacNhanVuotSoNguoi: true,
        thanhVienThem: [
          { hoTen: 'NGUYỄN   VĂN AN', soDienThoai: '0955550004', laNguoiDungTen: false },
        ],
      },
      landlord.token,
    );
    assert.equal(sameNameUpdate.status, 200);

    const dupMemberRequest = await apiJson(
      baseUrl,
      'POST',
      `/api/hop-dong/${hd.maHopDong}/yeu-cau-thanh-vien`,
      {
        loaiYeuCau: 'THEM',
        hoTen: 'Trần Văn C',
        soGiayTo: '079 200 000 111',
      },
      tenantToken,
    );
    assert.equal(dupMemberRequest.status, 400);
    assert.equal((dupMemberRequest.data.error as { code: string }).code, 'TRUNG_SO_GIAY_TO_THANH_VIEN');
  });
});
