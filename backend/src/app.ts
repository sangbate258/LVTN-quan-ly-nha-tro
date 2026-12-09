import cors from 'cors';
import express from 'express';
import { AppError, errorHandler } from './lib/errors.js';
import { UPLOADS_DIR } from './lib/upload.js';
import { accountRouter } from './modules/tai-khoan/account.routes.js';
import { authRouter } from './modules/tai-khoan/auth.routes.js';
import { nhaTroRouter } from './modules/nha-tro/nha-tro.routes.js';
import { nhaTroPhongRouter, phongRouter } from './modules/phong/phong.routes.js';
import { dichVuRouter, nhaTroDichVuRouter } from './modules/dich-vu/dich-vu.routes.js';
import {
  chiSoRouter,
  nhaTroChiSoRouter,
  phongChiSoRouter,
} from './modules/chi-so/chi-so.routes.js';
import {
  hopDongRouter,
  khachThueHopDongRouter,
  nhaTroHopDongRouter,
  nhaTroYeuCauThanhVienRouter,
  phongHopDongRouter,
  yeuCauThanhVienRouter,
} from './modules/hop-dong/hop-dong.routes.js';
import {
  hopDongPhieuRouter,
  khachThuePhieuRouter,
  nhaTroPhieuRouter,
  phieuRouter,
} from './modules/phieu-bao-phi/phieu-bao-phi.routes.js';
import {
  giaoDichNganHangRouter,
  nhaTroThanhToanRouter,
  phieuThanhToanRouter,
  thanhToanRouter,
  webhookRouter,
} from './modules/thanh-toan/thanh-toan.routes.js';
import { thanhLyRouter } from './modules/thanh-ly/thanh-ly.routes.js';
import {
  khachThueSuCoRouter,
  nhaTroSuCoRouter,
  suCoRouter,
} from './modules/su-co/su-co.routes.js';
import { nhaTroThuChiRouter, thuChiRouter } from './modules/thu-chi/thu-chi.routes.js';
import { thongKeRouter } from './modules/thong-ke/thong-ke.routes.js';
import {
  nhaTroThongBaoRouter,
  thongBaoRouter,
} from './modules/thong-bao/thong-bao.routes.js';
import { uploadRouter } from './modules/upload/upload.routes.js';

export function createApp() {
  const app = express();

  app.use(cors());
  app.use(express.json({ limit: '1mb' }));
  app.use(
    '/uploads',
    express.static(UPLOADS_DIR, {
      index: false,
      setHeaders: (res) => {
        res.setHeader('X-Content-Type-Options', 'nosniff');
        res.setHeader('Cache-Control', 'private, max-age=3600');
      },
    }),
  );

  app.get('/health', (_req, res) => {
    res.json({ ok: true });
  });

  app.use('/api/auth', authRouter);
  app.use('/api/account', accountRouter);
  app.use('/api/uploads', uploadRouter);
  app.use('/api/nha-tro/:maNhaTro/phong', nhaTroPhongRouter);
  app.use('/api/nha-tro/:maNhaTro/dich-vu', nhaTroDichVuRouter);
  app.use('/api/nha-tro/:maNhaTro/hop-dong', nhaTroHopDongRouter);
  app.use('/api/nha-tro/:maNhaTro/yeu-cau-thanh-vien', nhaTroYeuCauThanhVienRouter);
  app.use('/api/nha-tro/:maNhaTro/chi-so', nhaTroChiSoRouter);
  app.use('/api/nha-tro/:maNhaTro/phieu-bao-phi', nhaTroPhieuRouter);
  app.use('/api/nha-tro/:maNhaTro/su-co', nhaTroSuCoRouter);
  app.use('/api/nha-tro/:maNhaTro/thu-chi', nhaTroThuChiRouter);
  app.use('/api/nha-tro/:maNhaTro/thong-bao', nhaTroThongBaoRouter);
  app.use('/api/nha-tro/:maNhaTro', nhaTroThanhToanRouter);
  app.use('/api/nha-tro', nhaTroRouter);
  app.use('/api/phong/:maPhong/hop-dong', phongHopDongRouter);
  app.use('/api/phong/:maPhong/chi-so', phongChiSoRouter);
  app.use('/api/phong', phongRouter);
  app.use('/api/dich-vu', dichVuRouter);
  app.use('/api/chi-so', chiSoRouter);
  app.use('/api/khach-thue/hop-dong', khachThueHopDongRouter);
  app.use('/api/khach-thue/phieu-bao-phi', khachThuePhieuRouter);
  app.use('/api/khach-thue/su-co', khachThueSuCoRouter);
  app.use('/api/hop-dong/:maHopDong/phieu-bao-phi', hopDongPhieuRouter);
  app.use('/api/hop-dong', thanhLyRouter);
  app.use('/api/hop-dong', hopDongRouter);
  app.use('/api/yeu-cau-thanh-vien', yeuCauThanhVienRouter);
  app.use('/api/phieu-bao-phi', phieuThanhToanRouter);
  app.use('/api/phieu-bao-phi', phieuRouter);
  app.use('/api/thanh-toan', thanhToanRouter);
  app.use('/api/giao-dich-ngan-hang', giaoDichNganHangRouter);
  app.use('/api/su-co', suCoRouter);
  app.use('/api/thu-chi', thuChiRouter);
  app.use('/api/thong-ke', thongKeRouter);
  app.use('/api/thong-bao', thongBaoRouter);
  app.use('/api/webhooks', webhookRouter);

  app.use((_req, _res, next) => {
    next(new AppError(404, 'KHONG_TIM_THAY', 'Không tìm thấy đường dẫn API được yêu cầu.'));
  });

  app.use(errorHandler);
  return app;
}
