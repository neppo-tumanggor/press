/** @vitest-environment happy-dom */
import { cleanup, render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, expect, test, vi } from "vitest";
import { InvitePage } from "./invite-page.tsx";
import { LoginPage } from "./login-page.tsx";
import { ResetPasswordPage } from "./reset-password-page.tsx";
import { SetupPage } from "./setup-page.tsx";
import { UsersPage } from "./users-page.tsx";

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

test("SetupPage submits setup code and navigates to dashboard on success", async () => {
  const onNavigate = vi.fn();
  vi.spyOn(globalThis, "fetch").mockResolvedValueOnce(
    jsonResponse({ user: { id: "u1", email: "owner@example.com" } }, 201),
  );

  const user = userEvent.setup();
  render(<SetupPage onNavigate={onNavigate} />);

  await user.type(screen.getByLabelText("Setup code"), "ABCD-EFGH-JKMN-PQRS");
  await user.type(screen.getByLabelText("Name"), "Owner");
  await user.type(screen.getByLabelText("Email"), "owner@example.com");
  await user.type(screen.getByLabelText("Password"), "owner-passphrase-alpha");
  await user.click(screen.getByRole("button", { name: "Create admin" }));

  await waitFor(() => {
    expect(onNavigate).toHaveBeenCalledWith("/_press");
  });
});

test("LoginPage shows localized rate-limit error in en, id, and zh-CN", async () => {
  vi.spyOn(globalThis, "fetch").mockResolvedValue(
    jsonResponse({ error: { code: "rate_limited", message: "Too many attempts" } }, 429),
  );

  const user = userEvent.setup();
  render(<LoginPage />);

  await user.type(screen.getByLabelText("Email"), "owner@example.com");
  await user.type(screen.getByLabelText("Password"), "wrong-passphrase");
  await user.click(screen.getByRole("button", { name: "Sign in" }));

  await waitFor(() => {
    expect(screen.getByRole("alert").textContent).toContain("15 minutes");
  });

  await user.click(screen.getByLabelText("Bahasa Indonesia"));
  expect(screen.getByRole("alert").textContent).toContain("15 menit");

  await user.click(screen.getByLabelText("简体中文"));
  expect(screen.getByRole("alert").textContent).toContain("15 分钟");
});

test("ResetPasswordPage handles request and confirm flows, and InvitePage accepts token", async () => {
  const onNavigate = vi.fn();
  vi.spyOn(globalThis, "fetch").mockImplementation(async (input) => {
    const url = String(input);
    if (url === "/_press/api/auth/password-reset/request") return jsonResponse({ ok: true }, 202);
    if (url === "/_press/api/auth/password-reset/confirm") return jsonResponse({ ok: true }, 200);
    if (url === "/_press/api/auth/invite/accept") return jsonResponse({ user: { id: "u2" } }, 201);
    return jsonResponse({}, 404);
  });

  const user = userEvent.setup();
  const { unmount } = render(<ResetPasswordPage />);
  await user.type(screen.getByLabelText("Email"), "owner@example.com");
  await user.click(screen.getByRole("button", { name: "Send reset link" }));
  await waitFor(() => {
    expect(screen.getByRole("status").textContent).toContain("reset link has been queued");
  });
  unmount();

  const confirm = render(<ResetPasswordPage token="reset-tok" />);
  await user.type(screen.getByLabelText("New password"), "new-passphrase-beta");
  await user.click(screen.getByRole("button", { name: "Set new password" }));
  await waitFor(() => {
    expect(screen.getByRole("status").textContent).toContain("password has been updated");
  });
  confirm.unmount();

  render(<InvitePage token="invite-tok" onNavigate={onNavigate} />);
  await user.type(screen.getByLabelText("Name"), "Editor");
  await user.type(screen.getByLabelText("Password"), "editor-passphrase-gamma");
  await user.click(screen.getByRole("button", { name: "Create account" }));
  await waitFor(() => {
    expect(onNavigate).toHaveBeenCalledWith("/_press");
  });
});

test("UsersPage lists accounts, sends invitations, and shows last-admin error", async () => {
  vi.spyOn(globalThis, "fetch").mockImplementation(async (input, init) => {
    const url = String(input);
    const method = init?.method ?? "GET";
    if (url === "/_press/api/users" && method === "GET") {
      return jsonResponse({
        items: [
          {
            id: "u1",
            email: "owner@example.com",
            name: "Owner",
            role: "admin",
            status: "active",
          },
        ],
      });
    }
    if (url === "/_press/api/users/invite" && method === "POST") {
      return jsonResponse({ id: "inv-1" }, 201);
    }
    if (url === "/_press/api/users/u1/status" && method === "PATCH") {
      return jsonResponse({ error: { code: "last_admin", message: "Last admin" } }, 409);
    }
    return jsonResponse({}, 404);
  });

  const user = userEvent.setup();
  render(<UsersPage />);

  await waitFor(() => {
    expect(screen.getByText("Owner")).toBeTruthy();
  });

  await user.type(screen.getByLabelText("Email"), "editor@example.com");
  await user.click(screen.getByRole("button", { name: "Send invitation" }));
  await waitFor(() => {
    expect(screen.getByRole("status").textContent).toContain("Invitation queued.");
  });

  await user.click(screen.getByRole("button", { name: "Disable" }));
  await waitFor(() => {
    expect(screen.getByRole("alert").textContent).toContain("At least one active admin");
  });
});
