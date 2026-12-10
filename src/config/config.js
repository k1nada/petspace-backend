module.exports = {
  port: process.env.PORT,
  mongoUrl: process.env.MONGO_URL,
  secret: process.env.JWT_SECRET,
  clientUrl: process.env.CLIENT_URL,
  mlServiceUrl: process.env.ML_SERVICE_URL,
  mlTimeoutMs: Number(process.env.ML_TIMEOUT_MS),
  mlApiKey: process.env.ML_API_KEY,
  cloudinaryCloudName: process.env.CLOUDINARY_CLOUD_NAME,
  cloudinaryApiKey: process.env.CLOUDINARY_API_KEY,
  cloudinarySecretKey: process.env.CLOUDINARY_SECRET_KEY,
  internalApiKey: process.env.INTERNAL_API_KEY,
};
