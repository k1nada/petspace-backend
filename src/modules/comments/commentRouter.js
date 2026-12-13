const Router = require("express");
const router = new Router();
const { body } = require("express-validator");
const {
  authMiddleware,
  optionalAuthMiddleware,
} = require("../../middleware/authMiddleware");
const {
  createComment,
  getComments,
  updateComment,
  deleteComment,
} = require("./commentController");

const MAX_COMMENT_CONTENT_LENGTH = 1000;

const contentValidation = body("content")
  .isString()
  .isLength({ min: 1, max: MAX_COMMENT_CONTENT_LENGTH });

router.post(
  "/",
  authMiddleware,
  [
    contentValidation,
    body("postId").optional({ values: "null" }).isMongoId(),
    body("photoId").optional({ values: "null" }).isMongoId(),
    body("replyCommentId").optional({ values: "null" }).isMongoId(),
  ],
  createComment,
);
router.get("/photo/:photoId", optionalAuthMiddleware, getComments);
router.put("/:commentId", authMiddleware, [contentValidation], updateComment);
router.delete("/:commentId", authMiddleware, deleteComment);

module.exports = router;
