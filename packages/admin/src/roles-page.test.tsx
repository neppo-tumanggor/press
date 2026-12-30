/** @vitest-environment happy-dom */
import { cleanup, render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, expect, test, vi } from "vitest";
import { Dashboard } from "./dashboard.tsx";
import { RolesPage } from "./roles-page.tsx";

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

const builtIns = [
  { id: "r1", key: "admin", name: "Admin", builtIn: true, permissions: ["users.manage"] },
  { id: "r2", key: "designer", name: "Designer", builtIn: true, permissions: ["design.manage"] },
  { id: "r3", key: "editor", name: "Editor", builtIn: true, permissions: ["content.write"] },
  { id: "r4", key: "author", name: "Author", builtIn: true, permissions: ["content.write.own"] },
];

test("RolesPage lists built-in and custom roles, creates, edits, and deletes a custom role", async () => {
  const requests: { url: string; method: string; body?: string }[] = [];
  vi.spyOn(globalThis, "fetch").mockImplementation(async (input, init) => {
    const url = String(input);
    const method = init?.method ?? "GET";
    requests.push({ url, method, body: typeof init?.body === "string" ? init.body : undefined });
    if (url.startsWith("/_press/api/roles") && method === "GET") {
      return jsonResponse({
        items: [
          ...builtIns,
          {
            id: "r5",
            key: "custom-1",
            name: "Reviewer",
            description: "Reviews entries",
            builtIn: false,
            permissions: ["content.write.own"],
          },
        ],
      });
    }
    if (url === "/_press/api/roles" && method === "POST") {
      return jsonResponse(
        {
          role: {
            id: "r6",
            key: "custom-2",
            name: "Media helper",
            builtIn: false,
            permissions: ["media.manage"],
          },
        },
        201,
      );
    }
    if (url === "/_press/api/roles/r5" && method === "PATCH") {
      return jsonResponse({
        role: {
          id: "r5",
          key: "custom-1",
          name: "Media Reviewer",
          builtIn: false,
          permissions: ["media.manage"],
        },
      });
    }
    if (url === "/_press/api/roles/r5" && method === "DELETE") {
      return new Response(null, { status: 204 });
    }
    return jsonResponse({}, 404);
  });

  const user = userEvent.setup();
  render(<RolesPage permissions={["users.manage"]} />);

  await waitFor(() => {
    expect(screen.getByText("Reviewer")).toBeTruthy();
  });
  expect(screen.getAllByText("Built-in")).toHaveLength(4);

  await user.type(screen.getByLabelText("Role name"), "Media helper");
  await user.click(screen.getByRole("checkbox", { name: "Manage media" }));
  await user.click(screen.getByRole("button", { name: "Create role" }));
  await waitFor(() => {
    expect(screen.getByText("Role saved.")).toBeTruthy();
  });
  const createRequest = requests.find(
    (request) => request.url === "/_press/api/roles" && request.method === "POST",
  );
  expect(JSON.parse(createRequest?.body ?? "{}")).toEqual({
    name: "Media helper",
    description: "",
    permissions: ["media.manage"],
  });

  await user.click(screen.getAllByRole("button", { name: /^Edit:/ })[0] as HTMLElement);
  const nameField = screen.getByLabelText("Role name") as HTMLInputElement;
  expect(nameField.value).toBe("Reviewer");
  await user.clear(nameField);
  await user.type(nameField, "Media Reviewer");
  await user.click(screen.getByRole("button", { name: "Save role" }));
  await waitFor(() => {
    expect(
      requests.some(
        (request) => request.method === "PATCH" && request.url === "/_press/api/roles/r5",
      ),
    ).toBe(true);
  });

  window.confirm = vi.fn(() => true);
  await user.click(screen.getAllByRole("button", { name: /^Delete:/ })[0] as HTMLElement);
  await waitFor(() => {
    expect(
      requests.some(
        (request) => request.method === "DELETE" && request.url === "/_press/api/roles/r5",
      ),
    ).toBe(true);
  });
});

test("dashboard navigation hides links the current permissions do not allow", () => {
  render(<Dashboard permissions={[]} />);
  expect(screen.queryByRole("link", { name: "Users" })).toBeNull();
  expect(screen.queryByRole("link", { name: "Roles" })).toBeNull();
  expect(screen.queryByRole("link", { name: "Email settings" })).toBeNull();
  cleanup();
  render(<Dashboard permissions={["users.manage"]} />);
  expect(screen.getByRole("link", { name: "Users" })).toBeTruthy();
  expect(screen.getByRole("link", { name: "Roles" })).toBeTruthy();
  expect(screen.queryByRole("link", { name: "Email settings" })).toBeNull();
});
