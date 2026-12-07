import { Router } from "express";
import bcrypt from "bcryptjs";
import User from "../models/User.js";
import { authLimiter } from "../middleware/rateLimit.js";
import {
  requireAuth,
  signToken,
  cookieOptions,
  COOKIE_NAME,
} from "../middleware/auth.js";
import { HttpError } from "../middleware/errorHandler.js";

const router = Router();
const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

function validate({ email, password }) {
  if (typeof email !== "string" || !EMAIL_RE.test(email.trim()))
    throw new HttpError(400, "Please enter a valid email address");
  if (typeof password !== "string" || password.length < 8)
    throw new HttpError(400, "Password must be at least 8 characters");
  if (password.length > 128) throw new HttpError(400, "Password is too long");
}

function sendSession(res, user, status = 200) {
  res.cookie(COOKIE_NAME, signToken(user._id), cookieOptions());
  res.status(status).json({ user: user.toPublic() });
}

router.post("/signup", authLimiter, async (req, res, next) => {
  try {
    validate(req.body);
    const email = req.body.email.trim().toLowerCase();
    const name = typeof req.body.name === "string" ? req.body.name.trim().slice(0, 60) : "";

    if (await User.exists({ email }))
      throw new HttpError(409, "An account with this email already exists");

    const passwordHash = await bcrypt.hash(req.body.password, 12);
    const user = await User.create({ email, name, passwordHash });
    sendSession(res, user, 201);
  } catch (err) {
    if (err.code === 11000) return next(new HttpError(409, "An account with this email already exists"));
    next(err);
  }
});

router.post("/login", authLimiter, async (req, res, next) => {
  try {
    const { email, password } = req.body;
    if (typeof email !== "string" || typeof password !== "string")
      throw new HttpError(400, "Email and password are required");

    const user = await User.findOne({ email: email.trim().toLowerCase() }).select("+passwordHash");
    const ok = user && (await bcrypt.compare(password, user.passwordHash));
    if (!ok) throw new HttpError(401, "Invalid email or password");

    sendSession(res, user);
  } catch (err) {
    next(err);
  }
});

router.post("/logout", (req, res) => {
  res.clearCookie(COOKIE_NAME, { ...cookieOptions(), maxAge: undefined });
  res.json({ ok: true });
});

router.get("/me", requireAuth, async (req, res, next) => {
  try {
    const user = await User.findById(req.userId);
    if (!user) throw new HttpError(401, "Account not found");
    res.json({ user: user.toPublic() });
  } catch (err) {
    next(err);
  }
});

export default router;
