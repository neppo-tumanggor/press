/** @vitest-environment happy-dom */
import { cleanup, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { useState } from "react";
import { afterEach, expect, test } from "vitest";
import { Button } from "./button.tsx";
import { Dialog } from "./dialog.tsx";
import { EmptyState } from "./empty-state.tsx";
import { ErrorState } from "./error-state.tsx";
import { LanguagePicker } from "./language-picker.tsx";
import { LoadingState } from "./loading-state.tsx";
import { Menu } from "./menu.tsx";
import { Tabs } from "./tabs.tsx";
import { TextField } from "./text-field.tsx";
import { ThemeSwitch } from "./theme-switch.tsx";

afterEach(() => {
  cleanup();
});

test("a button can be reached and pressed with the keyboard", async () => {
  const user = userEvent.setup();
  let pressed = 0;
  render(
    <Button type="button" onClick={() => pressed++}>
      Save
    </Button>,
  );
  await user.tab();
  expect(screen.getByRole("button", { name: "Save" })).toBe(document.activeElement);
  await user.keyboard("{Enter}");
  expect(pressed).toBe(1);
});

test("an icon-only button exposes its accessible name", () => {
  render(<Button icon={<span aria-hidden="true">★</span>} aria-label="Star page" />);
  expect(screen.getByRole("button", { name: "Star page" })).toBeTruthy();
});

test("a field error sits next to the control and is not colour alone", () => {
  render(<TextField label="Title" error="Fill in this field." />);
  expect(screen.getByLabelText("Title")).toBeTruthy();
  expect(screen.getByText("Fill in this field.")).toBeTruthy();
});

test("a menu opens with the keyboard and lists its items", async () => {
  const user = userEvent.setup();
  render(<Menu label="Actions" items={[{ id: "edit", label: "Edit" }]} />);
  await user.tab();
  await user.keyboard("{Enter}");
  expect(await screen.findByRole("menuitem", { name: "Edit" })).toBeTruthy();
});

test("a dialog opens, traps a close control, and closes with Escape", async () => {
  const user = userEvent.setup();
  render(
    <Dialog title="Delete page" trigger="Open" closeLabel="Close">
      This cannot be undone.
    </Dialog>,
  );
  await user.tab();
  await user.keyboard("{Enter}");
  expect(await screen.findByRole("dialog", { name: "Delete page" })).toBeTruthy();
  expect(screen.getByRole("button", { name: "Close" })).toBeTruthy();
  await user.keyboard("{Escape}");
  expect(screen.queryByRole("dialog")).toBeNull();
});

test("tabs move with the arrow keys", async () => {
  const user = userEvent.setup();
  render(
    <Tabs
      label="Sections"
      items={[
        { id: "one", label: "One", content: "First" },
        { id: "two", label: "Two", content: "Second" },
      ]}
    />,
  );
  screen.getByRole("tab", { name: "One" }).focus();
  await user.keyboard("{ArrowRight}");
  expect(screen.getByRole("tab", { name: "Two" }).getAttribute("aria-selected")).toBe("true");
});

test("loading, empty, and error states are announced", () => {
  render(
    <>
      <LoadingState locale="en" />
      <EmptyState locale="en" action={<button type="button">Create a page</button>} />
      <ErrorState locale="en" />
    </>,
  );
  expect(screen.getByRole("status").textContent).toContain("Loading");
  expect(screen.getByText("Nothing here yet")).toBeTruthy();
  expect(screen.getByRole("button", { name: "Create a page" })).toBeTruthy();
  expect(screen.getByRole("alert").textContent).toContain("still works");
});

test("the language picker shows each language in its own name and starts on English", async () => {
  const user = userEvent.setup();
  let chosen = "en";
  render(<LanguagePicker label="Language" value="en" onChange={(locale) => (chosen = locale)} />);
  expect(screen.getByLabelText("English")).toHaveProperty("checked", true);
  expect(screen.getByLabelText("Bahasa Indonesia")).toBeTruthy();
  expect(screen.getByLabelText("简体中文")).toBeTruthy();
  await user.click(screen.getByLabelText("Bahasa Indonesia"));
  expect(chosen).toBe("id");
});

test("the theme switch offers light, dark, and system", () => {
  render(<ThemeSwitch label="Theme" locale="en" />);
  expect(screen.getByLabelText("Light")).toBeTruthy();
  expect(screen.getByLabelText("Dark")).toBeTruthy();
  expect(screen.getByLabelText("System")).toBeTruthy();
});

test("Indonesian error copy addresses the reader as Anda", () => {
  render(<ErrorState locale="id" />);
  expect(screen.getByRole("alert").textContent).toContain("Anda");
});

test("two fields with the same label stay independent", () => {
  render(
    <>
      <TextField label="Title" />
      <TextField label="Title" />
    </>,
  );
  const fields = screen.getAllByLabelText("Title");
  expect(fields).toHaveLength(2);
  expect(fields[0]?.id).not.toBe(fields[1]?.id);
});

function TwoLanguagePickers() {
  const [first, setFirst] = useState<"en" | "id" | "zh-CN">("en");
  const [second, setSecond] = useState<"en" | "id" | "zh-CN">("en");
  return (
    <>
      <LanguagePicker label="First language" value={first} onChange={setFirst} />
      <LanguagePicker label="Second language" value={second} onChange={setSecond} />
    </>
  );
}

test("two language pickers do not share one radio group", async () => {
  const user = userEvent.setup();
  render(<TwoLanguagePickers />);
  await user.click(screen.getAllByLabelText("Bahasa Indonesia")[1] as HTMLElement);
  expect(screen.getAllByLabelText("English")[0]).toHaveProperty("checked", true);
  expect(screen.getAllByLabelText("Bahasa Indonesia")[1]).toHaveProperty("checked", true);
});
