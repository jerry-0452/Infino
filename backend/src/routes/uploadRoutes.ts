import { Router } from 'express';
import multer from 'multer';
import path from 'path';
import { v4 as uuidv4 } from 'uuid';
import { HTTP_STATUS } from '../constants';
import { sendResponse } from '../utils/response';
import fs from 'fs';

const router = Router();

const uploadDir = path.join(process.cwd(), 'uploads');
if (!fs.existsSync(uploadDir)) {
  fs.mkdirSync(uploadDir, { recursive: true });
}

const storage = multer.diskStorage({
  destination: (req, file, cb) => {
    cb(null, uploadDir);
  },
  filename: (req, file, cb) => {
    const ext = path.extname(file.originalname);
    cb(null, `${uuidv4()}${ext}`);
  },
});

const fileFilter = (req: any, file: Express.Multer.File, cb: multer.FileFilterCallback) => {
  const allowedTypes = ['image/jpeg', 'image/jpg', 'image/png', 'application/pdf'];
  if (allowedTypes.includes(file.mimetype)) {
    cb(null, true);
  } else {
    cb(new Error('Invalid file type. Only JPEG, JPG, PNG, and PDF are allowed.'));
  }
};

const upload = multer({ 
  storage, 
  fileFilter,
  limits: {
    fileSize: 5 * 1024 * 1024, // 5MB
    files: 10
  }
});
import { authMiddleware } from '../middlewares/auth';

router.post('/attachments', authMiddleware, (req, res, next) => {
  upload.array('attachments', 10)(req, res, (err) => {
    if (err instanceof multer.MulterError) {
      if (err.code === 'LIMIT_FILE_SIZE') {
        return res.status(HTTP_STATUS.BAD_REQUEST).json({ 
          success: false, 
          message: 'The file you are trying to upload exceeds the 5MB limit. Please compress your file or choose a smaller one.' 
        });
      }
      return res.status(HTTP_STATUS.BAD_REQUEST).json({ success: false, message: `Upload error: ${err.message}` });
    } else if (err) {
      return res.status(HTTP_STATUS.BAD_REQUEST).json({ success: false, message: err.message });
    }

    try {
      if (!req.files || !Array.isArray(req.files)) {
        return res.status(HTTP_STATUS.BAD_REQUEST).json({ success: false, message: 'No attachments were found in the request' });
      }

      const fileUrls = (req.files as Express.Multer.File[]).map(
        file => `/uploads/${file.filename}`
      );

      sendResponse(res, HTTP_STATUS.OK, true, 'Attachments uploaded successfully', fileUrls);
    } catch (error: any) {
      res.status(HTTP_STATUS.INTERNAL_SERVER_ERROR).json({ success: false, message: 'Internal server error during upload processing' });
    }
  });
});


export default router;
