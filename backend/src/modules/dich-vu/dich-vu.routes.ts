import { Router, type Request } from 'express';
import { VaiTro } from '@lvtn/shared';
import { parsePositiveIntParam } from '../../lib/money.js';
import { requireAuth, requireRole } from '../../middlewares/auth.js';
import * as dichVuService from './dich-vu.service.js';
import {
  createDichVuSchema,
  listDichVuQuerySchema,
  updateDonGiaSchema,
} from './dich-vu.validation.js';

type NhaTroParams = { maNhaTro: string };

export const nhaTroDichVuRouter = Router({ mergeParams: true });

nhaTroDichVuRouter.use(requireAuth, requireRole(VaiTro.CHU_TRO));

nhaTroDichVuRouter.get('/', async (req: Request<NhaTroParams>, res) => {
  const maNhaTro = parsePositiveIntParam(req.params.maNhaTro, 'Mã nhà trọ');
  const query = listDichVuQuerySchema.parse(req.query);
  const result = await dichVuService.listDichVu(maNhaTro, req.auth!.maTaiKhoan, query);
  res.json(result);
});

nhaTroDichVuRouter.post('/', async (req: Request<NhaTroParams>, res) => {
  const maNhaTro = parsePositiveIntParam(req.params.maNhaTro, 'Mã nhà trọ');
  const input = createDichVuSchema.parse(req.body);
  const result = await dichVuService.createDichVu(maNhaTro, req.auth!.maTaiKhoan, input);
  res.status(201).json(result);
});

export const dichVuRouter = Router();

dichVuRouter.use(requireAuth, requireRole(VaiTro.CHU_TRO));

dichVuRouter.patch('/:maDichVu/don-gia', async (req, res) => {
  const maDichVu = parsePositiveIntParam(req.params.maDichVu, 'Mã dịch vụ');
  const input = updateDonGiaSchema.parse(req.body);
  const result = await dichVuService.updateDonGia(maDichVu, req.auth!.maTaiKhoan, input);
  res.json(result);
});

dichVuRouter.post('/:maDichVu/ngung', async (req, res) => {
  const maDichVu = parsePositiveIntParam(req.params.maDichVu, 'Mã dịch vụ');
  const result = await dichVuService.ngungDichVu(maDichVu, req.auth!.maTaiKhoan);
  res.json(result);
});
