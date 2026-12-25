import node from "@astrojs/node";
import { defineConfig } from "astro/config";

export default defineConfig({
  output: "server",
  adapter: node({ mode: "standalone" }),
  devToolbar: { enabled: false },
  // Bundle every dependency so the built server needs no node_modules of its own.
  vite: { ssr: { noExternal: true, external: ["bun:sqlite"] } },
  integrations: [
    {
      name: "press-health",
      hooks: {
        // Astro ignores folders that start with "_" under pages, so the route is added here.
        "astro:config:setup": ({ injectRoute }) =>
          injectRoute({ pattern: "/_press/health", entrypoint: "./src/routes/health.ts" }),
      },
    },
  ],
});
