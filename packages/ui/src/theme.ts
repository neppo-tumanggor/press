export const THEMES = ["light", "dark", "system"] as const;
export type Theme = (typeof THEMES)[number];
export type ResolvedTheme = "light" | "dark";

export const THEME_COOKIE = "press_theme";

export function isTheme(value: string | undefined): value is Theme {
  return value === "light" || value === "dark" || value === "system";
}

/** Stored light or dark wins. Anything else, including system, follows the device. */
export function resolveTheme(input: { stored?: string; prefersDark: boolean }): ResolvedTheme {
  if (input.stored === "light" || input.stored === "dark") return input.stored;
  return input.prefersDark ? "dark" : "light";
}

export function themeCookie(theme: Theme): string {
  return `${THEME_COOKIE}=${theme}; Path=/; Max-Age=31536000; SameSite=Lax`;
}
