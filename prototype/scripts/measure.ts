// Runs TC-120.1 (empty server) and TC-120.8 (memory) in a 1 vCPU, 512 MB container with no internet.
// Needs Docker and root (memory is read from /proc). Usage:
//   bun scripts/measure.ts [--idle <minutes>] [--load <minutes>]
import { mkdirSync, readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { parseArgs } from "node:util";
import { $ } from "bun";
import sharp from "sharp";

const { values } = parseArgs({
  options: { idle: { type: "string", default: "5" }, load: { type: "string", default: "30" } },
});
const root = join(import.meta.dir, "..");
const inputs = join(root, "results", "inputs");
const NAME = "press-measure";
const NETWORK = "press-measure-net";
const MB = 1024 * 1024;
const BATCH = 20;
const RATE = 20;

/** 24 megapixel pictures, including the kinds that need the most memory to decode. */
async function makeInputs() {
  mkdirSync(inputs, { recursive: true });
  const noise = { type: "gaussian" as const, mean: 128, sigma: 40 };
  const sized = (width: number, height: number, channels: 3 | 4) =>
    sharp({ create: { width, height, channels, noise, background: "#0000" } });
  const base = (channels: 3 | 4) => sized(6000, 4000, channels);
  const kinds = {
    "baseline.jpg": () => base(3).jpeg(),
    "progressive.jpg": () => base(3).jpeg({ progressive: true }),
    "plain.png": () => base(3).png(),
    "interlaced.png": () => base(3).png({ progressive: true }),
    "photo.webp": () => base(3).webp(),
    "progressive-444.jpg": () => base(3).jpeg({ progressive: true, chromaSubsampling: "4:4:4" }),
    // Refused on purpose: it must end as "failed" without costing memory.
    "deep-interlaced.png": () => base(4).toColourspace("rgb16").png({ progressive: true }),
    // The heaviest pictures of their kind that are still accepted.
    "deep-interlaced-limit.png": () =>
      sized(4000, 3000, 4).toColourspace("rgb16").png({ progressive: true }),
    "rgba-interlaced.png": () => base(4).png({ progressive: true }),
    "deep-plain.png": () => base(4).toColourspace("rgb16").png(),
  };
  for (const [name, make] of Object.entries(kinds)) {
    const path = join(inputs, name);
    if (!(await Bun.file(path).exists())) await make().toFile(path);
  }
  return Object.keys(kinds);
}

function pss(pid: number) {
  const value = /^Pss:\s+(\d+)/m.exec(readFileSync(`/proc/${pid}/smaps_rollup`, "utf8"))?.[1];
  return Number(value ?? 0) * 1024;
}

/** Everything in the container, so that running commands such as add-image count too. */
function memoryWithCommands(cgroup: string) {
  let total = 0;
  for (const pid of readFileSync(`${cgroup}/cgroup.procs`, "utf8").split("\n")) {
    try {
      // The "-e" processes are this script reading the database, not part of Press.
      const command = readFileSync(`/proc/${pid}/cmdline`, "utf8");
      if (pid && !command.split("\0").includes("-e")) total += pss(Number(pid));
    } catch {}
  }
  return total;
}

/** Highest memory of each kind of process, in bytes. */
const peaks: Record<string, number> = {};

/** Proportional set size of the manager and every process below it, in bytes. */
function pressMemory(manager: number) {
  const parents = new Map<number, number>();
  for (const name of readdirSync("/proc")) {
    if (!/^\d+$/.test(name)) continue;
    try {
      const parent = /^PPid:\t(\d+)/m.exec(readFileSync(`/proc/${name}/status`, "utf8"))?.[1];
      parents.set(Number(name), Number(parent));
    } catch {}
  }
  const family = new Set([manager]);
  for (let size = 0; size !== family.size; ) {
    size = family.size;
    for (const [pid, parent] of parents) if (family.has(parent)) family.add(pid);
  }
  let total = 0;
  for (const pid of family) {
    try {
      const bytes = pss(pid);
      const command = readFileSync(`/proc/${pid}/cmdline`, "utf8");
      const kind = /(web|worker)\.js/.exec(command)?.[1] ?? "manager";
      peaks[kind] = Math.max(peaks[kind] ?? 0, bytes);
      total += bytes;
    } catch {}
  }
  return total;
}

async function waitForLine(text: string, started: number, times = 1) {
  while (true) {
    const logs = await $`docker logs ${NAME} 2>&1`.text();
    if (logs.split(text).length > times) return (performance.now() - started) / 1000;
    if (performance.now() - started > 90_000) throw new Error(`Timed out: ${logs}`);
    await Bun.sleep(100);
  }
}

let cgroup = "";
let commandPeak = 0;

async function sampleFor(manager: number, seconds: number) {
  let peak = 0;
  const end = Date.now() + seconds * 1000;
  while (Date.now() < end) {
    peak = Math.max(peak, pressMemory(manager));
    if (cgroup) commandPeak = Math.max(commandPeak, memoryWithCommands(cgroup));
    await Bun.sleep(200);
  }
  return peak;
}

const files = await makeInputs();
await $`docker rm -f ${NAME}`.nothrow().quiet();
await $`docker network create --internal ${NETWORK}`.nothrow().quiet();
let started = performance.now();
await $`docker run -d --name ${NAME} --network ${NETWORK} --memory 512m --memory-swap 512m --cpus 1 -v ${join(root, "dist")}:/app:ro -v ${inputs}:/in:ro debian:bookworm-slim /app/press --data /data`.quiet();
const firstStart = await waitForLine("Press is running", started);
const tools = await $`docker exec ${NAME} sh -c "command -v bun node || true"`.text();

await $`docker stop ${NAME}`.quiet();
started = performance.now();
await $`docker start ${NAME}`.quiet();
const nextStart = await waitForLine("Press is running", started, 2);

const inspect = async (format: string) =>
  (await $`docker inspect -f ${format} ${NAME}`.text()).trim();
const address = await inspect("{{range .NetworkSettings.Networks}}{{.IPAddress}}{{end}}");
const url = `http://${address}:3000/`;
const manager = Number(await inspect("{{.State.Pid}}"));
const id = await inspect("{{.Id}}");

console.log(`first start ${firstStart.toFixed(1)}s, next ${nextStart.toFixed(1)}s`);
const addImage = (file: string) =>
  $`docker exec ${NAME} /app/press add-image /in/${file} --data /data`.quiet();
await addImage(files[0] as string);
await Bun.sleep(30_000);
cgroup = `/sys/fs/cgroup/memory/docker/${id}`;
const idlePeak = await sampleFor(manager, Number(values.idle) * 60);
console.log(`idle peak ${(idlePeak / MB).toFixed(0)} MB`);

// Pages per second with 10 visitors asking as fast as they can, for information only.
let served = 0;
const stopAt = Date.now() + 10_000;
await Promise.all(
  Array.from({ length: 10 }, async () => {
    while (Date.now() < stopAt) {
      await (await fetch(url)).arrayBuffer();
      served++;
    }
  }),
);
const pagesPerSecond = served / 10;

const latencies: number[] = [];
let failures = 0;
let sent = 0;
const loadEnd = Date.now() + Number(values.load) * 60_000;
const visitor = setInterval(() => {
  sent++;
  const started = performance.now();
  fetch(url, { signal: AbortSignal.timeout(10_000) })
    .then(async (response) => {
      await response.arrayBuffer();
      if (!response.ok) failures++;
      latencies.push(performance.now() - started);
    })
    .catch(() => failures++);
}, 1000 / RATE);

const restarts = async () =>
  (await $`docker logs ${NAME} 2>&1`.text()).split("process stopped").length - 1;
let queued = 0;
const uploads = (async () => {
  while (Date.now() < loadEnd) {
    for (let i = 0; i < BATCH && Date.now() < loadEnd; i++) {
      await addImage(files[queued % files.length] as string);
      queued++;
    }
    const waiting = `const {Database}=require("bun:sqlite");console.log(new Database("/data/press.db").query("select count(*) n from job where status in ('pending','running')").get().n)`;
    while (Date.now() < loadEnd) {
      const left = await $`docker exec -e BUN_BE_BUN=1 ${NAME} /app/press -e ${waiting}`.text();
      if (Number(left) === 0) break;
      await Bun.sleep(10_000);
    }
  }
})();
const loadPeak = await sampleFor(manager, Number(values.load) * 60);
clearInterval(visitor);
await uploads;
await Bun.sleep(2000);

const summary = `const {Database}=require("bun:sqlite");console.log(JSON.stringify(new Database("/data/press.db").query("select status, count(*) n from image group by status").all()))`;
const images = JSON.parse(
  await $`docker exec -e BUN_BE_BUN=1 ${NAME} /app/press -e ${summary}`.text(),
);
const read = async (file: string) => ((await Bun.file(file).exists()) ? Bun.file(file).text() : "");
const oomKills = /oom_kill (\d+)/.exec(await read(`${cgroup}/memory.oom_control`))?.[1] ?? "?";
const containerPeak = Number(await read(`${cgroup}/memory.max_usage_in_bytes`)) / MB;
latencies.sort((a, b) => a - b);
const at = (q: number) => Math.round(latencies[Math.floor((latencies.length - 1) * q)] ?? 0);

const report = {
  binaryMB: Math.round(Bun.file(join(root, "dist", "press")).size / 1e6),
  bunOrNodeInContainer: tools.trim() || "none",
  firstStartSeconds: Number(firstStart.toFixed(1)),
  nextStartSeconds: Number(nextStart.toFixed(1)),
  idleMinutes: Number(values.idle),
  idlePeakMB: Math.round(idlePeak / MB),
  loadMinutes: Number(values.load),
  loadPeakMB: Math.round(loadPeak / MB),
  peakPerProcessMB: Object.fromEntries(
    Object.entries(peaks).map(([kind, bytes]) => [kind, Math.round(bytes / MB)]),
  ),
  peakWithCommandsMB: Math.round(commandPeak / MB),
  containerPeakWithFileCacheMB: Math.round(containerPeak),
  imagesQueued: queued + 1,
  imageStatus: images,
  requestsSent: sent,
  requestsFailed: failures,
  latencyMs: { median: at(0.5), p95: at(0.95), max: at(1) },
  maxPagesPerSecond: pagesPerSecond,
  oomKills,
  oomKilled: await inspect("{{.State.OOMKilled}}"),
  processRestarts: await restarts(),
};
console.log(JSON.stringify(report, null, 2));
await Bun.write(join(root, "results", "measure.json"), `${JSON.stringify(report, null, 2)}\n`);
await $`docker rm -f ${NAME}`.quiet();
await $`docker network rm ${NETWORK}`.nothrow().quiet();
process.exit(0);
