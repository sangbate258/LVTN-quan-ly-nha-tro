import { Router, type NextFunction, type Request, type Response } from 'express';
import multer from 'multer';
import { AppError } from '../../lib/errors.js';
import {
  isValidUploadFolder,
  saveUploadedImage,
  uploadMemory,
  type UploadFolder,
} from '../../lib/upload.js';
import { requireAuth } from '../../middlewares/auth.js';

export const uploadRouter = Router();

uploadRouter.use(requireAuth);

function runMulterSingle(req: Request, res: Response, next: NextFunction) {
  uploadMemory.single('file')(req, res, (err: unknown) => {
    if (err instanceof multer.MulterError) {
      if (err.code === 'LIMIT_FILE_SIZE') {
        next(new AppError(400, 'TEP_QUA_LON', 'Kích thước hình ảnh vượt quá giới hạn 5 MB.'));
        return;
      }
      next(new AppError(400, 'LOI_TAI_TEP', 'Không thể đọc tệp hình ảnh tải lên.'));
      return;
    }
    if (err) {
      next(err);
      return;
    }
    next();
  });
}

uploadRouter.post('/', runMulterSingle, async (req, res) => {
  if (!req.file) {
    throw new AppError(400, 'THIEU_TEP', 'Vui lòng chọn một tệp hình ảnh để tải lên.');
  }

  const rawFolder =
    (typeof req.query.loai === 'string' && req.query.loai.trim()) ||
    (typeof req.body?.loai === 'string' && req.body.loai.trim()) ||
    'hop-dong';

  if (!isValidUploadFolder(rawFolder)) {
    throw new AppError(400, 'LOAI_ANH_KHONG_HOP_LE', 'Nhóm thư mục lưu ảnh không hợp lệ.');
  }

  const duongDan = await saveUploadedImage(req.file, rawFolder as UploadFolder);
  res.status(201).json({ duongDan });
});
