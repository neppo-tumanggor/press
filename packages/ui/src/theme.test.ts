import { expect, test } from "vitest";
import { isTheme, resolveTheme, themeCookie } from "./theme.ts";

test("stored light or dark is kept", () => {
  expect(resolveTheme({ stored: "light", prefersDark: true })).toBe("light");
  expect(resolveTheme({ stored: "dark", prefersDark: false })).toBe("dark");
});

test("system and invalid values follow the device", () => {
  expect(resolveTheme({ stored: "system", prefersDark: true })).toBe("dark");
  expect(resolveTheme({ stored: "system", prefersDark: false })).toBe("light");
  expect(resolveTheme({ stored: "nope", prefersDark: true })).toBe("dark");
  expect(resolveTheme({ prefersDark: false })).toBe("light");
});

test("every stored value and device preference resolves to light or dark", () => {
  const storedValues = [undefined, "", "light", "dark", "system", "auto"];
  for (const stored of storedValues) {
    for (const prefersDark of [true, false]) {
      const resolved = resolveTheme({ stored, prefersDark });
      if (stored === "light" || stored === "dark") expect(resolved).toBe(stored);
      else expect(resolved).toBe(prefersDark ? "dark" : "light");
      if (stored === "light" || stored === "dark" || stored === "system") {
        expect(isTheme(stored)).toBe(true);
      }
    }
  }
});

test("the theme cookie stores the chosen mode", () => {
  expect(themeCookie("dark")).toContain("press_theme=dark");
});
