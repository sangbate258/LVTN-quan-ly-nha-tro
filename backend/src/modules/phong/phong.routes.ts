import { Router, type Request } from 'express';
import { VaiTro } from '@lvtn/shared';
import { parsePositiveIntParam } from '../../lib/money.js';
import { requireAuth, requireRole } from '../../middlewares/auth.js';
import * as phongService from './phong.service.js';
import {
  createPhongSchema,
  giuChoSchema,
  listPhongQuerySchema,
  parseUpdatePhongInput,
} from './phong.validation.js';

type NhaTroParams = { maNhaTro: string };

export const nhaTroPhongRouter = Router({ mergeParams: true });

nhaTroPhongRouter.use(requireAuth, requireRole(VaiTro.CHU_TRO));

nhaTroPhongRouter.get('/', async (req: Request<NhaTroParams>, res) => {
  const maNhaTro = parsePositiveIntParam(req.params.maNhaTro, 'Mã nhà trọ');
  const query = listPhongQuerySchema.parse(req.query);
  const result = await phongService.listPhong(maNhaTro, req.auth!.maTaiKhoan, query);
  res.json(result);
});

nhaTroPhongRouter.post('/', async (req: Request<NhaTroParams>, res) => {
  const maNhaTro = parsePositiveIntParam(req.params.maNhaTro, 'Mã nhà trọ');
  const input = createPhongSchema.parse(req.body);
  const result = await phongService.createPhong(maNhaTro, req.auth!.maTaiKhoan, input);
  res.status(201).json(result);
});

export const phongRouter = Router();

phongRouter.use(requireAuth, requireRole(VaiTro.CHU_TRO));

phongRouter.get('/:maPhong', async (req, res) => {
  const maPhong = parsePositiveIntParam(req.params.maPhong, 'Mã phòng');
  const result = await phongService.getPhongDetail(maPhong, req.auth!.maTaiKhoan);
  res.json(result);
});

phongRouter.patch('/:maPhong', async (req, res) => {
  const maPhong = parsePositiveIntParam(req.params.maPhong, 'Mã phòng');
  const input = parseUpdatePhongInput(req.body);
  const result = await phongService.updatePhong(maPhong, req.auth!.maTaiKhoan, input);
  res.json(result);
});

phongRouter.post('/:maPhong/giu-cho', async (req, res) => {
  const maPhong = parsePositiveIntParam(req.params.maPhong, 'Mã phòng');
  const input = giuChoSchema.parse(req.body ?? {});
  const result = await phongService.giuChoPhong(maPhong, req.auth!.maTaiKhoan, input);
  res.json(result);
});

phongRouter.post('/:maPhong/bo-giu-cho', async (req, res) => {
  const maPhong = parsePositiveIntParam(req.params.maPhong, 'Mã phòng');
  const result = await phongService.boGiuChoPhong(maPhong, req.auth!.maTaiKhoan);
  res.json(result);
});

phongRouter.post('/:maPhong/tam-ngung', async (req, res) => {
  const maPhong = parsePositiveIntParam(req.params.maPhong, 'Mã phòng');
  const result = await phongService.tamNgungPhong(maPhong, req.auth!.maTaiKhoan);
  res.json(result);
});

phongRouter.post('/:maPhong/mo-lai', async (req, res) => {
  const maPhong = parsePositiveIntParam(req.params.maPhong, 'Mã phòng');
  const result = await phongService.moLaiPhong(maPhong, req.auth!.maTaiKhoan);
  res.json(result);
});
