const mongoose = require("mongoose");
const {
  cloudinary,
  uploadToCloudinary,
  buildAvatarUrl,
  buildImageUrl,
} = require("../../utils/cloudinary");
const User = require("../../models/User");
const Photo = require("../../models/Photo");
const Repost = require("../../models/Repost");
const Comment = require("../../models/Comment");
const { errorResponse } = require("../../utils/errors");

const MAX_PHOTOS_PER_USER = 300;

const findPreviousAvatarUrl = async (avatarPhotoIds, session) => {
  const previousAvatarPhotoId = avatarPhotoIds.at(-1);
  if (!previousAvatarPhotoId) return null;

  const previousAvatarPhoto = await Photo.findById(
    previousAvatarPhotoId,
  ).session(session);
  if (!previousAvatarPhoto) return null;

  return buildAvatarUrl(previousAvatarPhoto.publicId);
};

const uploadAvatar = async (req, res) => {
  if (!req.file) return res.status(400).json(errorResponse("INVALID_REQUEST"));

  const photoCount = await Photo.countDocuments({ user: req.user.id });
  if (photoCount >= MAX_PHOTOS_PER_USER)
    return res.status(400).json(errorResponse("PHOTO_LIMIT_REACHED"));

  const result = await uploadToCloudinary(req.file.buffer, "my-app/avatars");
  const avatarUrl = buildAvatarUrl(result.public_id);
  const photo = await Photo.create({
    publicId: result.public_id,
    user: req.user.id,
  });

  await User.findByIdAndUpdate(req.user.id, {
    avatar: avatarUrl,
    $push: { avatarPhotos: photo._id, photos: photo._id },
  });

  res.status(201).json({
    id: photo.id,
    publicId: result.public_id,
    url: avatarUrl,
  });
};

const uploadPhoto = async (req, res) => {
  if (!req.file) return res.status(400).json(errorResponse("INVALID_REQUEST"));

  const photoCount = await Photo.countDocuments({ user: req.user.id });
  if (photoCount >= MAX_PHOTOS_PER_USER)
    return res.status(400).json(errorResponse("PHOTO_LIMIT_REACHED"));

  const result = await uploadToCloudinary(req.file.buffer, "my-app/photos");
  const photo = await Photo.create({
    publicId: result.public_id,
    user: req.user.id,
  });

  await User.findByIdAndUpdate(req.user.id, { $push: { photos: photo._id } });

  res.status(201).json({
    id: photo.id,
    publicId: result.public_id,
    url: buildImageUrl(result.public_id),
    createdAt: photo.createdAt,
  });
};

const deletePhotoFromDb = async (userId, photoId, session) => {
  const photo = await Photo.findOneAndDelete({
    _id: photoId,
    user: userId,
  }).session(session);
  if (!photo) return null;

  await Repost.deleteMany({ photo: photo._id }).session(session);
  await Comment.deleteMany({ photo: photo._id }).session(session);
  await User.findByIdAndUpdate(
    userId,
    { $pull: { photos: photo._id, avatarPhotos: photo._id } },
    { session },
  );
  return photo;
};

const deletePhoto = async (req, res) => {
  let photo;
  let isCurrentAvatar;
  let newAvatarUrl;

  const session = await mongoose.startSession();
  try {
    await session.withTransaction(async () => {
      const user = await User.findById(req.user.id).session(session);
      isCurrentAvatar = user.avatarPhotos.at(-1)?.toString() === req.params.id;

      photo = await deletePhotoFromDb(req.user.id, req.params.id, session);
      if (!photo || !isCurrentAvatar) return;

      const remainingAvatarPhotoIds = user.avatarPhotos.filter(
        (id) => id.toString() !== photo._id.toString(),
      );
      newAvatarUrl = await findPreviousAvatarUrl(
        remainingAvatarPhotoIds,
        session,
      );
      await User.findByIdAndUpdate(
        req.user.id,
        { avatar: newAvatarUrl },
        { session },
      );
    });
  } finally {
    await session.endSession();
  }

  if (!photo) return res.status(404).json(errorResponse("PHOTO_NOT_FOUND"));

  await cloudinary.uploader.destroy(photo.publicId);

  res.json({ avatarChanged: isCurrentAvatar, avatar: newAvatarUrl ?? null });
};

const deleteAvatar = async (req, res) => {
  let photo;

  const session = await mongoose.startSession();
  try {
    await session.withTransaction(async () => {
      const user = await User.findById(req.user.id).session(session);
      const lastAvatarPhotoId = user.avatarPhotos.at(-1);
      if (lastAvatarPhotoId) {
        photo = await deletePhotoFromDb(
          req.user.id,
          lastAvatarPhotoId,
          session,
        );
      }
      await User.findByIdAndUpdate(req.user.id, { avatar: null }, { session });
    });
  } finally {
    await session.endSession();
  }

  if (photo) await cloudinary.uploader.destroy(photo.publicId);

  res.json({ message: "Avatar deleted" });
};

const uploadFamilyAvatar = async (req, res) => {
  if (!req.file) return res.status(400).json(errorResponse("INVALID_REQUEST"));

  const result = await uploadToCloudinary(req.file.buffer, "my-app/family");

  res.status(201).json({ url: buildAvatarUrl(result.public_id) });
};

module.exports = {
  uploadAvatar,
  uploadPhoto,
  deletePhoto,
  deleteAvatar,
  uploadFamilyAvatar,
};
