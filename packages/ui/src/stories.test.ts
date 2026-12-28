import { expect, test } from "vitest";

const exported = [
  "button",
  "text-field",
  "menu",
  "dialog",
  "tabs",
  "loading-state",
  "empty-state",
  "error-state",
  "language-picker",
  "theme-switch",
  "panel",
];

test("every exported component has a Storybook story", async () => {
  for (const name of exported) {
    expect(await Bun.file(`packages/ui/src/${name}.stories.tsx`).exists()).toBe(true);
  }
});

test("interactive controls keep the minimum touch size", async () => {
  const files = [
    "button.module.css",
    "text-field.module.css",
    "menu.module.css",
    "tabs.module.css",
    "language-picker.module.css",
    "theme-switch.module.css",
  ];
  for (const file of files) {
    const css = await Bun.file(`packages/ui/src/${file}`).text();
    expect(css).toContain("min-height: var(--touch-min)");
  }
});
