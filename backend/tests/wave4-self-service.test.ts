import './helpers/test-env.js';
import assert from 'node:assert/strict';
import type http from 'node:http';
import type { AddressInfo } from 'node:net';
import { after, before, beforeEach, describe, it } from 'node:test';
import {
  CachTinhDichVu,
  LoaiDichVu,
  LoaiDoiTuongNhatKy,
  LoaiGhiNhanChiSo,
  LoaiYeuCauThanhVien,
  TrangThaiDuyet,
  TrangThaiHopDong,
  TrangThaiPhong,
  VaiTro,
} from '@lvtn/shared';
import { createApp } from '../src/app.js';
import {
  addMonthsKyThang,
  isoDateOnlyToDate,
  todayVietnamDateOnly,
} from '../src/lib/date.js';
import { signAccessToken, signReAuthToken } from '../src/lib/jwt.js';
import { hashPassword } from '../src/lib/password.js';
import { prisma } from '../src/lib/prisma.js';
import { resetSmsSender } from '../src/lib/sms.js';
import { cascadeDeleteNhaTrosInTx } from '../src/modules/nha-tro/nha-tro.service.js';

const TEST_PHONES = [
  '0944440001',
  '0944440002',
  '0944440003',
  '0944440004',
  '0944440005',
  '0944440006',
  '0944440007',
];

async function cleanupTestData(): Promise<void> {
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
    const houseIds = nhaTros.map((nt) => nt.maNhaTro);

    await prisma.$transaction(async (tx) => {
      if (houseIds.length > 0) {
        await cascadeDeleteNhaTrosInTx(tx, houseIds);
      }
      await tx.chiSoDienNuoc.updateMany({
        where: { maNguoiGui: { in: accountIds } },
        data: { maNguoiGui: null },
      });
      await tx.yeuCauThanhVien.deleteMany({
        where: { maNguoiGui: { in: accountIds } },
      });
      await tx.thanhVienHopDong.deleteMany({
        where: { maTaiKhoan: { in: accountIds } },
      });
      await tx.giaoDichNganHang.deleteMany({
        where: { maTaiKhoan: { in: accountIds } },
      });
      await tx.nhatKyThayDoi.deleteMany({
        where: { maTaiKhoan: { in: accountIds } },
      });
      await tx.thongBaoNguoiNhan.deleteMany({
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

describe('Đợt 4 — Khách thuê tự gửi chỉ số & yêu cầu thành viên chờ duyệt', () => {
  let server: http.Server;
  let baseUrl = '';

  async function api<T = unknown>(
    path: string,
    options: { method?: string; token?: string; body?: unknown } = {},
  ): Promise<{ status: number; data: T }> {
    const res = await fetch(`${baseUrl}${path}`, {
      method: options.method ?? 'GET',
      headers: {
        'Content-Type': 'application/json',
        ...(options.token ? { Authorization: `Bearer ${options.token}` } : {}),
      },
      ...(options.body !== undefined ? { body: JSON.stringify(options.body) } : {}),
    });
    const data = (await res.json()) as T;
    return { status: res.status, data };
  }

  async function setupContractFixture(soNguoiToiDa = 3, startMonthsAgo = 2) {
    const pw = await hashPassword('Secret123!');
    const landlord = await prisma.taiKhoan.create({
      data: {
        soDienThoai: TEST_PHONES[0]!,
        matKhau: pw,
        hoTen: 'Chủ trọ Wave 4',
        laChuTro: true,
        daXacMinhSoDienThoai: true,
      },
    });
    const tenant = await prisma.taiKhoan.create({
      data: {
        soDienThoai: TEST_PHONES[1]!,
        matKhau: pw,
        hoTen: 'Nguyễn Minh An',
        laChuTro: false,
        daXacMinhSoDienThoai: true,
      },
    });
    const nhaTro = await prisma.nhaTro.create({
      data: {
        maTaiKhoan: landlord.maTaiKhoan,
        tenNhaTro: 'Nhà trọ Wave 4',
        diaChi: '40 Đường Tự Phục Vụ',
        ngayLapPhieu: 1,
        soNgayHanThanhToan: 5,
      },
    });
    const dien = await prisma.dichVu.create({
      data: {
        maNhaTro: nhaTro.maNhaTro,
        tenDichVu: 'Điện',
        loaiDichVu: LoaiDichVu.DIEN,
        cachTinh: CachTinhDichVu.THEO_CHI_SO,
        donViTinh: 'kWh',
        donGia: 3500,
        trangThai: 'DANG_DUNG',
      },
    });
    const nuoc = await prisma.dichVu.create({
      data: {
        maNhaTro: nhaTro.maNhaTro,
        tenDichVu: 'Nước',
        loaiDichVu: LoaiDichVu.NUOC,
        cachTinh: CachTinhDichVu.THEO_CHI_SO,
        donViTinh: 'm³',
        donGia: 18000,
        trangThai: 'DANG_DUNG',
      },
    });
    const phong = await prisma.phong.create({
      data: {
        maNhaTro: nhaTro.maNhaTro,
        tenPhong: '401',
        khuDay: 'Tầng 4',
        soNguoiToiDa,
        giaThueNiemYet: 3000000,
        trangThai: TrangThaiPhong.DANG_THUE,
      },
    });

    const todayVN = todayVietnamDateOnly();
    const currentMonth = todayVN.slice(0, 7);
    const startMonth = addMonthsKyThang(currentMonth, -startMonthsAgo);
    const startDate = isoDateOnlyToDate(`${startMonth}-01`);
    const createdAt = new Date(`${startMonth}-01T02:00:00Z`);

    const hopDong = await prisma.hopDong.create({
      data: {
        maPhong: phong.maPhong,
        ngayBatDau: startDate,
        ngayKetThuc: isoDateOnlyToDate(addMonthsKyThang(currentMonth, 10) + '-01'),
        giaThue: 3000000,
        tienCoc: 3000000,
        trangThai: TrangThaiHopDong.DANG_HIEU_LUC,
        ngayTao: createdAt,
      },
    });

    const signer = await prisma.thanhVienHopDong.create({
      data: {
        maHopDong: hopDong.maHopDong,
        maTaiKhoan: tenant.maTaiKhoan,
        hoTen: tenant.hoTen,
        laNguoiDungTen: true,
        ngayRoi: null,
      },
    });

    await prisma.dichVuHopDong.createMany({
      data: [
        { maHopDong: hopDong.maHopDong, maDichVu: dien.maDichVu, soSuat: 1 },
        { maHopDong: hopDong.maHopDong, maDichVu: nuoc.maDichVu, soSuat: 1 },
      ],
    });

    await prisma.chiSoDienNuoc.create({
      data: {
        maPhong: phong.maPhong,
        maHopDong: hopDong.maHopDong,
        loaiGhiNhan: LoaiGhiNhanChiSo.BAN_DAU,
        kyThang: null,
        ngayGhi: startDate,
        chiSoDien: 100,
        chiSoNuoc: 20,
        trangThai: TrangThaiDuyet.DA_DUYET,
      },
    });

    return {
      landlord,
      tenant,
      nhaTro,
      phong,
      hopDong,
      signer,
      dien,
      nuoc,
      currentMonth,
      prevMonth: addMonthsKyThang(currentMonth, -1),
      landlordToken: signAccessToken(landlord.maTaiKhoan, VaiTro.CHU_TRO),
      tenantToken: signAccessToken(tenant.maTaiKhoan, VaiTro.KHACH_THUE),
    };
  }

  before(async () => {
    await cleanupTestData();
    const app = createApp();
    server = await new Promise<http.Server>((resolve) => {
      const s = app.listen(0, '127.0.0.1', () => resolve(s));
    });
    const addr = server.address() as AddressInfo;
    baseUrl = `http://127.0.0.1:${addr.port}`;
  });

  after(async () => {
    resetSmsSender();
    await cleanupTestData();
    await new Promise<void>((resolve, reject) => {
      server.close((err) => (err ? reject(err) : resolve()));
    });
    await prisma.$disconnect();
  });

  beforeEach(async () => {
    resetSmsSender();
    await cleanupTestData();
  });

  it('TC1 — Khách gửi chỉ số, cô lập khỏi phiếu kỳ sau khi chưa duyệt, từ chối -> gửi lại -> duyệt kèm điều chỉnh -> khóa sửa sau phát hành', async () => {
    const f = await setupContractFixture(3, 2);

    // Chủ trọ gọi API khách gửi bị 403
    const landlordSubmit = await api(`/api/hop-dong/${f.hopDong.maHopDong}/chi-so`, {
      method: 'POST',
      token: f.landlordToken,
      body: { kyThang: f.prevMonth, chiSoDien: 150, chiSoNuoc: 28 },
    });
    assert.equal(landlordSubmit.status, 403);

    // Khách gửi chỉ số cho kỳ trước (f.prevMonth) -> CHO_DUYET
    const submitRes = await api<{ maChiSo: number; trangThai: string; chiSoDien: number }>(
      `/api/hop-dong/${f.hopDong.maHopDong}/chi-so`,
      {
        method: 'POST',
        token: f.tenantToken,
        body: { kyThang: f.prevMonth, chiSoDien: 145, chiSoNuoc: 28 },
      },
    );
    assert.equal(submitRes.status, 201);
    assert.equal(submitRes.data.trangThai, TrangThaiDuyet.CHO_DUYET);
    assert.equal(submitRes.data.chiSoDien, 145);

    // listChiSoByNhaTro chưa đánh dấu đã chốt và đếm 1 chờ duyệt
    const chiSoList = await api<{
      soChoDuyet: number;
      danhSach: Array<{ daChot: boolean; banGhi: { trangThai: string; tenNguoiGui: string | null } | null }>;
    }>(`/api/nha-tro/${f.nhaTro.maNhaTro}/chi-so?kyThang=${f.prevMonth}`, {
      token: f.landlordToken,
    });
    assert.equal(chiSoList.status, 200);
    assert.equal(chiSoList.data.soChoDuyet, 1);
    assert.equal(chiSoList.data.danhSach[0]?.daChot, false);
    assert.equal(chiSoList.data.danhSach[0]?.banGhi?.trangThai, TrangThaiDuyet.CHO_DUYET);
    assert.equal(chiSoList.data.danhSach[0]?.banGhi?.tenNguoiGui, 'Nguyễn Minh An');

    // Phiếu kỳ f.currentMonth (thu sau f.prevMonth) phải coi là THIẾU chỉ số và từ chối phát hành
    const draftRes = await api<{ maPhieu: number; thieuChiSo: boolean; khoanThieuChiSo: string[] }>(
      `/api/hop-dong/${f.hopDong.maHopDong}/phieu-bao-phi`,
      {
        method: 'POST',
        token: f.landlordToken,
        body: { kyThang: f.currentMonth },
      },
    );
    assert.equal(draftRes.status, 201);
    assert.equal(draftRes.data.thieuChiSo, true);
    assert.equal(draftRes.data.khoanThieuChiSo.length, 2);

    const publishFail = await api<{ error: { code: string } }>(
      `/api/phieu-bao-phi/${draftRes.data.maPhieu}/phat-hanh`,
      { method: 'POST', token: f.landlordToken, body: {} },
    );
    assert.equal(publishFail.status, 400);
    assert.equal(publishFail.data.error.code, 'THIEU_CHI_SO_CHOT');

    // Chủ trọ từ chối -> TU_CHOI
    const rejectRes = await api<{ trangThai: string; lyDoTuChoi: string }>(
      `/api/chi-so/${submitRes.data.maChiSo}/tu-choi`,
      {
        method: 'POST',
        token: f.landlordToken,
        body: { lyDoTuChoi: 'Số điện chụp chưa rõ' },
      },
    );
    assert.equal(rejectRes.status, 200);
    assert.equal(rejectRes.data.trangThai, TrangThaiDuyet.TU_CHOI);
    assert.equal(rejectRes.data.lyDoTuChoi, 'Số điện chụp chưa rõ');

    // Khách gửi lại vào chính bản ghi kỳ f.prevMonth -> 200, CHO_DUYET
    const resubmit = await api<{ maChiSo: number; trangThai: string; lyDoTuChoi: string | null }>(
      `/api/hop-dong/${f.hopDong.maHopDong}/chi-so`,
      {
        method: 'POST',
        token: f.tenantToken,
        body: { kyThang: f.prevMonth, chiSoDien: 150, chiSoNuoc: 30 },
      },
    );
    assert.equal(resubmit.status, 200);
    assert.equal(resubmit.data.maChiSo, submitRes.data.maChiSo);
    assert.equal(resubmit.data.trangThai, TrangThaiDuyet.CHO_DUYET);
    assert.equal(resubmit.data.lyDoTuChoi, null);

    // Chủ trọ chỉnh nhẹ số điện (150 -> 152) và bấm duyệt -> DA_DUYET
    const approveRes = await api<{ trangThai: string; chiSoDien: number; tenNguoiGui: string | null }>(
      `/api/chi-so/${resubmit.data.maChiSo}/duyet`,
      {
        method: 'POST',
        token: f.landlordToken,
        body: { chiSoDien: 152, chiSoNuoc: 30 },
      },
    );
    assert.equal(approveRes.status, 200);
    assert.equal(approveRes.data.trangThai, TrangThaiDuyet.DA_DUYET);
    assert.equal(approveRes.data.chiSoDien, 152);
    assert.equal(approveRes.data.tenNguoiGui, 'Nguyễn Minh An');

    // Phát hành lại phiếu kỳ f.currentMonth giờ phải thành công và tính đúng 52 kWh + 10 m³
    const publishOk = await api<{
      trangThai: string;
      tongTien: number;
      chiTietPhieu: Array<{ loaiKhoan: string; soLuong: number; chiSoCu: number | null; chiSoMoi: number | null }>;
    }>(`/api/phieu-bao-phi/${draftRes.data.maPhieu}/phat-hanh`, {
      method: 'POST',
      token: f.landlordToken,
      body: {},
    });
    assert.equal(publishOk.status, 200);
    assert.equal(publishOk.data.trangThai, 'DA_PHAT_HANH');
    assert.equal(publishOk.data.tongTien, 3000000 + 52 * 3500 + 10 * 18000);

    // Sau khi đã DA_DUYET / phát hành, khách không thể gửi đè kỳ đã chốt (409)
    const resubmitBlocked = await api<{ error: { code: string } }>(
      `/api/hop-dong/${f.hopDong.maHopDong}/chi-so`,
      {
        method: 'POST',
        token: f.tenantToken,
        body: { kyThang: f.prevMonth, chiSoDien: 160, chiSoNuoc: 32 },
      },
    );
    assert.equal(resubmitBlocked.status, 409);
    assert.equal(resubmitBlocked.data.error.code, 'CHI_SO_KY_DA_CHOT');

    // Chốt hàng loạt (upsertChiSoBatch) tự duyệt được bản ghi CHO_DUYET của kỳ f.currentMonth
    const currSubmit = await api(`/api/hop-dong/${f.hopDong.maHopDong}/chi-so`, {
      method: 'POST',
      token: f.tenantToken,
      body: { kyThang: f.currentMonth, chiSoDien: 180, chiSoNuoc: 35 },
    });
    assert.equal(currSubmit.status, 201);

    const batchApprove = await api<{ ok: boolean; soCapNhat: number }>(
      `/api/nha-tro/${f.nhaTro.maNhaTro}/chi-so/hang-loat`,
      {
        method: 'POST',
        token: f.landlordToken,
        body: {
          kyThang: f.currentMonth,
          danhSach: [{ maPhong: f.phong.maPhong, chiSoDien: 180, chiSoNuoc: 35 }],
        },
      },
    );
    assert.equal(batchApprove.status, 200);
    assert.equal(batchApprove.data.ok, true);
    assert.equal(batchApprove.data.soCapNhat, 1);
  });

  it('TC2 — Yêu cầu thêm thành viên (THEM): trước duyệt không có quyền truy cập, sau duyệt cấp tài khoản 123456, ghi nhật ký & ẩn thông tin nhạy cảm giữa khách', async () => {
    const f = await setupContractFixture(3, 1);

    // Tạo thêm 1 thành viên ban đầu có CCCD riêng tư để kiểm tra 2.3.1.21
    await prisma.thanhVienHopDong.update({
      where: { maThanhVien: f.signer.maThanhVien },
      data: { soGiayTo: '079099001122', queQuan: 'TP.HCM' },
    });

    // Chưa duyệt: SĐT mới gửi yêu cầu
    const reqRes = await api<{ yeuCau: { maYeuCau: number; trangThai: string } }>(
      `/api/hop-dong/${f.hopDong.maHopDong}/yeu-cau-thanh-vien`,
      {
        method: 'POST',
        token: f.tenantToken,
        body: {
          loaiYeuCau: LoaiYeuCauThanhVien.THEM,
          hoTen: 'Trần Thị Bình',
          soDienThoai: TEST_PHONES[2],
          ngaySinh: '2001-05-15',
          soGiayTo: '079201009988',
          queQuan: 'Bến Tre',
        },
      },
    );
    assert.equal(reqRes.status, 201);
    assert.equal(reqRes.data.yeuCau.trangThai, TrangThaiDuyet.CHO_DUYET);

    // Trước khi duyệt, chỉ có 1 thành viên đang ở và tài khoản TEST_PHONES[2] chưa tồn tại
    const pendingList = await api<{ soChoDuyet: number; danhSach: Array<{ maYeuCau: number }> }>(
      `/api/nha-tro/${f.nhaTro.maNhaTro}/yeu-cau-thanh-vien?trangThai=CHO_DUYET`,
      { token: f.landlordToken },
    );
    assert.equal(pendingList.status, 200);
    assert.equal(pendingList.data.soChoDuyet, 1);
    assert.equal(await prisma.taiKhoan.findUnique({ where: { soDienThoai: TEST_PHONES[2]! } }), null);

    // Chủ trọ duyệt -> tạo tài khoản 123456 & ghi NHATKYTHAYDOI
    const approveRes = await api<{
      yeuCau: { trangThai: string };
      thanhVien: { maTaiKhoan: number; hoTen: string; laNguoiDungTen: boolean };
      taiKhoanKhachThue: { trangThai: string; matKhauBanDau: string };
    }>(`/api/yeu-cau-thanh-vien/${reqRes.data.yeuCau.maYeuCau}/duyet`, {
      method: 'POST',
      token: f.landlordToken,
      body: {},
    });
    assert.equal(approveRes.status, 200);
    assert.equal(approveRes.data.yeuCau.trangThai, TrangThaiDuyet.DA_DUYET);
    assert.equal(approveRes.data.thanhVien.laNguoiDungTen, false);
    assert.equal(approveRes.data.taiKhoanKhachThue.trangThai, 'TAO_MOI');
    assert.equal(approveRes.data.taiKhoanKhachThue.matKhauBanDau, '123456');

    const auditCount = await prisma.nhatKyThayDoi.count({
      where: {
        loaiDoiTuong: LoaiDoiTuongNhatKy.HOP_DONG,
        maDoiTuong: f.hopDong.maHopDong,
      },
    });
    assert.equal(auditCount, 1);

    // Thành viên mới đăng nhập token Khách thuê: xem được hợp đồng nhưng thông tin riêng tư của người đứng tên bị ẩn
    const roommateToken = signAccessToken(approveRes.data.thanhVien.maTaiKhoan, VaiTro.KHACH_THUE);
    const detailAsRoommate = await api<{
      thanhVien: Array<{ hoTen: string; laBanThan: boolean; soGiayTo: string | null; queQuan: string | null }>;
    }>(`/api/hop-dong/${f.hopDong.maHopDong}`, { token: roommateToken });
    assert.equal(detailAsRoommate.status, 200);
    const signerView = detailAsRoommate.data.thanhVien.find((m) => !m.laBanThan);
    const selfView = detailAsRoommate.data.thanhVien.find((m) => m.laBanThan);
    assert.equal(signerView?.soGiayTo, null);
    assert.equal(signerView?.queQuan, null);
    assert.equal(selfView?.soGiayTo, '079201009988');
  });

  it('TC3 — Yêu cầu sửa thành viên (SUA): từ chối giữ nguyên dữ liệu gốc, duyệt giữ lại trường bị ẩn của bạn cùng phòng không tài khoản & liên kết SĐT', async () => {
    const f = await setupContractFixture(4, 1);

    // Tạo thêm bạn cùng phòng có tài khoản (kiểm tra 403 khi tenant khác sửa) và bạn cùng phòng KHÔNG tài khoản
    const pw = await hashPassword('Secret123!');
    const otherAcc = await prisma.taiKhoan.create({
      data: {
        soDienThoai: TEST_PHONES[3]!,
        matKhau: pw,
        hoTen: 'Lê Văn Ba',
        laChuTro: false,
        daXacMinhSoDienThoai: true,
      },
    });
    const linkedRoommate = await prisma.thanhVienHopDong.create({
      data: {
        maHopDong: f.hopDong.maHopDong,
        maTaiKhoan: otherAcc.maTaiKhoan,
        hoTen: 'Lê Văn Ba',
        laNguoiDungTen: false,
        ngayRoi: null,
      },
    });
    const accountlessRoommate = await prisma.thanhVienHopDong.create({
      data: {
        maHopDong: f.hopDong.maHopDong,
        maTaiKhoan: null,
        hoTen: 'Phạm Thị Tám',
        soGiayTo: '079098007766',
        queQuan: 'Long An',
        laNguoiDungTen: false,
        ngayRoi: null,
      },
    });

    // Không cho sửa thành viên đã có tài khoản của người khác -> 403
    const forbidEditOther = await api(`/api/hop-dong/${f.hopDong.maHopDong}/yeu-cau-thanh-vien`, {
      method: 'POST',
      token: f.tenantToken,
      body: {
        loaiYeuCau: LoaiYeuCauThanhVien.SUA,
        maThanhVienMucTieu: linkedRoommate.maThanhVien,
        hoTen: 'Tên Bị Cấm Sửa',
      },
    });
    assert.equal(forbidEditOther.status, 403);

    // Gửi sửa cho thành viên không tài khoản, sau đó bị Chủ trọ từ chối -> dữ liệu gốc không đổi
    const editReq1 = await api<{ yeuCau: { maYeuCau: number } }>(
      `/api/hop-dong/${f.hopDong.maHopDong}/yeu-cau-thanh-vien`,
      {
        method: 'POST',
        token: f.tenantToken,
        body: {
          loaiYeuCau: LoaiYeuCauThanhVien.SUA,
          maThanhVienMucTieu: accountlessRoommate.maThanhVien,
          hoTen: 'Phạm Thị Tám Mới',
        },
      },
    );
    assert.equal(editReq1.status, 201);

    const rejEdit = await api<{ yeuCau: { trangThai: string; lyDoTuChoi: string } }>(
      `/api/yeu-cau-thanh-vien/${editReq1.data.yeuCau.maYeuCau}/tu-choi`,
      {
        method: 'POST',
        token: f.landlordToken,
        body: { lyDoTuChoi: 'Sai họ tên trên CCCD' },
      },
    );
    assert.equal(rejEdit.status, 200);
    assert.equal(rejEdit.data.yeuCau.trangThai, TrangThaiDuyet.TU_CHOI);

    const unchanged = await prisma.thanhVienHopDong.findUnique({
      where: { maThanhVien: accountlessRoommate.maThanhVien },
    });
    assert.equal(unchanged?.hoTen, 'Phạm Thị Tám');

    // Gửi lại đề xuất sửa chỉ đổi tên + gắn SĐT mới (để trống queQuan/soGiayTo), khi duyệt phải bảo toàn queQuan/soGiayTo cũ
    const editReq2 = await api<{ yeuCau: { maYeuCau: number } }>(
      `/api/hop-dong/${f.hopDong.maHopDong}/yeu-cau-thanh-vien`,
      {
        method: 'POST',
        token: f.tenantToken,
        body: {
          loaiYeuCau: LoaiYeuCauThanhVien.SUA,
          maThanhVienMucTieu: accountlessRoommate.maThanhVien,
          hoTen: 'Phạm Thị Tám Đã Sửa',
          soDienThoai: TEST_PHONES[4],
        },
      },
    );
    assert.equal(editReq2.status, 201);

    const appEdit = await api<{
      thanhVien: { hoTen: string; soGiayTo: string | null; queQuan: string | null; maTaiKhoan: number | null };
      taiKhoanKhachThue: { trangThai: string; matKhauBanDau: string };
    }>(`/api/yeu-cau-thanh-vien/${editReq2.data.yeuCau.maYeuCau}/duyet`, {
      method: 'POST',
      token: f.landlordToken,
      body: {},
    });
    assert.equal(appEdit.status, 200);
    assert.equal(appEdit.data.thanhVien.hoTen, 'Phạm Thị Tám Đã Sửa');
    assert.equal(appEdit.data.thanhVien.soGiayTo, '079098007766');
    assert.equal(appEdit.data.thanhVien.queQuan, 'Long An');
    assert.ok(appEdit.data.thanhVien.maTaiKhoan !== null);
    assert.equal(appEdit.data.taiKhoanKhachThue.trangThai, 'TAO_MOI');
  });

  it('TC4 & TC5 — Hủy yêu cầu (chặn người khác 403), cảnh báo 409 vượt số người tối đa & xác nhận duyệt', async () => {
    const f = await setupContractFixture(2, 1);

    const pw = await hashPassword('Secret123!');
    const r2Acc = await prisma.taiKhoan.create({
      data: {
        soDienThoai: TEST_PHONES[5]!,
        matKhau: pw,
        hoTen: 'Bạn Cùng Phòng 2',
        laChuTro: false,
        daXacMinhSoDienThoai: true,
      },
    });
    await prisma.thanhVienHopDong.create({
      data: {
        maHopDong: f.hopDong.maHopDong,
        maTaiKhoan: r2Acc.maTaiKhoan,
        hoTen: r2Acc.hoTen,
        laNguoiDungTen: false,
        ngayRoi: null,
      },
    });
    const r2Token = signAccessToken(r2Acc.maTaiKhoan, VaiTro.KHACH_THUE);

    // Tạo yêu cầu tạm rồi tự hủy & kiểm tra chặn người khác hủy
    const tmpReq = await api<{ yeuCau: { maYeuCau: number } }>(
      `/api/hop-dong/${f.hopDong.maHopDong}/yeu-cau-thanh-vien`,
      {
        method: 'POST',
        token: f.tenantToken,
        body: { loaiYeuCau: LoaiYeuCauThanhVien.THEM, hoTen: 'Khách Hủy Nháp' },
      },
    );
    assert.equal(tmpReq.status, 201);

    const otherCancel = await api(`/api/yeu-cau-thanh-vien/${tmpReq.data.yeuCau.maYeuCau}`, {
      method: 'DELETE',
      token: r2Token,
    });
    assert.equal(otherCancel.status, 403);

    const selfCancel = await api(`/api/yeu-cau-thanh-vien/${tmpReq.data.yeuCau.maYeuCau}`, {
      method: 'DELETE',
      token: f.tenantToken,
    });
    assert.equal(selfCancel.status, 200);

    // Gửi yêu cầu thêm người thứ 3 khi phòng giới hạn 2 người -> 409 VUOT_SO_NGUOI_TOI_DA -> xác nhận duyệt thành công
    const thirdReq = await api<{ yeuCau: { maYeuCau: number } }>(
      `/api/hop-dong/${f.hopDong.maHopDong}/yeu-cau-thanh-vien`,
      {
        method: 'POST',
        token: f.tenantToken,
        body: {
          loaiYeuCau: LoaiYeuCauThanhVien.THEM,
          hoTen: 'Người Thứ Ba',
          soDienThoai: TEST_PHONES[6],
        },
      },
    );
    assert.equal(thirdReq.status, 201);

    const blockedOverLimit = await api<{ error: { code: string } }>(
      `/api/yeu-cau-thanh-vien/${thirdReq.data.yeuCau.maYeuCau}/duyet`,
      {
        method: 'POST',
        token: f.landlordToken,
        body: {},
      },
    );
    assert.equal(blockedOverLimit.status, 409);
    assert.equal(blockedOverLimit.data.error.code, 'VUOT_SO_NGUOI_TOI_DA');

    const confirmedOverLimit = await api<{ yeuCau: { trangThai: string }; thanhVien: { hoTen: string } }>(
      `/api/yeu-cau-thanh-vien/${thirdReq.data.yeuCau.maYeuCau}/duyet`,
      {
        method: 'POST',
        token: f.landlordToken,
        body: { xacNhanVuotSoNguoi: true },
      },
    );
    assert.equal(confirmedOverLimit.status, 200);
    assert.equal(confirmedOverLimit.data.yeuCau.trangThai, TrangThaiDuyet.DA_DUYET);
    assert.equal(confirmedOverLimit.data.thanhVien.hoTen, 'Người Thứ Ba');

    // Hủy sau khi đã duyệt -> 409 YEU_CAU_DA_XU_LY
    const cancelAfterApprove = await api<{ error: { code: string } }>(
      `/api/yeu-cau-thanh-vien/${thirdReq.data.yeuCau.maYeuCau}`,
      {
        method: 'DELETE',
        token: f.tenantToken,
      },
    );
    assert.equal(cancelAfterApprove.status, 409);
    assert.equal(cancelAfterApprove.data.error.code, 'YEU_CAU_DA_XU_LY');
  });

  it('TC6 — Thanh lý tự động dọn yêu cầu/chỉ số chưa duyệt, xóa phòng & xóa tài khoản cựu khách thuê thành công với onDelete: Restrict', async () => {
    const f = await setupContractFixture(3, 1);

    // Khách gửi chỉ số kỳ hiện tại (CHO_DUYET) & yêu cầu thêm người (CHO_DUYET)
    const pendingMeter = await api<{ maChiSo: number }>(`/api/hop-dong/${f.hopDong.maHopDong}/chi-so`, {
      method: 'POST',
      token: f.tenantToken,
      body: { kyThang: f.currentMonth, chiSoDien: 140, chiSoNuoc: 25 },
    });
    assert.equal(pendingMeter.status, 201);

    const pendingReq = await api<{ yeuCau: { maYeuCau: number } }>(
      `/api/hop-dong/${f.hopDong.maHopDong}/yeu-cau-thanh-vien`,
      {
        method: 'POST',
        token: f.tenantToken,
        body: { loaiYeuCau: LoaiYeuCauThanhVien.THEM, hoTen: 'Khách Treo Khi Thanh Lý' },
      },
    );
    assert.equal(pendingReq.status, 201);

    // Chủ trọ ghi nhận ngày chấm dứt hôm nay, lập nháp thanh lý & phát hành thanh lý
    const today = todayVietnamDateOnly();
    const setTerm = await api(`/api/hop-dong/${f.hopDong.maHopDong}/ngay-cham-dut`, {
      method: 'POST',
      token: f.landlordToken,
      body: { ngayChamDut: today },
    });
    assert.equal(setTerm.status, 200);

    const liqDraft = await api<{ maPhieu: number }>(`/api/hop-dong/${f.hopDong.maHopDong}/thanh-ly`, {
      method: 'POST',
      token: f.landlordToken,
      body: {
        ngayBanGiaoTra: today,
        chiSoDienCuoi: 145,
        chiSoNuocCuoi: 26,
      },
    });
    assert.equal(liqDraft.status, 201);

    const liqPub = await api<{ trangThai: string }>(
      `/api/phieu-bao-phi/${liqDraft.data.maPhieu}/phat-hanh`,
      { method: 'POST', token: f.landlordToken, body: {} },
    );
    assert.equal(liqPub.status, 200);
    assert.equal(liqPub.data.trangThai, 'DA_PHAT_HANH');

    // Kiểm tra yêu cầu thành viên tự động TU_CHOI và chỉ số CHO_DUYET đã bị dọn sạch
    const reqAfterLiq = await prisma.yeuCauThanhVien.findUnique({
      where: { maYeuCau: pendingReq.data.yeuCau.maYeuCau },
    });
    assert.equal(reqAfterLiq?.trangThai, TrangThaiDuyet.TU_CHOI);
    assert.equal(reqAfterLiq?.lyDoTuChoi, 'Hợp đồng đã thanh lý');

    const meterAfterLiq = await prisma.chiSoDienNuoc.findUnique({
      where: { maChiSo: pendingMeter.data.maChiSo },
    });
    assert.equal(meterAfterLiq, null);

    // Xóa phòng (có lịch sử YeuCauThanhVien cũ) không bị vướng onDelete: Restrict
    const delRoom = await api(`/api/phong/${f.phong.maPhong}`, {
      method: 'DELETE',
      token: f.landlordToken,
    });
    assert.equal(delRoom.status, 200);

    // Kịch bản xóa tài khoản Chủ trọ từng làm khách thuê (rời HĐ ở nơi khác nhưng vẫn giữ maNguoiGui trên ChiSo/YeuCau ở nhà khác)
    const externalLandlord = await prisma.taiKhoan.create({
      data: {
        soDienThoai: TEST_PHONES[2]!,
        matKhau: await hashPassword('Secret123!'),
        hoTen: 'Chủ trọ Ngoài',
        laChuTro: true,
        daXacMinhSoDienThoai: true,
      },
    });
    const extHouse = await prisma.nhaTro.create({
      data: {
        maTaiKhoan: externalLandlord.maTaiKhoan,
        tenNhaTro: 'Nhà Ngoài Wave 4',
        diaChi: '99 Đường Ngoài',
        ngayLapPhieu: 1,
        soNgayHanThanhToan: 5,
      },
    });
    const extRoom = await prisma.phong.create({
      data: {
        maNhaTro: extHouse.maNhaTro,
        tenPhong: '101',
        khuDay: 'Tầng 1',
        soNguoiToiDa: 2,
        giaThueNiemYet: 2000000,
        trangThai: TrangThaiPhong.DANG_THUE,
      },
    });
    const extContract = await prisma.hopDong.create({
      data: {
        maPhong: extRoom.maPhong,
        ngayBatDau: isoDateOnlyToDate(`${f.prevMonth}-01`),
        ngayKetThuc: isoDateOnlyToDate(`${addMonthsKyThang(f.currentMonth, 6)}-01`),
        giaThue: 2000000,
        tienCoc: 2000000,
        trangThai: TrangThaiHopDong.DANG_HIEU_LUC,
      },
    });
    // f.landlord vừa từng là khách đã rời ở nhà ngoài nhưng có maNguoiGui trên YeuCauThanhVien & ChiSoDienNuoc
    await prisma.thanhVienHopDong.create({
      data: {
        maHopDong: extContract.maHopDong,
        maTaiKhoan: f.landlord.maTaiKhoan,
        hoTen: f.landlord.hoTen,
        laNguoiDungTen: true,
        ngayRoi: isoDateOnlyToDate(today),
      },
    });
    const extReq = await prisma.yeuCauThanhVien.create({
      data: {
        maHopDong: extContract.maHopDong,
        maNguoiGui: f.landlord.maTaiKhoan,
        loaiYeuCau: LoaiYeuCauThanhVien.THEM,
        hoTen: 'Người Ngoài',
        trangThai: TrangThaiDuyet.TU_CHOI,
      },
    });
    const extMeter = await prisma.chiSoDienNuoc.create({
      data: {
        maPhong: extRoom.maPhong,
        maHopDong: extContract.maHopDong,
        loaiGhiNhan: LoaiGhiNhanChiSo.DINH_KY,
        kyThang: f.currentMonth,
        ngayGhi: isoDateOnlyToDate(today),
        chiSoDien: 10,
        trangThai: TrangThaiDuyet.TU_CHOI,
        maNguoiGui: f.landlord.maTaiKhoan,
      },
    });

    const reAuthToken = signReAuthToken(f.landlord.maTaiKhoan, VaiTro.CHU_TRO, f.landlord.matKhau);
    const delAccount = await api<{ ok: boolean; hanhDong: string }>('/api/account/delete', {
      method: 'POST',
      token: f.landlordToken,
      body: { reAuthToken },
    });
    assert.equal(delAccount.status, 200);
    assert.equal(delAccount.data.hanhDong, 'DA_XOA_TAI_KHOAN');

    const [extReqAfter, extMeterAfter] = await Promise.all([
      prisma.yeuCauThanhVien.findUnique({ where: { maYeuCau: extReq.maYeuCau } }),
      prisma.chiSoDienNuoc.findUnique({ where: { maChiSo: extMeter.maChiSo } }),
    ]);
    assert.equal(extReqAfter?.maNguoiGui, null);
    assert.equal(extMeterAfter?.maNguoiGui, null);
  });

  it('TC7 — IDOR 403 chéo chủ trọ, ẩn thông tin giữa bạn phòng, tự sửa bỏ SĐT, bảo toàn trường ẩn, rời phòng auto từ chối, kỳ quá cũ 400 & chặn khi có thanh lý', async () => {
    const f = await setupContractFixture(4, 3);
    const pw = await hashPassword('Secret123!');
    const today = todayVietnamDateOnly();

    const otherLandlord = await prisma.taiKhoan.create({
      data: {
        soDienThoai: TEST_PHONES[2]!,
        matKhau: pw,
        hoTen: 'Chủ trọ Khác',
        laChuTro: true,
        daXacMinhSoDienThoai: true,
      },
    });
    const otherLandlordToken = signAccessToken(otherLandlord.maTaiKhoan, VaiTro.CHU_TRO);

    const roommateAAcc = await prisma.taiKhoan.create({
      data: {
        soDienThoai: TEST_PHONES[3]!,
        matKhau: pw,
        hoTen: 'Bạn Phòng A',
        laChuTro: false,
        daXacMinhSoDienThoai: true,
      },
    });
    const roommateAMember = await prisma.thanhVienHopDong.create({
      data: {
        maHopDong: f.hopDong.maHopDong,
        maTaiKhoan: roommateAAcc.maTaiKhoan,
        hoTen: 'Bạn Phòng A',
        laNguoiDungTen: false,
        ngayRoi: null,
      },
    });
    const roommateAToken = signAccessToken(roommateAAcc.maTaiKhoan, VaiTro.KHACH_THUE);

    const roommateBMember = await prisma.thanhVienHopDong.create({
      data: {
        maHopDong: f.hopDong.maHopDong,
        maTaiKhoan: null,
        hoTen: 'Bạn Phòng B',
        soGiayTo: '079099887766',
        queQuan: 'Cần Thơ',
        laNguoiDungTen: false,
        ngayRoi: null,
      },
    });

    // 1. Kỳ chỉ số quá cũ (< M-1) -> 400 KY_CHI_SO_QUA_CU
    const tooOldMeter = await api<{ error: { code: string } }>(
      `/api/hop-dong/${f.hopDong.maHopDong}/chi-so`,
      {
        method: 'POST',
        token: f.tenantToken,
        body: { kyThang: addMonthsKyThang(f.currentMonth, -2), chiSoDien: 120, chiSoNuoc: 22 },
      },
    );
    assert.equal(tooOldMeter.status, 400);
    assert.equal(tooOldMeter.data.error.code, 'KY_CHI_SO_QUA_CU');

    // 2. Khách gửi chỉ số kỳ trước -> lịch sử CHO_DUYET/TU_CHOI trả tieuThuDien/Nuoc = null & IDOR 403
    const pendingMeter = await api<{ maChiSo: number }>(`/api/hop-dong/${f.hopDong.maHopDong}/chi-so`, {
      method: 'POST',
      token: f.tenantToken,
      body: { kyThang: f.prevMonth, chiSoDien: 150, chiSoNuoc: 28 },
    });
    assert.equal(pendingMeter.status, 201);

    const roomHistPending = await api<{
      danhSach: Array<{ maChiSo: number; tieuThuDien: number | null; tieuThuNuoc: number | null }>;
    }>(`/api/phong/${f.phong.maPhong}/chi-so`, { token: f.landlordToken });
    assert.equal(roomHistPending.status, 200);
    const pendingHistItem = roomHistPending.data.danhSach.find((i) => i.maChiSo === pendingMeter.data.maChiSo);
    assert.equal(pendingHistItem?.tieuThuDien, null);
    assert.equal(pendingHistItem?.tieuThuNuoc, null);

    const idorApproveMeter = await api(`/api/chi-so/${pendingMeter.data.maChiSo}/duyet`, {
      method: 'POST',
      token: otherLandlordToken,
      body: {},
    });
    assert.equal(idorApproveMeter.status, 403);
    const idorRejectMeter = await api(`/api/chi-so/${pendingMeter.data.maChiSo}/tu-choi`, {
      method: 'POST',
      token: otherLandlordToken,
      body: { lyDoTuChoi: 'Chéo quyền' },
    });
    assert.equal(idorRejectMeter.status, 403);

    const rejectMeter = await api(`/api/chi-so/${pendingMeter.data.maChiSo}/tu-choi`, {
      method: 'POST',
      token: f.landlordToken,
      body: { lyDoTuChoi: 'Chờ kiểm tra' },
    });
    assert.equal(rejectMeter.status, 200);
    const contractHistRej = await api<{
      danhSach: Array<{ maChiSo: number; tieuThuDien: number | null; tieuThuNuoc: number | null }>;
    }>(`/api/hop-dong/${f.hopDong.maHopDong}/chi-so`, { token: f.tenantToken });
    const rejHistItem = contractHistRej.data.danhSach.find((i) => i.maChiSo === pendingMeter.data.maChiSo);
    assert.equal(rejHistItem?.tieuThuDien, null);
    assert.equal(rejHistItem?.tieuThuNuoc, null);

    // 3. Tự sửa thông tin bản thân bỏ qua soDienThoai + masking trên GET yeu-cau-thanh-vien + IDOR 403
    const selfEditReq = await api<{ yeuCau: { maYeuCau: number } }>(
      `/api/hop-dong/${f.hopDong.maHopDong}/yeu-cau-thanh-vien`,
      {
        method: 'POST',
        token: roommateAToken,
        body: {
          loaiYeuCau: LoaiYeuCauThanhVien.SUA,
          maThanhVienMucTieu: roommateAMember.maThanhVien,
          hoTen: 'Bạn Phòng A Đổi Tên',
        },
      },
    );
    assert.equal(selfEditReq.status, 201);

    const idorHouseReqs = await api(`/api/nha-tro/${f.nhaTro.maNhaTro}/yeu-cau-thanh-vien`, {
      token: otherLandlordToken,
    });
    assert.equal(idorHouseReqs.status, 403);
    const idorApproveReq = await api(`/api/yeu-cau-thanh-vien/${selfEditReq.data.yeuCau.maYeuCau}/duyet`, {
      method: 'POST',
      token: otherLandlordToken,
      body: {},
    });
    assert.equal(idorApproveReq.status, 403);
    const idorRejectReq = await api(`/api/yeu-cau-thanh-vien/${selfEditReq.data.yeuCau.maYeuCau}/tu-choi`, {
      method: 'POST',
      token: otherLandlordToken,
      body: { lyDoTuChoi: 'Chéo quyền' },
    });
    assert.equal(idorRejectReq.status, 403);

    const appSelfEdit = await api<{
      thanhVien: { hoTen: string; maTaiKhoan: number | null; soDienThoai: string | null };
    }>(`/api/yeu-cau-thanh-vien/${selfEditReq.data.yeuCau.maYeuCau}/duyet`, {
      method: 'POST',
      token: f.landlordToken,
      body: {},
    });
    assert.equal(appSelfEdit.status, 200);
    assert.equal(appSelfEdit.data.thanhVien.hoTen, 'Bạn Phòng A Đổi Tên');
    assert.equal(appSelfEdit.data.thanhVien.maTaiKhoan, roommateAAcc.maTaiKhoan);
    assert.equal(appSelfEdit.data.thanhVien.soDienThoai, TEST_PHONES[3]);

    // f.tenant gửi yêu cầu THEM có thông tin nhạy cảm -> roommateAToken xem bị che (null)
    const addPrivateReq = await api<{ yeuCau: { maYeuCau: number } }>(
      `/api/hop-dong/${f.hopDong.maHopDong}/yeu-cau-thanh-vien`,
      {
        method: 'POST',
        token: f.tenantToken,
        body: {
          loaiYeuCau: LoaiYeuCauThanhVien.THEM,
          hoTen: 'Khách Ẩn',
          soDienThoai: TEST_PHONES[4],
          ngaySinh: '2000-01-01',
          soGiayTo: '079000111222',
          queQuan: 'Đồng Tháp',
        },
      },
    );
    assert.equal(addPrivateReq.status, 201);

    const reqListAsRoommate = await api<{
      danhSach: Array<{
        maYeuCau: number;
        soDienThoai: string | null;
        ngaySinh: string | null;
        soGiayTo: string | null;
        queQuan: string | null;
      }>;
    }>(`/api/hop-dong/${f.hopDong.maHopDong}/yeu-cau-thanh-vien`, { token: roommateAToken });
    assert.equal(reqListAsRoommate.status, 200);
    const maskedRow = reqListAsRoommate.data.danhSach.find((r) => r.maYeuCau === addPrivateReq.data.yeuCau.maYeuCau);
    assert.equal(maskedRow?.soDienThoai, null);
    assert.equal(maskedRow?.ngaySinh, null);
    assert.equal(maskedRow?.soGiayTo, null);
    assert.equal(maskedRow?.queQuan, null);

    // 4. Đề xuất SUA roommate B chưa TK, sau đó roommate B được liên kết TK trước khi duyệt -> chặn 409 THANH_VIEN_DA_CO_TAI_KHOAN, và PATCH /hop-dong liên kết SĐT cũng tự từ chối yêu cầu SUA cũ
    const editBReq = await api<{ yeuCau: { maYeuCau: number } }>(
      `/api/hop-dong/${f.hopDong.maHopDong}/yeu-cau-thanh-vien`,
      {
        method: 'POST',
        token: f.tenantToken,
        body: {
          loaiYeuCau: LoaiYeuCauThanhVien.SUA,
          maThanhVienMucTieu: roommateBMember.maThanhVien,
          hoTen: 'Bạn Phòng B Sửa',
        },
      },
    );
    assert.equal(editBReq.status, 201);

    const lateAccB = await prisma.taiKhoan.create({
      data: {
        soDienThoai: TEST_PHONES[5]!,
        matKhau: pw,
        hoTen: 'Bạn Phòng B',
        laChuTro: false,
        daXacMinhSoDienThoai: true,
      },
    });
    await prisma.thanhVienHopDong.update({
      where: { maThanhVien: roommateBMember.maThanhVien },
      data: { maTaiKhoan: lateAccB.maTaiKhoan },
    });

    const approveLateLinkedB = await api<{ error?: { code?: string } }>(
      `/api/yeu-cau-thanh-vien/${editBReq.data.yeuCau.maYeuCau}/duyet`,
      {
        method: 'POST',
        token: f.landlordToken,
        body: {},
      },
    );
    assert.equal(approveLateLinkedB.status, 409);
    assert.equal(approveLateLinkedB.data.error?.code, 'THANH_VIEN_DA_CO_TAI_KHOAN');

    const unlinkedC = await prisma.thanhVienHopDong.create({
      data: {
        maHopDong: f.hopDong.maHopDong,
        hoTen: 'Bạn Phòng C',
        laNguoiDungTen: false,
        ngayRoi: null,
      },
    });
    const staleEditC = await api<{ yeuCau: { maYeuCau: number } }>(
      `/api/hop-dong/${f.hopDong.maHopDong}/yeu-cau-thanh-vien`,
      {
        method: 'POST',
        token: f.tenantToken,
        body: {
          loaiYeuCau: LoaiYeuCauThanhVien.SUA,
          maThanhVienMucTieu: unlinkedC.maThanhVien,
          hoTen: 'Bạn Phòng C Sửa Lệch',
        },
      },
    );
    assert.equal(staleEditC.status, 201);

    const linkCViaPatch = await api(`/api/hop-dong/${f.hopDong.maHopDong}`, {
      method: 'PATCH',
      token: f.landlordToken,
      body: {
        thanhVienCapNhat: [{ maThanhVien: unlinkedC.maThanhVien, soDienThoai: TEST_PHONES[6]! }],
        lyDo: 'Bổ sung SĐT bạn phòng C',
      },
    });
    assert.equal(linkCViaPatch.status, 200);
    const staleReqCAfter = await prisma.yeuCauThanhVien.findUnique({
      where: { maYeuCau: staleEditC.data.yeuCau.maYeuCau },
    });
    assert.equal(staleReqCAfter?.trangThai, TrangThaiDuyet.TU_CHOI);
    assert.equal(
      staleReqCAfter?.lyDoTuChoi,
      'Thành viên mục tiêu đã được liên kết tài khoản riêng',
    );
    await prisma.yeuCauThanhVien.delete({ where: { maYeuCau: staleEditC.data.yeuCau.maYeuCau } });
    await prisma.thanhVienHopDong.delete({ where: { maThanhVien: unlinkedC.maThanhVien } });

    // 5. Đánh dấu thành viên rời -> tự động từ chối yêu cầu CHO_DUYET liên quan & chặn cựu thành viên hủy yêu cầu (403)
    const pendingFromA = await api<{ yeuCau: { maYeuCau: number } }>(
      `/api/hop-dong/${f.hopDong.maHopDong}/yeu-cau-thanh-vien`,
      {
        method: 'POST',
        token: roommateAToken,
        body: { loaiYeuCau: LoaiYeuCauThanhVien.THEM, hoTen: 'Khách Chờ Trước Khi Rời' },
      },
    );
    assert.equal(pendingFromA.status, 201);

    const markDeparted = await api(`/api/hop-dong/${f.hopDong.maHopDong}`, {
      method: 'PATCH',
      token: f.landlordToken,
      body: { thanhVienRoi: [roommateAMember.maThanhVien], lyDo: 'Chuyển đi' },
    });
    assert.equal(markDeparted.status, 200);

    const reqFromAAfterDepart = await prisma.yeuCauThanhVien.findUnique({
      where: { maYeuCau: pendingFromA.data.yeuCau.maYeuCau },
    });
    assert.equal(reqFromAAfterDepart?.trangThai, TrangThaiDuyet.TU_CHOI);
    assert.equal(reqFromAAfterDepart?.lyDoTuChoi, 'Thành viên liên quan đã rời hợp đồng');

    const departedCancelRes = await api(`/api/yeu-cau-thanh-vien/${addPrivateReq.data.yeuCau.maYeuCau}`, {
      method: 'DELETE',
      token: roommateAToken,
    });
    assert.equal(departedCancelRes.status, 403);

    // 6. Tạo phiếu thanh lý NHAP -> chặn createChiSo, upsertChiSoBatch, approveChiSo với 409 DA_CO_PHIEU_THANH_LY
    const pendingForLiq = await api<{ maChiSo: number }>(`/api/hop-dong/${f.hopDong.maHopDong}/chi-so`, {
      method: 'POST',
      token: f.tenantToken,
      body: { kyThang: f.currentMonth, chiSoDien: 135, chiSoNuoc: 24 },
    });
    assert.equal(pendingForLiq.status, 201);

    await api(`/api/hop-dong/${f.hopDong.maHopDong}/ngay-cham-dut`, {
      method: 'POST',
      token: f.landlordToken,
      body: { ngayChamDut: today },
    });
    const draftLiq = await api<{ maPhieu: number }>(`/api/hop-dong/${f.hopDong.maHopDong}/thanh-ly`, {
      method: 'POST',
      token: f.landlordToken,
      body: { ngayBanGiaoTra: today, chiSoDienCuoi: 140, chiSoNuocCuoi: 26 },
    });
    assert.equal(draftLiq.status, 201);

    const blockCreateMeter = await api<{ error: { code: string } }>(`/api/phong/${f.phong.maPhong}/chi-so`, {
      method: 'POST',
      token: f.landlordToken,
      body: { kyThang: f.currentMonth, ngayGhi: today, chiSoDien: 145, chiSoNuoc: 27 },
    });
    assert.equal(blockCreateMeter.status, 409);
    assert.equal(blockCreateMeter.data.error.code, 'DA_CO_PHIEU_THANH_LY');

    const blockBatchMeter = await api<{ error: { code: string } }>(
      `/api/nha-tro/${f.nhaTro.maNhaTro}/chi-so/hang-loat`,
      {
        method: 'POST',
        token: f.landlordToken,
        body: {
          kyThang: f.currentMonth,
          danhSach: [{ maPhong: f.phong.maPhong, chiSoDien: 145, chiSoNuoc: 27 }],
        },
      },
    );
    assert.equal(blockBatchMeter.status, 409);
    assert.equal(blockBatchMeter.data.error.code, 'DA_CO_PHIEU_THANH_LY');

    const blockApproveMeter = await api<{ error: { code: string } }>(
      `/api/chi-so/${pendingForLiq.data.maChiSo}/duyet`,
      { method: 'POST', token: f.landlordToken, body: {} },
    );
    assert.equal(blockApproveMeter.status, 409);
    assert.equal(blockApproveMeter.data.error.code, 'DA_CO_PHIEU_THANH_LY');
  });
});
