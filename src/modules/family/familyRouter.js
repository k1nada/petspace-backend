const Router = require("express");
const router = new Router();
const { body } = require("express-validator");
const { authMiddleware } = require("../../middleware/authMiddleware");
const { isOwnCloudinaryUrl } = require("../../utils/cloudinary");
const {
  getFamily,
  addFamilyMember,
  deleteFamilyMember,
} = require("./familyController");

const MAX_NAME_LENGTH = 50;
const MAX_BREED_LENGTH = 50;
const MAX_USERNAME_LENGTH = 30;
const MAX_AVATAR_URL_LENGTH = 500;

router.get("/:username", getFamily);
router.post(
  "/",
  authMiddleware,
  [
    body("relation").isIn(["parent", "child"]),
    body("name").isString().notEmpty().isLength({ max: MAX_NAME_LENGTH }),
    body("avatar")
      .optional({ values: "null" })
      .isLength({ max: MAX_AVATAR_URL_LENGTH })
      .custom(isOwnCloudinaryUrl),
    body("breed")
      .optional({ values: "null" })
      .isString()
      .isLength({ max: MAX_BREED_LENGTH }),
    body("username")
      .optional()
      .isString()
      .isLength({ max: MAX_USERNAME_LENGTH }),
  ],
  addFamilyMember,
);
router.delete("/:memberId", authMiddleware, deleteFamilyMember);

module.exports = router;
