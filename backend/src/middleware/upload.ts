import multer from 'multer';
import { env } from '../config/env';
import { ACCEPTED_IMAGE_TYPES } from '../constants';
import { HttpError } from '../utils/HttpError';

const accepted: readonly string[] = ACCEPTED_IMAGE_TYPES;

// kept in memory and streamed to Cloudinary
export const uploadPhoto = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: env.MAX_UPLOAD_MB * 1024 * 1024, files: 1 },
  fileFilter: (_req, file, cb) => {
    if (accepted.includes(file.mimetype)) return cb(null, true);
    cb(new HttpError(400, `Photo must be one of: ${ACCEPTED_IMAGE_TYPES.join(', ')}`));
  },
}).single('photo');
