/** @vitest-environment happy-dom */
import { cleanup, render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, expect, test, vi } from "vitest";
import { Dashboard } from "./dashboard.tsx";
import { LoginPage } from "./login-page.tsx";
import { ProfilePage } from "./profile-page.tsx";
import { SecuritySettingsPage } from "./security-settings.tsx";

afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
  void globalThis.cookieStore?.delete("press_locale");
  void globalThis.cookieStore?.delete("press_theme");
  document.documentElement.lang = "en";
  delete document.documentElement.dataset.theme;
});

function jsonResponse(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "content-type": "application/json" },
  });
}

test("LoginPage asks for a verification code and can switch to a recovery code", async () => {
  const onNavigate = vi.fn();
  vi.spyOn(globalThis, "fetch").mockImplementation(async (input) => {
    const url = String(input);
    if (url === "/_press/api/auth/login") {
      return jsonResponse({ twoFactor: { action: "verify" } });
    }
    if (url === "/_press/api/auth/two-factor/verify") {
      return jsonResponse({ user: { id: "u1" } });
    }
    return jsonResponse({}, 404);
  });

  const user = userEvent.setup();
  render(<LoginPage onNavigate={onNavigate} />);
  await user.type(screen.getByLabelText("Email"), "owner@example.com");
  await user.type(screen.getByLabelText("Password"), "owner-passphrase-two-factor");
  await user.click(screen.getByRole("button", { name: "Sign in" }));
  await waitFor(() => {
    expect(screen.getByText("Enter your verification code")).toBeTruthy();
  });
  await user.click(screen.getByRole("button", { name: "Use a recovery code" }));
  await user.type(screen.getByLabelText("Recovery code"), "ABCDE-FGHIJ");
  await user.click(screen.getByRole("button", { name: "Verify" }));
  await waitFor(() => {
    expect(onNavigate).toHaveBeenCalledWith("/_press");
  });
});

test("ProfilePage sets up two-factor verification and shows recovery codes once", async () => {
  let enabled = false;
  vi.spyOn(globalThis, "fetch").mockImplementation(async (input, init) => {
    const url = String(input);
    const method = init?.method ?? "GET";
    if (url === "/_press/api/auth/two-factor" && method === "GET") {
      return jsonResponse({
        enabled,
        required: false,
        setupPending: false,
        recoveryCodeCount: enabled ? 10 : 0,
      });
    }
    if (url === "/_press/api/auth/two-factor/setup") {
      return jsonResponse({
        otpauthUri: "otpauth://totp/Press:owner%40example.com?secret=ABC",
        secret: "ABCDEFGHIJKLMNOPQRSTUVWXYZ234567",
        expiresAt: new Date().toISOString(),
      });
    }
    if (url === "/_press/api/auth/two-factor/confirm") {
      enabled = true;
      return jsonResponse({
        recoveryCodes: Array.from({ length: 10 }, (_, index) => `ABCDE-FGHI${index}`),
      });
    }
    return jsonResponse({}, 404);
  });

  const user = userEvent.setup();
  render(<ProfilePage />);
  await waitFor(() => {
    expect(screen.getByText("Two-step verification is off.")).toBeTruthy();
  });
  await user.type(screen.getByLabelText("Password"), "owner-passphrase-two-factor");
  await user.click(screen.getByRole("button", { name: "Continue" }));
  await waitFor(() => {
    expect(screen.getByText("Setup key")).toBeTruthy();
  });
  await user.type(screen.getByLabelText("6-digit code"), "123456");
  await user.click(screen.getByRole("button", { name: "Turn on" }));
  await waitFor(() => {
    expect(screen.getByText("Save these codes now. They will not be shown again.")).toBeTruthy();
  });
  expect(screen.getByText("ABCDE-FGHI0")).toBeTruthy();

  const createObjectUrl = vi.fn(() => "blob:test");
  const revokeObjectUrl = vi.fn();
  Object.assign(URL, { createObjectURL: createObjectUrl, revokeObjectURL: revokeObjectUrl });
  const clickSpy = vi
    .spyOn(HTMLAnchorElement.prototype, "click")
    .mockImplementation(() => undefined);
  await user.click(screen.getByRole("button", { name: "Download codes" }));
  expect(createObjectUrl).toHaveBeenCalledTimes(1);
  expect(clickSpy).toHaveBeenCalledTimes(1);
});

test("SecuritySettingsPage saves the site-wide requirement and Dashboard shows the admin reminder", async () => {
  vi.spyOn(globalThis, "fetch").mockImplementation(async (input, init) => {
    const url = String(input);
    if (url === "/_press/api/settings/security" && (init?.method ?? "GET") === "GET") {
      return jsonResponse({ requireTwoFactor: false });
    }
    if (url === "/_press/api/settings/security" && init?.method === "PUT") {
      const body = JSON.parse(String(init.body)) as { requireTwoFactor: boolean };
      return jsonResponse({ requireTwoFactor: body.requireTwoFactor });
    }
    return jsonResponse({}, 404);
  });

  const user = userEvent.setup();
  render(<SecuritySettingsPage permissions={["site.manage"]} />);
  await waitFor(() => {
    expect(screen.getByLabelText("Require two-step verification for all users")).toBeTruthy();
  });
  await user.click(screen.getByLabelText("Require two-step verification for all users"));
  await user.click(screen.getByRole("button", { name: "Save security settings" }));
  await waitFor(() => {
    expect(screen.getByRole("status").textContent).toContain("Security settings saved.");
  });

  cleanup();
  const { rerender } = render(<Dashboard showTwoFactorReminder permissions={["site.manage"]} />);
  expect(screen.getByText("Protect your admin account")).toBeTruthy();
  rerender(<Dashboard showTwoFactorReminder={false} permissions={["site.manage"]} />);
  expect(screen.queryByText("Protect your admin account")).toBeNull();
});
