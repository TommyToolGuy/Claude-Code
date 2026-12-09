import Link from "next/link";
import { ExternalLink } from "lucide-react";
import { ActionForm } from "@/components/forms/action-form";
import { SelectField, TextArea, TextField } from "@/components/forms/fields";
import { PageHeader, Panel } from "@/components/portal/ui";
import { Button } from "@/components/ui/button";
import { canManagePractice, requirePractice } from "@/server/auth/practice";
import { getProfile } from "@/server/portal/practice";
import { fromTriState } from "@/lib/dentist-forms";
import { saveProfileAction, setPausedAction } from "../actions";

export const metadata = { title: "Practice profile" };

const TRI = (yes: string, no: string) => [
  { value: "unknown", label: "Prefer not to say" },
  { value: "yes", label: yes },
  { value: "no", label: no },
];

export default async function ProfilePage() {
  const ctx = await requirePractice();
  const p = await getProfile(ctx);
  const canEdit = canManagePractice(ctx);
  const live = p.status === "ACTIVE" || p.status === "PAUSED";

  return (
    <>
      <PageHeader
        title="Practice profile"
        description="This is what patients see on your profile page. Keep it accurate. Don't describe your practice as the best or top practice; Nevada advertising rules restrict superiority claims."
        actions={
          live ? (
            <Button asChild variant="outline" size="sm">
              <Link href={`/dentists/${ctx.slug}`} target="_blank">
                View public profile <ExternalLink aria-hidden />
              </Link>
            </Button>
          ) : null
        }
      />
      {!canEdit && <p className="rounded-2xl bg-warning-bg px-4 py-3 text-sm font-semibold text-warning">Only practice owners and managers can edit the profile.</p>}

      <Panel>
        <ActionForm action={saveProfileAction} submitLabel="Save profile">
          <fieldset disabled={!canEdit} className="space-y-5">
            <TextField name="practiceName" label="Practice name" defaultValue={p.practiceName} required />
            <TextArea
              name="description"
              label="About your practice"
              optional
              defaultValue={p.description ?? ""}
              hint="2 to 4 sentences: who you care for, what makes visits comfortable, languages spoken. Up to 1,500 characters."
              maxLength={1500}
            />
            <div className="grid gap-5 sm:grid-cols-2">
              <TextField name="phone" label="Main phone" type="tel" defaultValue={p.phone ?? ""} required />
              <TextField name="email" label="Public email" type="email" optional defaultValue={p.email ?? ""} />
            </div>
            <div className="grid gap-5 sm:grid-cols-2">
              <TextField name="website" label="Website" optional defaultValue={p.website ?? ""} />
              <TextField name="languages" label="Languages spoken" optional defaultValue={p.languages.join(", ")} hint="Separate with commas, e.g. English, Spanish" />
            </div>
            <div className="grid gap-5 sm:grid-cols-2">
              <SelectField name="acceptsSelfPay" label="Patients without insurance" defaultValue={fromTriState(p.acceptsSelfPay)} options={TRI("We welcome self-pay patients", "We don't take self-pay patients")} />
              <SelectField name="offersMembershipPlan" label="In-office savings plan" defaultValue={fromTriState(p.offersMembershipPlan)} options={TRI("We offer one", "We don't offer one")} />
            </div>
            <TextField
              name="monthlyReferralCapacity"
              label="New patient requests per month"
              type="number"
              min={1}
              max={500}
              defaultValue={p.monthlyReferralCapacity ?? 20}
              hint="We stop sending requests once you reach this number each month. It's your capacity, not something you pay for."
              className="max-w-xs"
            />
          </fieldset>
        </ActionForm>
      </Panel>

      {live && canEdit && (
        <Panel id="availability" title={p.status === "PAUSED" ? "New requests are paused" : "Pause new requests"} description="Going on vacation or fully booked? Pause new requests. Your profile stays visible and you can resume any time.">
          <ActionForm action={setPausedAction} submitLabel={p.status === "PAUSED" ? "Resume new requests" : "Pause new requests"} submitVariant={p.status === "PAUSED" ? "primary" : "outline"}>
            <input type="hidden" name="pause" value={p.status === "PAUSED" ? "0" : "1"} />
          </ActionForm>
        </Panel>
      )}
    </>
  );
}
