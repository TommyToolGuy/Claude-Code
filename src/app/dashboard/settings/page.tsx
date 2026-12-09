import { ActionForm } from "@/components/forms/action-form";
import { TextField } from "@/components/forms/fields";
import { PageHeader, Panel } from "@/components/portal/ui";
import { canManagePractice, requirePractice } from "@/server/auth/practice";
import Link from "next/link";
import { getDb } from "@/server/db";
import { changePasswordAction, saveAccountAction, saveAlertPhoneAction, signOutEverywhereAction } from "../actions";

export const metadata = { title: "Account settings" };

const ROLE: Record<string, string> = { OWNER: "Owner", MANAGER: "Manager", STAFF: "Staff" };

export default async function SettingsPage() {
  const ctx = await requirePractice();
  const db = await getDb();
  const alertPhone = (await db.dentist.findUnique({ where: { id: ctx.dentistId }, select: { alertPhone: true } }))?.alertPhone;
  return (
    <>
      <PageHeader title="Account settings" description={`Signed in as ${ctx.user.email} · ${ROLE[ctx.memberRole]} at ${ctx.practiceName}`} />

      <Panel title="Your name">
        <ActionForm action={saveAccountAction}>
          <div className="grid gap-5 sm:grid-cols-2">
            <TextField name="firstName" label="First name" defaultValue={ctx.user.firstName ?? ""} autoComplete="given-name" />
            <TextField name="lastName" label="Last name" defaultValue={ctx.user.lastName ?? ""} autoComplete="family-name" />
          </div>
          <TextField name="email" label="Email" defaultValue={ctx.user.email} disabled hint="To change your sign-in email, contact us." />
        </ActionForm>
      </Panel>

      <Panel title="Change password">
        <ActionForm action={changePasswordAction} submitLabel="Change password">
          <TextField name="current" label="Current password" type="password" autoComplete="current-password" className="max-w-md" />
          <div className="grid gap-5 sm:grid-cols-2">
            <TextField name="password" label="New password" type="password" autoComplete="new-password" hint="At least 10 characters, with a number or symbol." />
            <TextField name="confirm" label="Confirm new password" type="password" autoComplete="new-password" />
          </div>
        </ActionForm>
      </Panel>

      <Panel title="Two-step sign-in" description="A code from your phone each time you sign in. Strongly recommended, because your account can see patient contact details.">
        <p className="text-sm">
          Status: <strong className="text-navy">{ctx.user.twoStepEnabled ? "On" : "Off"}</strong>
        </p>
        <Link href="/account/security" className="mt-3 inline-block font-bold text-brand-600 hover:underline">
          {ctx.user.twoStepEnabled ? "Manage two-step sign-in" : "Set up two-step sign-in"}
        </Link>
      </Panel>

      {canManagePractice(ctx) && (
        <Panel title="New-request text alerts" description="Optional. We text this number when your practice gets a new patient request. Texts never include patient details.">
          <ActionForm action={saveAlertPhoneAction} submitLabel="Save alert number" idPrefix="alert-">
            <TextField name="alertPhone" label="Mobile number" type="tel" defaultValue={alertPhone ?? ""} optional className="max-w-xs" hint="Leave empty to turn alerts off. Reply STOP to any alert to opt out." />
          </ActionForm>
        </Panel>
      )}

      <Panel title="Signed-in devices" description="Lost a phone or used a shared computer? Sign out everywhere else.">
        <ActionForm action={signOutEverywhereAction} submitLabel="Sign out of other devices" submitVariant="outline" />
      </Panel>
    </>
  );
}
