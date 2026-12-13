const Router = require("express");
const router = new Router();
const { body } = require("express-validator");
const { authMiddleware } = require("../../middleware/authMiddleware");
const { isOwnCloudinaryUrl } = require("../../utils/cloudinary");
const {
  createPost,
  getPosts,
  getFeed,
  updatePost,
  deletePost,
} = require("./postController");

const MAX_POST_CONTENT_LENGTH = 3000;

router.post(
  "/",
  authMiddleware,
  [
    body("postwallId").isMongoId(),
    body("content")
      .optional({ values: "null" })
      .isString()
      .isLength({ max: MAX_POST_CONTENT_LENGTH }),
    body("image").optional({ values: "falsy" }).custom(isOwnCloudinaryUrl),
  ],
  createPost,
);
router.get("/postwall/:postwallId", authMiddleware, getPosts);
router.get("/feed/:username", authMiddleware, getFeed);
router.put(
  "/:postId",
  authMiddleware,
  [
    body("content")
      .isString()
      .isLength({ min: 1, max: MAX_POST_CONTENT_LENGTH }),
  ],
  updatePost,
);
router.delete("/:postId", authMiddleware, deletePost);

module.exports = router;
