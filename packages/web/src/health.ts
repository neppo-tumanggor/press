import { databaseReady } from "@press/core";

/** 200 when the web process can read the database, otherwise 503. The body names no secret. */
export async function healthResponse(): Promise<Response> {
  const ready = await databaseReady(process.env);
  return new Response(ready ? "ready" : "unavailable", {
    status: ready ? 200 : 503,
    headers: { "content-type": "text/plain; charset=utf-8", "cache-control": "no-store" },
  });
}
