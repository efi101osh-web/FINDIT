// Turn on JavaScript's strict mode, which catches common mistakes.
'use strict';

// Load the helper that sends the standard success reply.
const { sendSuccess } = require('../utils/respond');
// Load the standard error type.
const ApiError = require('../utils/ApiError');
// Load the check that a file really is a photo.
const { detectImageType } = require('../services/imageService');

// Builds the handler for the photo upload route.
function createUploadController({ images }) {
  // Hand back the handler.
  return {
    // POST /uploads/images: check the photo and send it to Cloudinary.
    async uploadImage(req, res) {
      // Only report photos exist for now; profile pictures may come later.
      if (req.body.purpose !== 'ITEM') {
        // Refuse the request.
        throw ApiError.validation([{ field: 'purpose', message: 'purpose must be ITEM.' }]);
      }
      // No file came with the request.
      if (!req.file) {
        // Refuse the request.
        throw ApiError.validation([{ field: 'image', message: 'Choose a photo to upload.' }]);
      }
      // Look at the file's first bytes to see what it really is.
      const type = detectImageType(req.file.buffer);
      // Not a JPEG, PNG or WebP.
      if (!type) throw ApiError.unsupportedMediaType();
      // Send it to Cloudinary and tell the app where it is stored.
      sendSuccess(res, await images.upload(req.file.buffer, type), { status: 201 });
    },
  };
}

// Share the builder.
module.exports = createUploadController;
