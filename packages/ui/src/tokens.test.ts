import { expect, test } from "vitest";
import { contrastRatio } from "./contrast.ts";

const root = "packages/ui/src";

function palette(css: string, dark: boolean): Record<string, string> {
  const block = dark
    ? ((css.split(':root[data-theme="dark"]')[1] ?? "").split("}")[0] ?? "")
    : ((css.split(":root {")[1] ?? "").split("}")[0] ?? "");
  const values: Record<string, string> = {};
  for (const match of block.matchAll(/--color-([a-z-]+):\s*(#[0-9a-fA-F]{6})/g)) {
    values[match[1] ?? ""] = match[2] ?? "";
  }
  return values;
}

test("light and dark text pairs from tokens.css meet 4.5:1 and control borders meet 3:1", async () => {
  const css = await Bun.file(`${root}/tokens.css`).text();
  for (const dark of [false, true]) {
    const colors = palette(css, dark);
    for (const background of [colors.bg, colors.surface, colors.canvas]) {
      expect(contrastRatio(colors.text ?? "", background ?? "")).toBeGreaterThanOrEqual(4.5);
      expect(contrastRatio(colors["text-muted"] ?? "", background ?? "")).toBeGreaterThanOrEqual(
        4.5,
      );
    }
    expect(contrastRatio(colors["on-accent"] ?? "", colors.accent ?? "")).toBeGreaterThanOrEqual(
      4.5,
    );
    expect(
      contrastRatio(colors["accent-text"] ?? "", colors["accent-soft"] ?? ""),
    ).toBeGreaterThanOrEqual(4.5);
    expect(contrastRatio(colors.success ?? "", colors.bg ?? "")).toBeGreaterThanOrEqual(4.5);
    expect(contrastRatio(colors.warning ?? "", colors.bg ?? "")).toBeGreaterThanOrEqual(4.5);
    expect(contrastRatio(colors.danger ?? "", colors.bg ?? "")).toBeGreaterThanOrEqual(4.5);
    expect(contrastRatio(colors.accent ?? "", colors.bg ?? "")).toBeGreaterThanOrEqual(3);
    expect(contrastRatio(colors["border-strong"] ?? "", colors.bg ?? "")).toBeGreaterThanOrEqual(3);
  }
});

test("tokens, Inter, reduced motion, and Chinese fallbacks are declared", async () => {
  const tokens = await Bun.file(`${root}/tokens.css`).text();
  const fonts = await Bun.file(`${root}/fonts.css`).text();
  expect(tokens).toContain("--color-bg: #ffffff");
  expect(tokens).toContain('[data-theme="dark"]');
  expect(tokens).toContain("--color-bg: #15181e");
  expect(tokens).toContain("prefers-reduced-motion");
  expect(tokens).toContain("animation-duration: 0.01ms");
  expect(tokens).toContain("--font-zh");
  expect(tokens).toContain("--space-7: 48px");
  expect(fonts).toContain("InterVariable.woff2");
  expect(
    (await Bun.file(`${root}/fonts/InterVariable.woff2`).arrayBuffer()).byteLength,
  ).toBeGreaterThan(1000);
});
