import { defineConfig } from "astro/config";
import { loadConfig } from "./src/lib/store.ts";

const url = new URL(loadConfig().site.url);

export default defineConfig({ site: url.origin, base: url.pathname });
