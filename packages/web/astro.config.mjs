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
        // Astro ignores folders that start with "_" under pages, so the routes are added here.
        "astro:config:setup": ({ injectRoute }) => {
          injectRoute({ pattern: "/_press", entrypoint: "./src/dashboard/index.astro" });
          injectRoute({
            pattern: "/_press/settings/email",
            entrypoint: "./src/dashboard/settings-email.astro",
          });
          injectRoute({
            pattern: "/_press/api/settings/email",
            entrypoint: "./src/api/settings-email.ts",
          });
          injectRoute({
            pattern: "/_press/api/settings/email/test",
            entrypoint: "./src/api/settings-email-test.ts",
          });
          injectRoute({
            pattern: "/_press/api/settings/email/status",
            entrypoint: "./src/api/settings-email-status.ts",
          });
        },
      },
    },
  ],
});
