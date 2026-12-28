import type { Meta, StoryObj } from "@storybook/react-vite";
import { Menu } from "./menu.tsx";

const meta: Meta<typeof Menu> = { title: "UI/Menu", component: Menu };
export default meta;
export const Default: StoryObj<typeof Menu> = {
  args: { label: "Actions", items: [{ id: "edit", label: "Edit" }] },
};
