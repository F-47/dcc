import react from "@astrojs/react";
import tailwindcss from "@tailwindcss/vite";
import { defineConfig } from "astro/config";

export default defineConfig({
  integrations: [react()],
  vite: { plugins: [tailwindcss()] },
  server: { host: "127.0.0.1", port: 4900 },
  devToolbar: { enabled: false },
});
