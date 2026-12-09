import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft, Lock, Mail, MessageSquare, Phone } from "lucide-react";
import { ActionForm } from "@/components/forms/action-form";
import { SelectField } from "@/components/forms/fields";
import { MatchStatusPill, PageHeader, Panel, formatDateTime, paymentLabel, timeLeft, urgencyLabel } from "@/components/portal/ui";
import { requirePractice } from "@/server/auth/practice";
import { getPracticeReferral } from "@/server/portal/referrals";
import { DECLINE_REASONS, OUTCOME_LABELS } from "@/lib/referral-status";
import { acceptReferralAction, declineReferralAction, updateOutcomeAction } from "../../actions";

export const metadata = { title: "Referral" };

const EVENT_LABELS: Record<string, string> = {
  submitted: "Patient sent the request",
  offered: "Sent to your practice",
  accepted: "Accepted",
  declined: "Declined",
  expired: "Expired without an answer",
  outcome_updated: "Status updated",
};

const CONTACT_LABEL: Record<string, string> = { phone: "Phone call", sms: "Text message", email: "Email" };

function Row({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div className="grid gap-1 py-3 sm:grid-cols-[180px_1fr]">
      <dt className="text-sm font-semibold text-ink-muted">{label}</dt>
      <dd className="font-semibold text-navy">{children}</dd>
    </div>
  );
}

export default async function ReferralDetailPage({ params }: PageProps<"/dashboard/referrals/[id]">) {
  const ctx = await requirePractice();
  const { id } = await params;
  if (!/^[a-z0-9]{20,40}$/.test(id)) notFound();
  const m = await getPracticeReferral(ctx, id);
  if (!m) notFound();
  const r = m.referral;

  return (
    <>
      <Link href="/dashboard/referrals" className="inline-flex items-center gap-1.5 text-sm font-bold text-brand-600 hover:underline">
        <ArrowLeft className="size-4" aria-hidden /> Back to inbox
      </Link>
      <PageHeader title={r.service.name} description={`Request ${r.reference} · received ${formatDateTime(m.offeredAt)}`} actions={<MatchStatusPill status={m.status} outcome={m.outcome} />} />

      <div className="grid gap-6 xl:grid-cols-[1.4fr_1fr]">
        <div className="space-y-6">
          <Panel title="What the patient needs">
            <dl className="divide-y divide-line">
              <Row label="Type of care">{r.service.name}</Row>
              <Row label="Timing">{urgencyLabel(r.urgency)}</Row>
              <Row label="Payment">{r.insurancePlan ? `Insurance: ${r.insurancePlan.name}` : paymentLabel(r.paymentPreference)}</Row>
              <Row label="Patient ZIP">
                {r.zip}
                {m.distanceMiles != null && <span className="font-normal text-ink-muted"> · about {m.distanceMiles.toFixed(1)} miles from {m.location.name ?? `your ${m.location.city} office`}</span>}
              </Row>
              <Row label="Request type">{r.mode === "MULTIPLE" ? "Patient asked to hear from up to 3 practices" : "Sent only to your practice"}</Row>
            </dl>
          </Panel>

          {m.patient ? (
            <Panel title="Patient contact" description="Use these details only to help this patient schedule the care they asked for.">
              <dl className="divide-y divide-line">
                <Row label="Name">
                  {m.patient.firstName} {m.patient.lastName}
                </Row>
                <Row label="Prefers">{CONTACT_LABEL[m.patient.preferredContact ?? ""] ?? "Not specified"}</Row>
                {m.patient.phone && (
                  <Row label="Phone">
                    <span className="flex flex-wrap gap-4">
                      <a href={`tel:${m.patient.phone.replace(/\D/g, "")}`} className="inline-flex items-center gap-1.5 text-brand-600 hover:underline">
                        <Phone className="size-4" aria-hidden /> {m.patient.phone}
                      </a>
                      {m.patient.preferredContact === "sms" && (
                        <a href={`sms:${m.patient.phone.replace(/\D/g, "")}`} className="inline-flex items-center gap-1.5 text-brand-600 hover:underline">
                          <MessageSquare className="size-4" aria-hidden /> Text
                        </a>
                      )}
                    </span>
                  </Row>
                )}
                {m.patient.email && (
                  <Row label="Email">
                    <a href={`mailto:${m.patient.email}`} className="inline-flex items-center gap-1.5 text-brand-600 hover:underline">
                      <Mail className="size-4" aria-hidden /> {m.patient.email}
                    </a>
                  </Row>
                )}
              </dl>
              <p className="mt-4 text-xs text-ink-muted">Viewing these details is recorded in the access log.</p>
            </Panel>
          ) : m.status === "OFFERED" ? (
            <div className="flex items-start gap-3 rounded-2xl bg-sky px-5 py-4 text-sm text-navy">
              <Lock className="mt-0.5 size-5 shrink-0" aria-hidden />
              <p>The patient&apos;s name and contact details appear here after you accept. The patient agreed to share them with your practice.</p>
            </div>
          ) : null}
        </div>

        <div className="space-y-6">
          {m.status === "OFFERED" && (
            <Panel title="Can you help this patient?" description={m.expiresAt ? `Please answer by ${formatDateTime(m.expiresAt)} (${timeLeft(m.expiresAt)}).` : undefined}>
              <ActionForm action={acceptReferralAction} submitLabel="Accept request" hideSubmit={false} className="space-y-3">
                <input type="hidden" name="matchId" value={m.id} />
              </ActionForm>
              <details className="mt-6 border-t border-line pt-5">
                <summary className="cursor-pointer text-sm font-bold text-navy">Can&apos;t take this one? Decline</summary>
                <ActionForm action={declineReferralAction} submitLabel="Decline request" submitVariant="outline" className="mt-4" confirm="Decline this request? This can't be undone.">
                  <input type="hidden" name="matchId" value={m.id} />
                  <SelectField name="reason" label="Reason" options={[{ value: "", label: "Choose a reason" }, ...DECLINE_REASONS.map((d) => ({ value: d, label: d }))]} />
                </ActionForm>
              </details>
            </Panel>
          )}

          {m.status === "ACCEPTED" && (
            <Panel title="Update status" description="Let us know how it went. This helps us improve matches. It never changes what you pay.">
              <ActionForm action={updateOutcomeAction} submitLabel="Update status">
                <input type="hidden" name="matchId" value={m.id} />
                <SelectField
                  name="outcome"
                  label="Status"
                  defaultValue={m.outcome ?? "CONTACTED"}
                  options={Object.entries(OUTCOME_LABELS).map(([value, label]) => ({ value, label }))}
                />
              </ActionForm>
            </Panel>
          )}

          {m.status === "DECLINED" && (
            <Panel title="Declined">
              <p className="text-ink-muted">Reason: {m.declineReason ?? "Not given"}</p>
            </Panel>
          )}
          {m.status === "EXPIRED" && (
            <Panel title="Expired">
              <p className="text-ink-muted">This request wasn&apos;t answered before its deadline, so the patient&apos;s details were not shared.</p>
            </Panel>
          )}

          <Panel title="History">
            <ol className="space-y-3 text-sm">
              {m.events.map((e, i) => (
                <li key={i} className="flex justify-between gap-4">
                  <span className="font-semibold text-navy">
                    {EVENT_LABELS[e.type] ?? (e.type === "status_changed" ? "Request status changed" : e.type)}
                    {e.type === "outcome_updated" && e.data && typeof e.data === "object" && "to" in e.data && (
                      <span className="font-normal text-ink-muted">: {OUTCOME_LABELS[(e.data as { to: keyof typeof OUTCOME_LABELS }).to]}</span>
                    )}
                  </span>
                  <span className="shrink-0 text-ink-muted">{formatDateTime(e.createdAt)}</span>
                </li>
              ))}
            </ol>
          </Panel>
        </div>
      </div>
    </>
  );
}
