const Notification = require("../models/Notification");
const { SOCKET_EVENTS } = require("./socketEvents");

const toAppNotification = (notification) => ({
  id: notification.id,
  type: notification.type,
  user: notification.user
    ? {
        name: notification.user.name,
        username: notification.user.username,
        avatar: notification.user.avatar,
      }
    : undefined,
  createdAt: notification.createdAt,
  read: notification.read,
});

let io;
const setSocketIO = (ioInstance) => {
  io = ioInstance;
};

const notify = async ({ recipient, user, type }) => {
  if (user && recipient.toString() === user.toString()) return null;

  const notification = await Notification.create({ recipient, user, type });
  await notification.populate("user", "name username avatar");

  io.to(recipient.toString()).emit(
    SOCKET_EVENTS.NOTIFICATION,
    toAppNotification(notification),
  );

  return notification;
};

module.exports = { notify, setSocketIO, toAppNotification };
