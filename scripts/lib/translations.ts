import { readdir } from "node:fs/promises";
import { join } from "node:path";

export const LOCALES = ["en", "id", "zh-CN"] as const;

export type Catalog = Record<string, string>;

export function catalogProblems(catalogs: Record<string, Catalog>): string[] {
  const problems: string[] = [];
  const keys = new Set<string>();
  for (const locale of LOCALES) {
    const catalog = catalogs[locale];
    if (!catalog) {
      problems.push(`missing catalog for ${locale}`);
      continue;
    }
    for (const [key, value] of Object.entries(catalog)) {
      if (key.startsWith("$")) continue;
      keys.add(key);
      if (typeof value !== "string" || value.trim() === "") {
        problems.push(`${locale}:${key} is empty`);
      }
    }
  }
  for (const key of [...keys].sort()) {
    for (const locale of LOCALES) {
      const value = catalogs[locale]?.[key];
      if (typeof value !== "string" || value.trim() === "") {
        problems.push(`${locale} is missing ${key}`);
      }
    }
  }
  return [...new Set(problems)].sort();
}

export async function readCatalogs(dir: string): Promise<Record<string, Catalog>> {
  const catalogs: Record<string, Catalog> = {};
  const files = await readdir(dir);
  for (const locale of LOCALES) {
    const name = `${locale}.json`;
    if (!files.includes(name)) continue;
    catalogs[locale] = (await Bun.file(join(dir, name)).json()) as Catalog;
  }
  return catalogs;
}
