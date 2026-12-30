import react from "@astrojs/react";
import tailwindcss from "@tailwindcss/vite";
import { defineConfig } from "astro/config";

export default defineConfig({
  site: "https://deveye.vercel.app",
  build: { inlineStylesheets: "always" },
  integrations: [react()],
  vite: { plugins: [tailwindcss()] },
  server: { host: "127.0.0.1", port: 4900 },
  devToolbar: { enabled: false },
});
