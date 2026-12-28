/** Relative luminance and contrast, used to prove the token pairs. */

function channel(value: number): number {
  const scaled = value / 255;
  return scaled <= 0.03928 ? scaled / 12.92 : ((scaled + 0.055) / 1.055) ** 2.4;
}

export function luminance(hex: string): number {
  const raw = hex.replace("#", "");
  const r = Number.parseInt(raw.slice(0, 2), 16);
  const g = Number.parseInt(raw.slice(2, 4), 16);
  const b = Number.parseInt(raw.slice(4, 6), 16);
  return 0.2126 * channel(r) + 0.7152 * channel(g) + 0.0722 * channel(b);
}

export function contrastRatio(a: string, b: string): number {
  const lighter = Math.max(luminance(a), luminance(b));
  const darker = Math.min(luminance(a), luminance(b));
  return (lighter + 0.05) / (darker + 0.05);
}

export const LIGHT = {
  bg: "#ffffff",
  surface: "#f7f8fa",
  canvas: "#eceef2",
  text: "#1b1f27",
  textMuted: "#5b6472",
  borderStrong: "#7d8694",
  accent: "#2459d6",
  onAccent: "#ffffff",
  accentSoft: "#e6edfc",
  accentText: "#1c49b3",
  success: "#1a7440",
  warning: "#8a5a00",
  danger: "#b3261e",
} as const;

export const DARK = {
  bg: "#15181e",
  surface: "#1c2028",
  canvas: "#0e1014",
  text: "#eceef3",
  textMuted: "#a3acba",
  borderStrong: "#747e8d",
  accent: "#82a8ff",
  onAccent: "#10182b",
  accentSoft: "#22304f",
  accentText: "#b3caff",
  success: "#63cf8f",
  warning: "#e6b450",
  danger: "#ff8f87",
} as const;
