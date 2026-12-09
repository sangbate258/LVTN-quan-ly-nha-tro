import { Router, type Request } from 'express';
import { parsePositiveIntParam } from '../../lib/money.js';
import { requireAuth, requireLandlordAccount } from '../../middlewares/auth.js';
import * as phieuService from './phieu-bao-phi.service.js';
import {
  adjustIssuedPhieuSchema,
  batchCreatePhieuSchema,
  batchPublishPhieuSchema,
  createManualPhieuSchema,
  listPhieuQuerySchema,
  updateDraftPhieuSchema,
} from './phieu-bao-phi.validation.js';

type NhaTroParams = { maNhaTro: string };
type HopDongParams = { maHopDong: string };

export const nhaTroPhieuRouter = Router({ mergeParams: true });
nhaTroPhieuRouter.use(requireAuth, requireLandlordAccount);

nhaTroPhieuRouter.get('/', async (req: Request<NhaTroParams>, res) => {
  const maNhaTro = parsePositiveIntParam(req.params.maNhaTro, 'Mã nhà trọ');
  const query = listPhieuQuerySchema.parse(req.query);
  const result = await phieuService.listPhieuByNhaTro(maNhaTro, req.auth!.maTaiKhoan, query);
  res.json(result);
});

nhaTroPhieuRouter.post('/lap-hang-loat', async (req: Request<NhaTroParams>, res) => {
  const maNhaTro = parsePositiveIntParam(req.params.maNhaTro, 'Mã nhà trọ');
  const input = batchCreatePhieuSchema.parse(req.body ?? {});
  const result = await phieuService.createPhieuBatch(maNhaTro, req.auth!.maTaiKhoan, input);
  res.json(result);
});

nhaTroPhieuRouter.post('/phat-hanh-hang-loat', async (req: Request<NhaTroParams>, res) => {
  const maNhaTro = parsePositiveIntParam(req.params.maNhaTro, 'Mã nhà trọ');
  const input = batchPublishPhieuSchema.parse(req.body ?? {});
  const result = await phieuService.publishPhieuBatch(maNhaTro, req.auth!.maTaiKhoan, input);
  res.json(result);
});

export const hopDongPhieuRouter = Router({ mergeParams: true });
hopDongPhieuRouter.use(requireAuth, requireLandlordAccount);

hopDongPhieuRouter.get('/', async (req: Request<HopDongParams>, res) => {
  const maHopDong = parsePositiveIntParam(req.params.maHopDong, 'Mã hợp đồng');
  const result = await phieuService.listPhieuByHopDong(maHopDong, req.auth!.maTaiKhoan);
  res.json(result);
});

hopDongPhieuRouter.post('/', async (req: Request<HopDongParams>, res) => {
  const maHopDong = parsePositiveIntParam(req.params.maHopDong, 'Mã hợp đồng');
  const input = createManualPhieuSchema.parse(req.body);
  const result = await phieuService.createManualPhieu(
    maHopDong,
    req.auth!.maTaiKhoan,
    input.kyThang,
  );
  res.status(201).json(result);
});

export const khachThuePhieuRouter = Router();
khachThuePhieuRouter.use(requireAuth);

khachThuePhieuRouter.get('/', async (req, res) => {
  const result = await phieuService.listPhieuKhachThue(req.auth!.maTaiKhoan);
  res.json(result);
});

export const phieuRouter = Router();
phieuRouter.use(requireAuth);

phieuRouter.get('/:maPhieu', async (req, res) => {
  const maPhieu = parsePositiveIntParam(req.params.maPhieu, 'Mã phiếu báo phí');
  const result = await phieuService.getPhieuDetail(maPhieu, req.auth!.maTaiKhoan);
  res.json(result);
});

phieuRouter.patch('/:maPhieu/nhap', requireLandlordAccount, async (req, res) => {
  const maPhieu = parsePositiveIntParam(req.params.maPhieu, 'Mã phiếu báo phí');
  const input = updateDraftPhieuSchema.parse(req.body);
  const result = await phieuService.updateDraftPhieu(maPhieu, req.auth!.maTaiKhoan, input);
  res.json(result);
});

phieuRouter.delete('/:maPhieu', requireLandlordAccount, async (req, res) => {
  const maPhieu = parsePositiveIntParam(req.params.maPhieu, 'Mã phiếu báo phí');
  const result = await phieuService.deleteDraftPhieu(maPhieu, req.auth!.maTaiKhoan);
  res.json(result);
});

phieuRouter.post('/:maPhieu/phat-hanh', requireLandlordAccount, async (req, res) => {
  const maPhieu = parsePositiveIntParam(req.params.maPhieu, 'Mã phiếu báo phí');
  const result = await phieuService.publishPhieu(maPhieu, req.auth!.maTaiKhoan);
  res.json(result);
});

phieuRouter.patch('/:maPhieu/dieu-chinh', requireLandlordAccount, async (req, res) => {
  const maPhieu = parsePositiveIntParam(req.params.maPhieu, 'Mã phiếu báo phí');
  const input = adjustIssuedPhieuSchema.parse(req.body);
  const result = await phieuService.adjustIssuedPhieu(maPhieu, req.auth!.maTaiKhoan, input);
  res.json(result);
});
