import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";
import path from "path";

const FINOS_TARGET = process.env.VITE_FINOS_TARGET || "https://finos.chinni.uk";

export default defineConfig({
  plugins: [react()],
  resolve: {
    alias: {
      "@": path.resolve(__dirname, "./src"),
    },
  },
  build: {
    rollupOptions: {
      output: {
        // Split the heavy, rarely-changing vendors so first paint isn't gated on
        // the whole app bundle and repeat visits reuse cached chunks.
        manualChunks: {
          react: ["react", "react-dom", "react-router-dom"],
          charts: ["recharts"],
          query: ["@tanstack/react-query"],
        },
      },
    },
  },
  server: {
    port: 5173,
    proxy: {
      "/api/v1": {
        target: FINOS_TARGET,
        changeOrigin: true,
        secure: true,
        rewrite: (p) => p.replace(/^\/api\/v1/, "/v1"),
        cookieDomainRewrite: "localhost",
      },
      "/v1": {
        target: FINOS_TARGET,
        changeOrigin: true,
        secure: true,
        cookieDomainRewrite: "localhost",
      },
      "/health": {
        target: FINOS_TARGET,
        changeOrigin: true,
        secure: true,
      },
    },
  },
});
