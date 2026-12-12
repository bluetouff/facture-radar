import { buildEnglish } from "./scripts/english-pages.mjs";
import { defineConfig } from "astro/config";

export default defineConfig({
  site: "https://pa.l0g.fr",
  output: "static",
  integrations: [{ name: "english-pages", hooks: { "astro:build:done": ({ dir }) => buildEnglish(dir) } }],
  build: { format: "directory" },
  // Keep fonts as same-origin files for the production font-src 'self' policy.
  vite: { build: { assetsInlineLimit: 0 } },
  security: { checkOrigin: true },
});
