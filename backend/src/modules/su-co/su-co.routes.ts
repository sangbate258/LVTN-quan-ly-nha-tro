import { TrangThaiSuCo } from '@lvtn/shared';
import { Router, type Request } from 'express';
import { z } from 'zod';
import { parsePositiveIntParam } from '../../lib/money.js';
import { requireAuth, requireLandlordAccount } from '../../middlewares/auth.js';
import * as suCoService from './su-co.service.js';
import {
  createSuCoSchema,
  listSuCoQuerySchema,
  updateSuCoSchema,
} from './su-co.validation.js';

type NhaTroParams = { maNhaTro: string };

export const nhaTroSuCoRouter = Router({ mergeParams: true });
nhaTroSuCoRouter.use(requireAuth, requireLandlordAccount);

nhaTroSuCoRouter.get('/', async (req: Request<NhaTroParams>, res) => {
  const maNhaTro = parsePositiveIntParam(req.params.maNhaTro, 'Mã nhà trọ');
  const query = listSuCoQuerySchema.parse(req.query);
  const result = await suCoService.listSuCoByNhaTro(maNhaTro, req.auth!.maTaiKhoan, query);
  res.json(result);
});

nhaTroSuCoRouter.post('/', async (req: Request<NhaTroParams>, res) => {
  const maNhaTro = parsePositiveIntParam(req.params.maNhaTro, 'Mã nhà trọ');
  const input = createSuCoSchema.parse(req.body);
  const result = await suCoService.createSuCoAsLandlord(maNhaTro, req.auth!.maTaiKhoan, input);
  res.status(201).json(result);
});

export const khachThueSuCoRouter = Router();
khachThueSuCoRouter.use(requireAuth);

khachThueSuCoRouter.get('/', async (req, res) => {
  const query = z
    .object({ trangThai: z.enum(TrangThaiSuCo).optional() })
    .parse(req.query);
  const result = await suCoService.listSuCoKhachThue(req.auth!.maTaiKhoan, query);
  res.json(result);
});

khachThueSuCoRouter.post('/', async (req, res) => {
  const input = createSuCoSchema.parse(req.body);
  const result = await suCoService.createSuCoAsTenant(req.auth!.maTaiKhoan, input);
  res.status(201).json(result);
});

export const suCoRouter = Router();
suCoRouter.use(requireAuth);

suCoRouter.get('/:maSuCo', async (req, res) => {
  const maSuCo = parsePositiveIntParam(req.params.maSuCo, 'Mã sự cố');
  const result = await suCoService.getSuCoDetail(maSuCo, req.auth!.maTaiKhoan);
  res.json(result);
});

suCoRouter.patch('/:maSuCo', requireLandlordAccount, async (req, res) => {
  const maSuCo = parsePositiveIntParam(req.params.maSuCo, 'Mã sự cố');
  const input = updateSuCoSchema.parse(req.body);
  const result = await suCoService.updateSuCoAsLandlord(maSuCo, req.auth!.maTaiKhoan, input);
  res.json(result);
});

suCoRouter.post('/:maSuCo/huy', async (req, res) => {
  const maSuCo = parsePositiveIntParam(req.params.maSuCo, 'Mã sự cố');
  const result = await suCoService.cancelSuCoByCreator(maSuCo, req.auth!.maTaiKhoan);
  res.json(result);
});
