import { Router, type Request } from 'express';
import { parsePositiveIntParam } from '../../lib/money.js';
import { requireAuth, requireLandlordAccount } from '../../middlewares/auth.js';
import * as thuChiService from './thu-chi.service.js';
import {
  createThuChiSchema,
  listThuChiQuerySchema,
  updateThuChiSchema,
} from './thu-chi.validation.js';

type NhaTroParams = { maNhaTro: string };

export const nhaTroThuChiRouter = Router({ mergeParams: true });
nhaTroThuChiRouter.use(requireAuth, requireLandlordAccount);

nhaTroThuChiRouter.get('/', async (req: Request<NhaTroParams>, res) => {
  const maNhaTro = parsePositiveIntParam(req.params.maNhaTro, 'Mã nhà trọ');
  const query = listThuChiQuerySchema.parse(req.query);
  const result = await thuChiService.listThuChiByNhaTro(maNhaTro, req.auth!.maTaiKhoan, query);
  res.json(result);
});

nhaTroThuChiRouter.post('/', async (req: Request<NhaTroParams>, res) => {
  const maNhaTro = parsePositiveIntParam(req.params.maNhaTro, 'Mã nhà trọ');
  const input = createThuChiSchema.parse(req.body);
  const result = await thuChiService.createThuChi(maNhaTro, req.auth!.maTaiKhoan, input);
  res.status(201).json(result);
});

export const thuChiRouter = Router();
thuChiRouter.use(requireAuth, requireLandlordAccount);

thuChiRouter.patch('/:maKhoanThuChi', async (req, res) => {
  const maKhoanThuChi = parsePositiveIntParam(req.params.maKhoanThuChi, 'Mã khoản thu chi');
  const input = updateThuChiSchema.parse(req.body);
  const result = await thuChiService.updateThuChi(maKhoanThuChi, req.auth!.maTaiKhoan, input);
  res.json(result);
});

thuChiRouter.delete('/:maKhoanThuChi', async (req, res) => {
  const maKhoanThuChi = parsePositiveIntParam(req.params.maKhoanThuChi, 'Mã khoản thu chi');
  const result = await thuChiService.deleteThuChi(maKhoanThuChi, req.auth!.maTaiKhoan);
  res.json(result);
});
