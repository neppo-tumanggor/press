import { defineMiddleware } from "astro:middleware";
import { healthResponse } from "./health.ts";

export const onRequest = defineMiddleware((context, next) => {
  if (context.url.pathname === "/_press/health") return healthResponse();
  return next();
});
