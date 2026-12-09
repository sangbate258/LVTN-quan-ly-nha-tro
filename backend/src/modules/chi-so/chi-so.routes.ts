import { Router, type Request } from 'express';
import { parsePositiveIntParam } from '../../lib/money.js';
import { requireAuth, requireLandlordAccount } from '../../middlewares/auth.js';
import * as chiSoService from './chi-so.service.js';
import {
  approveChiSoSchema,
  batchUpsertChiSoSchema,
  createChiSoSchema,
  listChiSoQuerySchema,
  rejectChiSoSchema,
  updateChiSoSchema,
} from './chi-so.validation.js';

type NhaTroParams = { maNhaTro: string };
type PhongParams = { maPhong: string };

export const nhaTroChiSoRouter = Router({ mergeParams: true });
nhaTroChiSoRouter.use(requireAuth, requireLandlordAccount);

nhaTroChiSoRouter.get('/', async (req: Request<NhaTroParams>, res) => {
  const maNhaTro = parsePositiveIntParam(req.params.maNhaTro, 'Mã nhà trọ');
  const query = listChiSoQuerySchema.parse(req.query);
  const result = await chiSoService.listChiSoByNhaTro(maNhaTro, req.auth!.maTaiKhoan, query.kyThang);
  res.json(result);
});

nhaTroChiSoRouter.post('/hang-loat', async (req: Request<NhaTroParams>, res) => {
  const maNhaTro = parsePositiveIntParam(req.params.maNhaTro, 'Mã nhà trọ');
  const input = batchUpsertChiSoSchema.parse(req.body ?? {});
  const result = await chiSoService.upsertChiSoBatch(maNhaTro, req.auth!.maTaiKhoan, input);
  res.json(result);
});

export const phongChiSoRouter = Router({ mergeParams: true });
phongChiSoRouter.use(requireAuth, requireLandlordAccount);

phongChiSoRouter.get('/', async (req: Request<PhongParams>, res) => {
  const maPhong = parsePositiveIntParam(req.params.maPhong, 'Mã phòng');
  const result = await chiSoService.listChiSoByPhong(maPhong, req.auth!.maTaiKhoan);
  res.json(result);
});

phongChiSoRouter.post('/', async (req: Request<PhongParams>, res) => {
  const maPhong = parsePositiveIntParam(req.params.maPhong, 'Mã phòng');
  const input = createChiSoSchema.parse(req.body);
  const result = await chiSoService.createChiSo(maPhong, req.auth!.maTaiKhoan, input);
  res.status(201).json(result);
});

export const chiSoRouter = Router();
chiSoRouter.use(requireAuth, requireLandlordAccount);

chiSoRouter.get('/:maChiSo', async (req, res) => {
  const maChiSo = parsePositiveIntParam(req.params.maChiSo, 'Mã chỉ số');
  const result = await chiSoService.getChiSoDetail(maChiSo, req.auth!.maTaiKhoan);
  res.json(result);
});

chiSoRouter.patch('/:maChiSo', async (req, res) => {
  const maChiSo = parsePositiveIntParam(req.params.maChiSo, 'Mã chỉ số');
  const input = updateChiSoSchema.parse(req.body);
  const result = await chiSoService.updateChiSo(maChiSo, req.auth!.maTaiKhoan, input);
  res.json(result);
});

chiSoRouter.post('/:maChiSo/duyet', async (req, res) => {
  const maChiSo = parsePositiveIntParam(req.params.maChiSo, 'Mã chỉ số');
  const input = approveChiSoSchema.parse(req.body ?? {});
  const result = await chiSoService.approveChiSo(maChiSo, req.auth!.maTaiKhoan, input);
  res.json(result);
});

chiSoRouter.post('/:maChiSo/tu-choi', async (req, res) => {
  const maChiSo = parsePositiveIntParam(req.params.maChiSo, 'Mã chỉ số');
  const input = rejectChiSoSchema.parse(req.body ?? {});
  const result = await chiSoService.rejectChiSo(maChiSo, req.auth!.maTaiKhoan, input);
  res.json(result);
});
