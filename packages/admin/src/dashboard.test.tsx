/** @vitest-environment happy-dom */
import { cleanup, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, expect, test, vi } from "vitest";
import { Dashboard } from "./dashboard.tsx";

afterEach(() => {
  cleanup();
  void globalThis.cookieStore?.delete("press_locale");
  void globalThis.cookieStore?.delete("press_theme");
  document.documentElement.lang = "en";
  delete document.documentElement.dataset.theme;
});

test("the dashboard shell shows navigation, language, and appearance controls", () => {
  render(<Dashboard />);
  expect(screen.getByRole("heading", { level: 1, name: "Dashboard" })).toBeTruthy();
  expect(screen.getByRole("link", { name: "Skip to content" })).toBeTruthy();
  expect(screen.getByLabelText("English")).toHaveProperty("checked", true);
  expect(screen.getByLabelText("Bahasa Indonesia")).toBeTruthy();
  expect(screen.getByLabelText("简体中文")).toBeTruthy();
  expect(screen.getByLabelText("Light")).toBeTruthy();
  expect(screen.getByLabelText("Dark")).toBeTruthy();
  expect(screen.getByLabelText("System")).toBeTruthy();
});

test("choosing a language stores it and updates the document language", async () => {
  const user = userEvent.setup();
  render(<Dashboard />);
  await user.click(screen.getByLabelText("Bahasa Indonesia"));
  expect(document.documentElement.lang).toBe("id");
  expect(document.cookie).toContain("press_locale=id");
  expect(screen.getByRole("heading", { level: 1, name: "Dasbor" })).toBeTruthy();
});

test("choosing dark mode stores it on the document", async () => {
  const user = userEvent.setup();
  render(<Dashboard />);
  await user.click(screen.getByLabelText("Dark"));
  expect(document.documentElement.dataset.theme).toBe("dark");
  expect(document.cookie).toContain("press_theme=dark");
});

test("one failed panel leaves the other panel on the page", () => {
  const spy = vi.spyOn(console, "error").mockImplementation(() => {
    // React reports the thrown panel error here; the test asserts the fallback instead.
  });
  try {
    render(<Dashboard failActivity />);
    expect(screen.getByRole("heading", { name: "Overview" })).toBeTruthy();
    expect(screen.getByRole("alert").textContent).toContain("still works");
    expect(screen.getByRole("alert").textContent).not.toMatch(/you failed|your fault/i);
  } finally {
    spy.mockRestore();
  }
});
