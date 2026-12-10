const rateLimit = require("express-rate-limit");
const { internalApiKey } = require("../config/config");
const { errorResponse } = require("../utils/errors");

const isInternalRequest = (req) =>
  !!internalApiKey && req.get("x-internal-key") === internalApiKey;

const TOO_MANY_REQUESTS = errorResponse("TOO_MANY_REQUESTS");

const apiLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 1000,
  standardHeaders: true,
  legacyHeaders: false,
  message: TOO_MANY_REQUESTS,
  skip: isInternalRequest,
});

const searchLimiter = rateLimit({
  windowMs: 60 * 1000,
  limit: 120,
  standardHeaders: true,
  legacyHeaders: false,
  message: TOO_MANY_REQUESTS,
});

const authAttemptsLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 20,
  standardHeaders: true,
  legacyHeaders: false,
  message: TOO_MANY_REQUESTS,
});

module.exports = { apiLimiter, authAttemptsLimiter, searchLimiter };
