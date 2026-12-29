import { defineConfig } from "astro/config";
import { loadConfig } from "./src/lib/store.ts";

import react from "@astrojs/react";
import tailwindcss from "@tailwindcss/vite";

const url = new URL(loadConfig().site.url);

export default defineConfig({
  site: url.origin,
  base: url.pathname,
  integrations: [react()],

  vite: {
    plugins: [tailwindcss()],
  },
});
