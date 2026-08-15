const cloudinary = require('cloudinary').v2;
const { CloudinaryStorage } = require('multer-storage-cloudinary');
const multer = require('multer');
const env = require('./env');

cloudinary.config({
  cloud_name: env.cloudinary.cloudName,
  api_key: env.cloudinary.apiKey,
  api_secret: env.cloudinary.apiSecret,
});

// Reusable storage factory so different upload routes (homestay images,
// partner application photos) can use their own Cloudinary folder.
const makeUploader = (folder) =>
  multer({
    storage: new CloudinaryStorage({
      cloudinary,
      params: {
        folder: `stayloktak/${folder}`,
        allowed_formats: ['jpg', 'jpeg', 'png', 'webp'],
        transformation: [{ width: 1600, crop: 'limit', quality: 'auto' }],
      },
    }),
    limits: { fileSize: 5 * 1024 * 1024 }, // 5MB per image
  });

module.exports = { cloudinary, makeUploader };
