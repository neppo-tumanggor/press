import { afterAll, beforeAll, describe, expect, test } from "bun:test";
import { existsSync, readdirSync, rmSync } from "node:fs";
import { join } from "node:path";
import * as fc from "fast-check";
import sharp from "sharp";
import { openDatabase } from "../../db/client.ts";
import { image, job } from "../../db/schema.ts";
import { tempDir } from "../unit/helpers.ts";
import { BINARY, childPid, freePort, press, startPress, until } from "./press.ts";

let site: Awaited<ReturnType<typeof startPress>>;
beforeAll(async () => {
  site = await startPress();
});
afterAll(async () => {
  await site.stop();
});

const html = () => fetch(site.url).then((response) => response.text());
const unescapeHtml = (text: string) =>
  text
    .replaceAll("&lt;", "<")
    .replaceAll("&gt;", ">")
    .replaceAll("&quot;", '"')
    .replaceAll("&#39;", "'")
    .replaceAll("&amp;", "&");

async function setContent(title: string, body: string) {
  const result = await press("set-content", "--data", site.data, "--", title, body);
  expect(result.code).toBe(0);
}

describe("page", () => {
  // P3: any text is shown as the same text, and none of it runs.
  test("P3: shows any text as plain text", async () => {
    const piece = fc.constantFrom(
      "<script>alert(1)</script>",
      "</p>",
      "&amp;",
      '"',
      "'",
      "<",
      "é中 ",
    );
    const text = fc
      .array(fc.oneof(piece, fc.string({ unit: "grapheme", maxLength: 8 })), { maxLength: 6 })
      // HTML itself rewrites carriage returns and NUL, and a command argument cannot hold NUL.
      .map((parts) => parts.join("").replace(/[\0\r]/g, ""));
    await fc.assert(
      fc.asyncProperty(text, async (body) => {
        await setContent("Title <b>", body);
        const page = await html();
        expect(page).not.toContain("<script>");
        expect(unescapeHtml(page.match(/<h1[^>]*>(.*?)<\/h1>/s)?.[1] ?? "")).toBe("Title <b>");
        expect(unescapeHtml(page.match(/<p[^>]*>(.*?)<\/p>/s)?.[1] ?? "")).toBe(body);
      }),
      { numRuns: 30 },
    );
  });

  test("keeps the last content after a restart and starts again within 10 seconds", async () => {
    await setContent("Saved", "Still here after a restart.");
    await site.stop();
    site = await startPress(site.data, site.port);
    expect(site.startupMs).toBeLessThan(10_000);
    expect(await html()).toContain("Still here after a restart.");
  });

  test("answers health and refuses unknown media", async () => {
    expect((await fetch(`${site.url}/_press/health`)).status).toBe(200);
    const missing = `/media/${Bun.randomUUIDv7()}/480.webp`;
    for (const path of [missing, "/media/..%2F..%2Fpress.db/480.webp", "/media/x/999.webp"]) {
      expect((await fetch(site.url + path)).status).toBe(404);
    }
  });
});

describe("images", () => {
  test("serves pages while working, skips a bad file, and shows the result", async () => {
    const dir = tempDir();
    const bad = join(dir, "bad.jpg");
    await Bun.write(bad, "not an image");
    const good = join(dir, "good.jpg");
    const create = { width: 6000, height: 4000, channels: 3 as const, background: "#888" };
    await sharp({ create }).jpeg().toFile(good);
    await press("add-image", bad, "--data", site.data);
    await press("add-image", good, "--data", site.data);

    let answered = 0;
    const src = await until(async () => {
      const page = await html();
      answered++;
      return page.match(/<img src="([^"]+)"/)?.[1];
    });
    expect(answered).toBeGreaterThan(1);
    const picture = await fetch(site.url + src);
    expect(picture.headers.get("content-type")).toBe("image/webp");

    const db = openDatabase(site.data);
    const statuses = db
      .select()
      .from(image)
      .all()
      .map((row) => row.status);
    expect(statuses.sort()).toEqual(["failed", "ready"]);
    expect(
      db
        .select()
        .from(job)
        .all()
        .every((row) => row.attempts === 1),
    ).toBe(true);
    db.$client.close();
  }, 60_000);
});

describe("resilience", () => {
  test("restarts a killed web or worker process within 5 seconds", async () => {
    for (const script of ["worker", "web"] as const) {
      const before = childPid(site.child.pid, script);
      if (!before) throw new Error(`no ${script} process`);
      process.kill(before, "SIGKILL");
      if (script === "worker") expect((await fetch(site.url)).status).toBe(200);
      await until(() => {
        const after = childPid(site.child.pid, script);
        return after !== undefined && after !== before;
      }, 5000);
      await until(async () => (await fetch(site.url)).ok, 5000);
    }
  });

  test("finishes an image whose processing was cut off", async () => {
    const big = join(tempDir(), "big.png");
    const create = { width: 6000, height: 4000, channels: 3 as const, background: "#246" };
    await sharp({ create }).png().toFile(big);
    const { out } = await press("add-image", big, "--data", site.data);
    const id = out.match(/Queued image (\S+)/)?.[1] ?? "";
    const db = openDatabase(site.data);
    const queued = () =>
      db
        .select()
        .from(job)
        .all()
        .find((row) => row.payload === id);
    await until(() => queued()?.status === "running");
    const worker = await until(() => childPid(site.child.pid, "worker"));
    process.kill(worker, "SIGKILL");
    await until(() => queued()?.status === "done", 30_000);
    expect(queued()?.attempts).toBe(2);
    db.$client.close();
  }, 60_000);

  test("waits longer each time a process keeps dying", async () => {
    const own = await startPress();
    const restarts: number[] = [];
    for (let i = 0; i < 3; i++) {
      const pid = await until(() => childPid(own.child.pid, "worker"), 40_000);
      const killedAt = Date.now();
      process.kill(pid, "SIGKILL");
      await until(() => {
        const next = childPid(own.child.pid, "worker");
        return next !== undefined && next !== pid;
      }, 40_000);
      restarts.push(Date.now() - killedAt);
    }
    await own.stop();
    expect(restarts[1]).toBeGreaterThan(1500);
    expect(restarts[2]).toBeGreaterThan(3500);
  }, 60_000);

  test("stops every process within 10 seconds", async () => {
    const own = await startPress();
    const children = [childPid(own.child.pid, "web"), childPid(own.child.pid, "worker")];
    const startedAt = Date.now();
    await own.stop();
    expect(Date.now() - startedAt).toBeLessThan(10_000);
    expect(own.child.exitCode).toBe(0);
    for (const pid of children) expect(existsSync(`/proc/${pid}`)).toBe(false);
  });

  test("children exit and the folder unlocks when the manager is killed", async () => {
    const own = await startPress();
    const children = [childPid(own.child.pid, "web"), childPid(own.child.pid, "worker")];
    own.child.kill("SIGKILL");
    await until(() => children.every((pid) => !existsSync(`/proc/${pid}`)), 5000);
    await (await startPress(own.data, own.port)).stop();
  });
});

describe("startup", () => {
  test("refuses a folder in use, a busy port and a bad folder with a clear message", async () => {
    const same = await press("--data", site.data, "--port", String(freePort()));
    expect(same.code).not.toBe(0);
    expect(same.error).toContain("in use by another Press");
    const port = await press("--data", tempDir(), "--port", String(site.port));
    expect(port.error).toContain(`Port ${site.port} cannot be used`);
    const folder = await press("--data", "/proc/press-cannot-write");
    expect(folder.error).toContain("Cannot write to the data folder");
  });

  test("ignores settings files in the folder it is started from", async () => {
    const cwd = tempDir();
    await Bun.write(join(cwd, "bunfig.toml"), 'preload = ["./extra.js"]\n');
    await Bun.write(join(cwd, "extra.js"), 'console.log("extra file ran");\n');
    await Bun.write(join(cwd, ".env"), `PRESS_EXTRACT_TO=${join(cwd, "elsewhere")}\n`);
    const child = Bun.spawn([BINARY, "--help"], { cwd, stdout: "pipe" });
    const output = await new Response(child.stdout).text();
    expect(output).toContain("Usage:");
    expect(output).not.toContain("extra file ran");
  });

  // P1 against the real program: kill it once a given number of files are on disk.
  test("P1: recovers when killed while unpacking", async () => {
    for (const enough of [1, 10, 40]) {
      const data = tempDir();
      const child = Bun.spawn([BINARY], {
        env: { ...process.env, PRESS_EXTRACT_TO: data },
        stdout: "ignore",
      });
      const root = join(data, "runtime");
      const written = () => {
        try {
          return readdirSync(root, { recursive: true }).length;
        } catch {
          return 0;
        }
      };
      while (written() <= enough && child.exitCode === null) await Bun.sleep(1);
      child.kill("SIGKILL");
      await child.exited;
      expect(readdirSync(root).every((name) => name.startsWith(".tmp-"))).toBe(true);
      const next = await startPress(data);
      expect(readdirSync(root)).toHaveLength(1);
      expect((await fetch(next.url)).status).toBe(200);
      await next.stop();
      rmSync(data, { recursive: true, force: true });
    }
  }, 60_000);
});
