const cloudinary = require("cloudinary").v2;
const {
  cloudinaryCloudName,
  cloudinaryApiKey,
  cloudinarySecretKey,
} = require("../config/config");

cloudinary.config({
  cloud_name: cloudinaryCloudName,
  api_key: cloudinaryApiKey,
  api_secret: cloudinarySecretKey,
});

const CLOUDINARY_BASE_URL = `https://res.cloudinary.com/${cloudinaryCloudName}`;

const uploadToCloudinary = (buffer, folder) =>
  new Promise((resolve, reject) =>
    cloudinary.uploader
      .upload_stream({ folder }, (err, result) =>
        err ? reject(err) : resolve(result),
      )
      .end(buffer),
  );

const buildAvatarUrl = (publicId) =>
  `${CLOUDINARY_BASE_URL}/image/upload/w_256,h_256,c_fill,g_face/${publicId}`;

const buildImageUrl = (publicId) =>
  `${CLOUDINARY_BASE_URL}/image/upload/${publicId}`;

const isOwnCloudinaryUrl = (url) =>
  typeof url === "string" && url.startsWith(`${CLOUDINARY_BASE_URL}/`);

module.exports = {
  cloudinary,
  uploadToCloudinary,
  buildAvatarUrl,
  buildImageUrl,
  isOwnCloudinaryUrl,
};
