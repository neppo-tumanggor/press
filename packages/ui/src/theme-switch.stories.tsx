import type { Meta, StoryObj } from "@storybook/react-vite";
import { ThemeSwitch } from "./theme-switch.tsx";

const meta: Meta<typeof ThemeSwitch> = { title: "UI/ThemeSwitch", component: ThemeSwitch };
export default meta;
export const Default: StoryObj<typeof ThemeSwitch> = {
  args: { label: "Theme", value: "system", locale: "en" },
};
