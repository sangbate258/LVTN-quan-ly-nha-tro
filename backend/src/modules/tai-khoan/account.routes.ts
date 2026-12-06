import { Router, type Request } from 'express';
import { env } from '../../lib/env.js';
import { requireAuth, requireLandlordAccount } from '../../middlewares/auth.js';
import {
  changePasswordSchema,
  deviceTokenSchema,
  parseUpdateProfileInput,
  reAuthSchema,
  reAuthTokenOnlySchema,
  updateBankAccountSchema,
} from './account.validation.js';
import * as accountService from './account.service.js';

function resolveBaseUrl(req: Request): string {
  if (env.PUBLIC_API_URL) {
    return env.PUBLIC_API_URL.replace(/\/+$/, '');
  }
  const host = req.get('host') || `localhost:${env.PORT}`;
  return `${req.protocol}://${host}`;
}

export const accountRouter = Router();

accountRouter.use(requireAuth);

accountRouter.get('/me', async (req, res) => {
  const result = await accountService.getMe(req.auth!);
  res.json(result);
});

accountRouter.patch('/me', async (req, res) => {
  const input = parseUpdateProfileInput(req.body);
  const result = await accountService.updateProfile(req.auth!, input);
  res.json(result);
});

accountRouter.post('/change-password', async (req, res) => {
  const input = changePasswordSchema.parse(req.body);
  const result = await accountService.changePassword(req.auth!, input);
  res.json(result);
});

accountRouter.post('/re-auth', async (req, res) => {
  const input = reAuthSchema.parse(req.body);
  const result = await accountService.reAuth(req.auth!, input);
  res.json(result);
});

accountRouter.patch('/device-token', async (req, res) => {
  const input = deviceTokenSchema.parse(req.body);
  const result = await accountService.updateDeviceToken(req.auth!.maTaiKhoan, input);
  res.json(result);
});

accountRouter.get('/bank', requireLandlordAccount, async (req, res) => {
  const result = await accountService.getBankAccount(req.auth!.maTaiKhoan);
  res.json(result);
});

accountRouter.put('/bank', requireLandlordAccount, async (req, res) => {
  const input = updateBankAccountSchema.parse(req.body);
  const result = await accountService.updateBankAccount(req.auth!, input);
  res.json(result);
});

accountRouter.get('/webhook', requireLandlordAccount, async (req, res) => {
  const result = await accountService.getWebhookConfig(req.auth!.maTaiKhoan, resolveBaseUrl(req));
  res.json(result);
});

accountRouter.post('/webhook/connect', requireLandlordAccount, async (req, res) => {
  const input = reAuthTokenOnlySchema.parse(req.body);
  const result = await accountService.connectWebhook(req.auth!, input, resolveBaseUrl(req));
  res.json(result);
});

accountRouter.post('/webhook/disconnect', requireLandlordAccount, async (req, res) => {
  const input = reAuthTokenOnlySchema.parse(req.body);
  const result = await accountService.disconnectWebhook(req.auth!, input);
  res.json(result);
});

accountRouter.get('/delete-preview', requireLandlordAccount, async (req, res) => {
  const result = await accountService.getDeleteAccountPreview(req.auth!.maTaiKhoan);
  res.json(result);
});

accountRouter.post('/delete', requireLandlordAccount, async (req, res) => {
  const input = reAuthTokenOnlySchema.parse(req.body);
  const result = await accountService.deleteLandlordAccount(req.auth!, input);
  res.json(result);
});
