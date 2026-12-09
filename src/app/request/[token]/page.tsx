import type { Metadata } from "next";
import Link from "next/link";
import { CircleCheckBig, Clock, FlaskConical, Lock, MapPin, Phone, ShieldCheck, Trash2, XCircle } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Container } from "@/components/ui/section";
import { ActionForm } from "@/components/forms/action-form";
import { CheckboxField } from "@/components/forms/fields";
import { formatDate, formatDateTime } from "@/components/portal/ui";
import { siteConfig } from "@/config/site";
import { getPatientRequest, resolvePatientToken, type PatientRequest } from "@/server/patient-access";
import { shareConsentText } from "@/content/consent";
import { cancelMyRequestAction, chooseBackupAction, deleteMyDataAction } from "../actions";

// Private page: never indexed, and the link isn't passed on to other sites.
export const metadata: Metadata = { title: "Your request", robots: { index: false, follow: false }, referrer: "no-referrer" };

const STATUS: Record<string, string> = {
  OFFERED: "Waiting for the practice",
  ACCEPTED: "Accepted: they'll contact you",
  DECLINED: "Couldn't take your request",
  EXPIRED: "Didn't answer in time",
  WITHDRAWN: "Withdrawn",
};

export default async function PatientRequestPage({ params }: PageProps<"/request/[token]">) {
  const { token } = await params;
  const access = await resolvePatientToken(token);
  const r = access ? await getPatientRequest(access.referralId) : null;

  return (
    <section className="bg-sky py-14 md:py-20">
      <Container className="max-w-3xl">{r ? <RequestView r={r} token={token} /> : <Expired />}</Container>
    </section>
  );
}

function Expired() {
  return (
    <Card className="p-10 text-center">
      <h1 className="text-3xl font-extrabold">This link has expired or isn&apos;t valid</h1>
      <p className="mt-3 text-ink-muted">
        For your privacy, request links stop working after 60 days or once you delete your information. Call us at{" "}
        <a href={siteConfig.phoneHref} className="font-bold text-navy">
          {siteConfig.phone}
        </a>{" "}
        and we&apos;ll help.
      </p>
      <Button asChild className="mt-6">
        <Link href="/find-a-dentist">Start a new search</Link>
      </Button>
    </Card>
  );
}

const tel = (p?: string | null) => (p ? `tel:+1${p.replace(/\D/g, "")}` : undefined);

function RequestView({ r, token }: { r: PatientRequest; token: string }) {
  const deleted = Boolean(r.patient?.deletedAt);
  const cancelled = r.status === "CANCELLED";
  return (
    <div className="space-y-6">
      <div className="text-center">
        <p className="inline-block rounded-full bg-white px-4 py-1.5 text-sm font-bold text-navy ring-1 ring-line">
          Reference: <span className="font-mono tracking-wider">{r.reference}</span>
        </p>
        <h1 className="mt-4 text-4xl font-extrabold">Your request</h1>
        <p className="mt-2 text-ink-muted">
          {r.service.name} · sent {formatDateTime(r.createdAt)}
        </p>
        {cancelled && <p className="mt-3 font-semibold text-danger">This request was cancelled.</p>}
      </div>

      {r.canChoose && (
        <Card className="border-brand/40 p-6 md:p-8">
          <h2 className="text-2xl font-extrabold">Choose another practice</h2>
          <p className="mt-2 text-ink-muted">
            The practice you picked couldn&apos;t take your request. These practices also match what you asked for. We haven&apos;t shared anything with them, and we only will if you choose
            one.
          </p>
          <ul className="mt-6 space-y-5">
            {r.backups.map((m) => (
              <li key={m.id} className="rounded-2xl border border-line p-5">
                <PracticeHeading m={m} />
                <ActionForm action={chooseBackupAction} submitLabel={`Send my request to ${m.dentist.practiceName}`} idPrefix={`b-${m.id}-`} className="mt-4">
                  <input type="hidden" name="token" value={token} />
                  <input type="hidden" name="matchId" value={m.id} />
                  <CheckboxField name="agree" label={shareConsentText([m.dentist.practiceName])} />
                </ActionForm>
              </li>
            ))}
          </ul>
        </Card>
      )}

      <Card className="p-6 md:p-8">
        <h2 className="flex items-center gap-2 text-xl font-extrabold">
          <ShieldCheck className="size-5 text-brand-600" aria-hidden="true" /> Who has your information
        </h2>
        {r.shared.length === 0 ? (
          <p className="mt-3 text-ink-muted">No practice has received your details.</p>
        ) : (
          <ul className="mt-4 space-y-4">
            {r.shared.map((m) => {
              const phone = m.location.phone ?? m.dentist.phone;
              return (
                <li key={m.id} className="rounded-2xl border border-line p-5">
                  <PracticeHeading m={m} />
                  <p className="mt-2 flex items-center gap-2 text-sm font-semibold text-navy">
                    {m.status === "ACCEPTED" ? (
                      <CircleCheckBig className="size-4 text-teal" aria-hidden="true" />
                    ) : m.status === "OFFERED" ? (
                      <Clock className="size-4 text-brand-600" aria-hidden="true" />
                    ) : (
                      <XCircle className="size-4 text-ink-muted" aria-hidden="true" />
                    )}
                    {STATUS[m.status] ?? m.status}
                    {m.offeredAt && <span className="font-normal text-ink-muted">· shared {formatDate(m.offeredAt)}</span>}
                  </p>
                  {m.status === "ACCEPTED" && phone && (
                    <Button asChild size="sm" variant="outline" className="mt-3">
                      <a href={tel(phone)}>
                        <Phone aria-hidden="true" /> Call {phone}
                      </a>
                    </Button>
                  )}
                </li>
              );
            })}
          </ul>
        )}
        <p className="mt-4 text-sm text-ink-muted">
          Practices that received your details keep their own records under their own privacy policies. If you delete your information here, we&apos;ll ask them to delete it too.
        </p>
      </Card>

      {!deleted && (
        <div className="grid gap-6 md:grid-cols-2">
          {!cancelled && r.status !== "COMPLETED" && (
            <Card className="p-6">
              <h2 className="text-lg font-extrabold">Cancel this request</h2>
              <p className="mt-2 text-sm text-ink-muted">Practices that haven&apos;t answered yet won&apos;t be able to see it. Your information stays until you delete it or it&apos;s automatically deleted.</p>
              <ActionForm action={cancelMyRequestAction} submitLabel="Cancel request" submitVariant="outline" confirm="Cancel this request?" idPrefix="c-" className="mt-4">
                <input type="hidden" name="token" value={token} />
              </ActionForm>
            </Card>
          )}
          <Card className="p-6">
            <h2 className="flex items-center gap-2 text-lg font-extrabold">
              <Trash2 className="size-4 text-danger" aria-hidden="true" /> Delete my information
            </h2>
            <p className="mt-2 text-sm text-ink-muted">
              We delete your name, phone and email, stop all sharing, and ask practices that received them to delete them too. This link stops working afterwards.
            </p>
            <ActionForm action={deleteMyDataAction} submitLabel="Delete my information" submitVariant="outline" confirm="Delete your information? This can't be undone." idPrefix="d-" className="mt-4">
              <input type="hidden" name="token" value={token} />
              <CheckboxField name="confirm" label="I understand this can't be undone." />
            </ActionForm>
          </Card>
        </div>
      )}

      <p className="flex items-start justify-center gap-2 text-center text-sm text-ink-muted">
        <Lock className="mt-0.5 size-4 shrink-0" aria-hidden="true" />
        Keep this link private. Anyone with it can see this page. Other requests?{" "}
        <Link href="/privacy/request" className="font-semibold text-brand-600 underline">
          Make a privacy request
        </Link>
      </p>
    </div>
  );
}

function PracticeHeading({ m }: { m: PatientRequest["matches"][number] }) {
  return (
    <div>
      {m.dentist.isSampleData && (
        <span className="mb-2 inline-flex items-center gap-1 rounded-full bg-warning-bg px-2.5 py-0.5 text-xs font-bold text-warning">
          <FlaskConical className="size-3.5" aria-hidden="true" /> Fictional sample practice
        </span>
      )}
      <h3 className="text-lg font-extrabold text-navy">
        <Link href={`/dentists/${m.dentist.slug}`} className="hover:underline">
          {m.dentist.practiceName}
        </Link>
      </h3>
      <p className="mt-1 flex items-start gap-2 text-sm text-ink-muted">
        <MapPin className="mt-0.5 size-4 shrink-0 text-brand-600" aria-hidden="true" />
        {m.location.addressLine1}
        {m.location.addressLine2 ? `, ${m.location.addressLine2}` : ""}, {m.location.city}, {m.location.state} {m.location.zip}
        {m.distanceMiles != null && ` · ${m.distanceMiles} mi`}
      </p>
    </div>
  );
}
