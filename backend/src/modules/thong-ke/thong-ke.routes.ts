import { Router } from 'express';
import { requireAuth, requireLandlordAccount } from '../../middlewares/auth.js';
import * as thongKeService from './thong-ke.service.js';
import { dongTienQuerySchema, thongKeQuerySchema } from './thong-ke.validation.js';

export const thongKeRouter = Router();
thongKeRouter.use(requireAuth, requireLandlordAccount);

thongKeRouter.get('/', async (req, res) => {
  const query = thongKeQuerySchema.parse(req.query);
  const result = await thongKeService.getThongKe(req.auth!.maTaiKhoan, query);
  res.json(result);
});

thongKeRouter.get('/dong-tien', async (req, res) => {
  const query = dongTienQuerySchema.parse(req.query);
  const result = await thongKeService.getDongTien(req.auth!.maTaiKhoan, query);
  res.json(result);
});
