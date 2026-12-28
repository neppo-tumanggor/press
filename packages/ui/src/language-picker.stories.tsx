import type { Meta, StoryObj } from "@storybook/react-vite";
import { LanguagePicker } from "./language-picker.tsx";

const meta: Meta<typeof LanguagePicker> = { title: "UI/LanguagePicker", component: LanguagePicker };
export default meta;
export const Default: StoryObj<typeof LanguagePicker> = {
  args: { label: "Language", value: "en" },
};
