import type { Meta, StoryObj } from "@storybook/react-vite";
import { LoadingState } from "./loading-state.tsx";

const meta: Meta<typeof LoadingState> = { title: "UI/LoadingState", component: LoadingState };
export default meta;
export const Default: StoryObj<typeof LoadingState> = { args: { locale: "en" } };
