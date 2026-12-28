import { defineMiddleware } from "astro:middleware";
import { healthResponse } from "./health.ts";

export const onRequest = defineMiddleware((context, next) => {
  if (context.url.pathname === "/_press/health" && context.request.method === "GET") {
    return healthResponse();
  }
  return next();
});
