import type { APIRoute } from "astro";
import { getMailStatus } from "./mail-handlers.ts";

export const GET: APIRoute = ({ request }) => getMailStatus(request);
