const fs = require('fs/promises');
const path = require('path');
const Media = require('../models/Media');
const ApiError = require('../utils/ApiError');
const asyncHandler = require('../utils/asyncHandler');
const { ok, created } = require('../utils/response');
const { uploadDir } = require('../config/env');

exports.upload = asyncHandler(async (req, res) => {
  const files = [...(req.files?.file || []), ...(req.files?.files || [])];
  if (!files.length) throw ApiError.badRequest('No file received. Send multipart/form-data with field "file" (single) or "files" (multiple)');
  const folder = typeof req.body.folder === 'string' && req.body.folder.trim() ? req.body.folder.trim().slice(0, 60) : 'general';
  const alt = typeof req.body.alt === 'string' ? req.body.alt.trim().slice(0, 250) : undefined;

  const docs = await Media.insertMany(
    files.map((f) => ({
      filename: f.filename,
      originalName: f.originalname,
      mimeType: f.mimetype,
      size: f.size,
      path: `/uploads/${f.filename}`,
      folder,
      alt,
      uploadedBy: req.admin.id,
    }))
  );
  created(res, req.files?.file && !req.files?.files ? docs[0] : docs, `${docs.length} file(s) uploaded`);
});

/** Deletes the DB record and the file on disk. */
exports.remove = asyncHandler(async (req, res) => {
  const doc = await Media.findByIdAndDelete(req.params.id);
  if (!doc) throw ApiError.notFound('Media file not found');
  await fs.unlink(path.join(uploadDir, path.basename(doc.filename))).catch((e) => { if (e.code !== 'ENOENT') throw e; });
  ok(res, { id: doc.id }, 'Media file deleted');
});
