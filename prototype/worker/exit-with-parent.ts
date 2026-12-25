/** Stops this process if the process manager dies without stopping it first. */
export function exitWithParent() {
  const parent = Number(process.env.PRESS_PARENT ?? process.ppid);
  setInterval(() => {
    if (process.ppid !== parent) process.exit(0);
  }, 1000).unref();
}
