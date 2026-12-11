const Post = require("../../models/Post");
const Comment = require("../../models/Comment");
const Photo = require("../../models/Photo");
const { errorResponse } = require("../../utils/errors");
const { notify } = require("../../utils/notify");

const likeHandler = (Model) => async (req, res) => {
  const userId = req.user.id;

  const likedDoc = await Model.findOneAndUpdate(
    { _id: req.params.id, likes: { $ne: userId } },
    { $addToSet: { likes: userId } },
    { returnDocument: "after" },
  );
  if (likedDoc) {
    await notify({ recipient: likedDoc.user, user: userId, type: "like" });
    return res.json({ liked: true, count: likedDoc.likes.length });
  }

  const unlikedDoc = await Model.findOneAndUpdate(
    { _id: req.params.id, likes: userId },
    { $pull: { likes: userId } },
    { returnDocument: "after" },
  );
  if (!unlikedDoc) return res.status(404).json(errorResponse("NOT_FOUND"));
  res.json({ liked: false, count: unlikedDoc.likes.length });
};

module.exports = {
  likePost: likeHandler(Post),
  likeComment: likeHandler(Comment),
  likePhoto: likeHandler(Photo),
};
