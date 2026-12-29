import type { APIRoute } from "astro";
import { postTestEmail } from "./mail-handlers.ts";

export const POST: APIRoute = ({ request }) => postTestEmail(request);
