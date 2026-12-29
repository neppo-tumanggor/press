/** @vitest-environment happy-dom */
import { cleanup, render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, expect, test, vi } from "vitest";
import { EmailSettingsPage } from "./email-settings.tsx";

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

test("displays saved settings without prefilling the password, plus failed delivery status in all three languages", async () => {
  vi.spyOn(globalThis, "fetch").mockImplementation(async (input) => {
    const url = String(input);
    if (url === "/_press/api/settings/email") {
      return jsonResponse({
        settings: {
          host: "smtp.example.com",
          port: 587,
          encryption: "starttls",
          username: "mailer",
          fromAddress: "noreply@example.com",
          fromName: "Press",
          passwordSet: true,
        },
      });
    }
    if (url === "/_press/api/settings/email/status") {
      return jsonResponse({
        status: {
          outcome: "failed",
          errorCode: "smtp_550",
          updatedAt: "2026-12-29T00:00:00.000Z",
        },
      });
    }
    return jsonResponse({}, 404);
  });

  const user = userEvent.setup();
  render(<EmailSettingsPage />);

  await waitFor(() => {
    expect((screen.getByLabelText("Host") as HTMLInputElement).value).toBe("smtp.example.com");
  });
  expect((screen.getByLabelText("Password") as HTMLInputElement).value).toBe("");
  expect(screen.getByText("A password is saved. Leave blank to keep it.")).toBeTruthy();
  expect(screen.getByRole("button", { name: "Send test email" })).toBeTruthy();
  expect(screen.getByRole("alert").textContent).toContain("Last email failed.");
  expect(screen.getByRole("alert").textContent).toContain("Error code: smtp_550");

  await user.click(screen.getByLabelText("Bahasa Indonesia"));
  expect(screen.getByRole("heading", { level: 1, name: "Pengaturan email" })).toBeTruthy();
  expect(screen.getByRole("alert").textContent).toContain("Pengiriman email terakhir gagal.");
  expect(screen.getByRole("alert").textContent).toContain("Kode galat: smtp_550");

  await user.click(screen.getByLabelText("简体中文"));
  expect(screen.getByRole("heading", { level: 1, name: "邮件设置" })).toBeTruthy();
  expect(screen.getByRole("alert").textContent).toContain("最近一封邮件发送失败。");
  expect(screen.getByRole("alert").textContent).toContain("错误代码：smtp_550");
});

test("saves settings and queues a test email through the API", async () => {
  const requests: { url: string; method: string; body?: string }[] = [];
  vi.spyOn(globalThis, "fetch").mockImplementation(async (input, init) => {
    const url = String(input);
    const method = init?.method ?? "GET";
    requests.push({
      url,
      method,
      body: typeof init?.body === "string" ? init.body : undefined,
    });
    if (url === "/_press/api/settings/email" && method === "GET") {
      return jsonResponse({ settings: null });
    }
    if (url === "/_press/api/settings/email/status") {
      return jsonResponse({ status: null });
    }
    if (url === "/_press/api/settings/email" && method === "PUT") {
      return jsonResponse({
        settings: {
          host: "127.0.0.1",
          port: 2525,
          encryption: "none",
          username: "",
          fromAddress: "site@example.com",
          fromName: "",
          passwordSet: false,
        },
      });
    }
    if (url === "/_press/api/settings/email/test" && method === "POST") {
      return jsonResponse({ jobId: "job-1" }, 202);
    }
    return jsonResponse({}, 404);
  });

  const user = userEvent.setup();
  render(<EmailSettingsPage />);

  await waitFor(() => {
    expect(screen.getByText("No emails have been sent yet.")).toBeTruthy();
  });

  await user.type(screen.getByLabelText("Host"), "127.0.0.1");
  await user.clear(screen.getByLabelText("Port"));
  await user.type(screen.getByLabelText("Port"), "2525");
  await user.selectOptions(screen.getByLabelText("Encryption"), "none");
  await user.type(screen.getByLabelText("From address"), "site@example.com");
  await user.click(screen.getByRole("button", { name: "Save settings" }));

  await waitFor(() => {
    expect(screen.getByText("Email settings saved.")).toBeTruthy();
  });

  await user.type(screen.getByLabelText("Recipient address"), "admin@example.com");
  await user.click(screen.getByRole("button", { name: "Send test email" }));

  await waitFor(() => {
    expect(screen.getByText("Test email queued.")).toBeTruthy();
  });

  const putRequest = requests.find(
    (req) => req.url === "/_press/api/settings/email" && req.method === "PUT",
  );
  expect(putRequest?.body).toBeDefined();
  expect(JSON.parse(putRequest?.body ?? "{}")).not.toHaveProperty("password");
});

test("clears saved password when checked and shows field and configuration errors", async () => {
  const bodies: Record<string, unknown>[] = [];
  vi.spyOn(globalThis, "fetch").mockImplementation(async (input, init) => {
    const url = String(input);
    const method = init?.method ?? "GET";
    if (url === "/_press/api/settings/email" && method === "GET") {
      return jsonResponse({
        settings: {
          host: "smtp.example.com",
          port: 587,
          encryption: "starttls",
          username: "mailer",
          fromAddress: "site@example.com",
          fromName: "Press",
          passwordSet: true,
        },
      });
    }
    if (url === "/_press/api/settings/email/status") {
      return jsonResponse({ status: null });
    }
    if (url === "/_press/api/settings/email" && method === "PUT") {
      const parsed = JSON.parse(String(init?.body ?? "{}")) as Record<string, unknown>;
      bodies.push(parsed);
      if (parsed.host === "") {
        return jsonResponse(
          {
            error: {
              code: "invalid_mail_settings",
              message: "Mail settings are invalid.",
              fields: { host: "invalid" },
            },
          },
          400,
        );
      }
      return jsonResponse({
        settings: {
          host: "smtp.example.com",
          port: 587,
          encryption: "starttls",
          username: "mailer",
          fromAddress: "site@example.com",
          fromName: "Press",
          passwordSet: false,
        },
      });
    }
    if (url === "/_press/api/settings/email/test" && method === "POST") {
      return jsonResponse(
        {
          error: {
            code: "mail_not_configured",
            message: "Mail settings have not been saved yet.",
          },
        },
        409,
      );
    }
    return jsonResponse({}, 404);
  });

  const user = userEvent.setup();
  render(<EmailSettingsPage />);

  await waitFor(() => {
    expect(screen.getByLabelText("Clear saved password")).toBeTruthy();
  });

  await user.click(screen.getByLabelText("Clear saved password"));
  await user.click(screen.getByRole("button", { name: "Save settings" }));
  await waitFor(() => {
    expect(bodies[0]?.password).toBe("");
  });

  await user.clear(screen.getByLabelText("Host"));
  await user.click(screen.getByRole("button", { name: "Save settings" }));
  await waitFor(() => {
    expect(screen.getByText("Check this value.")).toBeTruthy();
    expect(screen.getByText("Could not save email settings.")).toBeTruthy();
  });

  await user.type(screen.getByLabelText("Recipient address"), "admin@example.com");
  await user.click(screen.getByRole("button", { name: "Send test email" }));
  await waitFor(() => {
    expect(screen.getByText("Save your email settings before sending a test email.")).toBeTruthy();
  });
});
