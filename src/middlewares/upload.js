const fs = require('fs');
const path = require('path');
const crypto = require('crypto');
const multer = require('multer');
const ApiError = require('../utils/ApiError');
const { uploadDir, maxFileSizeMb } = require('../config/env');

fs.mkdirSync(uploadDir, { recursive: true });

// The extension comes from the verified mimetype, never from the client's filename.
// SVG is intentionally excluded (it can carry scripts).
const ALLOWED = {
  'image/jpeg': '.jpg',
  'image/png': '.png',
  'image/webp': '.webp',
  'image/gif': '.gif',
  'image/avif': '.avif',
  'image/x-icon': '.ico',
  'application/pdf': '.pdf',
};

const storage = multer.diskStorage({
  destination: (req, file, cb) => cb(null, uploadDir),
  filename: (req, file, cb) => cb(null, `${Date.now()}-${crypto.randomBytes(6).toString('hex')}${ALLOWED[file.mimetype]}`),
});

const upload = multer({
  storage,
  limits: { fileSize: maxFileSizeMb * 1024 * 1024, files: 10 },
  fileFilter: (req, file, cb) =>
    ALLOWED[file.mimetype]
      ? cb(null, true)
      : cb(ApiError.badRequest(`Unsupported file type "${file.mimetype}". Allowed: JPG, PNG, WEBP, GIF, AVIF, ICO, PDF`)),
});

/** Accepts either one file in "file" or up to 10 in "files". */
exports.uploadFiles = upload.fields([
  { name: 'file', maxCount: 1 },
  { name: 'files', maxCount: 10 },
]);
