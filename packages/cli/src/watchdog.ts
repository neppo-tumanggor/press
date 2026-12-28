// If the manager dies, kill leftover child process groups so the port is free.
export {};

const manager = Number(process.argv[2]);
const file = process.argv[3] ?? "";

while (true) {
  try {
    process.kill(manager, 0);
  } catch (cause) {
    void cause;
    const text = await Bun.file(file)
      .text()
      .catch((error: unknown) => {
        void error;
        return "";
      });
    for (const pid of text.trim().split(/\s+/).map(Number).filter(Boolean)) {
      try {
        process.kill(-pid, "SIGKILL");
      } catch (error) {
        void error;
      }
      try {
        process.kill(pid, "SIGKILL");
      } catch (error) {
        void error;
      }
    }
    process.exit(0);
  }
  await Bun.sleep(200);
}
