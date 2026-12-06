import { Router, type Request } from 'express';
import { parsePositiveIntParam } from '../../lib/money.js';
import { requireAuth, requireLandlordAccount } from '../../middlewares/auth.js';
import * as dichVuService from './dich-vu.service.js';
import {
  createDichVuSchema,
  listDichVuQuerySchema,
  updateDichVuSchema,
  updateDonGiaSchema,
} from './dich-vu.validation.js';

type NhaTroParams = { maNhaTro: string };

export const nhaTroDichVuRouter = Router({ mergeParams: true });

nhaTroDichVuRouter.use(requireAuth, requireLandlordAccount);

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

dichVuRouter.use(requireAuth, requireLandlordAccount);

dichVuRouter.patch('/:maDichVu/don-gia', async (req, res) => {
  const maDichVu = parsePositiveIntParam(req.params.maDichVu, 'Mã dịch vụ');
  const input = updateDonGiaSchema.parse(req.body);
  const result = await dichVuService.updateDonGia(maDichVu, req.auth!.maTaiKhoan, input);
  res.json(result);
});

dichVuRouter.patch('/:maDichVu', async (req, res) => {
  const maDichVu = parsePositiveIntParam(req.params.maDichVu, 'Mã dịch vụ');
  const input = updateDichVuSchema.parse(req.body);
  const result = await dichVuService.updateDichVu(maDichVu, req.auth!.maTaiKhoan, input);
  res.json(result);
});

dichVuRouter.post('/:maDichVu/ngung', async (req, res) => {
  const maDichVu = parsePositiveIntParam(req.params.maDichVu, 'Mã dịch vụ');
  const result = await dichVuService.ngungDichVu(maDichVu, req.auth!.maTaiKhoan);
  res.json(result);
});

dichVuRouter.post('/:maDichVu/mo-lai', async (req, res) => {
  const maDichVu = parsePositiveIntParam(req.params.maDichVu, 'Mã dịch vụ');
  const result = await dichVuService.moLaiDichVu(maDichVu, req.auth!.maTaiKhoan);
  res.json(result);
});

dichVuRouter.delete('/:maDichVu', async (req, res) => {
  const maDichVu = parsePositiveIntParam(req.params.maDichVu, 'Mã dịch vụ');
  const result = await dichVuService.deleteDichVu(maDichVu, req.auth!.maTaiKhoan);
  res.json(result);
});
