import { Router, type Request } from 'express';
import { parsePositiveIntParam } from '../../lib/money.js';
import { requireAuth, requireLandlordAccount } from '../../middlewares/auth.js';
import * as phongService from './phong.service.js';
import {
  adjustRentBatchSchema,
  createPhongSchema,
  deletePhongsBatchSchema,
  deleteZoneSchema,
  giuChoSchema,
  listPhongQuerySchema,
  parseUpdatePhongInput,
  renameDaySchema,
  renameTangSchema,
} from './phong.validation.js';

type NhaTroParams = { maNhaTro: string };

export const nhaTroPhongRouter = Router({ mergeParams: true });

nhaTroPhongRouter.use(requireAuth, requireLandlordAccount);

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

nhaTroPhongRouter.post('/xoa-hang-loat', async (req: Request<NhaTroParams>, res) => {
  const maNhaTro = parsePositiveIntParam(req.params.maNhaTro, 'Mã nhà trọ');
  const input = deletePhongsBatchSchema.parse(req.body ?? {});
  const result = await phongService.deletePhongsBatch(maNhaTro, req.auth!.maTaiKhoan, input.maPhongList);
  res.json(result);
});

nhaTroPhongRouter.patch('/doi-ten-day', async (req: Request<NhaTroParams>, res) => {
  const maNhaTro = parsePositiveIntParam(req.params.maNhaTro, 'Mã nhà trọ');
  const input = renameDaySchema.parse(req.body ?? {});
  const result = await phongService.renameDay(maNhaTro, req.auth!.maTaiKhoan, input);
  res.json(result);
});

nhaTroPhongRouter.patch('/doi-ten-tang', async (req: Request<NhaTroParams>, res) => {
  const maNhaTro = parsePositiveIntParam(req.params.maNhaTro, 'Mã nhà trọ');
  const input = renameTangSchema.parse(req.body ?? {});
  const result = await phongService.renameTang(maNhaTro, req.auth!.maTaiKhoan, input);
  res.json(result);
});

nhaTroPhongRouter.post('/xoa-khu-vuc', async (req: Request<NhaTroParams>, res) => {
  const maNhaTro = parsePositiveIntParam(req.params.maNhaTro, 'Mã nhà trọ');
  const input = deleteZoneSchema.parse(req.body ?? {});
  const result = await phongService.deleteZone(maNhaTro, req.auth!.maTaiKhoan, input);
  res.json(result);
});

nhaTroPhongRouter.patch('/dieu-chinh-gia', async (req: Request<NhaTroParams>, res) => {
  const maNhaTro = parsePositiveIntParam(req.params.maNhaTro, 'Mã nhà trọ');
  const input = adjustRentBatchSchema.parse(req.body ?? {});
  const result = await phongService.adjustRentBatch(maNhaTro, req.auth!.maTaiKhoan, input);
  res.json(result);
});

export const phongRouter = Router();

phongRouter.use(requireAuth, requireLandlordAccount);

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

phongRouter.patch('/:maPhong/giu-cho', async (req, res) => {
  const maPhong = parsePositiveIntParam(req.params.maPhong, 'Mã phòng');
  const input = giuChoSchema.parse(req.body ?? {});
  const result = await phongService.updateGhiChuGiuCho(maPhong, req.auth!.maTaiKhoan, input);
  res.json(result);
});

phongRouter.delete('/:maPhong', async (req, res) => {
  const maPhong = parsePositiveIntParam(req.params.maPhong, 'Mã phòng');
  const result = await phongService.deletePhong(maPhong, req.auth!.maTaiKhoan);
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
