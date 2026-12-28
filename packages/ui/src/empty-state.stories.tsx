import type { Meta, StoryObj } from "@storybook/react-vite";
import { Button } from "./button.tsx";
import { EmptyState } from "./empty-state.tsx";

const meta: Meta<typeof EmptyState> = { title: "UI/EmptyState", component: EmptyState };
export default meta;
export const Default: StoryObj<typeof EmptyState> = {
  args: { locale: "en", action: <Button>Create a page</Button> },
};
