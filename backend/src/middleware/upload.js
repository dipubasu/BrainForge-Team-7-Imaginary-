import multer from 'multer';
import { AppError } from '../utils/http.js';

/** Memory upload; photoService converts to small WebP before saving. */
export const uploadPhoto = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 10 * 1024 * 1024 },
  fileFilter: (_req, file, cb) => {
    if (/^image\//.test(file.mimetype)) cb(null, true);
    else cb(new AppError(400, 'Only image uploads are allowed'));
  },
}).single('photo');
