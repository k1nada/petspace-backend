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

const uploadToCloudinary = (buffer, folder) =>
  new Promise((resolve, reject) =>
    cloudinary.uploader
      .upload_stream({ folder }, (err, result) =>
        err ? reject(err) : resolve(result),
      )
      .end(buffer),
  );

const isOwnCloudinaryUrl = (url) =>
  typeof url === "string" &&
  url.startsWith(`https://res.cloudinary.com/${cloudinaryCloudName}/`);

module.exports = { cloudinary, uploadToCloudinary, isOwnCloudinaryUrl };
