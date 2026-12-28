import { expect, test } from "vitest";
import { isLocale, localeCookie, readCookie, resolveLocale } from "./locale.ts";

test("a valid user locale wins over the site locale", () => {
  expect(resolveLocale({ user: "id", site: "zh-CN" })).toBe("id");
  expect(resolveLocale({ user: "zh-CN", site: "en" })).toBe("zh-CN");
});

test("an invalid user locale falls through to the site, then English", () => {
  expect(resolveLocale({ user: "fr", site: "id" })).toBe("id");
  expect(resolveLocale({ user: "", site: "nope" })).toBe("en");
  expect(resolveLocale({})).toBe("en");
});

test("every pair of user and site values follows the same order", () => {
  const values = [undefined, "", "en", "id", "zh-CN", "fr", "EN", "zh"];
  for (const user of values) {
    for (const site of values) {
      const resolved = resolveLocale({ user, site });
      if (isLocale(user)) expect(resolved).toBe(user);
      else if (isLocale(site)) expect(resolved).toBe(site);
      else expect(resolved).toBe("en");
    }
  }
});

test("cookie helpers read and write the locale cookie", () => {
  expect(readCookie("a=1; press_locale=id; b=2", "press_locale")).toBe("id");
  expect(readCookie(undefined, "press_locale")).toBeUndefined();
  expect(readCookie("press_locale=%", "press_locale")).toBeUndefined();
  expect(localeCookie("zh-CN")).toContain("press_locale=zh-CN");
  expect(localeCookie("zh-CN")).toContain("SameSite=Lax");
});
