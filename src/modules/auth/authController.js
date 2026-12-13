const mongoose = require("mongoose");
const User = require("../../models/User");
const Postwall = require("../../models/Postwall");
const FriendRequest = require("../../models/FriendRequest");
const bcrypt = require("bcryptjs");
const { validationResult } = require("express-validator");
const jwt = require("jsonwebtoken");
const { secret } = require("../../config/config");
const { errorResponse } = require("../../utils/errors");
const { withLiked } = require("../../utils/likes");
const { getRepostInfo, findPhotoReposts } = require("../../utils/reposts");
const { isUserOnline } = require("../../utils/presence");
const { INTEREST_FIELDS, escapeRegex } = require("../../utils/validation");
const { requireSelfByUsername } = require("../../utils/findUsers");

const TOKEN_LIFETIME = "24h";
const BCRYPT_SALT_ROUNDS = 10;

const generateAccessToken = (id) =>
  jwt.sign({ id }, secret, { expiresIn: TOKEN_LIFETIME });

const MAX_SEARCH_RESULTS = 8;
const MIN_SEARCH_LENGTH = 2;

const signup = async (req, res) => {
  if (!validationResult(req).isEmpty())
    return res.status(400).json(errorResponse("INVALID_REQUEST"));

  const { name, username, password } = req.body;
  const email = req.body.email.trim().toLowerCase();

  const user = new User({
    name,
    username,
    password: await bcrypt.hash(password, BCRYPT_SALT_ROUNDS),
    email,
  });

  const session = await mongoose.startSession();
  try {
    await session.withTransaction(async () => {
      await user.save({ session });
      await Postwall.create([{ user: user._id }], { session });
    });
  } catch (err) {
    // Duplicate email or username is caught by the unique index
    if (err.code === 11000) {
      if (err.keyPattern?.email)
        return res.status(409).json(errorResponse("EMAIL_ALREADY_EXISTS"));
      return res.status(409).json(errorResponse("USERNAME_ALREADY_EXISTS"));
    }
    throw err;
  } finally {
    await session.endSession();
  }

  res.status(201).json({
    token: generateAccessToken(user._id),
    user: {
      id: user.id,
      username: user.username,
      registrationCompleted: false,
    },
  });
};

const signin = async (req, res) => {
  if (!validationResult(req).isEmpty())
    return res.status(400).json(errorResponse("INVALID_REQUEST"));

  const { password } = req.body;
  const email = req.body.email.trim().toLowerCase();
  const user = await User.findOne({ email });
  if (!user || !(await bcrypt.compare(password, user.password)))
    return res.status(401).json(errorResponse("INVALID_CREDENTIALS"));

  res.json({
    token: generateAccessToken(user._id),
    user: {
      id: user.id,
      username: user.username,
      registrationCompleted: user.registrationCompleted,
    },
  });
};

const signout = (req, res) => {
  res.json({ success: true });
};

const getUser = async (req, res) => {
  const user = await User.findOne({ username: req.params.username })
    .select({ password: 0, email: 0 })
    .populate({
      path: "photos",
      populate: { path: "user", select: "name avatar" },
    })
    .populate({
      path: "avatarPhotos",
      populate: { path: "user", select: "name avatar" },
    })
    .populate({
      path: "friends",
      select: "name username avatar city breed lastSeen",
    });

  if (!user) return res.status(404).json(errorResponse("USER_NOT_FOUND"));

  const userId = req.user?.id;
  const userData = user.toObject({ virtuals: true });
  const photoReposts = await findPhotoReposts(
    userData.photos.map((photo) => photo._id),
  );
  res.json({
    ...userData,
    isOnline: isUserOnline(user._id),
    friends: userData.friends.map((friend) => ({
      ...friend,
      isOnline: isUserOnline(friend._id),
    })),
    photos: userData.photos.map((photo) => ({
      ...withLiked(photo, userId),
      ...getRepostInfo(photo._id, photoReposts, userId),
    })),
    avatarPhotos: userData.avatarPhotos.map((photo) =>
      withLiked(photo, userId),
    ),
  });
};

const getMe = async (req, res) => {
  const user = await User.findById(req.user.id)
    .select({ password: 0, email: 0 })
    .populate({
      path: "friends",
      select: "name username avatar city breed",
    });

  if (!user) return res.status(404).json(errorResponse("USER_NOT_FOUND"));

  const sentRequests = await FriendRequest.find({
    from: user._id,
    status: "pending",
  }).distinct("to");

  res.json({ ...user.toJSON(), sentRequests });
};

const getUsersPresence = async (req, res) => {
  if (!validationResult(req).isEmpty()) {
    return res.status(400).json(errorResponse("INVALID_REQUEST"));
  }

  const ids = req.query.ids.split(",");
  const users = await User.find({ _id: { $in: ids } }).select("lastSeen");
  res.json(
    users.map((user) => ({
      id: user.id,
      isOnline: isUserOnline(user._id),
      lastSeen: user.lastSeen,
    })),
  );
};

const updateRegistrationSteps = async (req, res) => {
  if (!validationResult(req).isEmpty())
    return res.status(400).json(errorResponse("INVALID_REQUEST"));

  const { bio, sex, birthDate, country, city, breed, registrationCompleted } =
    req.body;
  const user = await User.findByIdAndUpdate(
    req.user.id,
    { bio, sex, birthDate, country, city, breed, registrationCompleted },
    { returnDocument: "after", runValidators: true },
  ).select({ password: 0, email: 0 });
  res.json(user);
};

const updateUser = async (req, res) => {
  if (!validationResult(req).isEmpty())
    return res.status(400).json(errorResponse("INVALID_REQUEST"));

  const self = await requireSelfByUsername(req, res);
  if (!self) return;

  const { name, bio, sex, birthDate, country, city, breed, interests } =
    req.body;

  const update = { name, bio, sex, birthDate, country, city, breed };
  if (interests === null) {
    update.interests = null;
  } else if (interests !== undefined) {
    // Update only the sent interests, keep the others
    for (const field of INTEREST_FIELDS) {
      if (interests[field] !== undefined) {
        update[`interests.${field}`] = interests[field];
      }
    }
  }

  const user = await User.findByIdAndUpdate(self._id, update, {
    returnDocument: "after",
    runValidators: true,
  }).select({ password: 0, email: 0 });
  res.json(user);
};

const searchUsers = async (req, res) => {
  const { query } = req.query;
  if (typeof query !== "string") return res.json([]);

  const trimmedQuery = query.trim();
  if (trimmedQuery.length < MIN_SEARCH_LENGTH) return res.json([]);

  const safeQuery = escapeRegex(trimmedQuery);
  const users = await User.find({
    $or: [
      { name: { $regex: safeQuery, $options: "i" } },
      { username: { $regex: safeQuery, $options: "i" } },
    ],
  })
    .select("name username avatar")
    .limit(MAX_SEARCH_RESULTS);

  res.json(users);
};

module.exports = {
  signup,
  signin,
  signout,
  getUser,
  getMe,
  getUsersPresence,
  updateRegistrationSteps,
  updateUser,
  searchUsers,
};
