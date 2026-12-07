import path from "node:path";
import fs from "node:fs";
import { fileURLToPath } from "node:url";
import dotenv from "dotenv";

const __dirname = path.dirname(fileURLToPath(import.meta.url));

// Load env files. Values already in process.env (e.g. from Docker or the host) win.
// Order: server/.env.<NODE_ENV>, server/.env, then the repo-root .env.
const serverDir = path.resolve(__dirname, "../..");
const rootDir = path.resolve(serverDir, "..");
const nodeEnv = process.env.NODE_ENV || "development";
for (const file of [
  path.join(serverDir, `.env.${nodeEnv}`),
  path.join(serverDir, ".env"),
  path.join(rootDir, ".env"),
]) {
  if (fs.existsSync(file)) dotenv.config({ path: file });
}

const env = process.env.NODE_ENV || "development";
const isProd = env === "production";

const config = {
  env,
  isProd,
  port: Number(process.env.PORT) || 5050,
  mongoUri: process.env.MONGO_URI,
  // Optional: overrides the database name in MONGO_URI
  dbName: process.env.DB_NAME || undefined,
  jwtSecret: process.env.JWT_SECRET,
  jwtExpiresIn: process.env.JWT_EXPIRES_IN || "7d",
  clientUrl: process.env.CLIENT_URL || "http://localhost:5173",
  // Secure cookies need HTTPS. Defaults to on in production; docker-compose on
  // plain http://localhost turns it off with COOKIE_SECURE=false.
  cookieSecure: process.env.COOKIE_SECURE
    ? process.env.COOKIE_SECURE === "true"
    : isProd,
  openRouter: {
    apiKey: process.env.OPENROUTER_API_KEY || process.env.OPEN_ROUTER_API_KEY,
    model: process.env.OPENROUTER_MODEL || "nvidia/nemotron-3.5-lightning:free",
    fallbackModels: (process.env.OPENROUTER_FALLBACK_MODELS || "")
      .split(",")
      .map((s) => s.trim())
      .filter(Boolean),
    timeoutMs: Number(process.env.OPENROUTER_TIMEOUT_MS) || 45000,
  },
  // Per-environment tuning (bonus: dev/prod configs)
  rateLimit: isProd
    ? { chatPerMinute: 10, authPer15Min: 20 }
    : { chatPerMinute: 60, authPer15Min: 200 },
  logFormat: isProd ? "combined" : "dev",
  historyContextMessages: 12,
};

const missing = [];
if (!config.mongoUri) missing.push("MONGO_URI");
if (!config.jwtSecret) missing.push("JWT_SECRET");
if (!config.openRouter.apiKey) missing.push("OPENROUTER_API_KEY");
if (missing.length) {
  console.error(`Missing required environment variables: ${missing.join(", ")}`);
  process.exit(1);
}

export default config;
