require("dotenv").config();
const { port, mongoUrl, clientUrl } = require("./config/config");
const express = require("express");
const mongoose = require("mongoose");
const cors = require("cors");
const helmet = require("helmet");
const { apiLimiter } = require("./middleware/rateLimiter");

const authRouter = require("./modules/auth/authRouter");
const breedsRouter = require("./modules/breeds/breedsRouter");
const countriesRouter = require("./modules/countries/countriesRouter");
const photoRouter = require("./modules/photos/photoRouter");
const postRouter = require("./modules/posts/postRouter");
const postwallRouter = require("./modules/postwall/postwallRouter");
const commentRouter = require("./modules/comments/commentRouter");
const repostRouter = require("./modules/reposts/repostRouter");
const friendsRouter = require("./modules/friends/friendsRouter");
const familyRouter = require("./modules/family/familyRouter");
const followsRouter = require("./modules/follows/followsRouter");
const likesRouter = require("./modules/likes/likesRouter");
const chatRouter = require("./modules/chat/chatRouter");
const notificationRouter = require("./modules/notifications/notificationRouter");
const setupSockets = require("./sockets/socketHandler");
const { setSocketIO } = require("./utils/notify");
const { errorResponse, reportError } = require("./utils/errors");
const User = require("./models/User");

const app = express();
app.set("trust proxy", 1);
const http = require("http").createServer(app);
const io = require("socket.io")(http, {
  cors: { origin: clientUrl },
});

setSocketIO(io);

app.use(helmet());
app.use(cors({ origin: clientUrl }));
app.use(express.json());
app.use(apiLimiter);
app.use(authRouter);
app.use("/breeds", breedsRouter);
app.use("/countries", countriesRouter);
app.use("/api/upload", photoRouter);
app.use("/posts", postRouter);
app.use("/postwall", postwallRouter);
app.use("/comments", commentRouter);
app.use("/reposts", repostRouter);
app.use("/friends", friendsRouter);
app.use("/family", familyRouter);
app.use(followsRouter);
app.use("/likes", likesRouter);
app.use("/chat", chatRouter);
app.use(notificationRouter);

setupSockets(io);

app.use((req, res) => {
  res.status(404).json(errorResponse("NOT_FOUND"));
});

app.use((err, req, res, _next) => {
  reportError(err, res);
});

const start = async () => {
  try {
    await mongoose.connect(mongoUrl);
    await User.updateMany(
      { isOnline: true },
      { isOnline: false, lastSeen: new Date() },
    );
    http.listen(port, () => console.log(`Server started on port ${port}`));
  } catch (err) {
    console.error("Failed to connect to MongoDB, server not started:", err);
    process.exit(1);
  }
};

start();
