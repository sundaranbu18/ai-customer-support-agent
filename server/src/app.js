import path from "node:path";
import fs from "node:fs";
import { fileURLToPath } from "node:url";
import express from "express";
import cors from "cors";
import helmet from "helmet";
import morgan from "morgan";
import cookieParser from "cookie-parser";
import mongoose from "mongoose";
import config from "./config/index.js";
import authRoutes from "./routes/auth.js";
import chatRoutes from "./routes/chat.js";
import { errorHandler, notFound } from "./middleware/errorHandler.js";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const app = express();

app.set("trust proxy", 1); // behind Render / nginx
app.use(helmet());
app.use(
  cors({
    origin: config.clientUrl.split(",").map((s) => s.trim()),
    credentials: true,
  })
);
app.use(express.json({ limit: "100kb" }));
app.use(cookieParser());
app.use(morgan(config.logFormat));

const api = express.Router();
api.get("/health", (req, res) =>
  res.json({
    status: "ok",
    env: config.env,
    db: mongoose.connection.readyState === 1 ? "connected" : "disconnected",
  })
);
api.use("/auth", authRoutes);
api.use("/chat", chatRoutes);
api.use(notFound);

// Spec paths are /auth/* and /chat/*; the frontend calls them under /api.
// Both prefixes are mounted so either works.
app.use("/api", api);
app.use("/auth", authRoutes);
app.use("/chat", chatRoutes);

// In production the built React app is served by this same server (single deploy).
const clientDist = process.env.CLIENT_DIST || path.resolve(__dirname, "../../client/dist");
if (config.isProd && fs.existsSync(clientDist)) {
  app.use(express.static(clientDist, { index: false, maxAge: "1h" }));
  app.get("*", (req, res) => res.sendFile(path.join(clientDist, "index.html")));
}

app.use(notFound);
app.use(errorHandler);

export default app;
