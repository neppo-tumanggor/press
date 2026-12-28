import { runManager } from "./manager.ts";

const code = await runManager(process.env);
process.exit(code);
