const { errorResponse } = require("./errors");

const INTEREST_FIELDS = [
  "favoriteToys",
  "favoriteTreats",
  "favoriteActivities",
  "crimes",
  "guiltyHabits",
  "humans",
];

const escapeRegex = (value) => value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

const assertOwner = (ownerId, userId, res) => {
  if (ownerId.toString() !== userId) {
    res.status(403).json(errorResponse("ACCESS_DENIED"));
    return false;
  }
  return true;
};

module.exports = {
  INTEREST_FIELDS,
  assertOwner,
  escapeRegex,
};
