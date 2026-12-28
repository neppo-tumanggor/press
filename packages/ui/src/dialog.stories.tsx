import type { Meta, StoryObj } from "@storybook/react-vite";
import { Dialog } from "./dialog.tsx";

const meta: Meta<typeof Dialog> = { title: "UI/Dialog", component: Dialog };
export default meta;
export const Default: StoryObj<typeof Dialog> = {
  args: {
    title: "Delete page",
    trigger: "Open",
    closeLabel: "Close",
    children: "This cannot be undone.",
  },
};
