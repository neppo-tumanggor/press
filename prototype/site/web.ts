import { pathToFileURL } from "node:url";
import { exitWithParent } from "../worker/exit-with-parent.ts";

exitWithParent();
const entry = process.env.PRESS_SERVER_ENTRY;
if (!entry) throw new Error("PRESS_SERVER_ENTRY is not set.");
await import(pathToFileURL(entry).href);
