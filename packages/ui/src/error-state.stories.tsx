import type { Meta, StoryObj } from "@storybook/react-vite";
import { ErrorState } from "./error-state.tsx";

const meta: Meta<typeof ErrorState> = { title: "UI/ErrorState", component: ErrorState };
export default meta;
export const Default: StoryObj<typeof ErrorState> = { args: { locale: "en" } };
