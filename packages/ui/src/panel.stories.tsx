import type { Meta, StoryObj } from "@storybook/react-vite";
import { Panel } from "./panel.tsx";

const meta: Meta<typeof Panel> = { title: "UI/Panel", component: Panel };
export default meta;
export const Default: StoryObj<typeof Panel> = {
  args: { title: "Overview", children: "This panel is ready." },
};
