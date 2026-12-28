import type { Meta, StoryObj } from "@storybook/react-vite";
import { Tabs } from "./tabs.tsx";

const meta: Meta<typeof Tabs> = { title: "UI/Tabs", component: Tabs };
export default meta;
export const Default: StoryObj<typeof Tabs> = {
  args: {
    label: "Sections",
    items: [
      { id: "one", label: "One", content: "First" },
      { id: "two", label: "Two", content: "Second" },
    ],
  },
};
