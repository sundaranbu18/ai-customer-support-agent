import mongoose from "mongoose";
import config from "./config/index.js";
import app from "./app.js";

async function start() {
  const attempts = 5;
  for (let i = 1; i <= attempts; i++) {
    try {
      await mongoose.connect(config.mongoUri, {
        dbName: config.dbName,
        serverSelectionTimeoutMS: 15000,
      });
      console.log(`MongoDB connected (db: ${mongoose.connection.name})`);
      break;
    } catch (err) {
      console.error(`MongoDB connection failed (attempt ${i}/${attempts}):`, err.message);
      if (i === attempts) process.exit(1);
      await new Promise((r) => setTimeout(r, 3000 * i));
    }
  }

  const server = app.listen(config.port, () => {
    console.log(`Server running in ${config.env} mode on port ${config.port}`);
  });

  const shutdown = async () => {
    server.close();
    await mongoose.disconnect();
    process.exit(0);
  };
  process.on("SIGINT", shutdown);
  process.on("SIGTERM", shutdown);
}

start();
