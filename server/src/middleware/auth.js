import jwt from "jsonwebtoken";
import config from "../config/index.js";

export const COOKIE_NAME = "token";

export function cookieOptions() {
  return {
    httpOnly: true, // not readable from JavaScript -> safe from XSS token theft
    secure: config.cookieSecure, // HTTPS only in production
    sameSite: "strict", // client is served from the same origin
    path: "/",
    maxAge: 7 * 24 * 60 * 60 * 1000,
  };
}

export function signToken(userId) {
  return jwt.sign({ sub: String(userId) }, config.jwtSecret, {
    expiresIn: config.jwtExpiresIn,
  });
}

export function requireAuth(req, res, next) {
  const header = req.headers.authorization;
  const token =
    req.cookies?.[COOKIE_NAME] ||
    (header?.startsWith("Bearer ") ? header.slice(7) : null);

  if (!token) return res.status(401).json({ error: "Not authenticated" });

  try {
    const payload = jwt.verify(token, config.jwtSecret);
    req.userId = payload.sub;
    next();
  } catch {
    res.clearCookie(COOKIE_NAME, { ...cookieOptions(), maxAge: undefined });
    return res.status(401).json({ error: "Session expired, please log in again" });
  }
}
