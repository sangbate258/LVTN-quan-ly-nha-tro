import { Router, type Request } from 'express';
import { parsePositiveIntParam } from '../../lib/money.js';
import { requireAuth, requireLandlordAccount } from '../../middlewares/auth.js';
import * as thanhLyService from './thanh-ly.service.js';
import {
  createThanhLySchema,
  setNgayChamDutSchema,
  yeuCauTraPhongSchema,
} from './thanh-ly.validation.js';

type HopDongParams = { maHopDong: string };

export const thanhLyRouter = Router();
thanhLyRouter.use(requireAuth);

thanhLyRouter.post(
  '/hop-dong/:maHopDong/yeu-cau-tra-phong',
  async (req: Request<HopDongParams>, res) => {
    const maHopDong = parsePositiveIntParam(req.params.maHopDong, 'Mã hợp đồng');
    const input = yeuCauTraPhongSchema.parse(req.body);
    const result = await thanhLyService.submitTenantCheckoutRequest(
      maHopDong,
      req.auth!.maTaiKhoan,
      input.ngayDuKienTra,
    );
    res.json(result);
  },
);

thanhLyRouter.post(
  '/hop-dong/:maHopDong/ngay-cham-dut',
  requireLandlordAccount,
  async (req: Request<HopDongParams>, res) => {
    const maHopDong = parsePositiveIntParam(req.params.maHopDong, 'Mã hợp đồng');
    const input = setNgayChamDutSchema.parse(req.body);
    const result = await thanhLyService.setLandlordTerminationDate(
      maHopDong,
      req.auth!.maTaiKhoan,
      input.ngayChamDut,
    );
    res.json(result);
  },
);

thanhLyRouter.post(
  '/hop-dong/:maHopDong/huy-bao-tra',
  requireLandlordAccount,
  async (req: Request<HopDongParams>, res) => {
    const maHopDong = parsePositiveIntParam(req.params.maHopDong, 'Mã hợp đồng');
    const result = await thanhLyService.cancelCheckoutNotice(maHopDong, req.auth!.maTaiKhoan);
    res.json(result);
  },
);

thanhLyRouter.get(
  '/hop-dong/:maHopDong/thanh-ly/chuan-bi',
  requireLandlordAccount,
  async (req: Request<HopDongParams>, res) => {
    const maHopDong = parsePositiveIntParam(req.params.maHopDong, 'Mã hợp đồng');
    const result = await thanhLyService.getThanhLyChuanBi(maHopDong, req.auth!.maTaiKhoan);
    res.json(result);
  },
);

thanhLyRouter.post(
  '/hop-dong/:maHopDong/thanh-ly',
  requireLandlordAccount,
  async (req: Request<HopDongParams>, res) => {
    const maHopDong = parsePositiveIntParam(req.params.maHopDong, 'Mã hợp đồng');
    const input = createThanhLySchema.parse(req.body);
    const result = await thanhLyService.createThanhLyDraft(
      maHopDong,
      req.auth!.maTaiKhoan,
      input,
    );
    res.status(201).json(result);
  },
);
