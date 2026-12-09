import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft, ExternalLink } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { ActionForm } from "@/components/forms/action-form";
import { CheckboxField, TextArea, TextField } from "@/components/forms/fields";
import { PageHeader, Panel, formatDateTime } from "@/components/portal/ui";
import { requireAdmin } from "@/server/auth/session";
import { getPracticeForReview } from "@/server/admin/verification";
import { approvePracticeAction, rejectPracticeAction } from "../../actions";

export const metadata = { title: "Review practice" };

const LOOKUP_URL = "https://www.dental.nv.gov/licensee-look-up--certification/";

export default async function ReviewPracticePage({ params }: PageProps<"/admin/verifications/[id]">) {
  await requireAdmin("dentists.manage");
  const { id } = await params;
  const d = await getPracticeForReview(id);
  if (!d) notFound();
  const unverified = d.providers.filter((p) => p.verificationStatus !== "VERIFIED");

  return (
    <>
      <Link href="/admin/verifications" className="inline-flex items-center gap-1.5 text-sm font-bold text-brand-600 hover:underline">
        <ArrowLeft className="size-4" aria-hidden /> Queue
      </Link>
      <PageHeader title={d.practiceName} description={`Status: ${d.status.replace("_", " ").toLowerCase()} · verification: ${d.verificationStatus.toLowerCase()}`} />

      <div className="grid gap-6 xl:grid-cols-2">
        <Panel title="Practice details">
          <dl className="space-y-2 text-sm">
            <div><dt className="inline font-semibold text-ink-muted">Phone: </dt><dd className="inline">{d.phone ?? "—"}</dd></div>
            <div><dt className="inline font-semibold text-ink-muted">Website: </dt><dd className="inline">{d.website ?? "—"}</dd></div>
            <div><dt className="inline font-semibold text-ink-muted">Account: </dt><dd className="inline">{d.members.map((m) => `${m.user.firstName ?? ""} ${m.user.lastName ?? ""} <${m.user.email}> (${m.role.toLowerCase()})`).join("; ")}</dd></div>
            {d.locations.map((l) => (
              <div key={l.id}><dt className="inline font-semibold text-ink-muted">{l.isPrimary ? "Main office" : "Office"}: </dt><dd className="inline">{l.addressLine1}{l.addressLine2 ? `, ${l.addressLine2}` : ""}, {l.city}, NV {l.zip}</dd></div>
            ))}
            <div><dt className="inline font-semibold text-ink-muted">Services: </dt><dd className="inline">{d.services.map((s) => s.service.name).join(", ") || "—"}</dd></div>
            <div><dt className="inline font-semibold text-ink-muted">Insurance (practice-provided): </dt><dd className="inline">{d.insurance.map((i) => i.insurancePlan.name).join(", ") || "None listed"}</dd></div>
            {d.agreements.map((a) => (
              <div key={a.id}><dt className="inline font-semibold text-ink-muted">Accepted: </dt><dd className="inline">{a.document} v{a.version} on {formatDateTime(a.acceptedAt)}</dd></div>
            ))}
          </dl>
        </Panel>

        <Panel title="How to verify" description="Look up each dentist by name and license number on the Nevada board's site. Confirm the license is active, the name matches, and note the expiry date.">
          <a href={LOOKUP_URL} target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-1.5 font-bold text-brand-600 hover:underline">
            Open the NV State Board of Dental Examiners license lookup <ExternalLink className="size-4" aria-hidden />
          </a>
          <p className="mt-3 text-sm text-ink-muted">Also check that listed specialties (e.g. orthodontics) match a specialty license or permit.</p>
        </Panel>
      </div>

      <Panel title="Approve">
        <ActionForm action={approvePracticeAction} submitLabel={d.verificationStatus === "VERIFIED" ? "Verify new licenses" : "Approve and publish practice"}>
          <input type="hidden" name="dentistId" value={d.id} />
          <ul className="space-y-4">
            {d.providers.map((p) => (
              <li key={p.id} className="rounded-2xl border border-line p-4">
                <div className="flex flex-wrap items-center gap-2">
                  <p className="font-bold text-navy">
                    {p.fullName}
                    {p.credentials && `, ${p.credentials}`}
                  </p>
                  <span className="text-sm text-ink-muted">License {p.licenseNumber ?? "not provided"} ({p.licenseState})</span>
                  {p.specialty && <Badge>{p.specialty}</Badge>}
                  {p.verificationStatus === "VERIFIED" && <Badge variant="teal">Verified {formatDateTime(p.verifiedAt)}</Badge>}
                </div>
                {p.verificationStatus !== "VERIFIED" && (
                  <div className="mt-3 grid items-end gap-4 sm:grid-cols-[1fr_220px]">
                    <CheckboxField name={`license.${p.id}`} label="I confirmed this license is active on the Nevada board's lookup and the name matches." />
                    <TextField name={`expires.${p.id}`} label="License expires" type="date" optional />
                  </div>
                )}
              </li>
            ))}
          </ul>
          {unverified.length === 0 && <p className="text-sm text-ink-muted">All licenses are already verified.</p>}
          <TextArea name="notes" label="Internal notes" optional rows={3} hint="Only admins see these." />
        </ActionForm>
      </Panel>

      {d.verificationStatus === "PENDING" && (
        <Panel title="Send back to the practice" description="Use this if something doesn't match. The practice sees your message and can resubmit.">
          <ActionForm action={rejectPracticeAction} submitLabel="Send back" submitVariant="outline">
            <input type="hidden" name="dentistId" value={d.id} />
            <TextArea name="message" label="Message to the practice" rows={3} />
          </ActionForm>
        </Panel>
      )}
    </>
  );
}
