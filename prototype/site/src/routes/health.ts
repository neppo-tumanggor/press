import type { APIRoute } from "astro";
import { page } from "../../../db/schema.ts";
import { database } from "../db.ts";

export const GET: APIRoute = () => {
  try {
    database().select().from(page).limit(1).all();
    return new Response("ok");
  } catch {
    return new Response("not ready", { status: 503 });
  }
};
