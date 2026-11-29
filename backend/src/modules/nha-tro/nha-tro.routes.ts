import { Router } from 'express';
import { VaiTro } from '@lvtn/shared';
import { parsePositiveIntParam } from '../../lib/money.js';
import { requireAuth, requireRole } from '../../middlewares/auth.js';
import * as nhaTroService from './nha-tro.service.js';
import { createNhaTroSchema, updateNhaTroSchema } from './nha-tro.validation.js';

export const nhaTroRouter = Router();

nhaTroRouter.use(requireAuth, requireRole(VaiTro.CHU_TRO));

nhaTroRouter.get('/', async (req, res) => {
  const result = await nhaTroService.listNhaTro(req.auth!.maTaiKhoan);
  res.json(result);
});

nhaTroRouter.post('/', async (req, res) => {
  const input = createNhaTroSchema.parse(req.body);
  const result = await nhaTroService.createNhaTro(req.auth!.maTaiKhoan, input);
  res.status(201).json(result);
});

nhaTroRouter.get('/:maNhaTro', async (req, res) => {
  const maNhaTro = parsePositiveIntParam(req.params.maNhaTro, 'Mã nhà trọ');
  const result = await nhaTroService.getNhaTroDetail(maNhaTro, req.auth!.maTaiKhoan);
  res.json(result);
});

nhaTroRouter.patch('/:maNhaTro', async (req, res) => {
  const maNhaTro = parsePositiveIntParam(req.params.maNhaTro, 'Mã nhà trọ');
  const input = updateNhaTroSchema.parse(req.body);
  const result = await nhaTroService.updateNhaTro(maNhaTro, req.auth!.maTaiKhoan, input);
  res.json(result);
});

nhaTroRouter.delete('/:maNhaTro', async (req, res) => {
  const maNhaTro = parsePositiveIntParam(req.params.maNhaTro, 'Mã nhà trọ');
  const result = await nhaTroService.deleteNhaTro(maNhaTro, req.auth!.maTaiKhoan);
  res.json(result);
});
