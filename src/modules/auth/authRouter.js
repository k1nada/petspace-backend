const Router = require("express");
const mongoose = require("mongoose");
const router = new Router();
const {
  signup,
  signin,
  getUser,
  updateUser,
  updateRegistrationSteps,
  getMe,
  getUsersPresence,
  searchUsers,
  signout,
} = require("./authController");
const { body, check, query } = require("express-validator");
const {
  authMiddleware,
  optionalAuthMiddleware,
} = require("../../middleware/authMiddleware");
const {
  authAttemptsLimiter,
  searchLimiter,
} = require("../../middleware/rateLimiter");

const MAX_PRESENCE_IDS = 200;
const MAX_BIO_LENGTH = 150;
const MAX_INTEREST_LENGTH = 300;
const MAX_LOCATION_LENGTH = 100;

const isValidDate = (value) => !Number.isNaN(new Date(value).getTime());

const profileFieldsValidation = [
  body("bio")
    .optional({ values: "null" })
    .isString()
    .isLength({ max: MAX_BIO_LENGTH }),
  body("sex").optional({ values: "falsy" }).isIn(["male", "female"]),
  body("birthDate").optional({ values: "null" }).custom(isValidDate),
  body(["country", "city", "breed"])
    .optional({ values: "null" })
    .isString()
    .isLength({ max: MAX_LOCATION_LENGTH }),
];

router.post(
  "/signup",
  authAttemptsLimiter,
  [
    check("username", "Invalid username")
      .trim()
      .toLowerCase()
      .matches(/^[a-z0-9_]{3,20}$/),
    check("name", "Invalid name").trim().isLength({ min: 3, max: 20 }),
    check("email", "Invalid email").isEmail(),
    check(
      "password",
      "The password can`t be less than 8 and more than 64 characters",
    ).isLength({ min: 8, max: 64 }),
  ],
  signup,
);

router.post(
  "/signin",
  authAttemptsLimiter,
  [
    check("email", "Invalid email").isEmail(),
    check("password", "Password is required").notEmpty(),
  ],
  signin,
);
router.get("/user/:username", optionalAuthMiddleware, getUser);
router.get("/me", authMiddleware, getMe);
router.put(
  "/user/:username",
  authMiddleware,
  [
    ...profileFieldsValidation,
    body("name").optional().isString().trim().notEmpty(),
    body("interests").optional({ values: "null" }).isObject(),
    body([
      "interests.favoriteToys",
      "interests.favoriteTreats",
      "interests.favoriteActivities",
      "interests.crimes",
      "interests.guiltyHabits",
      "interests.humans",
    ])
      .optional({ values: "null" })
      .isString()
      .isLength({ max: MAX_INTEREST_LENGTH }),
  ],
  updateUser,
);
router.patch(
  "/registration-steps",
  authMiddleware,
  [
    ...profileFieldsValidation,
    body("registrationCompleted").optional().isBoolean({ strict: true }),
  ],
  updateRegistrationSteps,
);
router.get("/users/search", authMiddleware, searchLimiter, searchUsers);
router.post("/signout", authMiddleware, signout);
router.get(
  "/users/presence",
  authMiddleware,
  [
    query("ids")
      .isString()
      .custom((value) => {
        const ids = value.split(",");
        return (
          ids.length <= MAX_PRESENCE_IDS &&
          ids.every((id) => mongoose.isObjectIdOrHexString(id))
        );
      }),
  ],
  getUsersPresence,
);

module.exports = router;
