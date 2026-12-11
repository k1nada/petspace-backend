const Repost = require("../models/Repost");

const getRepostInfo = (photoId, reposts, userId) => {
  const photoReposts = reposts.filter(
    (repost) => repost.photo.toString() === photoId.toString(),
  );

  return {
    reposted:
      !!userId &&
      photoReposts.some((repost) => repost.user.toString() === userId),
    repostsCount: photoReposts.length,
  };
};

const findPhotoReposts = (photoIds) =>
  Repost.find({ photo: { $in: photoIds } }).select("photo user");

module.exports = { getRepostInfo, findPhotoReposts };
