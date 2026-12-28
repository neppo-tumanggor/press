const POSTGRES = process.env.PRESS_TEST_POSTGRES_URL;

if (!POSTGRES && process.env.CI) throw new Error("PRESS_TEST_POSTGRES_URL is required in CI");

export const postgresUrl = POSTGRES;

export async function createPostgres(): Promise<{ url: string; name: string } | undefined> {
  if (!POSTGRES) return undefined;
  const name = `press_cli_${crypto.randomUUID().replaceAll("-", "")}`;
  const admin = new Bun.SQL(POSTGRES);
  await admin.unsafe(`CREATE DATABASE ${name}`);
  await admin.close();
  const url = new URL(POSTGRES);
  url.pathname = `/${name}`;
  return { url: url.href, name };
}

export async function dropPostgres(name: string): Promise<void> {
  if (!POSTGRES) return;
  const admin = new Bun.SQL(POSTGRES);
  await admin.unsafe(`DROP DATABASE IF EXISTS ${name} WITH (FORCE)`);
  await admin.close();
}
