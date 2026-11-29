import { Router, type Request } from 'express';
import { parsePositiveIntParam } from '../../lib/money.js';
import { requireAuth, requireLandlordAccount } from '../../middlewares/auth.js';
import * as hopDongService from './hop-dong.service.js';
import {
  createHopDongSchema,
  listHopDongQuerySchema,
  updateBanGiaoNhanSchema,
  updateHopDongSchema,
} from './hop-dong.validation.js';

type NhaTroParams = { maNhaTro: string };
type PhongParams = { maPhong: string };

export const nhaTroHopDongRouter = Router({ mergeParams: true });
nhaTroHopDongRouter.use(requireAuth, requireLandlordAccount);

nhaTroHopDongRouter.get('/', async (req: Request<NhaTroParams>, res) => {
  const maNhaTro = parsePositiveIntParam(req.params.maNhaTro, 'Mã nhà trọ');
  const query = listHopDongQuerySchema.parse(req.query);
  const result = await hopDongService.listHopDongByNhaTro(maNhaTro, req.auth!.maTaiKhoan, query);
  res.json(result);
});

export const phongHopDongRouter = Router({ mergeParams: true });
phongHopDongRouter.use(requireAuth, requireLandlordAccount);

phongHopDongRouter.post('/', async (req: Request<PhongParams>, res) => {
  const maPhong = parsePositiveIntParam(req.params.maPhong, 'Mã phòng');
  const input = createHopDongSchema.parse(req.body);
  const result = await hopDongService.createHopDong(maPhong, req.auth!.maTaiKhoan, input);
  res.status(201).json(result);
});

export const khachThueHopDongRouter = Router();
khachThueHopDongRouter.use(requireAuth);

khachThueHopDongRouter.get('/', async (req, res) => {
  const result = await hopDongService.listHopDongKhachThue(req.auth!.maTaiKhoan);
  res.json(result);
});

export const hopDongRouter = Router();
hopDongRouter.use(requireAuth);

hopDongRouter.get('/:maHopDong', async (req, res) => {
  const maHopDong = parsePositiveIntParam(req.params.maHopDong, 'Mã hợp đồng');
  const result = await hopDongService.getHopDongDetail(maHopDong, req.auth!.maTaiKhoan);
  res.json(result);
});

hopDongRouter.patch('/:maHopDong', requireLandlordAccount, async (req, res) => {
  const maHopDong = parsePositiveIntParam(req.params.maHopDong, 'Mã hợp đồng');
  const input = updateHopDongSchema.parse(req.body);
  const result = await hopDongService.updateHopDong(maHopDong, req.auth!.maTaiKhoan, input);
  res.json(result);
});

hopDongRouter.patch('/:maHopDong/ban-giao-nhan', requireLandlordAccount, async (req, res) => {
  const maHopDong = parsePositiveIntParam(req.params.maHopDong, 'Mã hợp đồng');
  const input = updateBanGiaoNhanSchema.parse(req.body);
  const result = await hopDongService.updateBanGiaoNhan(maHopDong, req.auth!.maTaiKhoan, input);
  res.json(result);
});
