import mdx from "@astrojs/mdx";
import sitemap from "@astrojs/sitemap";
import { defineConfig } from "astro/config";

export default defineConfig({
  site: "https://danielminton.com",
  output: "static",
  trailingSlash: "never",
  integrations: [mdx(), sitemap()],
});
