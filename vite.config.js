import { defineConfig, loadEnv } from "vite";
import react from "@vitejs/plugin-react";

export default defineConfig(({ mode }) => {
  const apiUrl = process.env.VITE_API_URL || loadEnv(mode, process.cwd(), "").VITE_API_URL;

  if (mode === "production") {
    if (!apiUrl) {
      throw new Error("Set VITE_API_URL to the deployed Flask API URL before building for production.");
    }

    let parsedApiUrl;
    try {
      parsedApiUrl = new URL(apiUrl);
    } catch {
      throw new Error("VITE_API_URL must be an absolute HTTPS URL for the deployed Flask API.");
    }
    if (parsedApiUrl.protocol !== "https:" || ["localhost", "127.0.0.1", "::1"].includes(parsedApiUrl.hostname)) {
      throw new Error("VITE_API_URL must use HTTPS and cannot point to localhost in production.");
    }
  }

  return {
    plugins: [react()],
    server: { host: "127.0.0.1", port: 5173, strictPort: true },
  };
});
