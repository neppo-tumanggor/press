import type { APIRoute } from "astro";
import { getMailSettings, putMailSettings } from "./mail-handlers.ts";

export const GET: APIRoute = () => getMailSettings();

export const PUT: APIRoute = ({ request }) => putMailSettings(request);
