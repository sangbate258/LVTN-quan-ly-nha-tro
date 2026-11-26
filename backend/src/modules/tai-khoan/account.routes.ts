import { Router } from 'express';
import { requireAuth } from '../../middlewares/auth.js';
import {
  changePasswordSchema,
  deviceTokenSchema,
  parseUpdateProfileInput,
  reAuthSchema,
} from './account.validation.js';
import * as accountService from './account.service.js';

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
