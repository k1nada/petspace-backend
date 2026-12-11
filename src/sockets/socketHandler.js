const jwt = require("jsonwebtoken");
const mongoose = require("mongoose");
const { secret } = require("../config/config");
const Message = require("../models/Message");
const Post = require("../models/Post");
const Photo = require("../models/Photo");
const User = require("../models/User");
const { errorResponse } = require("../utils/errors");
const {
  MAX_MESSAGE_LENGTH,
  isRoomParticipant,
  getPartnerId,
} = require("../utils/chat");
const {
  isUserOnline,
  addConnection,
  removeConnection,
  getStatusWatcherIds,
} = require("../utils/presence");
const { SOCKET_EVENTS } = require("../utils/socketEvents");
const { MESSAGE_POPULATE, serializeMessage } = require("../utils/messages");
const { findPhotoReposts } = require("../utils/reposts");

const MAX_TEMP_ID_LENGTH = 64;
const MAX_MESSAGES_PER_SECOND = 5;
const ONE_SECOND_MS = 1000;

const sendStatus = async (io, userId) => {
  const watcherIds = await getStatusWatcherIds(userId);
  if (watcherIds.length === 0) return;

  const user = await User.findById(userId).select("lastSeen");
  io.to(watcherIds).emit(SOCKET_EVENTS.STATUS_CHANGE, {
    userId,
    isOnline: isUserOnline(userId),
    lastSeen: user?.lastSeen ?? null,
  });
};

const setupSockets = (io) => {
  io.use((socket, next) => {
    try {
      const { id } = jwt.verify(socket.handshake.auth?.token, secret, {
        algorithms: ["HS256"],
      });
      socket.userId = id;
      next();
    } catch {
      next(new Error("UNAUTHORIZED"));
    }
  });

  io.on("connection", (socket) => {
    socket.join(socket.userId);
    let recentSendTimes = [];

    socket.on(SOCKET_EVENTS.MESSAGE, async (payload, ack) => {
      const reply = typeof ack === "function" ? ack : () => {};

      const now = Date.now();
      recentSendTimes = recentSendTimes.filter(
        (time) => now - time < ONE_SECOND_MS,
      );
      if (recentSendTimes.length >= MAX_MESSAGES_PER_SECOND) {
        return reply({ error: errorResponse("TOO_MANY_REQUESTS") });
      }
      recentSendTimes.push(now);

      try {
        const { roomId, text, postId, photoId, tempId } = payload ?? {};
        const messageText = typeof text === "string" ? text.trim() : "";
        const hasPost = typeof postId === "string" && postId !== "";
        const hasPhoto = typeof photoId === "string" && photoId !== "";

        if (!messageText && !hasPost && !hasPhoto) {
          return reply({ error: errorResponse("INVALID_REQUEST") });
        }
        if (hasPost && hasPhoto) {
          return reply({ error: errorResponse("INVALID_REQUEST") });
        }
        if (messageText.length > MAX_MESSAGE_LENGTH) {
          return reply({ error: errorResponse("INVALID_REQUEST") });
        }
        if (hasPost && !mongoose.isObjectIdOrHexString(postId)) {
          return reply({ error: errorResponse("INVALID_REQUEST") });
        }
        if (hasPhoto && !mongoose.isObjectIdOrHexString(photoId)) {
          return reply({ error: errorResponse("INVALID_REQUEST") });
        }
        if (!isRoomParticipant(roomId, socket.userId)) {
          return reply({ error: errorResponse("ACCESS_DENIED") });
        }

        const partnerId = getPartnerId(roomId, socket.userId);
        if (!(await User.exists({ _id: partnerId }))) {
          return reply({ error: errorResponse("USER_NOT_FOUND") });
        }
        if (hasPost && !(await Post.exists({ _id: postId }))) {
          return reply({ error: errorResponse("POST_NOT_FOUND") });
        }
        if (hasPhoto && !(await Photo.exists({ _id: photoId }))) {
          return reply({ error: errorResponse("PHOTO_NOT_FOUND") });
        }

        const created = await Message.create({
          roomId,
          participants: roomId.split("_"),
          sender: socket.userId,
          text: messageText,
          post: hasPost ? postId : null,
          photo: hasPhoto ? photoId : null,
        });
        await created.populate(MESSAGE_POPULATE);

        const photoReposts = created.photo
          ? await findPhotoReposts([created.photo._id])
          : [];
        const senderMessage = serializeMessage(
          created,
          socket.userId,
          photoReposts,
        );
        const partnerMessage = serializeMessage(
          created,
          partnerId,
          photoReposts,
        );
        if (typeof tempId === "string" && tempId.length <= MAX_TEMP_ID_LENGTH) {
          senderMessage.tempId = tempId;
          partnerMessage.tempId = tempId;
        }

        io.to(socket.userId).emit(SOCKET_EVENTS.MESSAGE, senderMessage);
        io.to(partnerId).emit(SOCKET_EVENTS.MESSAGE, partnerMessage);
        reply({ message: senderMessage });
      } catch (err) {
        console.error(err);
        reply({ error: errorResponse("INTERNAL_SERVER_ERROR") });
      }
    });

    socket.on("disconnect", async () => {
      if (!removeConnection(socket.userId, socket.id)) return;
      try {
        await User.findByIdAndUpdate(socket.userId, {
          isOnline: false,
          lastSeen: new Date(),
        });
        await sendStatus(io, socket.userId);
      } catch (err) {
        console.error(err);
      }
    });

    if (addConnection(socket.userId, socket.id)) {
      User.findByIdAndUpdate(socket.userId, { isOnline: true })
        .then(() => sendStatus(io, socket.userId))
        .catch((err) => console.error(err));
    }
  });
};

module.exports = setupSockets;
