import './helpers/test-env.js';
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import type http from 'node:http';
import type { AddressInfo } from 'node:net';
import path from 'node:path';
import { after, before, beforeEach, describe, it } from 'node:test';
import {
  BenChiuChiPhi,
  CachTinhDichVu,
  LoaiDichVu,
  LoaiDoiTuongNhatKy,
  LoaiKhoan,
  LoaiKhoanThuChi,
  LoaiPhieu,
  LoaiThongBao,
  TrangThaiDichVu,
  TrangThaiHopDong,
  TrangThaiPhong,
  TrangThaiPhieuBaoPhi,
  TrangThaiSuCo,
  TrangThaiThanhToan,
  VaiTro,
} from '@lvtn/shared';
import { createApp } from '../src/app.js';
import { isoDateOnlyToDate, todayVietnamDateOnly } from '../src/lib/date.js';
import { env } from '../src/lib/env.js';
import { signAccessToken } from '../src/lib/jwt.js';
import { hashPassword } from '../src/lib/password.js';
import { prisma } from '../src/lib/prisma.js';
import { resetPushSender, setPushSenderForTest } from '../src/lib/push.js';
import { resetSmsSender } from '../src/lib/sms.js';
import { UPLOADS_DIR } from '../src/lib/upload.js';

const TEST_PHONES = [
  '0988880001',
  '0988880002',
  '0988880003',
  '0988880004',
  '0988880005',
  '0988880006',
  '0988880007',
  '0988880008',
  '0988880009',
  '0988880010',
];

const TINY_PNG_BYTES = Buffer.from(
  '89504e470d0a1a0a0000000d49484452000000010000000108060000001f15c4890000000a49444154789c63000100000500010d0a2db40000000049454e44ae426082',
  'hex',
);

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

    await prisma.giaoDichNganHang.deleteMany({
      where: { maTaiKhoan: { in: accountIds } },
    });

    if (contractIds.length > 0) {
      await prisma.thanhToan.deleteMany({
        where: { phieuBaoPhi: { maHopDong: { in: contractIds } } },
      });
    }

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

    const invoiceIds =
      contractIds.length > 0
        ? (
            await prisma.phieuBaoPhi.findMany({
              where: { maHopDong: { in: contractIds } },
              select: { maPhieu: true },
            })
          ).map((p) => p.maPhieu)
        : [];

    const meterIds =
      nhaTroIds.length > 0
        ? (
            await prisma.chiSoDienNuoc.findMany({
              where: { phong: { maNhaTro: { in: nhaTroIds } } },
              select: { maChiSo: true },
            })
          ).map((c) => c.maChiSo)
        : [];

    await prisma.nhatKyThayDoi.deleteMany({
      where: {
        OR: [
          { maTaiKhoan: { in: accountIds } },
          ...(contractIds.length > 0
            ? [{ loaiDoiTuong: LoaiDoiTuongNhatKy.HOP_DONG, maDoiTuong: { in: contractIds } }]
            : []),
          ...(invoiceIds.length > 0
            ? [{ loaiDoiTuong: LoaiDoiTuongNhatKy.PHIEU_BAO_PHI, maDoiTuong: { in: invoiceIds } }]
            : []),
          ...(meterIds.length > 0
            ? [{ loaiDoiTuong: LoaiDoiTuongNhatKy.CHI_SO, maDoiTuong: { in: meterIds } }]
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
    }

    if (nhaTroIds.length > 0 || contractIds.length > 0) {
      await prisma.hinhAnhSuCo.deleteMany({
        where: {
          suCo: {
            OR: [
              ...(contractIds.length > 0 ? [{ maHopDong: { in: contractIds } }] : []),
              ...(nhaTroIds.length > 0 ? [{ phong: { maNhaTro: { in: nhaTroIds } } }] : []),
            ],
          },
        },
      });
      await prisma.suCo.deleteMany({
        where: {
          OR: [
            ...(contractIds.length > 0 ? [{ maHopDong: { in: contractIds } }] : []),
            ...(nhaTroIds.length > 0 ? [{ phong: { maNhaTro: { in: nhaTroIds } } }] : []),
          ],
        },
      });
    }

    if (contractIds.length > 0) {
      await prisma.hinhAnhHopDong.deleteMany({
        where: { maHopDong: { in: contractIds } },
      });
      await prisma.dichVuHopDong.deleteMany({
        where: { maHopDong: { in: contractIds } },
      });
    }

    if (nhaTroIds.length > 0 || contractIds.length > 0) {
      await prisma.chiSoDienNuoc.deleteMany({
        where: {
          OR: [
            ...(contractIds.length > 0 ? [{ maHopDong: { in: contractIds } }] : []),
            ...(nhaTroIds.length > 0 ? [{ phong: { maNhaTro: { in: nhaTroIds } } }] : []),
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
      await prisma.khoanThuChi.deleteMany({
        where: { maNhaTro: { in: nhaTroIds } },
      });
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

async function createAccountWithToken(soDienThoai: string, hoTen: string, vaiTro: VaiTro) {
  const matKhau = await hashPassword('MatKhau123');
  const tk = await prisma.taiKhoan.create({
    data: {
      soDienThoai,
      matKhau,
      hoTen,
      laChuTro: vaiTro === VaiTro.CHU_TRO,
      daXacMinhSoDienThoai: true,
    },
  });
  const token = signAccessToken(tk.maTaiKhoan, vaiTro);
  return { tk, token };
}

describe('Nhóm F — Sự cố, Thu chi khác, Thống kê & Thông báo', () => {
  let server: http.Server;
  let baseUrl = '';

  async function api(
    method: string,
    urlPath: string,
    options?: {
      token?: string;
      body?: unknown;
    },
  ) {
    const res = await fetch(`${baseUrl}${urlPath}`, {
      method,
      headers: {
        ...(options?.body !== undefined ? { 'Content-Type': 'application/json' } : {}),
        ...(options?.token ? { Authorization: `Bearer ${options.token}` } : {}),
      },
      body: options?.body !== undefined ? JSON.stringify(options.body) : undefined,
    });
    const text = await res.text();
    const data = text ? (JSON.parse(text) as Record<string, unknown>) : null;
    return { status: res.status, data };
  }

  async function uploadSuCoImage(token: string): Promise<string> {
    const form = new FormData();
    form.append('file', new Blob([TINY_PNG_BYTES], { type: 'image/png' }), 'su-co.png');
    const res = await fetch(`${baseUrl}/api/uploads?loai=su-co`, {
      method: 'POST',
      headers: { Authorization: `Bearer ${token}` },
      body: form,
    });
    assert.equal(res.status, 201);
    const body = (await res.json()) as { duongDan: string };
    uploadedFilesToClean.add(body.duongDan);
    return body.duongDan;
  }

  before(async () => {
    assert.equal(env.DATABASE_NAME, 'quan_ly_nha_tro_test');
    assert.notEqual(env.DATABASE_PORT, 3306);
    const app = createApp();
    await new Promise<void>((resolve) => {
      server = app.listen(0, '127.0.0.1', () => {
        const address = server.address() as AddressInfo;
        baseUrl = `http://127.0.0.1:${address.port}`;
        resolve();
      });
    });
  });

  beforeEach(async () => {
    resetPushSender();
    resetSmsSender();
    await cleanupTestData();
  });

  after(async () => {
    resetPushSender();
    resetSmsSender();
    await cleanupTestData();
    await new Promise<void>((resolve) => server.close(() => resolve()));
    await prisma.$disconnect();
  });

  it('4.1.10 TC 1–3: Luồng sự cố đầy đủ (ảnh, thông báo, hủy khi MOI, chặn KHACH_THUE khi chưa/đã thanh lý, tự gộp vào phiếu)', async () => {
    const landlord = await createAccountWithToken(TEST_PHONES[0]!, 'Chủ Trọ F1', VaiTro.CHU_TRO);
    const tenant1 = await createAccountWithToken(TEST_PHONES[1]!, 'Khách F1', VaiTro.KHACH_THUE);
    const tenant2 = await createAccountWithToken(TEST_PHONES[2]!, 'Khách F2', VaiTro.KHACH_THUE);
    const outsider = await createAccountWithToken(TEST_PHONES[3]!, 'Khách Ngoài', VaiTro.KHACH_THUE);

    const nhaTro = await prisma.nhaTro.create({
      data: {
        maTaiKhoan: landlord.tk.maTaiKhoan,
        tenNhaTro: 'Nhà Trọ Test F1',
        diaChi: '12 Nguyễn Trãi',
        ngayLapPhieu: 1,
        soNgayHanThanhToan: 5,
      },
    });
    const room1 = await prisma.phong.create({
      data: {
        maNhaTro: nhaTro.maNhaTro,
        tenPhong: 'P101',
        khuDay: 'Dãy 1',
        soNguoiToiDa: 2,
        giaThueNiemYet: 3000000,
        trangThai: TrangThaiPhong.DANG_THUE,
      },
    });
    const room2 = await prisma.phong.create({
      data: {
        maNhaTro: nhaTro.maNhaTro,
        tenPhong: 'P102',
        khuDay: 'Dãy 1',
        soNguoiToiDa: 2,
        giaThueNiemYet: 2500000,
        trangThai: TrangThaiPhong.DANG_THUE,
      },
    });
    const emptyRoom = await prisma.phong.create({
      data: {
        maNhaTro: nhaTro.maNhaTro,
        tenPhong: 'P103',
        khuDay: 'Dãy 1',
        soNguoiToiDa: 2,
        giaThueNiemYet: 2200000,
        trangThai: TrangThaiPhong.TRONG,
      },
    });

    const curMonth = todayVietnamDateOnly().slice(0, 7);
    const contract1 = await prisma.hopDong.create({
      data: {
        maPhong: room1.maPhong,
        ngayBatDau: isoDateOnlyToDate(`${curMonth}-01`),
        ngayKetThuc: isoDateOnlyToDate('2027-12-01'),
        giaThue: 3000000,
        tienCoc: 3000000,
        trangThai: TrangThaiHopDong.DANG_HIEU_LUC,
        thanhVien: {
          createMany: {
            data: [
              { hoTen: tenant1.tk.hoTen, maTaiKhoan: tenant1.tk.maTaiKhoan, laNguoiDungTen: true },
              { hoTen: tenant2.tk.hoTen, maTaiKhoan: tenant2.tk.maTaiKhoan, laNguoiDungTen: false },
            ],
          },
        },
      },
    });

    const contract2 = await prisma.hopDong.create({
      data: {
        maPhong: room2.maPhong,
        ngayBatDau: isoDateOnlyToDate('2026-10-01'),
        ngayKetThuc: isoDateOnlyToDate('2027-10-01'),
        giaThue: 2500000,
        tienCoc: 2500000,
        trangThai: TrangThaiHopDong.DANG_HIEU_LUC,
        thanhVien: {
          create: {
            hoTen: outsider.tk.hoTen,
            maTaiKhoan: outsider.tk.maTaiKhoan,
            laNguoiDungTen: true,
          },
        },
      },
    });

    // Khách ngoài không được báo sự cố phòng P101
    const forbiddenReport = await api('POST', '/api/khach-thue/su-co', {
      token: outsider.token,
      body: { maPhong: room1.maPhong, moTa: 'Hỏng khóa' },
    });
    assert.equal(forbiddenReport.status, 403);

    // Khách P101 upload ảnh và báo sự cố
    const uploadedImg = await uploadSuCoImage(tenant1.token);
    const createdRes = await api('POST', '/api/khach-thue/su-co', {
      token: tenant1.token,
      body: {
        maPhong: room1.maPhong,
        moTa: 'Rò rỉ vòi sen nhà tắm',
        hinhAnh: [uploadedImg],
      },
    });
    assert.equal(createdRes.status, 201);
    const sc1 = createdRes.data as Record<string, unknown>;
    const maSuCo1 = sc1.maSuCo as number;
    assert.equal(sc1.trangThai, TrangThaiSuCo.MOI);
    assert.equal(sc1.maHopDong, contract1.maHopDong);
    assert.equal((sc1.hinhAnh as unknown[]).length, 1);

    // Chủ trọ nhận được thông báo SU_CO
    const landlordInbox = await api('GET', '/api/thong-bao', { token: landlord.token });
    assert.equal(landlordInbox.status, 200);
    const landlordMsgs = landlordInbox.data!.danhSach as Array<Record<string, unknown>>;
    assert.ok(
      landlordMsgs.some(
        (m) => m.loaiThongBao === LoaiThongBao.SU_CO && m.maDoiTuong === maSuCo1,
      ),
    );

    // Chủ trọ KHÔNG được hủy sự cố do Khách tạo (4.1.10 TC 2)
    const landlordCancelOther = await api('POST', `/api/su-co/${maSuCo1}/huy`, {
      token: landlord.token,
    });
    assert.equal(landlordCancelOther.status, 403);

    // Bạn cùng phòng (tenant2) xem được nhưng không được hủy sự cố của tenant1
    const tenant2List = await api('GET', '/api/khach-thue/su-co', { token: tenant2.token });
    assert.equal(tenant2List.status, 200);
    assert.equal((tenant2List.data!.danhSach as unknown[]).length, 1);
    const tenant2CancelOther = await api('POST', `/api/su-co/${maSuCo1}/huy`, {
      token: tenant2.token,
    });
    assert.equal(tenant2CancelOther.status, 403);

    // Tạo thêm 1 sự cố rồi tenant1 tự hủy khi còn MOI (4.1.10 TC 2)
    const tempRes = await api('POST', '/api/khach-thue/su-co', {
      token: tenant1.token,
      body: { maPhong: room1.maPhong, moTa: 'Bấm nhầm sự cố' },
    });
    assert.equal(tempRes.status, 201);
    const tempId = tempRes.data!.maSuCo as number;
    const cancelSelf = await api('POST', `/api/su-co/${tempId}/huy`, { token: tenant1.token });
    assert.equal(cancelSelf.status, 200);
    assert.equal(cancelSelf.data!.trangThai, TrangThaiSuCo.DA_HUY);

    // Không thể mở lại sự cố DA_HUY
    const reopenCanceled = await api('PATCH', `/api/su-co/${tempId}`, {
      token: landlord.token,
      body: { trangThai: TrangThaiSuCo.DANG_XU_LY },
    });
    assert.equal(reopenCanceled.status, 409);

    // Chủ trọ tiếp nhận sc1 -> DANG_XU_LY -> tenant1 không được hủy nữa
    const acceptRes = await api('PATCH', `/api/su-co/${maSuCo1}`, {
      token: landlord.token,
      body: { trangThai: TrangThaiSuCo.DANG_XU_LY, nguyenNhan: 'Hỏng van khóa' },
    });
    assert.equal(acceptRes.status, 200);
    assert.equal(acceptRes.data!.trangThai, TrangThaiSuCo.DANG_XU_LY);

    const cancelAfterAccept = await api('POST', `/api/su-co/${maSuCo1}/huy`, {
      token: tenant1.token,
    });
    assert.equal(cancelAfterAccept.status, 409);

    // Hoàn tất sc1 với chi phí Khách chịu -> lưu ngayHoanTat & tự động vào phiếu kỳ mới
    const doneRes = await api('PATCH', `/api/su-co/${maSuCo1}`, {
      token: landlord.token,
      body: {
        trangThai: TrangThaiSuCo.HOAN_TAT,
        ketQua: 'Đã thay van và đầu vòi mới',
        chiPhi: 250000,
        benChiuChiPhi: BenChiuChiPhi.KHACH_THUE,
      },
    });
    assert.equal(doneRes.status, 200);
    assert.equal(doneRes.data!.trangThai, TrangThaiSuCo.HOAN_TAT);
    assert.ok(doneRes.data!.ngayHoanTat);
    assert.equal(doneRes.data!.chiPhi, 250000);
    assert.equal(doneRes.data!.benChiuChiPhi, BenChiuChiPhi.KHACH_THUE);

    // Tạo phiếu nháp cho hợp đồng 1 -> chi tiết phiếu tự động chứa dòng SU_CO 250000
    const draftRes = await api('POST', `/api/hop-dong/${contract1.maHopDong}/phieu-bao-phi`, {
      token: landlord.token,
      body: { kyThang: curMonth },
    });
    assert.equal(draftRes.status, 201);
    const lines = draftRes.data!.chiTietPhieu as Array<Record<string, unknown>>;
    const suCoLine = lines.find(
      (ct) => ct.loaiKhoan === LoaiKhoan.SU_CO && ct.maSuCo === maSuCo1,
    );
    assert.ok(suCoLine);
    assert.equal(suCoLine.soTien, 250000);

    // Sự cố đã tính vào phiếu thì không cho sửa chi phí / bên chịu chi phí nữa
    const editBilled = await api('PATCH', `/api/su-co/${maSuCo1}`, {
      token: landlord.token,
      body: { chiPhi: 300000, benChiuChiPhi: BenChiuChiPhi.KHACH_THUE },
    });
    assert.equal(editBilled.status, 409);

    // Chủ trọ tạo sự cố cho phòng TRỐNG -> maHopDong = null -> cấm chọn KHACH_THUE chịu
    const emptyRes = await api('POST', `/api/nha-tro/${nhaTro.maNhaTro}/su-co`, {
      token: landlord.token,
      body: { maPhong: emptyRoom.maPhong, moTa: 'Sơn lại tường phòng trống' },
    });
    assert.equal(emptyRes.status, 201);
    assert.equal(emptyRes.data!.maHopDong, null);
    const emptyScId = emptyRes.data!.maSuCo as number;

    const failEmptyTenantCost = await api('PATCH', `/api/su-co/${emptyScId}`, {
      token: landlord.token,
      body: {
        trangThai: TrangThaiSuCo.HOAN_TAT,
        chiPhi: 400000,
        benChiuChiPhi: BenChiuChiPhi.KHACH_THUE,
      },
    });
    assert.equal(failEmptyTenantCost.status, 409);

    const okEmptyLandlordCost = await api('PATCH', `/api/su-co/${emptyScId}`, {
      token: landlord.token,
      body: {
        trangThai: TrangThaiSuCo.HOAN_TAT,
        chiPhi: 400000,
        benChiuChiPhi: BenChiuChiPhi.CHU_TRO,
      },
    });
    assert.equal(okEmptyLandlordCost.status, 200);

    // 4.1.10 TC 3 B2: Sự cố tạo khi hợp đồng P102 hiệu lực, sau đó hợp đồng bị thanh lý -> cấm chọn KHACH_THUE
    const scRoom2 = await api('POST', '/api/khach-thue/su-co', {
      token: outsider.token,
      body: { maPhong: room2.maPhong, moTa: 'Hư bóng đèn trần' },
    });
    assert.equal(scRoom2.status, 201);
    const scRoom2Id = scRoom2.data!.maSuCo as number;

    await prisma.hopDong.update({
      where: { maHopDong: contract2.maHopDong },
      data: { trangThai: TrangThaiHopDong.DA_THANH_LY },
    });

    const assignTerminatedContract = await api('PATCH', `/api/su-co/${scRoom2Id}`, {
      token: landlord.token,
      body: {
        trangThai: TrangThaiSuCo.HOAN_TAT,
        chiPhi: 150000,
        benChiuChiPhi: BenChiuChiPhi.KHACH_THUE,
      },
    });
    assert.equal(assignTerminatedContract.status, 409);

    const assignLandlordInstead = await api('PATCH', `/api/su-co/${scRoom2Id}`, {
      token: landlord.token,
      body: {
        trangThai: TrangThaiSuCo.HOAN_TAT,
        chiPhi: 150000,
        benChiuChiPhi: BenChiuChiPhi.CHU_TRO,
      },
    });
    assert.equal(assignLandlordInstead.status, 200);
  });

  it('2.3.1.33 & 2.3.1.34: Thu chi khác và Thống kê (lũy kế thực thu, mốc VN, cọc âm/dương, snapshot bất biến)', async () => {
    const landlord = await createAccountWithToken(TEST_PHONES[4]!, 'Chủ Trọ F2', VaiTro.CHU_TRO);
    const otherLandlord = await createAccountWithToken(TEST_PHONES[5]!, 'Chủ Trọ Khác', VaiTro.CHU_TRO);
    const tenant = await createAccountWithToken(TEST_PHONES[6]!, 'Khách F3', VaiTro.KHACH_THUE);

    const house1 = await prisma.nhaTro.create({
      data: {
        maTaiKhoan: landlord.tk.maTaiKhoan,
        tenNhaTro: 'Nhà Trọ A',
        diaChi: 'Số 1',
        ngayLapPhieu: 1,
        soNgayHanThanhToan: 5,
      },
    });
    const house2 = await prisma.nhaTro.create({
      data: {
        maTaiKhoan: landlord.tk.maTaiKhoan,
        tenNhaTro: 'Nhà Trọ B',
        diaChi: 'Số 2',
        ngayLapPhieu: 1,
        soNgayHanThanhToan: 5,
      },
    });
    const alienHouse = await prisma.nhaTro.create({
      data: {
        maTaiKhoan: otherLandlord.tk.maTaiKhoan,
        tenNhaTro: 'Nhà Trọ Người Khác',
        diaChi: 'Số 99',
        ngayLapPhieu: 1,
        soNgayHanThanhToan: 5,
      },
    });

    // Phòng nhà A: 1 DANG_THUE, 1 DA_GIU_CHO; nhà B: 1 TRONG, 1 TAM_NGUNG
    const pA1 = await prisma.phong.create({
      data: { maNhaTro: house1.maNhaTro, tenPhong: 'A1', khuDay: 'Dãy 1', soNguoiToiDa: 2, giaThueNiemYet: 3000000, trangThai: TrangThaiPhong.DANG_THUE },
    });
    const pA2 = await prisma.phong.create({
      data: { maNhaTro: house1.maNhaTro, tenPhong: 'A2', khuDay: 'Dãy 1', soNguoiToiDa: 2, giaThueNiemYet: 2500000, trangThai: TrangThaiPhong.DA_GIU_CHO },
    });
    const pB1 = await prisma.phong.create({
      data: { maNhaTro: house2.maNhaTro, tenPhong: 'B1', khuDay: 'Dãy 1', soNguoiToiDa: 2, giaThueNiemYet: 2000000, trangThai: TrangThaiPhong.TRONG },
    });
    await prisma.phong.create({
      data: { maNhaTro: house2.maNhaTro, tenPhong: 'B2', khuDay: 'Dãy 1', soNguoiToiDa: 2, giaThueNiemYet: 2000000, trangThai: TrangThaiPhong.TAM_NGUNG },
    });
    const pAlien = await prisma.phong.create({
      data: { maNhaTro: alienHouse.maNhaTro, tenPhong: 'Z1', khuDay: 'Dãy 1', soNguoiToiDa: 2, giaThueNiemYet: 5000000, trangThai: TrangThaiPhong.DANG_THUE },
    });

    // Hợp đồng hiệu lực tại pA1 (cọc đang giữ = 3.000.000)
    const hdActive = await prisma.hopDong.create({
      data: {
        maPhong: pA1.maPhong,
        ngayBatDau: isoDateOnlyToDate('2026-10-01'),
        ngayKetThuc: isoDateOnlyToDate('2027-10-01'),
        giaThue: 3000000,
        tienCoc: 3000000,
        trangThai: TrangThaiHopDong.DANG_HIEU_LUC,
        thanhVien: { create: { hoTen: tenant.tk.hoTen, maTaiKhoan: tenant.tk.maTaiKhoan, laNguoiDungTen: true } },
      },
    });

    // Hợp đồng đã thanh lý 1 ở pA2 (giữ lại 1.2M từ cọc 3M, hoàn 1.8M)
    const hdLiq1 = await prisma.hopDong.create({
      data: {
        maPhong: pA2.maPhong,
        ngayBatDau: isoDateOnlyToDate('2026-08-01'),
        ngayKetThuc: isoDateOnlyToDate('2026-12-01'),
        ngayChamDut: isoDateOnlyToDate('2026-11-12'),
        giaThue: 3000000,
        tienCoc: 3000000,
        trangThai: TrangThaiHopDong.DA_THANH_LY,
      },
    });
    // Hợp đồng đã thanh lý 2 ở pB1 (cọc 2M, hoàn 2.7M -> tiền cọc đã dùng = -700.000)
    const hdLiq2 = await prisma.hopDong.create({
      data: {
        maPhong: pB1.maPhong,
        ngayBatDau: isoDateOnlyToDate('2026-08-01'),
        ngayKetThuc: isoDateOnlyToDate('2026-12-01'),
        ngayChamDut: isoDateOnlyToDate('2026-11-15'),
        giaThue: 2000000,
        tienCoc: 2000000,
        trangThai: TrangThaiHopDong.DA_THANH_LY,
      },
    });
    // Hợp đồng nhà người khác (không bao giờ lọt vào thống kê của landlord)
    const hdAlien = await prisma.hopDong.create({
      data: {
        maPhong: pAlien.maPhong,
        ngayBatDau: isoDateOnlyToDate('2026-10-01'),
        ngayKetThuc: isoDateOnlyToDate('2027-10-01'),
        giaThue: 5000000,
        tienCoc: 5000000,
        trangThai: TrangThaiHopDong.DANG_HIEU_LUC,
      },
    });

    // Phiếu 1 (3.000.000): thanh toán 2.000.000 ngày 2026-10-15 + 1.500.000 ngày 2026-11-10 (dư 500k -> chỉ nhận 1.000.000!)
    await prisma.phieuBaoPhi.create({
      data: {
        maHopDong: hdActive.maHopDong,
        loaiPhieu: LoaiPhieu.DINH_KY,
        kyThang: '2026-10',
        ngayPhatHanh: isoDateOnlyToDate('2026-10-01'),
        hanThanhToan: isoDateOnlyToDate('2026-10-06'),
        trangThai: TrangThaiPhieuBaoPhi.DA_PHAT_HANH,
        chiTietPhieu: {
          create: { loaiKhoan: LoaiKhoan.TIEN_PHONG, noiDung: 'Tiền phòng T10', soLuong: 1, donGia: 3000000, soTien: 3000000 },
        },
        thanhToan: {
          create: [
            {
              hinhThuc: 'TIEN_MAT',
              soTien: 2000000,
              trangThai: TrangThaiThanhToan.DA_XAC_NHAN,
              thoiDiemTao: new Date('2026-10-15T10:00:00+07:00'),
              thoiDiemXacNhan: new Date('2026-10-15T10:00:00+07:00'),
            },
            {
              hinhThuc: 'CHUYEN_KHOAN',
              soTien: 1500000,
              trangThai: TrangThaiThanhToan.DA_XAC_NHAN,
              thoiDiemTao: new Date('2026-11-10T10:00:00+07:00'),
              thoiDiemXacNhan: new Date('2026-11-10T10:00:00+07:00'),
            },
          ],
        },
      },
    });

    // Phiếu 2 (1.500.000): trả 600.000 vào 2026-11-01T00:30:00+07:00 (2026-10-31T17:30Z -> phải tính vào tháng 11 VN!), còn nợ 900.000
    await prisma.phieuBaoPhi.create({
      data: {
        maHopDong: hdActive.maHopDong,
        loaiPhieu: LoaiPhieu.DINH_KY,
        kyThang: '2026-11',
        ngayPhatHanh: isoDateOnlyToDate('2026-11-01'),
        hanThanhToan: isoDateOnlyToDate('2026-11-06'),
        trangThai: TrangThaiPhieuBaoPhi.DA_PHAT_HANH,
        chiTietPhieu: {
          create: { loaiKhoan: LoaiKhoan.TIEN_PHONG, noiDung: 'Tiền phòng T11', soLuong: 1, donGia: 1500000, soTien: 1500000 },
        },
        thanhToan: {
          create: {
            hinhThuc: 'CHUYEN_KHOAN',
            soTien: 600000,
            trangThai: TrangThaiThanhToan.DA_XAC_NHAN,
            thoiDiemTao: new Date('2026-11-01T00:30:00+07:00'),
            thoiDiemXacNhan: new Date('2026-11-01T00:30:00+07:00'),
          },
        },
      },
    });

    // Hai phiếu thanh lý trong tháng 11
    await prisma.phieuBaoPhi.create({
      data: {
        maHopDong: hdLiq1.maHopDong,
        loaiPhieu: LoaiPhieu.THANH_LY,
        kyThang: '2026-11',
        ngayPhatHanh: isoDateOnlyToDate('2026-11-12'),
        hanThanhToan: isoDateOnlyToDate('2026-11-17'),
        trangThai: TrangThaiPhieuBaoPhi.DA_PHAT_HANH,
        chiTietPhieu: {
          create: [
            { loaiKhoan: LoaiKhoan.TIEN_PHONG, noiDung: 'Tiền phòng lẻ', soLuong: 1, donGia: 1200000, soTien: 1200000 },
            { loaiKhoan: LoaiKhoan.KHAU_TRU_COC, noiDung: 'Khấu trừ tiền cọc', soLuong: 1, donGia: -3000000, soTien: -3000000 },
          ],
        },
      },
    });
    await prisma.phieuBaoPhi.create({
      data: {
        maHopDong: hdLiq2.maHopDong,
        loaiPhieu: LoaiPhieu.THANH_LY,
        kyThang: '2026-11',
        ngayPhatHanh: isoDateOnlyToDate('2026-11-15'),
        hanThanhToan: isoDateOnlyToDate('2026-11-20'),
        trangThai: TrangThaiPhieuBaoPhi.DA_PHAT_HANH,
        chiTietPhieu: {
          create: [
            { loaiKhoan: LoaiKhoan.DIEU_CHINH, noiDung: 'Hoàn trả tiền trả trước', soLuong: 1, donGia: -700000, soTien: -700000, lyDoDieuChinh: 'Hoàn trả khách' },
            { loaiKhoan: LoaiKhoan.KHAU_TRU_COC, noiDung: 'Khấu trừ tiền cọc', soLuong: 1, donGia: -2000000, soTien: -2000000 },
          ],
        },
      },
    });

    // Phiếu nhà người khác (không được cộng vào thống kê)
    await prisma.phieuBaoPhi.create({
      data: {
        maHopDong: hdAlien.maHopDong,
        loaiPhieu: LoaiPhieu.DINH_KY,
        kyThang: '2026-11',
        ngayPhatHanh: isoDateOnlyToDate('2026-11-01'),
        hanThanhToan: isoDateOnlyToDate('2026-11-06'),
        trangThai: TrangThaiPhieuBaoPhi.DA_PHAT_HANH,
        chiTietPhieu: {
          create: { loaiKhoan: LoaiKhoan.TIEN_PHONG, noiDung: 'Tiền phòng Z1', soLuong: 1, donGia: 5000000, soTien: 5000000 },
        },
      },
    });

    // Sự cố Chủ trọ chịu (T11: 350k, T10: 500k) + Sự cố đang mở (snap)
    await prisma.suCo.create({
      data: {
        maPhong: pA1.maPhong,
        maHopDong: hdActive.maHopDong,
        maTaiKhoan: landlord.tk.maTaiKhoan,
        moTa: 'Sửa mái tôn T11',
        trangThai: TrangThaiSuCo.HOAN_TAT,
        chiPhi: 350000,
        benChiuChiPhi: BenChiuChiPhi.CHU_TRO,
        ngayHoanTat: new Date('2026-11-18T14:00:00+07:00'),
      },
    });
    await prisma.suCo.create({
      data: {
        maPhong: pB1.maPhong,
        maTaiKhoan: landlord.tk.maTaiKhoan,
        moTa: 'Thay ổ khóa T10',
        trangThai: TrangThaiSuCo.HOAN_TAT,
        chiPhi: 500000,
        benChiuChiPhi: BenChiuChiPhi.CHU_TRO,
        ngayHoanTat: new Date('2026-10-20T14:00:00+07:00'),
      },
    });
    await prisma.suCo.create({
      data: {
        maPhong: pA1.maPhong,
        maHopDong: hdActive.maHopDong,
        maTaiKhoan: tenant.tk.maTaiKhoan,
        moTa: 'Bóng đèn nhấp nháy đang chờ sửa',
        trangThai: TrangThaiSuCo.MOI,
      },
    });

    // Thu chi khác qua API (kiểm tra validation + CRUD)
    const badThuChi = await api('POST', `/api/nha-tro/${house1.maNhaTro}/thu-chi`, {
      token: landlord.token,
      body: { loai: LoaiKhoanThuChi.CHI, noiDung: 'Sai số tiền', soTien: 0, ngayPhatSinh: '2026-11-05' },
    });
    assert.equal(badThuChi.status, 400);

    const thu1 = await api('POST', `/api/nha-tro/${house1.maNhaTro}/thu-chi`, {
      token: landlord.token,
      body: { loai: LoaiKhoanThuChi.THU, noiDung: 'Bán phế liệu', soTien: 200000, ngayPhatSinh: '2026-11-08' },
    });
    assert.equal(thu1.status, 201);

    const chi1 = await api('POST', `/api/nha-tro/${house2.maNhaTro}/thu-chi`, {
      token: landlord.token,
      body: { loai: LoaiKhoanThuChi.CHI, noiDung: 'Mua bình chữa cháy', soTien: 450000, ngayPhatSinh: '2026-11-20' },
    });
    assert.equal(chi1.status, 201);

    const listThuChiH1 = await api('GET', `/api/nha-tro/${house1.maNhaTro}/thu-chi`, {
      token: landlord.token,
    });
    assert.equal(listThuChiH1.status, 200);
    assert.equal(listThuChiH1.data!.tongThuKhac, 200000);
    assert.equal(listThuChiH1.data!.tongChiKhac, 0);

    // Thống kê tất cả nhà trọ của Chủ trọ kỳ T11/2026
    const tkAllNov = await api(
      'GET',
      '/api/thong-ke?tuNgay=2026-11-01&denNgay=2026-11-30',
      { token: landlord.token },
    );
    assert.equal(tkAllNov.status, 200);
    const periodNov = tkAllNov.data!.trongKy as Record<string, number>;
    const snapNov = tkAllNov.data!.hienTai as Record<string, unknown>;
    assert.equal(periodNov.thucThuPhieu, 1600000); // 1.000.000 (Phiếu 1 phần trong cap) + 600.000 (Phiếu 2 lúc 00:30 VN 01/11)
    assert.equal(periodNov.tienCocDaDung, 500000); // 1.200.000 + (-700.000) (số có dấu tham khảo)
    assert.equal(periodNov.hoanTienThanhLy, 700000); // phần hoàn vượt cọc của nhà B đưa sang Tổng chi
    assert.equal(periodNov.thuKhac, 200000);
    assert.equal(periodNov.chiKhac, 450000);
    assert.equal(periodNov.chiPhiSuCo, 350000);
    assert.equal(periodNov.tongThu, 3000000); // 1.600.000 + 1.200.000 + 200.000 (khớp Dòng tiền)
    assert.equal(periodNov.tongChi, 1500000); // 450.000 + 350.000 + 700.000
    assert.equal(periodNov.chenhLech, 1500000);

    assert.equal(snapNov.tongCongNo, 900000);
    assert.equal(snapNov.tienCocDangGiu, 3000000);
    assert.equal(snapNov.soSuCoDangMo, 1);
    const roomsAll = snapNov.thongKePhong as Record<string, number>;
    assert.equal(roomsAll.tongSoPhong, 4);
    assert.equal(roomsAll.dangThue, 1);
    assert.equal(roomsAll.daGiuCho, 1);
    assert.equal(roomsAll.trong, 1);
    assert.equal(roomsAll.tamNgung, 1);

    // Lọc riêng nhà B: xác nhận cọc đã dùng giữ nguyên số âm -700.000
    const tkHouseBNov = await api(
      'GET',
      `/api/thong-ke?maNhaTro=${house2.maNhaTro}&tuNgay=2026-11-01&denNgay=2026-11-30`,
      { token: landlord.token },
    );
    assert.equal(tkHouseBNov.status, 200);
    const periodBNov = tkHouseBNov.data!.trongKy as Record<string, number>;
    assert.equal(periodBNov.tienCocDaDung, -700000);
    assert.equal(periodBNov.hoanTienThanhLy, 700000);
    assert.equal(periodBNov.tongThu, 0);
    assert.equal(periodBNov.tongChi, 1150000);
    assert.equal(periodBNov.chiKhac, 450000);
    assert.equal(periodBNov.chenhLech, -1150000);

    // Lọc kỳ không có dữ liệu (01/2026): chỉ số trong kỳ = 0, snapshot vẫn giữ nguyên!
    const tkEmptyMonth = await api(
      'GET',
      '/api/thong-ke?tuNgay=2026-01-01&denNgay=2026-01-31',
      { token: landlord.token },
    );
    assert.equal(tkEmptyMonth.status, 200);
    const pEmpty = tkEmptyMonth.data!.trongKy as Record<string, number>;
    const sEmpty = tkEmptyMonth.data!.hienTai as Record<string, unknown>;
    assert.equal(pEmpty.thucThuPhieu, 0);
    assert.equal(pEmpty.tienCocDaDung, 0);
    assert.equal(pEmpty.thuKhac, 0);
    assert.equal(pEmpty.chiKhac, 0);
    assert.equal(pEmpty.chiPhiSuCo, 0);
    assert.equal(sEmpty.tongCongNo, 900000);
    assert.equal(sEmpty.tienCocDangGiu, 3000000);

    // Thống kê tháng 10/2026: gồm 2.000.000 thu T10 và 500.000 sự cố T10 (không dính 00:30 ngày 01/11 VN)
    const tkOct = await api(
      'GET',
      '/api/thong-ke?tuNgay=2026-10-01&denNgay=2026-10-31',
      { token: landlord.token },
    );
    assert.equal(tkOct.status, 200);
    const pOct = tkOct.data!.trongKy as Record<string, number>;
    assert.equal(pOct.thucThuPhieu, 2000000);
    assert.equal(pOct.chiPhiSuCo, 500000);

    // Không cho xem thống kê nhà người khác
    const forbiddenStats = await api('GET', `/api/thong-ke?maNhaTro=${alienHouse.maNhaTro}`, {
      token: landlord.token,
    });
    assert.equal(forbiddenStats.status, 403);
  });

  it('4.1.12 TC 1–4: Thông báo chung, chịu lỗi push, kiểm tra mất quyền điều hướng & đánh dấu đã đọc', async () => {
    const landlord = await createAccountWithToken(TEST_PHONES[7]!, 'Chủ Trọ TB', VaiTro.CHU_TRO);
    const tenantA = await createAccountWithToken(TEST_PHONES[8]!, 'Khách A', VaiTro.KHACH_THUE);
    const tenantB = await createAccountWithToken(TEST_PHONES[9]!, 'Khách B', VaiTro.KHACH_THUE);

    // Đăng ký device token cho tenantA & tenantB
    await api('PATCH', '/api/account/device-token', {
      token: tenantA.token,
      body: { maThietBiNhanThongBao: 'ExponentPushToken[tenantA-device]' },
    });
    await api('PATCH', '/api/account/device-token', {
      token: tenantB.token,
      body: { maThietBiNhanThongBao: 'ExponentPushToken[tenantB-device]' },
    });

    const house = await prisma.nhaTro.create({
      data: {
        maTaiKhoan: landlord.tk.maTaiKhoan,
        tenNhaTro: 'Nhà Trọ TB',
        diaChi: '55 Lê Lợi',
        ngayLapPhieu: 1,
        soNgayHanThanhToan: 5,
      },
    });
    const r1 = await prisma.phong.create({
      data: { maNhaTro: house.maNhaTro, tenPhong: 'P1', khuDay: 'Dãy 1', soNguoiToiDa: 2, giaThueNiemYet: 2000000, trangThai: TrangThaiPhong.DANG_THUE },
    });
    const r2 = await prisma.phong.create({
      data: { maNhaTro: house.maNhaTro, tenPhong: 'P2', khuDay: 'Dãy 1', soNguoiToiDa: 2, giaThueNiemYet: 2000000, trangThai: TrangThaiPhong.DANG_THUE },
    });
    const rEmpty = await prisma.phong.create({
      data: { maNhaTro: house.maNhaTro, tenPhong: 'P3', khuDay: 'Dãy 1', soNguoiToiDa: 2, giaThueNiemYet: 2000000, trangThai: TrangThaiPhong.TRONG },
    });

    await prisma.hopDong.create({
      data: {
        maPhong: r1.maPhong,
        ngayBatDau: isoDateOnlyToDate('2026-10-01'),
        ngayKetThuc: isoDateOnlyToDate('2027-10-01'),
        giaThue: 2000000,
        tienCoc: 2000000,
        trangThai: TrangThaiHopDong.DANG_HIEU_LUC,
        thanhVien: { create: { hoTen: tenantA.tk.hoTen, maTaiKhoan: tenantA.tk.maTaiKhoan, laNguoiDungTen: true } },
      },
    });
    await prisma.hopDong.create({
      data: {
        maPhong: r2.maPhong,
        ngayBatDau: isoDateOnlyToDate('2026-10-01'),
        ngayKetThuc: isoDateOnlyToDate('2027-10-01'),
        giaThue: 2000000,
        tienCoc: 2000000,
        trangThai: TrangThaiHopDong.DANG_HIEU_LUC,
        thanhVien: { create: { hoTen: tenantB.tk.hoTen, maTaiKhoan: tenantB.tk.maTaiKhoan, laNguoiDungTen: true } },
      },
    });

    // Phòng trống không có khách thuê có tài khoản -> báo lỗi 400
    const noRecipient = await api('POST', `/api/nha-tro/${house.maNhaTro}/thong-bao`, {
      token: landlord.token,
      body: {
        tieuDe: 'Cúp điện',
        noiDung: 'Sửa lưới điện',
        phamVi: 'THEO_PHONG',
        danhSachMaPhong: [rEmpty.maPhong],
      },
    });
    assert.equal(noRecipient.status, 400);

    // 4.1.12 TC 2: Giả lập dịch vụ push lỗi -> vẫn lưu DB và trả 201 thành công
    let pushAttempted = 0;
    setPushSenderForTest({
      async send(tokens) {
        pushAttempted += tokens.length;
        throw new Error('FCM timeout simulated');
      },
    });

    try {
      const broadcastRes = await api('POST', `/api/nha-tro/${house.maNhaTro}/thong-bao`, {
        token: landlord.token,
        body: {
          tieuDe: 'Lịch bảo trì nước',
          noiDung: 'Ngày mai 9h bảo trì bồn nước 1 tiếng.',
          phamVi: 'THEO_PHONG',
          danhSachMaPhong: [r1.maPhong],
        },
      });
      assert.equal(broadcastRes.status, 201);
      assert.equal(broadcastRes.data!.soNguoiNhan, 1);
      assert.equal(pushAttempted, 1);
    } finally {
      resetPushSender();
    }

    // TenantA thấy thông báo nhưng TenantB không thấy
    const inboxA = await api('GET', '/api/thong-bao', { token: tenantA.token });
    assert.equal(inboxA.status, 200);
    assert.equal(inboxA.data!.soChuaDoc, 1);
    const msgAId = (inboxA.data!.danhSach as Array<{ maThongBao: number }>)[0]!.maThongBao;

    const inboxB = await api('GET', '/api/thong-bao', { token: tenantB.token });
    assert.equal(inboxB.status, 200);
    assert.equal(inboxB.data!.soChuaDoc, 0);

    // TenantB không xem được thông báo của TenantA (404)
    const stealMsg = await api('GET', `/api/thong-bao/${msgAId}`, { token: tenantB.token });
    assert.equal(stealMsg.status, 404);

    // 4.1.12 TC 3: Thông báo sự cố gắn đối tượng -> ban đầu coQuyenDieuHuong = true, sau khi rời phòng = false
    const suCoRes = await api('POST', '/api/khach-thue/su-co', {
      token: tenantA.token,
      body: { maPhong: r1.maPhong, moTa: 'Hỏng chốt cửa' },
    });
    assert.equal(suCoRes.status, 201);
    const maSuCo = suCoRes.data!.maSuCo as number;

    await api('PATCH', `/api/su-co/${maSuCo}`, {
      token: landlord.token,
      body: { trangThai: TrangThaiSuCo.DANG_XU_LY },
    });

    const inboxA2 = await api('GET', '/api/thong-bao', { token: tenantA.token });
    assert.equal(inboxA2.data!.soChuaDoc, 2);
    const suCoNotif = (inboxA2.data!.danhSach as Array<Record<string, unknown>>).find(
      (n) => n.loaiThongBao === LoaiThongBao.SU_CO && n.maDoiTuong === maSuCo,
    );
    assert.ok(suCoNotif);
    const maTbSuCo = suCoNotif.maThongBao as number;

    const detailBeforeLeave = await api('GET', `/api/thong-bao/${maTbSuCo}`, {
      token: tenantA.token,
    });
    assert.equal(detailBeforeLeave.status, 200);
    assert.equal(detailBeforeLeave.data!.coQuyenDieuHuong, true);
    assert.equal(detailBeforeLeave.data!.doiTuongVaiTro, VaiTro.KHACH_THUE);

    // TenantA đánh dấu đọc 1 tin và đánh dấu đọc tất cả (TC 4)
    const markOne = await api('PATCH', `/api/thong-bao/${maTbSuCo}/doc`, {
      token: tenantA.token,
    });
    assert.equal(markOne.status, 200);
    assert.equal(markOne.data!.daDoc, true);

    const markAll = await api('POST', '/api/thong-bao/doc-tat-ca', { token: tenantA.token });
    assert.equal(markAll.status, 200);
    assert.equal(markAll.data!.updatedCount, 1);

    const inboxAfterReadAll = await api('GET', '/api/thong-bao', { token: tenantA.token });
    assert.equal(inboxAfterReadAll.data!.soChuaDoc, 0);

    // Giả lập TenantA rời phòng (ngayRoi được ghi nhận) -> vẫn đọc được nội dung thông báo nhưng mất quyền điều hướng vào sự cố
    await prisma.thanhVienHopDong.updateMany({
      where: { maTaiKhoan: tenantA.tk.maTaiKhoan, ngayRoi: null },
      data: { ngayRoi: isoDateOnlyToDate(todayVietnamDateOnly()) },
    });

    const detailAfterLeave = await api('GET', `/api/thong-bao/${maTbSuCo}`, {
      token: tenantA.token,
    });
    assert.equal(detailAfterLeave.status, 200);
    assert.ok(detailAfterLeave.data!.noiDung);
    assert.equal(detailAfterLeave.data!.coQuyenDieuHuong, false);
    assert.ok(detailAfterLeave.data!.lyDoMatQuyen);

    const deniedSuCo = await api('GET', `/api/su-co/${maSuCo}`, { token: tenantA.token });
    assert.equal(deniedSuCo.status, 403);

    // Tách biệt hộp thư thông báo giữa 2 vai trò trên cùng một tài khoản (CHU_TRO vs KHACH_THUE)
    const otherLandlord = await createAccountWithToken(TEST_PHONES[0]!, 'Chủ Trọ Khác TB', VaiTro.CHU_TRO);
    const otherHouse = await prisma.nhaTro.create({
      data: {
        maTaiKhoan: otherLandlord.tk.maTaiKhoan,
        tenNhaTro: 'Nhà Trọ Chủ Khác',
        diaChi: '88 Hai Bà Trưng',
        ngayLapPhieu: 1,
        soNgayHanThanhToan: 5,
      },
    });
    const otherRoom = await prisma.phong.create({
      data: {
        maNhaTro: otherHouse.maNhaTro,
        tenPhong: 'K1',
        khuDay: 'Dãy 1',
        soNguoiToiDa: 1,
        giaThueNiemYet: 2500000,
        trangThai: TrangThaiPhong.DANG_THUE,
      },
    });
    await prisma.hopDong.create({
      data: {
        maPhong: otherRoom.maPhong,
        ngayBatDau: isoDateOnlyToDate('2026-10-01'),
        ngayKetThuc: isoDateOnlyToDate('2027-10-01'),
        giaThue: 2500000,
        tienCoc: 2500000,
        trangThai: TrangThaiHopDong.DANG_HIEU_LUC,
        thanhVien: {
          create: {
            hoTen: landlord.tk.hoTen,
            maTaiKhoan: landlord.tk.maTaiKhoan,
            laNguoiDungTen: true,
          },
        },
      },
    });
    const sendDual = await api('POST', `/api/nha-tro/${otherHouse.maNhaTro}/thong-bao`, {
      token: otherLandlord.token,
      body: {
        tieuDe: 'Thông báo từ chủ trọ khác',
        noiDung: 'Nhắc lịch thu tiền rác',
        phamVi: 'TAT_CA_PHONG',
      },
    });
    assert.equal(sendDual.status, 201);

    const landlordRoleInbox = await api('GET', '/api/thong-bao', { token: landlord.token });
    assert.equal(landlordRoleInbox.status, 200);
    const landlordRoleMsgs = landlordRoleInbox.data!.danhSach as Array<Record<string, unknown>>;
    assert.ok(landlordRoleMsgs.every((m) => m.maNhaTro === house.maNhaTro));
    assert.ok(!landlordRoleMsgs.some((m) => m.maNhaTro === otherHouse.maNhaTro));

    const dualTenantToken = signAccessToken(landlord.tk.maTaiKhoan, VaiTro.KHACH_THUE);
    const tenantRoleInbox = await api('GET', '/api/thong-bao', { token: dualTenantToken });
    assert.equal(tenantRoleInbox.status, 200);
    const tenantRoleMsgs = tenantRoleInbox.data!.danhSach as Array<Record<string, unknown>>;
    assert.equal(tenantRoleMsgs.length, 1);
    assert.equal(tenantRoleMsgs[0]!.maNhaTro, otherHouse.maNhaTro);
    assert.equal(tenantRoleMsgs[0]!.tieuDe, 'Thông báo từ chủ trọ khác');
  });

  it('Cập nhật chi phí sự cố sau hoàn tất, query rỗng hợp lệ và không đẩy push khi transaction rollback', async () => {
    const landlord = await createAccountWithToken(TEST_PHONES[0]!, 'Chủ Trọ F Extra', VaiTro.CHU_TRO);
    const tenant = await createAccountWithToken(TEST_PHONES[1]!, 'Khách F Extra', VaiTro.KHACH_THUE);
    await prisma.taiKhoan.update({
      where: { maTaiKhoan: tenant.tk.maTaiKhoan },
      data: { maThietBiNhanThongBao: 'ExponentPushToken[f-extra]' },
    });

    const house = await prisma.nhaTro.create({
      data: {
        maTaiKhoan: landlord.tk.maTaiKhoan,
        tenNhaTro: 'Nhà Trọ F Extra',
        diaChi: '99 Lý Thường Kiệt',
        ngayLapPhieu: 1,
        soNgayHanThanhToan: 5,
      },
    });
    const room = await prisma.phong.create({
      data: {
        maNhaTro: house.maNhaTro,
        tenPhong: 'F101',
        khuDay: 'Dãy 1',
        soNguoiToiDa: 2,
        giaThueNiemYet: 2_500_000,
        trangThai: TrangThaiPhong.DANG_THUE,
      },
    });
    await prisma.hopDong.create({
      data: {
        maPhong: room.maPhong,
        ngayBatDau: isoDateOnlyToDate('2026-11-01'),
        ngayKetThuc: isoDateOnlyToDate('2027-11-01'),
        giaThue: 2_500_000,
        tienCoc: 2_500_000,
        trangThai: TrangThaiHopDong.DANG_HIEU_LUC,
        thanhVien: {
          create: { hoTen: tenant.tk.hoTen, maTaiKhoan: tenant.tk.maTaiKhoan, laNguoiDungTen: true },
        },
      },
    });

    // 1. Sự cố cập nhật chi phí sau khi đã HOAN_TAT phải gửi thông báo cập nhật cho khách
    const createSc = await api('POST', `/api/nha-tro/${house.maNhaTro}/su-co`, {
      token: landlord.token,
      body: { maPhong: room.maPhong, moTa: 'Sửa ống nước bồn rửa' },
    });
    assert.equal(createSc.status, 201);
    const maSuCo = createSc.data!.maSuCo as number;

    const completeSc = await api('PATCH', `/api/su-co/${maSuCo}`, {
      token: landlord.token,
      body: {
        trangThai: TrangThaiSuCo.HOAN_TAT,
        ketQua: 'Đã thay ống',
        benChiuChiPhi: BenChiuChiPhi.KHACH_THUE,
        chiPhi: 200_000,
      },
    });
    assert.equal(completeSc.status, 200);
    const notiAfterComplete = await prisma.thongBaoNguoiNhan.count({
      where: { maTaiKhoan: tenant.tk.maTaiKhoan },
    });

    const updateCostSc = await api('PATCH', `/api/su-co/${maSuCo}`, {
      token: landlord.token,
      body: { chiPhi: 350_000 },
    });
    assert.equal(updateCostSc.status, 200);
    const notiAfterCostEdit = await prisma.thongBaoNguoiNhan.count({
      where: { maTaiKhoan: tenant.tk.maTaiKhoan },
    });
    assert.equal(notiAfterCostEdit, notiAfterComplete + 1);

    // 2. Chấp nhận tham số query rỗng across su-co, thu-chi, thong-ke, thong-bao
    const emptyQueries = await Promise.all([
      api('GET', `/api/nha-tro/${house.maNhaTro}/su-co?trangThai=`, { token: landlord.token }),
      api('GET', `/api/nha-tro/${house.maNhaTro}/thu-chi?loai=&tuNgay=&denNgay=`, { token: landlord.token }),
      api('GET', '/api/thong-ke?maNhaTro=&tuNgay=&denNgay=', { token: landlord.token }),
      api('GET', `/api/thong-bao?chiChuaDoc=`, { token: tenant.token }),
    ]);
    for (const res of emptyQueries) {
      assert.equal(res.status, 200);
    }

    // 3. Transaction rollback không được đẩy push notification ra ngoài
    let pushCalls = 0;
    setPushSenderForTest({
      async send() {
        pushCalls += 1;
      },
    });
    try {
      const { createNotificationInTx } = await import('../src/modules/thong-bao/thong-bao.helper.js');
      await assert.rejects(() =>
        prisma.$transaction(async (tx) => {
          await createNotificationInTx(tx, {
            maNhaTro: house.maNhaTro,
            loaiThongBao: LoaiThongBao.CHUNG,
            tieuDe: 'Push ma',
            noiDung: 'Không được gửi khi rollback',
            recipientAccountIds: [tenant.tk.maTaiKhoan],
          });
          throw new Error('SIMULATED_ROLLBACK');
        }),
      );
      await new Promise((r) => setTimeout(r, 30));
      assert.equal(pushCalls, 0);
    } finally {
      resetPushSender();
    }
  });

  it('PATCH/DELETE thu-chi (kể cả IDOR 403), GET/404 nhà-trọ thông-báo, su-co đổi bên chịu chi phí / thanh lý / lọc khách thuê, và thống kê thanh toán thoiDiemXacNhan null', async () => {
    const landlord = await createAccountWithToken(TEST_PHONES[0]!, 'Chủ Trọ F3', VaiTro.CHU_TRO);
    const otherLandlord = await createAccountWithToken(TEST_PHONES[1]!, 'Chủ Trọ Khác F3', VaiTro.CHU_TRO);
    const tenant = await createAccountWithToken(TEST_PHONES[2]!, 'Khách Thuê F3', VaiTro.KHACH_THUE);

    const house1 = await prisma.nhaTro.create({
      data: {
        maTaiKhoan: landlord.tk.maTaiKhoan,
        tenNhaTro: 'Nhà F3-1',
        diaChi: '10 Đường F3',
        ngayLapPhieu: 1,
        soNgayHanThanhToan: 5,
      },
    });
    const otherHouse = await prisma.nhaTro.create({
      data: {
        maTaiKhoan: otherLandlord.tk.maTaiKhoan,
        tenNhaTro: 'Nhà F3-Khác',
        diaChi: '99 Đường Khác',
        ngayLapPhieu: 1,
        soNgayHanThanhToan: 5,
      },
    });
    const r1 = await prisma.phong.create({
      data: { maNhaTro: house1.maNhaTro, tenPhong: 'F301', khuDay: '1', soNguoiToiDa: 2, giaThueNiemYet: 2_000_000, trangThai: TrangThaiPhong.DANG_THUE },
    });
    const r2 = await prisma.phong.create({
      data: { maNhaTro: house1.maNhaTro, tenPhong: 'F302', khuDay: '1', soNguoiToiDa: 2, giaThueNiemYet: 2_000_000, trangThai: TrangThaiPhong.DANG_THUE },
    });
    const rOther = await prisma.phong.create({
      data: { maNhaTro: otherHouse.maNhaTro, tenPhong: 'X1', khuDay: '1', soNguoiToiDa: 2, giaThueNiemYet: 2_000_000, trangThai: TrangThaiPhong.TRONG },
    });

    const hd1 = await prisma.hopDong.create({
      data: {
        maPhong: r1.maPhong,
        ngayBatDau: isoDateOnlyToDate('2026-10-01'),
        ngayKetThuc: isoDateOnlyToDate('2027-10-01'),
        giaThue: 2_000_000,
        tienCoc: 2_000_000,
        trangThai: TrangThaiHopDong.DANG_HIEU_LUC,
        thanhVien: { create: { hoTen: tenant.tk.hoTen, maTaiKhoan: tenant.tk.maTaiKhoan, laNguoiDungTen: true } },
      },
    });
    const hd2 = await prisma.hopDong.create({
      data: {
        maPhong: r2.maPhong,
        ngayBatDau: isoDateOnlyToDate('2026-10-01'),
        ngayKetThuc: isoDateOnlyToDate('2027-10-01'),
        giaThue: 2_000_000,
        tienCoc: 2_000_000,
        trangThai: TrangThaiHopDong.DANG_HIEU_LUC,
      },
    });

    // 1. Thu chi PATCH / DELETE & 403 IDOR
    const createdTc = await api('POST', `/api/nha-tro/${house1.maNhaTro}/thu-chi`, {
      token: landlord.token,
      body: { loai: LoaiKhoanThuChi.CHI, noiDung: 'Sửa cổng', soTien: 300_000, ngayPhatSinh: '2026-11-05' },
    });
    assert.equal(createdTc.status, 201);
    const maKhoanThuChi = Number(createdTc.data!.maKhoanThuChi);

    const patchTc403 = await api('PATCH', `/api/thu-chi/${maKhoanThuChi}`, {
      token: otherLandlord.token,
      body: { soTien: 100_000 },
    });
    assert.equal(patchTc403.status, 403);

    const patchTcOk = await api('PATCH', `/api/thu-chi/${maKhoanThuChi}`, {
      token: landlord.token,
      body: { noiDung: 'Sửa cổng inox', soTien: 500_000 },
    });
    assert.equal(patchTcOk.status, 200);
    assert.equal(patchTcOk.data!.soTien, 500_000);

    const delTc403 = await api('DELETE', `/api/thu-chi/${maKhoanThuChi}`, { token: otherLandlord.token });
    assert.equal(delTc403.status, 403);

    // 2. Thông báo: phòng nhà khác -> 404; GET /nha-tro/:id/thong-bao 200 (owner) & 403 (other)
    const crossRoomNotif = await api('POST', `/api/nha-tro/${house1.maNhaTro}/thong-bao`, {
      token: landlord.token,
      body: {
        tieuDe: 'Thử chéo nhà',
        noiDung: 'Không hợp lệ',
        phamVi: 'THEO_PHONG',
        danhSachMaPhong: [rOther.maPhong],
      },
    });
    assert.equal(crossRoomNotif.status, 404);

    const validNotif = await api('POST', `/api/nha-tro/${house1.maNhaTro}/thong-bao`, {
      token: landlord.token,
      body: { tieuDe: 'Lịch thu rác', noiDung: 'Thu rác lúc 18h', phamVi: 'TAT_CA_PHONG' },
    });
    assert.equal(validNotif.status, 201);

    const listSentOk = await api('GET', `/api/nha-tro/${house1.maNhaTro}/thong-bao`, {
      token: landlord.token,
    });
    assert.equal(listSentOk.status, 200);
    assert.ok(Array.isArray(listSentOk.data!.danhSach));
    assert.equal((listSentOk.data!.danhSach as unknown[]).length, 1);

    const listSent403 = await api('GET', `/api/nha-tro/${house1.maNhaTro}/thong-bao`, {
      token: otherLandlord.token,
    });
    assert.equal(listSent403.status, 403);

    // 3. Sự cố: đổi bên chịu chi phí CHU_TRO -> KHACH_THUE cùng chi phí gửi TB cho khách;
    // DANG_XU_LY -> HOAN_TAT khi HĐ đã thanh lý -> 409; GET /khach-thue/su-co?trangThai= -> 200
    const scRes = await api('POST', `/api/nha-tro/${house1.maNhaTro}/su-co`, {
      token: landlord.token,
      body: { maPhong: r1.maPhong, moTa: 'Hư khóa phòng' },
    });
    assert.equal(scRes.status, 201);
    const maSuCo = Number(scRes.data!.maSuCo);

    assert.equal(
      (
        await api('PATCH', `/api/su-co/${maSuCo}`, {
          token: landlord.token,
          body: {
            trangThai: TrangThaiSuCo.HOAN_TAT,
            chiPhi: 200_000,
            benChiuChiPhi: BenChiuChiPhi.CHU_TRO,
          },
        })
      ).status,
      200,
    );
    const notiBeforeFlip = await prisma.thongBaoNguoiNhan.count({
      where: { maTaiKhoan: tenant.tk.maTaiKhoan },
    });
    const flipPayer = await api('PATCH', `/api/su-co/${maSuCo}`, {
      token: landlord.token,
      body: { benChiuChiPhi: BenChiuChiPhi.KHACH_THUE },
    });
    assert.equal(flipPayer.status, 200);
    assert.equal(
      await prisma.thongBaoNguoiNhan.count({ where: { maTaiKhoan: tenant.tk.maTaiKhoan } }),
      notiBeforeFlip + 1,
    );

    const sc2 = await api('POST', `/api/nha-tro/${house1.maNhaTro}/su-co`, {
      token: landlord.token,
      body: { maPhong: r2.maPhong, moTa: 'Vỡ kính cửa sổ' },
    });
    assert.equal(sc2.status, 201);
    const maSuCo2 = Number(sc2.data!.maSuCo);
    assert.equal(
      (
        await api('PATCH', `/api/su-co/${maSuCo2}`, {
          token: landlord.token,
          body: { trangThai: TrangThaiSuCo.DANG_XU_LY },
        })
      ).status,
      200,
    );
    await prisma.hopDong.update({
      where: { maHopDong: hd2.maHopDong },
      data: { trangThai: TrangThaiHopDong.DA_THANH_LY },
    });
    const finishAfterLiq = await api('PATCH', `/api/su-co/${maSuCo2}`, {
      token: landlord.token,
      body: {
        trangThai: TrangThaiSuCo.HOAN_TAT,
        chiPhi: 150_000,
        benChiuChiPhi: BenChiuChiPhi.KHACH_THUE,
      },
    });
    assert.equal(finishAfterLiq.status, 409);

    const tenantScList = await api('GET', '/api/khach-thue/su-co?trangThai=', {
      token: tenant.token,
    });
    assert.equal(tenantScList.status, 200);

    // 4. Thống kê: khoản thanh toán DA_XAC_NHAN có thoiDiemXacNhan = null (lọc fallback theo thoiDiemTao) vẫn được tính vào tongThu + tongCongNo + soPhieuConNo
    await prisma.phieuBaoPhi.create({
      data: {
        maHopDong: hd1.maHopDong,
        loaiPhieu: LoaiPhieu.DINH_KY,
        kyThang: '2026-11',
        ngayPhatHanh: isoDateOnlyToDate('2026-11-01'),
        hanThanhToan: isoDateOnlyToDate('2026-11-06'),
        trangThai: TrangThaiPhieuBaoPhi.DA_PHAT_HANH,
        chiTietPhieu: {
          create: {
            loaiKhoan: LoaiKhoan.TIEN_PHONG,
            noiDung: 'Tiền phòng T11',
            soLuong: 1,
            donGia: 2_000_000,
            soTien: 2_000_000,
          },
        },
        thanhToan: {
          create: {
            hinhThuc: 'TIEN_MAT',
            soTien: 400_000,
            trangThai: TrangThaiThanhToan.DA_XAC_NHAN,
            thoiDiemTao: new Date('2026-11-12T10:00:00+07:00'),
            thoiDiemXacNhan: null,
          },
        },
      },
    });

    const stats = await api('GET', `/api/thong-ke?maNhaTro=${house1.maNhaTro}&tuNgay=2026-11-01&denNgay=2026-11-30`, {
      token: landlord.token,
    });
    assert.equal(stats.status, 200);
    const trongKy = stats.data!.trongKy as Record<string, number>;
    const hienTai = stats.data!.hienTai as Record<string, unknown>;
    assert.equal(trongKy.thucThuPhieu, 400_000);
    assert.equal(trongKy.tongThu, 400_000);
    assert.equal(trongKy.tongChi, 500_000);
    assert.equal(hienTai.tongCongNo, 1_600_000);
    assert.equal(hienTai.soPhieuConNo, 1);

    const delTcOk = await api('DELETE', `/api/thu-chi/${maKhoanThuChi}`, { token: landlord.token });
    assert.equal(delTcOk.status, 200);
  });

  it('Đợt 2 — GET /api/thong-ke (coCauThu chia tỷ lệ đúng từng đồng & xuHuong6Thang) và GET /api/thong-ke/dong-tien (4 nguồn, lọc Thu/Chi, chặn IDOR)', async () => {
    const landlord = await createAccountWithToken(TEST_PHONES[0]!, 'Chủ Trọ Đợt 2', VaiTro.CHU_TRO);
    const otherLandlord = await createAccountWithToken(TEST_PHONES[1]!, 'Chủ Trọ Khác Đợt 2', VaiTro.CHU_TRO);

    const house = await prisma.nhaTro.create({
      data: {
        maTaiKhoan: landlord.tk.maTaiKhoan,
        tenNhaTro: 'Nhà Trọ Tài Chính',
        diaChi: '10 Nguyễn Huệ',
        ngayLapPhieu: 1,
        soNgayHanThanhToan: 5,
      },
    });
    const alienHouse = await prisma.nhaTro.create({
      data: {
        maTaiKhoan: otherLandlord.tk.maTaiKhoan,
        tenNhaTro: 'Nhà Người Khác',
        diaChi: '99 Lê Lợi',
        ngayLapPhieu: 1,
        soNgayHanThanhToan: 5,
      },
    });

    const svcDien = await prisma.dichVu.create({
      data: {
        maNhaTro: house.maNhaTro,
        tenDichVu: 'Điện',
        loaiDichVu: LoaiDichVu.DIEN,
        cachTinh: CachTinhDichVu.THEO_CHI_SO,
        donViTinh: 'kWh',
        donGia: 3_500,
        trangThai: TrangThaiDichVu.DANG_DUNG,
      },
    });
    const svcNuoc = await prisma.dichVu.create({
      data: {
        maNhaTro: house.maNhaTro,
        tenDichVu: 'Nước',
        loaiDichVu: LoaiDichVu.NUOC,
        cachTinh: CachTinhDichVu.THEO_CHI_SO,
        donViTinh: 'm³',
        donGia: 15_000,
        trangThai: TrangThaiDichVu.DANG_DUNG,
      },
    });
    const svcWifi = await prisma.dichVu.create({
      data: {
        maNhaTro: house.maNhaTro,
        tenDichVu: 'Wifi',
        loaiDichVu: LoaiDichVu.KHAC,
        cachTinh: CachTinhDichVu.CO_DINH_THANG,
        donViTinh: 'phòng',
        donGia: 100_000,
        trangThai: TrangThaiDichVu.DANG_DUNG,
      },
    });

    const room1 = await prisma.phong.create({
      data: {
        maNhaTro: house.maNhaTro,
        tenPhong: 'P101',
        khuDay: 'Dãy 1',
        soNguoiToiDa: 2,
        giaThueNiemYet: 2_000_000,
        trangThai: TrangThaiPhong.DANG_THUE,
      },
    });
    const room2 = await prisma.phong.create({
      data: {
        maNhaTro: house.maNhaTro,
        tenPhong: 'P102',
        khuDay: 'Dãy 1',
        soNguoiToiDa: 2,
        giaThueNiemYet: 1_500_000,
        trangThai: TrangThaiPhong.TRONG,
      },
    });
    const alienRoom = await prisma.phong.create({
      data: {
        maNhaTro: alienHouse.maNhaTro,
        tenPhong: 'X1',
        khuDay: 'Dãy 1',
        soNguoiToiDa: 2,
        giaThueNiemYet: 4_000_000,
        trangThai: TrangThaiPhong.DANG_THUE,
      },
    });

    const hdActive = await prisma.hopDong.create({
      data: {
        maPhong: room1.maPhong,
        ngayBatDau: isoDateOnlyToDate('2026-08-01'),
        ngayKetThuc: isoDateOnlyToDate('2027-08-01'),
        giaThue: 2_000_000,
        tienCoc: 2_000_000,
        trangThai: TrangThaiHopDong.DANG_HIEU_LUC,
      },
    });
    const hdLiq = await prisma.hopDong.create({
      data: {
        maPhong: room2.maPhong,
        ngayBatDau: isoDateOnlyToDate('2026-07-01'),
        ngayKetThuc: isoDateOnlyToDate('2027-07-01'),
        ngayChamDut: isoDateOnlyToDate('2026-11-18'),
        giaThue: 1_500_000,
        tienCoc: 1_500_000,
        trangThai: TrangThaiHopDong.DA_THANH_LY,
      },
    });
    const hdAlien = await prisma.hopDong.create({
      data: {
        maPhong: alienRoom.maPhong,
        ngayBatDau: isoDateOnlyToDate('2026-10-01'),
        ngayKetThuc: isoDateOnlyToDate('2027-10-01'),
        giaThue: 4_000_000,
        tienCoc: 4_000_000,
        trangThai: TrangThaiHopDong.DANG_HIEU_LUC,
      },
    });

    // Phiếu T11/2026 tổng 2.333.000 đ (tiền phòng 2.000.000, điện 175.000, nước 58.000, wifi 100.000) -> trả trước 1.000.000 đ lúc 00:30+07 ngày 01/11/2026 (2026-10-31T17:30Z)
    const phieu1 = await prisma.phieuBaoPhi.create({
      data: {
        maHopDong: hdActive.maHopDong,
        loaiPhieu: LoaiPhieu.DINH_KY,
        kyThang: '2026-11',
        ngayPhatHanh: isoDateOnlyToDate('2026-11-01'),
        hanThanhToan: isoDateOnlyToDate('2026-11-06'),
        trangThai: TrangThaiPhieuBaoPhi.DA_PHAT_HANH,
        chiTietPhieu: {
          create: [
            { loaiKhoan: LoaiKhoan.TIEN_PHONG, noiDung: 'Tiền thuê phòng', soLuong: 1, donGia: 2_000_000, soTien: 2_000_000 },
            { maDichVu: svcDien.maDichVu, loaiKhoan: LoaiKhoan.DICH_VU, noiDung: 'Điện (50 kWh)', soLuong: 50, donGia: 3_500, soTien: 175_000 },
            { maDichVu: svcNuoc.maDichVu, loaiKhoan: LoaiKhoan.DICH_VU, noiDung: 'Nước', soLuong: 4, donGia: 14_500, soTien: 58_000 },
            { maDichVu: svcWifi.maDichVu, loaiKhoan: LoaiKhoan.DICH_VU, noiDung: 'Wifi', soLuong: 1, donGia: 100_000, soTien: 100_000 },
          ],
        },
        thanhToan: {
          create: {
            hinhThuc: 'CHUYEN_KHOAN',
            soTien: 1_000_000,
            trangThai: TrangThaiThanhToan.DA_XAC_NHAN,
            tenNguoiTra: 'Khách P101',
            thoiDiemTao: new Date('2026-11-01T00:30:00+07:00'),
            thoiDiemXacNhan: new Date('2026-11-01T00:30:00+07:00'),
          },
        },
      },
    });

    // Phiếu T10/2026 trả đủ 1.000.000 vào T10/2026 (xuất hiện ở xuHuong6Thang T10, không vào trongKy T11)
    await prisma.phieuBaoPhi.create({
      data: {
        maHopDong: hdActive.maHopDong,
        loaiPhieu: LoaiPhieu.DINH_KY,
        kyThang: '2026-10',
        ngayPhatHanh: isoDateOnlyToDate('2026-10-01'),
        hanThanhToan: isoDateOnlyToDate('2026-10-06'),
        trangThai: TrangThaiPhieuBaoPhi.DA_PHAT_HANH,
        chiTietPhieu: {
          create: { loaiKhoan: LoaiKhoan.TIEN_PHONG, noiDung: 'Tiền phòng T10', soLuong: 1, donGia: 1_000_000, soTien: 1_000_000 },
        },
        thanhToan: {
          create: {
            hinhThuc: 'TIEN_MAT',
            soTien: 1_000_000,
            trangThai: TrangThaiThanhToan.DA_XAC_NHAN,
            thoiDiemTao: new Date('2026-10-10T10:00:00+07:00'),
            thoiDiemXacNhan: new Date('2026-10-10T10:00:00+07:00'),
          },
        },
      },
    });

    // Phiếu thanh lý T11/2026 hoàn khách 300.000 đ (tiền cọc 1.500.000 -> tiền cọc đã dùng = -300.000 -> thành khoản CHI 300.000 trên Sổ dòng tiền!)
    const phieuLiq = await prisma.phieuBaoPhi.create({
      data: {
        maHopDong: hdLiq.maHopDong,
        loaiPhieu: LoaiPhieu.THANH_LY,
        kyThang: '2026-11',
        ngayPhatHanh: isoDateOnlyToDate('2026-11-18'),
        hanThanhToan: null,
        trangThai: TrangThaiPhieuBaoPhi.DA_PHAT_HANH,
        chiTietPhieu: {
          create: [
            { loaiKhoan: LoaiKhoan.DIEU_CHINH, noiDung: 'Hoàn tiền thừa', soLuong: 1, donGia: -300_000, soTien: -300_000, lyDoDieuChinh: 'Hoàn trả khách' },
            { loaiKhoan: LoaiKhoan.KHAU_TRU_COC, noiDung: 'Khấu trừ cọc', soLuong: 1, donGia: -1_500_000, soTien: -1_500_000 },
          ],
        },
      },
    });

    // Khoản thu chi khác T11 + Sự cố Chủ trọ chịu T11 + Giao dịch nhà người khác (cô lập hoàn toàn)
    const thuKhac = await prisma.khoanThuChi.create({
      data: { maNhaTro: house.maNhaTro, loai: LoaiKhoanThuChi.THU, noiDung: 'Thu bồi thường', soTien: 150_000, ngayPhatSinh: isoDateOnlyToDate('2026-11-12') },
    });
    await prisma.khoanThuChi.create({
      data: { maNhaTro: house.maNhaTro, loai: LoaiKhoanThuChi.CHI, noiDung: 'Tiền mạng tổng', soTien: 220_000, ngayPhatSinh: isoDateOnlyToDate('2026-11-05') },
    });
    const suCo = await prisma.suCo.create({
      data: {
        maPhong: room1.maPhong,
        maHopDong: hdActive.maHopDong,
        maTaiKhoan: landlord.tk.maTaiKhoan,
        moTa: 'Sửa ống nước',
        trangThai: TrangThaiSuCo.HOAN_TAT,
        chiPhi: 80_000,
        benChiuChiPhi: BenChiuChiPhi.CHU_TRO,
        ngayHoanTat: new Date('2026-11-22T09:00:00+07:00'),
      },
    });
    await prisma.phieuBaoPhi.create({
      data: {
        maHopDong: hdAlien.maHopDong,
        loaiPhieu: LoaiPhieu.DINH_KY,
        kyThang: '2026-11',
        ngayPhatHanh: isoDateOnlyToDate('2026-11-01'),
        hanThanhToan: isoDateOnlyToDate('2026-11-06'),
        trangThai: TrangThaiPhieuBaoPhi.DA_PHAT_HANH,
        chiTietPhieu: { create: { loaiKhoan: LoaiKhoan.TIEN_PHONG, noiDung: 'Phòng X1', soLuong: 1, donGia: 4_000_000, soTien: 4_000_000 } },
        thanhToan: {
          create: {
            hinhThuc: 'TIEN_MAT',
            soTien: 4_000_000,
            trangThai: TrangThaiThanhToan.DA_XAC_NHAN,
            thoiDiemTao: new Date('2026-11-10T10:00:00+07:00'),
            thoiDiemXacNhan: new Date('2026-11-10T10:00:00+07:00'),
          },
        },
      },
    });

    // 1. Kiểm tra GET /api/thong-ke trả đủ coCauThu & xuHuong6Thang
    const statsRes = await api(
      'GET',
      `/api/thong-ke?maNhaTro=${house.maNhaTro}&tuNgay=2026-11-01&denNgay=2026-11-30`,
      { token: landlord.token },
    );
    assert.equal(statsRes.status, 200);
    const trongKy = statsRes.data!.trongKy as Record<string, number>;
    const coCauThu = statsRes.data!.coCauThu as Record<string, number>;
    const xuHuong = statsRes.data!.xuHuong6Thang as Array<{ kyThang: string; tongThu: number; tongChi: number; chenhLech: number }>;

    assert.equal(trongKy.thucThuPhieu, 1_000_000);
    assert.equal(trongKy.tienCocDaDung, -300_000);
    assert.equal(trongKy.hoanTienThanhLy, 300_000);
    assert.equal(trongKy.tongThu, 1_150_000); // 1.000.000 + 150.000 (khớp 100% Dòng tiền)
    assert.equal(trongKy.tongChi, 600_000); // 220.000 + 80.000 + 300.000 (khớp 100% Dòng tiền)
    assert.equal(trongKy.chenhLech, 550_000);

    // Bất biến tổng phân bổ cơ cấu hóa đơn == thucThuPhieu chính xác tới từng đồng
    assert.equal(
      coCauThu.tienPhong + coCauThu.dien + coCauThu.nuoc + coCauThu.dichVuKhac + coCauThu.suCoVaKhac,
      trongKy.thucThuPhieu,
    );
    assert.ok(coCauThu.tienPhong > 0);
    assert.ok(coCauThu.dien > 0);
    assert.ok(coCauThu.nuoc > 0);
    assert.ok(coCauThu.dichVuKhac >= 0);
    assert.ok(coCauThu.tienPhong > coCauThu.dien);
    assert.equal(coCauThu.tienCocDaDung, 0); // hoàn vượt cọc chuyển sang hoàn tiền thanh lý nên cọc giữ lại = 0
    assert.equal(coCauThu.thuKhac, 150_000);

    // Xu hướng 6 tháng kết thúc tại 2026-11 (2026-06..2026-11)
    assert.deepEqual(
      xuHuong.map((m) => m.kyThang),
      ['2026-06', '2026-07', '2026-08', '2026-09', '2026-10', '2026-11'],
    );
    assert.equal(xuHuong[4]!.tongThu, 1_000_000); // T10
    assert.equal(xuHuong[5]!.tongThu, 1_150_000); // T11 (khớp tongThu kỳ & không âm)
    assert.equal(xuHuong[5]!.tongChi, 600_000);

    // 2. Kiểm tra GET /api/thong-ke/dong-tien đủ 4 nguồn, khớp chênh lệch và phân quyền 403
    const ledgerRes = await api(
      'GET',
      `/api/thong-ke/dong-tien?maNhaTro=${house.maNhaTro}&tuNgay=2026-11-01&denNgay=2026-11-30`,
      { token: landlord.token },
    );
    assert.equal(ledgerRes.status, 200);
    const ledgerBody = ledgerRes.data as {
      tongThu: number;
      tongChi: number;
      chenhLech: number;
      tongGiaoDich: number;
      biCatGioiHan: boolean;
      danhSach: Array<{ id: string; nguon: string; ngay: string; thoiDiem: string; loai: string; soTien: number; maDoiTuong: number }>;
    };
    assert.equal(ledgerBody.tongGiaoDich, 5);
    assert.equal(ledgerBody.biCatGioiHan, false);
    assert.equal(ledgerBody.chenhLech, trongKy.chenhLech); // 550.000 khớp 100% thống kê
    assert.equal(ledgerBody.tongThu, 1_150_000); // 1.000.000 + 150.000
    assert.equal(ledgerBody.tongChi, 600_000);   // 300.000 (hoàn thanh lý) + 220.000 + 80.000
    assert.ok(ledgerBody.danhSach.every((x) => x.thoiDiem.endsWith('Z')));
    assert.ok(ledgerBody.danhSach.some((x) => x.nguon === 'THANH_TOAN' && x.maDoiTuong === phieu1.maPhieu && x.ngay === '2026-11-01'));
    assert.ok(ledgerBody.danhSach.some((x) => x.nguon === 'THANH_LY_COC' && x.loai === LoaiKhoanThuChi.CHI && x.maDoiTuong === phieuLiq.maPhieu && x.soTien === 300_000));
    assert.ok(ledgerBody.danhSach.some((x) => x.nguon === 'THU_CHI_KHAC' && x.maDoiTuong === thuKhac.maKhoanThuChi));
    assert.ok(ledgerBody.danhSach.some((x) => x.nguon === 'SU_CO' && x.maDoiTuong === suCo.maSuCo));

    // Lọc chỉ Khoản Chi & kiểm tra limit + IDOR 403
    const chiOnly = await api(
      'GET',
      `/api/thong-ke/dong-tien?maNhaTro=${house.maNhaTro}&tuNgay=2026-11-01&denNgay=2026-11-30&loai=CHI&limit=2`,
      { token: landlord.token },
    );
    assert.equal(chiOnly.status, 200);
    assert.equal(chiOnly.data!.tongGiaoDich, 3);
    assert.equal(chiOnly.data!.biCatGioiHan, true);
    assert.equal((chiOnly.data!.danhSach as unknown[]).length, 2);

    const idorRes = await api(
      'GET',
      `/api/thong-ke/dong-tien?maNhaTro=${house.maNhaTro}`,
      { token: otherLandlord.token },
    );
    assert.equal(idorRes.status, 403);
  });
});
