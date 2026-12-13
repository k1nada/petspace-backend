const Router = require("express");
const router = new Router();
const { body } = require("express-validator");
const { authMiddleware } = require("../../middleware/authMiddleware");
const {
  getFriends,
  getSuggestedFriends,
  addFriend,
  deleteFriend,
  respondToFriendRequest,
  getPendingRequests,
} = require("./friendsController");

router.get("/:username/suggestions", authMiddleware, getSuggestedFriends);
router.get("/:username", getFriends);
router.post("/:username/:friendUsername", authMiddleware, addFriend);
router.delete("/:username/:friendUsername", authMiddleware, deleteFriend);
router.patch(
  "/request/:requestId",
  authMiddleware,
  [body("status").isIn(["accepted", "rejected"])],
  respondToFriendRequest,
);
router.get("/requests/:username/pending", authMiddleware, getPendingRequests);

module.exports = router;
