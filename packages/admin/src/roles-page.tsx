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
import styles from "./roles-page.module.css";

interface RoleDto {
  id: string;
  key: string;
  name: string;
  description?: string;
  builtIn: boolean;
  permissions: string[];
}

const GROUPS: { id: string; label: (locale: Locale) => string; permissions: string[] }[] = [
  {
    id: "account",
    label: (locale) => m.permission_group_account({}, { locale }),
    permissions: ["users.manage"],
  },
  {
    id: "site",
    label: (locale) => m.permission_group_site({}, { locale }),
    permissions: ["site.manage", "extensions.manage"],
  },
  {
    id: "design",
    label: (locale) => m.permission_group_design({}, { locale }),
    permissions: ["design.manage"],
  },
  {
    id: "content",
    label: (locale) => m.permission_group_content({}, { locale }),
    permissions: [
      "content.types.manage",
      "content.write",
      "content.write.own",
      "content.publish",
      "content.publish.own",
    ],
  },
  {
    id: "media",
    label: (locale) => m.permission_group_media({}, { locale }),
    permissions: ["media.manage"],
  },
  {
    id: "engagement",
    label: (locale) => m.permission_group_engagement({}, { locale }),
    permissions: ["engagement.moderate"],
  },
  {
    id: "insights",
    label: (locale) => m.permission_group_insights({}, { locale }),
    permissions: ["insights.read"],
  },
  {
    id: "operations",
    label: (locale) => m.permission_group_operations({}, { locale }),
    permissions: ["audit.read"],
  },
];

function permissionLabel(key: string, locale: Locale): string {
  if (key === "users.manage") return m.permission_users_manage({}, { locale });
  if (key === "site.manage") return m.permission_site_manage({}, { locale });
  if (key === "extensions.manage") return m.permission_extensions_manage({}, { locale });
  if (key === "design.manage") return m.permission_design_manage({}, { locale });
  if (key === "content.types.manage") return m.permission_content_types_manage({}, { locale });
  if (key === "content.write") return m.permission_content_write({}, { locale });
  if (key === "content.write.own") return m.permission_content_write_own({}, { locale });
  if (key === "content.publish") return m.permission_content_publish({}, { locale });
  if (key === "content.publish.own") return m.permission_content_publish_own({}, { locale });
  if (key === "media.manage") return m.permission_media_manage({}, { locale });
  if (key === "engagement.moderate") return m.permission_engagement_moderate({}, { locale });
  if (key === "insights.read") return m.permission_insights_read({}, { locale });
  if (key === "audit.read") return m.permission_audit_read({}, { locale });
  return key;
}

function roleLabel(role: RoleDto, locale: Locale): string {
  if (role.builtIn) {
    if (role.key === "admin") return m.users_role_admin({}, { locale });
    if (role.key === "designer") return m.users_role_designer({}, { locale });
    if (role.key === "editor") return m.users_role_editor({}, { locale });
    if (role.key === "author") return m.users_role_author({}, { locale });
  }
  return role.name;
}

function errorMessage(code: string | undefined, locale: Locale): string {
  if (code === "role_in_use") return m.users_error_role_in_use({}, { locale });
  if (code === "built_in_role_immutable") return m.users_error_built_in_role({}, { locale });
  if (code === "role_name_taken") return m.users_error_role_name_taken({}, { locale });
  if (code === "last_admin") return m.users_error_last_admin({}, { locale });
  if (code === "role_not_found") return m.roles_error_not_found({}, { locale });
  if (code === "forbidden") return m.users_error_forbidden({}, { locale });
  return m.roles_error_action({}, { locale });
}

function RolesContent({ locale }: { locale: Locale }) {
  const queryClient = useQueryClient();
  const [editing, setEditing] = useState<RoleDto | undefined>(undefined);
  const [name, setName] = useState("");
  const [description, setDescription] = useState("");
  const [permissions, setPermissions] = useState<string[]>([]);
  const [actionError, setActionError] = useState<string | undefined>(undefined);
  const [notice, setNotice] = useState<string | undefined>(undefined);

  const rolesQuery = useQuery({
    queryKey: ["roles"],
    queryFn: () => requestJsonList<RoleDto>("/_press/api/roles"),
  });

  function resetForm(): void {
    setEditing(undefined);
    setName("");
    setDescription("");
    setPermissions([]);
  }

  function beginEdit(role: RoleDto): void {
    setEditing(role);
    setName(role.name);
    setDescription(role.description ?? "");
    setPermissions(role.permissions);
    setActionError(undefined);
    setNotice(undefined);
  }

  function togglePermission(key: string, checked: boolean): void {
    setPermissions((current) =>
      checked ? [...new Set([...current, key])] : current.filter((item) => item !== key),
    );
  }

  const saveMutation = useMutation({
    mutationFn: () => {
      const body = { name, description: description.trim(), permissions };
      if (editing) {
        return requestJson<{ role: RoleDto }>(
          `/_press/api/roles/${encodeURIComponent(editing.id)}`,
          {
            method: "PATCH",
            headers: { "content-type": "application/json" },
            body: JSON.stringify(body),
          },
        );
      }
      return requestJson<{ role: RoleDto }>("/_press/api/roles", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify(body),
      });
    },
    onSuccess: () => {
      setActionError(undefined);
      setNotice(m.roles_saved({}, { locale }));
      resetForm();
      void queryClient.invalidateQueries({ queryKey: ["roles"] });
    },
    onError: (error) => {
      setNotice(undefined);
      setActionError(error instanceof ApiError ? error.code : "unavailable");
    },
  });

  const deleteMutation = useMutation({
    mutationFn: (id: string) =>
      requestJson<void>(`/_press/api/roles/${encodeURIComponent(id)}`, { method: "DELETE" }),
    onSuccess: () => {
      setActionError(undefined);
      setNotice(m.roles_deleted({}, { locale }));
      resetForm();
      void queryClient.invalidateQueries({ queryKey: ["roles"] });
    },
    onError: (error) => {
      setNotice(undefined);
      setActionError(error instanceof ApiError ? error.code : "unavailable");
    },
  });

  function onSaveSubmit(event: FormEvent<HTMLFormElement>): void {
    event.preventDefault();
    saveMutation.mutate();
  }

  function onDelete(role: RoleDto): void {
    if (!window.confirm(m.roles_delete_confirm({}, { locale }))) return;
    deleteMutation.mutate(role.id);
  }

  return (
    <div className={styles.column}>
      <PanelBoundary locale={locale}>
        <Panel
          title={
            editing ? m.roles_edit_heading({}, { locale }) : m.roles_create_heading({}, { locale })
          }
        >
          <form className={styles.form} onSubmit={onSaveSubmit} noValidate>
            <TextField
              name="roleName"
              label={m.roles_name({}, { locale })}
              value={name}
              onChange={(e) => setName(e.target.value)}
            />
            <TextField
              name="roleDescription"
              label={m.roles_description({}, { locale })}
              value={description}
              onChange={(e) => setDescription(e.target.value)}
            />
            <div className={styles.permissions}>
              <p className={styles.label}>{m.roles_permissions({}, { locale })}</p>
              {GROUPS.map((group) => (
                <fieldset key={group.id} className={styles.group}>
                  <legend className={styles.legend}>{group.label(locale)}</legend>
                  {group.permissions.map((key) => (
                    <label key={key} className={styles.choice}>
                      <input
                        type="checkbox"
                        checked={permissions.includes(key)}
                        onChange={(e) => togglePermission(key, e.target.checked)}
                      />
                      <span>{permissionLabel(key, locale)}</span>
                    </label>
                  ))}
                </fieldset>
              ))}
            </div>
            <div className={styles.actions}>
              <Button type="submit" disabled={saveMutation.isPending}>
                {editing ? m.roles_save({}, { locale }) : m.roles_create({}, { locale })}
              </Button>
              {editing ? (
                <Button type="button" variant="secondary" onClick={resetForm}>
                  {m.roles_cancel({}, { locale })}
                </Button>
              ) : null}
              {notice ? (
                <p className={styles.notice} role="status">
                  {notice}
                </p>
              ) : null}
            </div>
            {actionError ? (
              <p className={styles.error} role="alert">
                {errorMessage(actionError, locale)}
              </p>
            ) : null}
          </form>
        </Panel>
      </PanelBoundary>

      <PanelBoundary locale={locale}>
        <Panel title={m.roles_list_heading({}, { locale })}>
          {rolesQuery.isLoading ? (
            <LoadingState locale={locale} />
          ) : rolesQuery.isError ? (
            <ErrorState
              title={m.roles_error_load({}, { locale })}
              body={m.panel_error_body({}, { locale })}
            />
          ) : (
            <ul className={styles.list}>
              {(rolesQuery.data ?? []).map((role) => (
                <li key={role.id} className={styles.item}>
                  <div className={styles.meta}>
                    <p className={styles.name}>
                      {roleLabel(role, locale)}
                      {role.builtIn ? (
                        <span className={styles.badge}>{m.roles_built_in({}, { locale })}</span>
                      ) : null}
                    </p>
                    {role.description ? <p className={styles.detail}>{role.description}</p> : null}
                    <p className={styles.detail}>
                      {role.permissions.map((key) => permissionLabel(key, locale)).join(", ")}
                    </p>
                  </div>
                  {role.builtIn ? null : (
                    <div className={styles.actions}>
                      <Button
                        type="button"
                        variant="secondary"
                        aria-label={`${m.roles_edit({}, { locale })}: ${roleLabel(role, locale)}`}
                        onClick={() => beginEdit(role)}
                      >
                        {m.roles_edit({}, { locale })}
                      </Button>
                      <Button
                        type="button"
                        variant="secondary"
                        aria-label={`${m.roles_delete({}, { locale })}: ${roleLabel(role, locale)}`}
                        disabled={deleteMutation.isPending}
                        onClick={() => onDelete(role)}
                      >
                        {m.roles_delete({}, { locale })}
                      </Button>
                    </div>
                  )}
                </li>
              ))}
            </ul>
          )}
        </Panel>
      </PanelBoundary>
    </div>
  );
}

export function RolesPage({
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
        currentPath="/_press/roles"
        permissions={permissions}
        title={(activeLocale) => m.roles_title({}, { locale: activeLocale })}
      >
        {(activeLocale) => <RolesContent locale={activeLocale} />}
      </DashboardShell>
    </QueryClientProvider>
  );
}
