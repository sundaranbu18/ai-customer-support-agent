import { defineConfig, loadEnv } from "vite";
import react from "@vitejs/plugin-react";
import tailwindcss from "@tailwindcss/vite";

export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, process.cwd(), "");
  return {
    plugins: [react(), tailwindcss()],
    server: {
      port: 5173,
      proxy: {
        // In dev, /api calls go to the Express server -> same origin, cookies just work.
        "/api": env.VITE_PROXY_TARGET || "http://localhost:5050",
      },
    },
  };
});
