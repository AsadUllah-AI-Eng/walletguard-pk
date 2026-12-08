/// <reference types="vitest/config" />
import path from "node:path";

import tailwindcss from "@tailwindcss/vite";
import react from "@vitejs/plugin-react";
import { defineConfig } from "vite";

// The backend picks a free port unless WALLETGUARD_PORT is set, so development pins it to 8000
// (see README "Run the frontend"). WALLETGUARD_API overrides the target if 8000 is taken.
const apiTarget = process.env.WALLETGUARD_API ?? "http://127.0.0.1:8000";

export default defineConfig({
  plugins: [react(), tailwindcss()],
  resolve: {
    alias: { "@": path.resolve(import.meta.dirname, "src") },
  },
  server: {
    port: 5173,
    strictPort: true,
    proxy: {
      "/api": { target: apiTarget, changeOrigin: true },
    },
  },
  build: {
    // The backend and the desktop shell serve dist/ straight from disk.
    outDir: "dist",
    emptyOutDir: true,
    rolldownOptions: {
      output: {
        // Vendor code changes far less often than app code; separate chunks keep each under the
        // size warning and let the browser cache them across app rebuilds.
        codeSplitting: {
          groups: [
            { name: "react", test: /node_modules[\\/](react|react-dom|scheduler|react-router)[\\/]/, priority: 30 },
            // Recharts and its d3 / redux helpers are only needed by chart pages.
            {
              name: "charts",
              test: /node_modules[\\/](recharts|d3-[^\\/]+|victory-vendor|@reduxjs|redux|immer|reselect|decimal\.js-light|es-toolkit)[\\/]/,
              priority: 25,
            },
            { name: "motion", test: /node_modules[\\/](framer-motion|motion-dom|motion-utils)[\\/]/, priority: 20 },
            { name: "vendor", test: /node_modules[\\/]/, priority: 10 },
          ],
        },
      },
    },
  },
  test: {
    environment: "jsdom",
    setupFiles: ["./src/test/setup.ts"],
    css: false,
    restoreMocks: true,
  },
});
