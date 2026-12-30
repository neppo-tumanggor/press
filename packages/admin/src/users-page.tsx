import {
  Button,
  ErrorState,
  LoadingState,
  type Locale,
  m,
  Panel,
  TextField,
  type Theme,
} from "@press/ui";
import {
  QueryClient,
  QueryClientProvider,
  useMutation,
  useQuery,
  useQueryClient,
} from "@tanstack/react-query";
import { type FormEvent, useState } from "react";
import { ApiError, requestJson, requestJsonList } from "./api-client.ts";
import { DashboardShell } from "./dashboard.tsx";
import { PanelBoundary } from "./panel-boundary.tsx";
import styles from "./users-page.module.css";

interface RoleDto {
  id: string;
  key: string;
  name: string;
  builtIn: boolean;
  permissions: string[];
}

interface UserDto {
  id: string;
  email: string;
  name: string;
  role: string;
  status: "active" | "disabled";
}

const FALLBACK_ROLES: RoleDto[] = [
  { id: "admin", key: "admin", name: "Admin", builtIn: true, permissions: [] },
  { id: "designer", key: "designer", name: "Designer", builtIn: true, permissions: [] },
  { id: "editor", key: "editor", name: "Editor", builtIn: true, permissions: [] },
  { id: "author", key: "author", name: "Author", builtIn: true, permissions: [] },
];

function roleLabel(role: RoleDto, locale: Locale): string {
  if (role.builtIn) {
    if (role.key === "admin") return m.users_role_admin({}, { locale });
    if (role.key === "designer") return m.users_role_designer({}, { locale });
    if (role.key === "editor") return m.users_role_editor({}, { locale });
    if (role.key === "author") return m.users_role_author({}, { locale });
  }
  return role.name;
}

function UsersContent({ locale }: { locale: Locale }) {
  const queryClient = useQueryClient();
  const [email, setEmail] = useState("");
  const [role, setRole] = useState("editor");
  const [actionError, setActionError] = useState<string | undefined>(undefined);

  const usersQuery = useQuery({
    queryKey: ["users"],
    queryFn: () => requestJson<{ items: UserDto[] }>("/_press/api/users"),
  });

  const rolesQuery = useQuery({
    queryKey: ["roles"],
    queryFn: () => requestJsonList<RoleDto>("/_press/api/roles"),
  });

  const roles = rolesQuery.data ?? FALLBACK_ROLES;

  const inviteMutation = useMutation({
    mutationFn: () =>
      requestJson<{ id: string }>("/_press/api/users/invite", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ email, role }),
      }),
    onSuccess: () => {
      setEmail("");
      setActionError(undefined);
    },
  });

  const statusMutation = useMutation({
    mutationFn: ({ id, status }: { id: string; status: "active" | "disabled" }) =>
      requestJson<{ user: UserDto }>(`/_press/api/users/${encodeURIComponent(id)}/status`, {
        method: "PATCH",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ status }),
      }),
    onSuccess: () => {
      setActionError(undefined);
      void queryClient.invalidateQueries({ queryKey: ["users"] });
    },
    onError: (error) => {
      setActionError(error instanceof ApiError ? error.code : "unavailable");
    },
  });

  const roleMutation = useMutation({
    mutationFn: ({ id, nextRole }: { id: string; nextRole: string }) =>
      requestJson<{ user: UserDto }>(`/_press/api/users/${encodeURIComponent(id)}/role`, {
        method: "PATCH",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ role: nextRole }),
      }),
    onSuccess: () => {
      setActionError(undefined);
      void queryClient.invalidateQueries({ queryKey: ["users"] });
    },
    onError: (error) => {
      setActionError(error instanceof ApiError ? error.code : "unavailable");
    },
  });

  const deleteMutation = useMutation({
    mutationFn: (id: string) =>
      requestJson<void>(`/_press/api/users/${encodeURIComponent(id)}`, { method: "DELETE" }),
    onSuccess: () => {
      setActionError(undefined);
      void queryClient.invalidateQueries({ queryKey: ["users"] });
    },
    onError: (error) => {
      setActionError(error instanceof ApiError ? error.code : "unavailable");
    },
  });

  function onInviteSubmit(event: FormEvent<HTMLFormElement>): void {
    event.preventDefault();
    inviteMutation.mutate();
  }

  const inviteErrorCode =
    inviteMutation.error instanceof ApiError ? inviteMutation.error.code : undefined;
  const roleByKey = new Map(roles.map((item) => [item.key, item]));
  const roleFor = (key: string): RoleDto =>
    roleByKey.get(key) ?? { id: key, key, name: key, builtIn: false, permissions: [] };

  return (
    <div className={styles.column}>
      <PanelBoundary locale={locale}>
        <Panel title={m.users_invite_heading({}, { locale })}>
          <form className={styles.form} onSubmit={onInviteSubmit} noValidate>
            <TextField
              name="inviteEmail"
              type="email"
              label={m.auth_email({}, { locale })}
              value={email}
              onChange={(e) => setEmail(e.target.value)}
            />
            <div className={styles.field}>
              <label className={styles.label} htmlFor="invite-role">
                {m.users_role({}, { locale })}
              </label>
              <select
                id="invite-role"
                name="role"
                className={styles.select}
                value={role}
                onChange={(e) => setRole(e.target.value)}
              >
                {roles.map((item) => (
                  <option key={item.key} value={item.key}>
                    {roleLabel(item, locale)}
                  </option>
                ))}
              </select>
            </div>
            <div className={styles.actions}>
              <Button type="submit" disabled={inviteMutation.isPending}>
                {m.users_invite_submit({}, { locale })}
              </Button>
              {inviteMutation.isSuccess ? (
                <p className={styles.notice} role="status">
                  {m.users_invited({}, { locale })}
                </p>
              ) : null}
            </div>
            {inviteMutation.isError ? (
              <p className={styles.error} role="alert">
                {inviteErrorCode === "mail_not_configured"
                  ? m.users_error_mail_not_configured({}, { locale })
                  : inviteErrorCode === "email_taken"
                    ? m.users_error_email_taken({}, { locale })
                    : inviteErrorCode === "forbidden"
                      ? m.users_error_forbidden({}, { locale })
                      : m.users_error_action({}, { locale })}
              </p>
            ) : null}
          </form>
        </Panel>
      </PanelBoundary>

      <PanelBoundary locale={locale}>
        <Panel title={m.users_list_heading({}, { locale })}>
          {actionError ? (
            <p className={styles.error} role="alert">
              {actionError === "last_admin"
                ? m.users_error_last_admin({}, { locale })
                : actionError === "role_in_use"
                  ? m.users_error_role_in_use({}, { locale })
                  : actionError === "forbidden"
                    ? m.users_error_forbidden({}, { locale })
                    : m.users_error_action({}, { locale })}
            </p>
          ) : null}
          {usersQuery.isLoading ? (
            <LoadingState locale={locale} />
          ) : usersQuery.isError ? (
            <ErrorState
              title={m.users_error_load({}, { locale })}
              body={m.panel_error_body({}, { locale })}
            />
          ) : (
            <ul className={styles.list}>
              {(usersQuery.data?.items ?? []).map((user) => (
                <li key={user.id} className={styles.item}>
                  <div className={styles.meta}>
                    <p className={styles.name}>{user.name}</p>
                    <p className={styles.detail}>
                      {user.email} · {roleLabel(roleFor(user.role), locale)} ·{" "}
                      {user.status === "active"
                        ? m.users_status_active({}, { locale })
                        : m.users_status_disabled({}, { locale })}
                    </p>
                  </div>
                  <div className={styles.actions}>
                    <select
                      className={styles.select}
                      aria-label={`${m.users_change_role({}, { locale })}: ${user.name}`}
                      value={user.role}
                      disabled={roleMutation.isPending}
                      onChange={(e) =>
                        roleMutation.mutate({ id: user.id, nextRole: e.target.value })
                      }
                    >
                      {roles.map((item) => (
                        <option key={item.key} value={item.key}>
                          {roleLabel(item, locale)}
                        </option>
                      ))}
                    </select>
                    <Button
                      type="button"
                      variant="secondary"
                      disabled={statusMutation.isPending}
                      onClick={() =>
                        statusMutation.mutate({
                          id: user.id,
                          status: user.status === "active" ? "disabled" : "active",
                        })
                      }
                    >
                      {user.status === "active"
                        ? m.users_disable({}, { locale })
                        : m.users_enable({}, { locale })}
                    </Button>
                    <Button
                      type="button"
                      variant="secondary"
                      disabled={deleteMutation.isPending}
                      onClick={() => deleteMutation.mutate(user.id)}
                    >
                      {m.users_delete({}, { locale })}
                    </Button>
                  </div>
                </li>
              ))}
            </ul>
          )}
        </Panel>
      </PanelBoundary>
    </div>
  );
}

export function UsersPage({
  locale = "en",
  theme = "system",
  permissions,
}: {
  locale?: Locale;
  theme?: Theme;
  permissions?: readonly string[];
}) {
  const [queryClient] = useState(
    () => new QueryClient({ defaultOptions: { queries: { retry: false } } }),
  );

  return (
    <QueryClientProvider client={queryClient}>
      <DashboardShell
        locale={locale}
        theme={theme}
        currentPath="/_press/users"
        permissions={permissions}
        title={(activeLocale) => m.users_title({}, { locale: activeLocale })}
      >
        {(activeLocale) => <UsersContent locale={activeLocale} />}
      </DashboardShell>
    </QueryClientProvider>
  );
}
