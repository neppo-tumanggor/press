import type { Meta, StoryObj } from "@storybook/react-vite";
import { Button } from "./button.tsx";

const meta: Meta<typeof Button> = { title: "UI/Button", component: Button };
export default meta;
export const Primary: StoryObj<typeof Button> = { args: { children: "Save" } };
