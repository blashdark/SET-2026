const { randomUUID } = require('node:crypto');
const path = require('node:path');
const multer = require('multer');

const uploadDir = path.join(__dirname, '..', 'uploads');
const imageTypes = new Map([
  ['.png', 'image/png'],
  ['.jpg', 'image/jpeg'],
  ['.gif', 'image/gif'],
  ['.webp', 'image/webp'],
]);

const upload = multer({
  storage: multer.diskStorage({
    destination: uploadDir,
    filename(req, file, cb) {
      cb(null, randomUUID() + path.extname(file.originalname));
    },
  }),
  limits: { fileSize: 1024 * 1024 + 1 }, // Multer rejects at its byte limit; allow exactly 1 MiB.
  fileFilter(req, file, cb) {
    const extension = path.extname(file.originalname).toLowerCase();
    cb(null, imageTypes.get(extension) === file.mimetype);
  },
}).single('image');

function uploadProductImage(req, res, next) {
  upload(req, res, (err) => {
    if (err instanceof multer.MulterError || (err && !err.code)) {
      return res.status(400).json({ message: 'Tệp tải lên không hợp lệ hoặc vượt quá 1 MB' });
    }
    if (err) return next(err);
    if (!req.file) return res.status(400).json({ message: 'Cần tệp image định dạng PNG, JPG, GIF hoặc WebP' });
    next();
  });
}

module.exports = { uploadDir, uploadProductImage };
