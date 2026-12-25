import { join } from "node:path";
import type { APIRoute } from "astro";
import { dataDir } from "../../../db.ts";

// Only these exact names are ever turned into a path.
const ID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/;
const FILE = /^(480|960|1600)\.webp$/;

export const GET: APIRoute = async ({ params }) => {
  const { id = "", file = "" } = params;
  if (!ID.test(id) || !FILE.test(file)) return new Response("Not found", { status: 404 });
  const image = Bun.file(join(dataDir(), "media-cache", id, file));
  if (!(await image.exists())) return new Response("Not found", { status: 404 });
  return new Response(await image.arrayBuffer(), {
    headers: {
      "content-type": "image/webp",
      "cache-control": "public, max-age=31536000, immutable",
    },
  });
};
