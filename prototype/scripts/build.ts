import { cp, mkdir, rm } from "node:fs/promises";
import { join } from "node:path";
import { $, Glob } from "bun";

const root = join(import.meta.dir, "..");
const staging = join(root, "build", "runtime");
await rm(join(root, "build"), { recursive: true, force: true });
await mkdir(staging, { recursive: true });
$.cwd(root);
$.env({ ...process.env, ASTRO_TELEMETRY_DISABLED: "1" });

await $`bun --bun x astro build --root site`;
await cp(join(root, "site", "dist"), join(staging, "site"), { recursive: true });
await cp(join(root, "db", "migrations"), join(staging, "migrations"), { recursive: true });
await Bun.write(join(staging, "package.json"), '{ "type": "module" }\n');
await $`bun build worker/main.ts --target=bun --external sharp --outfile ${join(staging, "worker.js")}`;
await $`bun build site/web.ts --target=bun --outfile ${join(staging, "web.js")}`;

// sharp cannot be bundled: copy it and the packages it needs, as installed.
const pending = ["sharp"];
const copied = new Set<string>();
for (let name = pending.pop(); name; name = pending.pop()) {
  const from = join(root, "node_modules", name);
  const manifest = Bun.file(join(from, "package.json"));
  if (copied.has(name) || !(await manifest.exists())) continue;
  copied.add(name);
  await cp(from, join(staging, "node_modules", name), { recursive: true });
  const { dependencies, optionalDependencies } = await manifest.json();
  pending.push(...Object.keys({ ...dependencies, ...optionalDependencies }));
}

const files: Record<string, Blob> = {};
const names = await Array.fromAsync(new Glob("**/*").scan({ cwd: staging, dot: true }));
for (const name of names.sort()) files[name] = Bun.file(join(staging, name));
const archive = join(root, "build", "runtime.tar.gz");
await Bun.Archive.write(archive, files, { compress: "gzip" });
const hash = new Bun.CryptoHasher("sha256")
  .update(await Bun.file(archive).arrayBuffer())
  .digest("hex")
  .slice(0, 16);

await $`bun build --compile --no-compile-autoload-dotenv --no-compile-autoload-bunfig --minify --target=bun-linux-x64-baseline launcher/main.ts --define PRESS_RUNTIME_HASH=${JSON.stringify(hash)} --outfile dist/press`;
const size = Bun.file(join(root, "dist", "press")).size;
console.log(`dist/press: ${(size / 1e6).toFixed(0)} MB, runtime ${hash}, packages ${[...copied]}`);
