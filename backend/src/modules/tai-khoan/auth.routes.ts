import { Router } from 'express';
import { requireAuth } from '../../middlewares/auth.js';
import {
  forgotPasswordRequestOtpSchema,
  forgotPasswordResetSchema,
  loginSchema,
  logoutSchema,
  refreshSchema,
  registerRequestOtpSchema,
  resendOtpSchema,
  switchRoleSchema,
  upgradeLandlordSchema,
  verifyOtpSchema,
} from './auth.validation.js';
import * as authService from './auth.service.js';

export const authRouter = Router();

authRouter.post('/register/request-otp', async (req, res) => {
  const input = registerRequestOtpSchema.parse(req.body);
  const result = await authService.requestRegisterOtp(input);
  res.json(result);
});

authRouter.post('/register/upgrade-landlord', async (req, res) => {
  const input = upgradeLandlordSchema.parse(req.body);
  const result = await authService.upgradeLandlord(input);
  res.json(result);
});

authRouter.post('/login', async (req, res) => {
  const input = loginSchema.parse(req.body);
  const result = await authService.login(input);
  res.json(result);
});

authRouter.post('/otp/verify', async (req, res) => {
  const input = verifyOtpSchema.parse(req.body);
  const result = await authService.verifyOtp(input);
  res.json(result);
});

authRouter.post('/otp/resend', async (req, res) => {
  const input = resendOtpSchema.parse(req.body);
  const result = await authService.resendOtp(input);
  res.json(result);
});

authRouter.post('/refresh', async (req, res) => {
  const input = refreshSchema.parse(req.body);
  const result = await authService.refreshSession(input);
  res.json(result);
});

authRouter.post('/switch-role', requireAuth, async (req, res) => {
  const input = switchRoleSchema.parse(req.body);
  const result = await authService.switchRole(req.auth!.maTaiKhoan, input);
  res.json(result);
});

authRouter.post('/logout', requireAuth, async (req, res) => {
  const input = logoutSchema.parse(req.body ?? {});
  const result = await authService.logout(req.auth!.maTaiKhoan, input.maThietBiNhanThongBao);
  res.json(result);
});

authRouter.post('/forgot-password/request-otp', async (req, res) => {
  const input = forgotPasswordRequestOtpSchema.parse(req.body);
  const result = await authService.requestForgotPasswordOtp(input);
  res.json(result);
});

authRouter.post('/forgot-password/reset', async (req, res) => {
  const input = forgotPasswordResetSchema.parse(req.body);
  const result = await authService.resetForgotPassword(input);
  res.json(result);
});
