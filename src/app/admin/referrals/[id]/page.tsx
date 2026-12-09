import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft, Eye, Lock } from "lucide-react";
import { ActionForm } from "@/components/forms/action-form";
import { CheckboxField, TextField } from "@/components/forms/fields";
import { PageHeader, Panel, formatDate, formatDateTime, paymentLabel, urgencyLabel } from "@/components/portal/ui";
import { StatusText, enumLabel, statusTone } from "@/components/admin/list";
import { Button } from "@/components/ui/button";
import { requireAdmin } from "@/server/auth/session";
import { getReferralAdmin } from "@/server/admin/data";
import { can } from "@/lib/permissions";
import { OUTCOME_LABELS } from "@/lib/referral-status";
import { cancelReferralAction, deletePatientDataAction, offerBackupAction } from "../../actions";

export const metadata = { title: "Referral" };

export default async function ReferralAdminPage({ params, searchParams }: PageProps<"/admin/referrals/[id]">) {
  const admin = await requireAdmin("referrals.view");
  const [{ id }, sp] = await Promise.all([params, searchParams]);
  if (!/^[a-z0-9]{20,40}$/.test(id)) notFound();
  const canSeeIdentity = can(admin.adminRole, "referrals.view_identity");
  const canManage = can(admin.adminRole, "referrals.manage");
  const r = await getReferralAdmin(id, { reveal: sp.reveal === "1" && canSeeIdentity, admin });
  if (!r) notFound();
  const open = !["CANCELLED", "COMPLETED"].includes(r.status);
  const backups = r.matches.filter((m) => m.status === "PROPOSED");

  return (
    <>
      <Link href="/admin/referrals" className="inline-flex items-center gap-1.5 text-sm font-bold text-brand-600 hover:underline">
        <ArrowLeft className="size-4" aria-hidden /> All referrals
      </Link>
      <PageHeader
        title={`${r.reference} · ${r.service.name}`}
        description={<StatusText tone={statusTone(r.status)}>{enumLabel(r.status)}</StatusText>}
      />

      <div className="grid gap-6 xl:grid-cols-2">
        <Panel title="Request">
          <dl className="grid grid-cols-[140px_1fr] gap-y-2 text-sm">
            <dt className="text-ink-muted">Received</dt>
            <dd>{formatDateTime(r.createdAt)}</dd>
            <dt className="text-ink-muted">Timing</dt>
            <dd>{urgencyLabel(r.urgency)}</dd>
            <dt className="text-ink-muted">Payment</dt>
            <dd>{r.insurancePlan ? `Insurance: ${r.insurancePlan.name}` : paymentLabel(r.paymentPreference)}</dd>
            <dt className="text-ink-muted">ZIP</dt>
            <dd>{r.zip}</dd>
            <dt className="text-ink-muted">Type</dt>
            <dd>{enumLabel(r.mode)}</dd>
            {r.source && (
              <>
                <dt className="text-ink-muted">Source</dt>
                <dd>{r.source}</dd>
              </>
            )}
          </dl>
        </Panel>

        <Panel title="Patient">
          {!r.hasPatient ? (
            <p className="text-sm text-ink-muted">The patient chose to contact practices themselves. No contact details were collected.</p>
          ) : r.patientDeleted ? (
            <p className="text-sm text-ink-muted">This patient&apos;s identity details were deleted.</p>
          ) : r.identity ? (
            <dl className="grid grid-cols-[140px_1fr] gap-y-2 text-sm">
              <dt className="text-ink-muted">Name</dt>
              <dd className="font-semibold">
                {r.identity.firstName} {r.identity.lastName}
              </dd>
              <dt className="text-ink-muted">Phone</dt>
              <dd>{r.identity.phone ?? "—"}</dd>
              <dt className="text-ink-muted">Email</dt>
              <dd>{r.identity.email ?? "—"}</dd>
              <dt className="text-ink-muted">Prefers</dt>
              <dd>{r.identity.preferredContact ?? "—"}</dd>
              <dt className="text-ink-muted">Delete by</dt>
              <dd>{formatDate(r.retentionUntil)}</dd>
            </dl>
          ) : canSeeIdentity ? (
            <div className="space-y-3 text-sm">
              <p className="flex items-start gap-2 text-ink-muted">
                <Lock className="mt-0.5 size-4 shrink-0" aria-hidden /> Hidden by default. Showing it is recorded in the access log with your name.
              </p>
              <Button asChild variant="outline" size="sm">
                <Link href={`/admin/referrals/${r.id}?reveal=1`}>
                  <Eye aria-hidden /> Show patient details
                </Link>
              </Button>
            </div>
          ) : (
            <p className="text-sm text-ink-muted">Your admin role can&apos;t see patient details.</p>
          )}
        </Panel>
      </div>

      <Panel title="Matches" description="Ranked by the matching engine. Backups were never shared with the practice.">
        <ul className="divide-y divide-line text-sm">
          {r.matches.map((m) => (
            <li key={m.id} className="flex flex-wrap items-center gap-3 py-3">
              <span className="w-6 font-bold text-ink-muted">#{m.rank}</span>
              <Link href={`/admin/dentists/${m.dentist.id}`} className="min-w-40 flex-1 font-semibold text-navy hover:underline">
                {m.dentist.practiceName}
              </Link>
              <span className="text-ink-muted">
                score {Math.round(m.score)} · {m.distanceMiles?.toFixed(1)} mi
              </span>
              <StatusText tone={m.status === "PROPOSED" ? "neutral" : statusTone(m.status)}>{m.status === "PROPOSED" ? "Backup (not sent)" : enumLabel(m.status)}</StatusText>
              {m.outcome && <span className="text-ink-muted">{OUTCOME_LABELS[m.outcome]}</span>}
              {m.declineReason && <span className="text-ink-muted">“{m.declineReason}”</span>}
            </li>
          ))}
        </ul>
      </Panel>

      {canManage && open && backups.length > 0 && r.hasPatient && !r.patientDeleted && (
        <Panel
          title="Send to a backup practice"
          description="Only after you've spoken with the patient and they agreed to share their details with this specific practice. Their agreement is saved as a consent record."
        >
          <div className="space-y-6">
            {backups.map((m) => (
              <ActionForm key={m.id} action={offerBackupAction} submitLabel={`Send to ${m.dentist.practiceName}`} submitVariant="outline" idPrefix={`${m.id}-`}>
                <input type="hidden" name="matchId" value={m.id} />
                <CheckboxField name="patientAgreed" label={`The patient told me they agree to share their name, contact details and request with ${m.dentist.practiceName}.`} />
              </ActionForm>
            ))}
          </div>
        </Panel>
      )}

      <div className="grid gap-6 xl:grid-cols-2">
        <Panel title="Consent records">
          <ul className="space-y-3 text-sm">
            {r.consentRecords.map((c) => (
              <li key={c.id}>
                <p className="font-semibold text-navy">
                  {enumLabel(c.type)}
                  {c.dentist && ` · ${c.dentist.practiceName}`}
                  <span className="font-normal text-ink-muted">
                    {" "}
                    · {formatDateTime(c.grantedAt)} · v{c.version}
                  </span>
                </p>
                <p className="text-ink-muted">“{c.textSnapshot}”</p>
              </li>
            ))}
            {r.consentRecords.length === 0 && <li className="text-ink-muted">None (no personal details were shared).</li>}
          </ul>
        </Panel>
        <Panel title="History">
          <ol className="space-y-2 text-sm">
            {r.events.map((e) => (
              <li key={e.id} className="flex justify-between gap-4">
                <span className="font-semibold text-navy">
                  {e.type.replaceAll("_", " ")}
                  {e.actor && <span className="font-normal text-ink-muted"> · {e.actor.email}</span>}
                </span>
                <span className="shrink-0 text-ink-muted">{formatDateTime(e.createdAt)}</span>
              </li>
            ))}
          </ol>
        </Panel>
      </div>

      {canManage && (
        <div className="grid gap-6 xl:grid-cols-2">
          {open && (
            <Panel title="Cancel request" description="For example, when the patient asks us to stop. Open offers are withdrawn.">
              <ActionForm action={cancelReferralAction} submitLabel="Cancel request" submitVariant="outline" confirm="Cancel this request?">
                <input type="hidden" name="referralId" value={r.id} />
                <TextField name="reason" label="Reason" optional />
              </ActionForm>
            </Panel>
          )}
          {r.hasPatient && !r.patientDeleted && (
            <Panel title="Delete patient details" description="When a patient asks to be deleted. Removes their name and contact details. The anonymous request stays for statistics.">
              <ActionForm action={deletePatientDataAction} submitLabel="Delete patient details" submitVariant="outline" confirm="Permanently delete this patient's name and contact details?">
                <input type="hidden" name="referralId" value={r.id} />
              </ActionForm>
            </Panel>
          )}
        </div>
      )}
    </>
  );
}
