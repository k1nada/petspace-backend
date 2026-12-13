const { validationResult } = require("express-validator");
const FamilyMember = require("../../models/FamilyMember");
const { errorResponse } = require("../../utils/errors");
const { assertOwner } = require("../../utils/validation");
const { requireUserByUsername } = require("../../utils/findUsers");

const MAX_PARENTS = 2;
const MAX_PUPPIES = 50;

const getFamily = async (req, res) => {
  const user = await requireUserByUsername(req, res);
  if (!user) return;

  const members = await FamilyMember.find({ owner: user._id }).sort({
    createdAt: 1,
  });

  res.json(members);
};

const addFamilyMember = async (req, res) => {
  if (!validationResult(req).isEmpty())
    return res.status(400).json(errorResponse("INVALID_REQUEST"));

  const { relation, name, avatar, breed, username } = req.body;

  if (relation === "parent") {
    const parentCount = await FamilyMember.countDocuments({
      owner: req.user.id,
      relation: "parent",
    });
    if (parentCount >= MAX_PARENTS)
      return res.status(400).json(errorResponse("PARENT_LIMIT_REACHED"));
  }

  if (relation === "child") {
    const puppyCount = await FamilyMember.countDocuments({
      owner: req.user.id,
      relation: "child",
    });
    if (puppyCount >= MAX_PUPPIES)
      return res.status(400).json(errorResponse("PUPPIES_LIMIT_REACHED"));
  }

  const member = await FamilyMember.create({
    owner: req.user.id,
    relation,
    name,
    avatar,
    breed,
    username,
  });

  res.status(201).json(member);
};

const deleteFamilyMember = async (req, res) => {
  const member = await FamilyMember.findById(req.params.memberId);
  if (!member)
    return res.status(404).json(errorResponse("FAMILY_MEMBER_NOT_FOUND"));

  if (!assertOwner(member.owner, req.user.id, res)) return;

  await member.deleteOne();
  res.json({ message: "Family member removed" });
};

module.exports = { getFamily, addFamilyMember, deleteFamilyMember };
