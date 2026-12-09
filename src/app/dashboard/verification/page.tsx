import Link from "next/link";
import { BadgeCheck, CheckCircle2, Circle, Clock } from "lucide-react";
import { ActionForm } from "@/components/forms/action-form";
import { PageHeader, Panel, formatDateTime } from "@/components/portal/ui";
import { canManagePractice, requirePractice } from "@/server/auth/practice";
import { getPracticeSummary } from "@/server/portal/practice";
import { submitForReviewAction } from "../actions";

export const metadata = { title: "Verification" };

const WHAT_WE_CHECK = [
  "Each dentist's Nevada dental license is active and in good standing (Nevada State Board of Dental Examiners).",
  "The practice name, address and phone number match public records.",
  "The services you list are within your dentists' licenses and specialties.",
  "Insurance you list is labeled “practice-provided” until we confirm it with you.",
];

export default async function VerificationPage() {
  const ctx = await requirePractice();
  const s = await getPracticeSummary(ctx);
  const v = s.verificationStatus;

  return (
    <>
      <PageHeader title="Verification" description="Every practice is verified before patients can find it. This protects patients and keeps the network trustworthy." />

      <Panel>
        {v === "VERIFIED" ? (
          <div className="flex items-start gap-4">
            <BadgeCheck className="size-10 shrink-0 text-teal" aria-hidden />
            <div>
              <h2 className="text-xl font-extrabold">Your practice is verified</h2>
              <p className="mt-1 text-ink-muted">Verified {formatDateTime(s.verifiedAt)}. If you add a dentist or change a license number, we&apos;ll check it again.</p>
            </div>
          </div>
        ) : v === "PENDING" ? (
          <div className="flex items-start gap-4">
            <Clock className="size-10 shrink-0 text-brand-600" aria-hidden />
            <div>
              <h2 className="text-xl font-extrabold">We&apos;re reviewing your practice</h2>
              <p className="mt-1 text-ink-muted">Submitted {formatDateTime(s.verificationSubmittedAt)}. Reviews usually take up to 2 business days. We&apos;ll contact you if we need anything.</p>
            </div>
          </div>
        ) : (
          <>
            <h2 className="text-xl font-extrabold">{v === "REJECTED" ? "Update your details and resubmit" : "Get your practice verified"}</h2>
            {v === "REJECTED" && s.reviewMessage && <p className="mt-3 rounded-2xl bg-warning-bg px-4 py-3 text-sm text-warning">Message from our team: {s.reviewMessage}</p>}
            <p className="mt-2 text-ink-muted">Finish these items, then submit. (Insurance is optional.)</p>
            <ul className="mt-5 space-y-1">
              {s.checklist.map((c) => (
                <li key={c.key}>
                  <Link href={c.href} className="-mx-3 flex items-center gap-3 rounded-xl px-3 py-2.5 hover:bg-sky">
                    {c.done ? <CheckCircle2 className="size-5 shrink-0 text-teal" aria-label="Done" /> : <Circle className="size-5 shrink-0 text-line" aria-label="To do" />}
                    <span className={c.done ? "text-ink-muted" : "font-semibold text-navy"}>{c.label}</span>
                  </Link>
                </li>
              ))}
            </ul>
            {canManagePractice(ctx) && (
              <div className="mt-6">
                <ActionForm action={submitForReviewAction} submitLabel="Submit for verification" />
              </div>
            )}
          </>
        )}
      </Panel>

      <Panel title="What we check">
        <ul className="space-y-3">
          {WHAT_WE_CHECK.map((w) => (
            <li key={w} className="flex gap-3">
              <CheckCircle2 className="mt-0.5 size-5 shrink-0 text-brand-600" aria-hidden /> {w}
            </li>
          ))}
        </ul>
      </Panel>
    </>
  );
}
