import tailwindcss from "@tailwindcss/vite";
import react from "@vitejs/plugin-react";
import path from "node:path";
import { defineConfig } from "vitest/config";

export default defineConfig({
  plugins: [react(), tailwindcss()],
  resolve: {
    alias: {
      "@": path.resolve(import.meta.dirname, "src"),
    },
  },
  build: {
    rolldownOptions: {
      output: {
        // Without this, code shared between pages is split into dozens of tiny files that load slower.
        codeSplitting: {
          groups: [
            {
              name: "shared",
              test: /^(?!.*(shiki|mermaid|d3|dompurify|lodash|marked|roughjs|khroma|dayjs))/,
              minShareCount: 3,
            },
          ],
        },
      },
    },
  },
  test: {
    include: ["src/**/*.test.{ts,tsx}"],
    environment: "jsdom",
    setupFiles: ["src/test-setup.ts"],
  },
  server: {
    port: 4173,
    strictPort: true,
    proxy: {
      "/api": { target: "http://127.0.0.1:4777", changeOrigin: true, ws: true },
    },
  },
});
