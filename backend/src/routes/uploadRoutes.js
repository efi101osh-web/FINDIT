// Turn on JavaScript's strict mode, which catches common mistakes.
'use strict';

// Load Express's router.
const { Router } = require('express');
// Load multer, the tool that reads an uploaded file out of the request.
const multer = require('multer');
// Load the standard error type.
const ApiError = require('../utils/ApiError');
// Load the biggest photo size we accept.
const { MAX_IMAGE_BYTES } = require('../services/imageService');

// Reads one file called "image" and keeps it in memory (the server never writes the photo to disk).
const readPhoto = multer({
  // Keep the file in memory.
  storage: multer.memoryStorage(),
  // One file, at most 5 MB, and only a few small text fields next to it.
  limits: { fileSize: MAX_IMAGE_BYTES, files: 1, fields: 5, fieldSize: 100 },
}).single('image');

// Run multer, and turn its errors into our standard errors.
function readPhotoOrFail(req, res, next) {
  // Read the file.
  readPhoto(req, res, (error) => {
    // It worked.
    if (!error) return next();
    // The photo is bigger than 5 MB.
    if (error.code === 'LIMIT_FILE_SIZE') return next(ApiError.payloadTooLarge());
    // Anything else wrong with the upload (wrong field name, too many files, broken request).
    return next(ApiError.validation([{ field: 'image', message: 'Send one photo in a field called "image".' }]));
  });
}

// Builds the upload routes.
function createUploadRoutes({ controller, images, authenticate, limiters }) {
  // Make a router for the /uploads paths.
  const router = Router();
  // Refuse early when photos are switched off, before reading a big file for nothing.
  const photosMustBeOn = (req, res, next) => (images.enabled ? next() : next(ApiError.uploadUnavailable()));
  // POST /uploads/images: logged in, within the upload limit, then read and store the photo.
  router.post('/images', authenticate, limiters.upload, photosMustBeOn, readPhotoOrFail, controller.uploadImage);
  // Hand the router back.
  return router;
}

// Share the builder.
module.exports = createUploadRoutes;
