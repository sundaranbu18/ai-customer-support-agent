import rateLimit from "express-rate-limit";
import config from "../config/index.js";

const json = (message) => (req, res) =>
  res.status(429).json({ error: message });

export const authLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: config.rateLimit.authPer15Min,
  standardHeaders: "draft-7",
  legacyHeaders: false,
  handler: json("Too many attempts. Please try again in a few minutes."),
});

export const chatLimiter = rateLimit({
  windowMs: 60 * 1000,
  limit: config.rateLimit.chatPerMinute,
  standardHeaders: "draft-7",
  legacyHeaders: false,
  // limit per logged-in user rather than per IP
  keyGenerator: (req) => req.userId || req.ip,
  handler: json("You're sending messages too fast. Please wait a moment."),
});
