import type { Meta, StoryObj } from "@storybook/react-vite";
import { TextField } from "./text-field.tsx";

const meta: Meta<typeof TextField> = { title: "UI/TextField", component: TextField };
export default meta;
export const Default: StoryObj<typeof TextField> = { args: { label: "Title" } };
export const Invalid: StoryObj<typeof TextField> = {
  args: { label: "Title", error: "Fill in this field." },
};
