import type { APIRoute } from "astro";
import { getMailSettings, putMailSettings } from "./mail-handlers.ts";

export const GET: APIRoute = ({ request }) => getMailSettings(request);

export const PUT: APIRoute = ({ request }) => putMailSettings(request);
