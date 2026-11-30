import { Router, type Request } from 'express';
import { parsePositiveIntParam } from '../../lib/money.js';
import { requireAuth, requireLandlordAccount } from '../../middlewares/auth.js';
import * as thongBaoService from './thong-bao.service.js';
import {
  createThongBaoChungSchema,
  listThongBaoQuerySchema,
} from './thong-bao.validation.js';

type NhaTroParams = { maNhaTro: string };

export const nhaTroThongBaoRouter = Router({ mergeParams: true });
nhaTroThongBaoRouter.use(requireAuth, requireLandlordAccount);

nhaTroThongBaoRouter.get('/', async (req: Request<NhaTroParams>, res) => {
  const maNhaTro = parsePositiveIntParam(req.params.maNhaTro, 'Mã nhà trọ');
  const result = await thongBaoService.listThongBaoDaGuiByNhaTro(
    maNhaTro,
    req.auth!.maTaiKhoan,
  );
  res.json(result);
});

nhaTroThongBaoRouter.post('/', async (req: Request<NhaTroParams>, res) => {
  const maNhaTro = parsePositiveIntParam(req.params.maNhaTro, 'Mã nhà trọ');
  const input = createThongBaoChungSchema.parse(req.body);
  const result = await thongBaoService.sendThongBaoChung(
    maNhaTro,
    req.auth!.maTaiKhoan,
    input,
  );
  res.status(201).json(result);
});

export const thongBaoRouter = Router();
thongBaoRouter.use(requireAuth);

thongBaoRouter.get('/', async (req, res) => {
  const query = listThongBaoQuerySchema.parse(req.query);
  const result = await thongBaoService.listThongBaoCuaToi(
    req.auth!.maTaiKhoan,
    req.auth!.vaiTro,
    query,
  );
  res.json(result);
});

thongBaoRouter.post('/doc-tat-ca', async (req, res) => {
  const result = await thongBaoService.markAllThongBaoRead(
    req.auth!.maTaiKhoan,
    req.auth!.vaiTro,
  );
  res.json(result);
});

thongBaoRouter.get('/:maThongBao', async (req, res) => {
  const maThongBao = parsePositiveIntParam(req.params.maThongBao, 'Mã thông báo');
  const result = await thongBaoService.getThongBaoDetail(maThongBao, req.auth!.maTaiKhoan);
  res.json(result);
});

thongBaoRouter.patch('/:maThongBao/doc', async (req, res) => {
  const maThongBao = parsePositiveIntParam(req.params.maThongBao, 'Mã thông báo');
  const result = await thongBaoService.markThongBaoRead(maThongBao, req.auth!.maTaiKhoan);
  res.json(result);
});
