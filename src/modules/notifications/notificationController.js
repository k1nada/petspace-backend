const Notification = require("../../models/Notification");
const { errorResponse } = require("../../utils/errors");
const { requireSelfByUsername } = require("../../utils/findUsers");
const { toAppNotification } = require("../../utils/notify");
const { assertOwner } = require("../../utils/validation");

const MAX_NOTIFICATIONS = 50;

const getNotifications = async (req, res) => {
  const user = await requireSelfByUsername(req, res);
  if (!user) return;

  const notifications = await Notification.find({ recipient: user._id })
    .sort({ createdAt: -1 })
    .limit(MAX_NOTIFICATIONS)
    .populate("user", "name username avatar");

  res.json(notifications.map(toAppNotification));
};

const markNotificationRead = async (req, res) => {
  const notification = await Notification.findById(req.params.id);
  if (!notification) return res.status(404).json(errorResponse("NOT_FOUND"));
  if (!assertOwner(notification.recipient, req.user.id, res)) return;

  notification.read = true;
  await notification.save();
  res.json({ message: "Notification marked as read" });
};

const markAllNotificationsRead = async (req, res) => {
  const user = await requireSelfByUsername(req, res);
  if (!user) return;

  await Notification.updateMany(
    { recipient: user._id, read: false },
    { read: true },
  );
  res.json({ message: "All notifications marked as read" });
};

module.exports = {
  getNotifications,
  markNotificationRead,
  markAllNotificationsRead,
};
