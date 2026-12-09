import { Router, type Request } from 'express';
import { parsePositiveIntParam } from '../../lib/money.js';
import { requireAuth, requireLandlordAccount } from '../../middlewares/auth.js';
import * as thanhToanService from './thanh-toan.service.js';
import {
  baoChuyenKhoanSchema,
  batchRemindSchema,
  doiChieuGiaoDichSchema,
  listGiaoDichQuerySchema,
  thuTienMatSchema,
  tuChoiThanhToanSchema,
  xacNhanThanhToanSchema,
} from './thanh-toan.validation.js';
import { handleBankWebhook } from './webhook.service.js';

type NhaTroParams = { maNhaTro: string };

export const phieuThanhToanRouter = Router();
phieuThanhToanRouter.use(requireAuth);

phieuThanhToanRouter.get('/:maPhieu/vietqr', async (req, res) => {
  const maPhieu = parsePositiveIntParam(req.params.maPhieu, 'Mã phiếu báo phí');
  const result = await thanhToanService.getPhieuVietQr(maPhieu, req.auth!.maTaiKhoan);
  res.json(result);
});

phieuThanhToanRouter.post('/:maPhieu/bao-chuyen-khoan', async (req, res) => {
  const maPhieu = parsePositiveIntParam(req.params.maPhieu, 'Mã phiếu báo phí');
  const input = baoChuyenKhoanSchema.parse(req.body);
  const result = await thanhToanService.reportTransferProof(
    maPhieu,
    req.auth!.maTaiKhoan,
    input,
  );
  res.status(201).json(result);
});

phieuThanhToanRouter.post('/:maPhieu/thu-tien-mat', requireLandlordAccount, async (req, res) => {
  const maPhieu = parsePositiveIntParam(req.params.maPhieu, 'Mã phiếu báo phí');
  const input = thuTienMatSchema.parse(req.body);
  const result = await thanhToanService.recordCashPayment(
    maPhieu,
    req.auth!.maTaiKhoan,
    input,
  );
  res.status(201).json(result);
});

phieuThanhToanRouter.post(
  '/:maPhieu/nhac-thanh-toan',
  requireLandlordAccount,
  async (req, res) => {
    const maPhieu = parsePositiveIntParam(req.params.maPhieu, 'Mã phiếu báo phí');
    const result = await thanhToanService.sendDebtReminder(maPhieu, req.auth!.maTaiKhoan);
    res.json(result);
  },
);

export const thanhToanRouter = Router();
thanhToanRouter.use(requireAuth, requireLandlordAccount);

thanhToanRouter.post('/:maThanhToan/xac-nhan', async (req, res) => {
  const maThanhToan = parsePositiveIntParam(req.params.maThanhToan, 'Mã thanh toán');
  const input = xacNhanThanhToanSchema.parse(req.body ?? {});
  const result = await thanhToanService.confirmTransferReport(
    maThanhToan,
    req.auth!.maTaiKhoan,
    input,
  );
  res.json(result);
});

thanhToanRouter.post('/:maThanhToan/tu-choi', async (req, res) => {
  const maThanhToan = parsePositiveIntParam(req.params.maThanhToan, 'Mã thanh toán');
  const input = tuChoiThanhToanSchema.parse(req.body);
  const result = await thanhToanService.rejectTransferReport(
    maThanhToan,
    req.auth!.maTaiKhoan,
    input,
  );
  res.json(result);
});

export const nhaTroThanhToanRouter = Router({ mergeParams: true });
nhaTroThanhToanRouter.use(requireAuth, requireLandlordAccount);

nhaTroThanhToanRouter.get(
  '/bao-chuyen-khoan-cho-duyet',
  async (req: Request<NhaTroParams>, res) => {
    const maNhaTro = parsePositiveIntParam(req.params.maNhaTro, 'Mã nhà trọ');
    const result = await thanhToanService.listPendingTransferReports(
      maNhaTro,
      req.auth!.maTaiKhoan,
    );
    res.json(result);
  },
);

nhaTroThanhToanRouter.get('/cong-no', async (req: Request<NhaTroParams>, res) => {
  const maNhaTro = parsePositiveIntParam(req.params.maNhaTro, 'Mã nhà trọ');
  const result = await thanhToanService.listCongNoByNhaTro(maNhaTro, req.auth!.maTaiKhoan);
  res.json(result);
});

nhaTroThanhToanRouter.post('/cong-no/nhac-hang-loat', async (req: Request<NhaTroParams>, res) => {
  const maNhaTro = parsePositiveIntParam(req.params.maNhaTro, 'Mã nhà trọ');
  const input = batchRemindSchema.parse(req.body ?? {});
  const result = await thanhToanService.sendDebtReminderBatch(
    maNhaTro,
    req.auth!.maTaiKhoan,
    input.maPhieuList,
  );
  res.json(result);
});

export const giaoDichNganHangRouter = Router();
giaoDichNganHangRouter.use(requireAuth, requireLandlordAccount);

giaoDichNganHangRouter.get('/', async (req, res) => {
  const query = listGiaoDichQuerySchema.parse(req.query);
  const result = await thanhToanService.listBankTransactions(
    req.auth!.maTaiKhoan,
    query.trangThai,
  );
  res.json(result);
});

giaoDichNganHangRouter.get('/:maGiaoDich/goi-y', async (req, res) => {
  const maGiaoDich = parsePositiveIntParam(req.params.maGiaoDich, 'Mã giao dịch');
  const result = await thanhToanService.getReconcileSuggestions(
    maGiaoDich,
    req.auth!.maTaiKhoan,
  );
  res.json(result);
});

giaoDichNganHangRouter.post('/:maGiaoDich/doi-chieu', async (req, res) => {
  const maGiaoDich = parsePositiveIntParam(req.params.maGiaoDich, 'Mã giao dịch');
  const input = doiChieuGiaoDichSchema.parse(req.body);
  const result = await thanhToanService.reconcileBankTransaction(
    maGiaoDich,
    req.auth!.maTaiKhoan,
    input,
  );
  res.json(result);
});

export const webhookRouter = Router();

webhookRouter.post('/bank/:maTaiKhoan', async (req, res) => {
  const maTaiKhoan = parsePositiveIntParam(req.params.maTaiKhoan, 'Mã tài khoản');
  const result = await handleBankWebhook(
    maTaiKhoan,
    {
      authorization: req.headers.authorization,
      'x-webhook-key': req.headers['x-webhook-key'],
    },
    req.body,
  );
  res.json(result);
});
