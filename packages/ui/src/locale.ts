export const LOCALES = ["en", "id", "zh-CN"] as const;
export type Locale = (typeof LOCALES)[number];

export const LOCALE_COOKIE = "press_locale";
export const SITE_LOCALE: Locale = "en";

export function isLocale(value: string | undefined): value is Locale {
  return value === "en" || value === "id" || value === "zh-CN";
}

/** User choice, then site language, then English. Invalid values are skipped. */
export function resolveLocale(input: { user?: string; site?: string }): Locale {
  if (isLocale(input.user)) return input.user;
  if (isLocale(input.site)) return input.site;
  return "en";
}

export function readCookie(header: string | undefined, name: string): string | undefined {
  if (!header) return undefined;
  for (const part of header.split(";")) {
    const [rawKey, ...rest] = part.trim().split("=");
    if (rawKey === name) {
      try {
        return decodeURIComponent(rest.join("="));
      } catch {
        return undefined;
      }
    }
  }
  return undefined;
}

export function localeCookie(locale: Locale): string {
  return `${LOCALE_COOKIE}=${locale}; Path=/; Max-Age=31536000; SameSite=Lax`;
}

/** Writes a `name=value; Path=/; Max-Age=...; SameSite=Lax` cookie in the browser. */
export function writeBrowserCookie(header: string): void {
  const [pair] = header.split(";");
  const separator = pair?.indexOf("=") ?? -1;
  if (!pair || separator < 1) return;
  const name = pair.slice(0, separator);
  const value = pair.slice(separator + 1);
  const store = globalThis.cookieStore;
  if (store) {
    void store.set({
      name,
      value,
      path: "/",
      expires: Date.now() + 31_536_000_000,
      sameSite: "lax",
    });
    return;
  }
  if (typeof document !== "undefined") {
    // Cookie Store is missing in some browsers; the spec still requires the choice to persist.
    Reflect.set(document, "cookie", header);
  }
}
