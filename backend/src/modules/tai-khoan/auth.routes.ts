import { Router } from 'express';
import {
  registerRequestOtpSchema,
  resendOtpSchema,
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
