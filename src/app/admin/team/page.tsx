import { ActionForm } from "@/components/forms/action-form";
import { CheckboxField, SelectField, TextField } from "@/components/forms/fields";
import { PageHeader, Panel, formatDateTime } from "@/components/portal/ui";
import { StatusText } from "@/components/admin/list";
import { requireAdmin } from "@/server/auth/session";
import { getDb } from "@/server/db";
import { ADMIN_ROLE_LABELS } from "@/lib/permissions";
import { createAdminAction, resetTwoStepAction, updateAdminAction } from "../actions";

export const metadata = { title: "Admin team" };

const ROLE_OPTIONS = (Object.keys(ADMIN_ROLE_LABELS) as (keyof typeof ADMIN_ROLE_LABELS)[]).map((r) => ({ value: r, label: ADMIN_ROLE_LABELS[r].label }));

export default async function TeamPage() {
  const me = await requireAdmin("team.manage");
  const db = await getDb();
  const admins = await db.user.findMany({ where: { role: "ADMIN" }, orderBy: { createdAt: "asc" }, include: { credential: { select: { totpEnabledAt: true } } } });

  return (
    <>
      <PageHeader title="Admin team" description="Give each person only the access they need." />
      <Panel title="Roles">
        <ul className="space-y-2 text-sm">
          {Object.values(ADMIN_ROLE_LABELS).map((r) => (
            <li key={r.label}>
              <strong className="text-navy">{r.label}:</strong> {r.description}
            </li>
          ))}
        </ul>
      </Panel>
      <div className="space-y-4">
        {admins.map((a) => (
          <Panel key={a.id}>
            <div className="mb-4 flex flex-wrap items-center gap-2">
              <h2 className="text-lg font-extrabold">
                {a.firstName} {a.lastName}
              </h2>
              <span className="text-sm text-ink-muted">
                {a.email}
                {a.lastLoginAt && ` · last sign-in ${formatDateTime(a.lastLoginAt)}`}
              </span>
              {a.status !== "ACTIVE" && <StatusText tone="bad">No access</StatusText>}
              {a.id === me.id && <StatusText>You</StatusText>}
              {a.credential?.totpEnabledAt ? <StatusText tone="good">Two-step on</StatusText> : <StatusText tone="warn">Two-step not set up</StatusText>}
            </div>
            {a.id !== me.id && (
              <ActionForm action={updateAdminAction} submitLabel="Save" submitVariant="outline" idPrefix={`${a.id}-`}>
                <input type="hidden" name="userId" value={a.id} />
                <div className="flex flex-wrap items-end gap-6">
                  <SelectField name="adminRole" label="Role" defaultValue={a.adminRole ?? "ANALYST"} options={ROLE_OPTIONS} className="w-56" />
                  <CheckboxField name="active" label="Can sign in" defaultChecked={a.status === "ACTIVE"} />
                </div>
              </ActionForm>
            )}
            {a.id !== me.id && a.credential?.totpEnabledAt && (
              <ActionForm
                action={resetTwoStepAction}
                submitLabel="Reset two-step sign-in"
                submitVariant="ghost"
                idPrefix={`r-${a.id}-`}
                className="mt-3"
                confirm="Reset this person's two-step sign-in? They'll be signed out and must set it up again."
              >
                <input type="hidden" name="userId" value={a.id} />
              </ActionForm>
            )}
          </Panel>
        ))}
      </div>
      <Panel title="Add an admin" description="Set a temporary password and share it privately. They can change it after signing in.">
        <ActionForm action={createAdminAction} submitLabel="Add admin" idPrefix="new-">
          <div className="grid gap-4 sm:grid-cols-2">
            <TextField name="firstName" label="First name" />
            <TextField name="lastName" label="Last name" />
          </div>
          <div className="grid gap-4 sm:grid-cols-2">
            <TextField name="email" label="Email" type="email" />
            <SelectField name="adminRole" label="Role" defaultValue="OPERATIONS" options={ROLE_OPTIONS} />
          </div>
          <TextField name="password" label="Temporary password" type="text" autoComplete="off" hint="At least 10 characters, with a number or symbol." className="max-w-md" />
        </ActionForm>
      </Panel>
    </>
  );
}
