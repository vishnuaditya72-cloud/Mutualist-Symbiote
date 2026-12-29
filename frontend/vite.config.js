import { defineConfig, loadEnv } from "vite";
import react from "@vitejs/plugin-react";

const DEFAULT_PROD_API = "https://mutualist-api.onrender.com/api";

export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, process.cwd(), "VITE_");
  if (mode === "production") {
    const apiUrl = (env.VITE_API_URL || process.env.VITE_API_URL || "").trim();
    if (!apiUrl) {
      console.warn(
        `[vite] VITE_API_URL not set for production build — runtime will default safely to ${DEFAULT_PROD_API}`
      );
    } else if (/\/\/(localhost|127\.0\.0\.1|\[?::1\]?)(:\d+)?(\/|$)/i.test(apiUrl)) {
      console.warn(
        `[vite] Ignoring localhost VITE_API_URL (${apiUrl}) in production — runtime will default safely to ${DEFAULT_PROD_API}`
      );
    } else {
      console.info(`[vite] Production API URL: ${apiUrl}`);
    }
  }

  return {
    plugins: [react()],
  };
});
