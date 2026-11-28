import react from "@vitejs/plugin-react";
import { defineConfig } from "vite";

// The evaluator supplies API_BASE_URL / VITE_API_BASE_URL / REACT_APP_API_BASE_URL;
// whichever is set is baked into the bundle as __API_BASE_URL__.
const apiBase =
  process.env.API_BASE_URL ||
  process.env.VITE_API_BASE_URL ||
  process.env.REACT_APP_API_BASE_URL ||
  "http://127.0.0.1:8000";

export default defineConfig({
  plugins: [react()],
  define: { __API_BASE_URL__: JSON.stringify(apiBase.replace(/\/+$/, "")) },
  server: {
    host: process.env.HOST || "127.0.0.1",
    port: Number(process.env.PORT) || 5173,
    strictPort: true,
  },
  preview: {
    host: process.env.HOST || "127.0.0.1",
    port: Number(process.env.PORT) || 4173,
  },
});
