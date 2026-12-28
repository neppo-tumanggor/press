import node from "@astrojs/node";
import react from "@astrojs/react";
import { defineConfig } from "astro/config";

export default defineConfig({
  output: "server",
  adapter: node({ mode: "standalone" }),
  integrations: [
    react(),
    {
      name: "press-dashboard",
      hooks: {
        // Astro ignores folders that start with "_" under pages, so the route is added here.
        "astro:config:setup": ({ injectRoute }) =>
          injectRoute({ pattern: "/_press", entrypoint: "./src/dashboard/index.astro" }),
      },
    },
  ],
});
