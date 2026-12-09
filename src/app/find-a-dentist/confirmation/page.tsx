import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { CircleCheckBig, Clock, FlaskConical, MapPin, Phone, Siren } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Container } from "@/components/ui/section";
import { siteConfig } from "@/config/site";
import { getReferralConfirmation } from "@/server/referrals";

export const metadata: Metadata = { title: "Request received", robots: { index: false, follow: false } };

export default function ConfirmationPage({ searchParams }: PageProps<"/find-a-dentist/confirmation">) {
  return (
    <section className="bg-sky py-14 md:py-20">
      <Container className="max-w-3xl">
        <Suspense fallback={<div className="h-96 animate-pulse rounded-card bg-white/70" role="status" aria-label="Loading" />}>
          <Confirmation searchParams={searchParams} />
        </Suspense>
      </Container>
    </section>
  );
}

async function Confirmation({ searchParams }: { searchParams: PageProps<"/find-a-dentist/confirmation">["searchParams"] }) {
  const { ref } = await searchParams;
  const referral = typeof ref === "string" ? await getReferralConfirmation(ref) : null;

  if (!referral) {
    return (
      <Card className="p-10 text-center">
        <h1 className="text-3xl font-extrabold">We couldn&apos;t find that request</h1>
        <p className="mt-3 text-ink-muted">Please check your reference code, or call us at {siteConfig.phone}.</p>
        <Button asChild className="mt-6">
          <Link href="/find-a-dentist">Start a new search</Link>
        </Button>
      </Card>
    );
  }

  const direct = referral.mode === "DIRECT";
  const offered = referral.matches.filter((m) => (direct ? m.status === "PROPOSED" : m.status === "OFFERED" || m.status === "ACCEPTED"));
  const tel = (p?: string | null) => (p ? `tel:+1${p.replace(/\D/g, "")}` : null);

  return (
    <div>
      <div className="text-center">
        <span className="mx-auto grid size-16 place-items-center rounded-full bg-teal text-white shadow-card">
          <CircleCheckBig className="size-8" aria-hidden="true" />
        </span>
        <h1 className="mt-5 text-4xl font-extrabold">{direct ? "Here are your matches" : "Your request was sent"}</h1>
        <p className="mt-3 text-lg text-ink-muted">
          {direct
            ? "Contact any of these practices directly. We haven't shared anything about you."
            : offered.length > 1
              ? "These practices have your request and will contact you to schedule."
              : "The practice has your request and will contact you to schedule."}
        </p>
        <p className="mt-4 inline-block rounded-full bg-white px-4 py-1.5 text-sm font-bold text-navy ring-1 ring-line">
          Reference: <span className="font-mono tracking-wider">{referral.reference}</span>
        </p>
      </div>

      <ul className="mt-10 space-y-4">
        {offered.map((m) => {
          const phone = m.location.phone ?? m.dentist.phone;
          return (
            <li key={m.dentist.slug + m.location.addressLine1}>
              <Card className="p-6">
                {m.dentist.isSampleData && (
                  <span className="mb-2 inline-flex items-center gap-1 rounded-full bg-warning-bg px-2.5 py-0.5 text-xs font-bold text-warning">
                    <FlaskConical className="size-3.5" aria-hidden="true" /> Fictional sample practice
                  </span>
                )}
                <h2 className="text-xl font-extrabold">{m.dentist.practiceName}</h2>
                <p className="mt-1 flex items-start gap-2 text-sm text-ink-muted">
                  <MapPin className="mt-0.5 size-4 shrink-0 text-brand-600" aria-hidden="true" />
                  {m.location.addressLine1}
                  {m.location.addressLine2 ? `, ${m.location.addressLine2}` : ""}, {m.location.city}, {m.location.state} {m.location.zip}
                  {m.distanceMiles != null && ` · ${m.distanceMiles} mi`}
                </p>
                <div className="mt-4 flex flex-wrap gap-3">
                  {phone && (
                    <Button asChild variant={direct ? "primary" : "outline"} size="sm">
                      <a href={tel(phone)!}>
                        <Phone aria-hidden="true" /> {phone}
                      </a>
                    </Button>
                  )}
                  <Button asChild variant="outline" size="sm">
                    <Link href={`/dentists/${m.dentist.slug}`}>View profile</Link>
                  </Button>
                </div>
              </Card>
            </li>
          );
        })}
      </ul>

      {!direct && (
        <Card className="mt-8 p-6">
          <h2 className="text-lg font-extrabold">What happens next</h2>
          <ol className="mt-4 space-y-3 text-ink">
            <li className="flex gap-3"><Clock className="mt-0.5 size-5 shrink-0 text-brand-600" aria-hidden="true" /> The practice reviews your request, usually within one business day.</li>
            <li className="flex gap-3"><Phone className="mt-0.5 size-5 shrink-0 text-brand-600" aria-hidden="true" /> They contact you the way you asked to set up a time.</li>
            <li className="flex gap-3"><CircleCheckBig className="mt-0.5 size-5 shrink-0 text-brand-600" aria-hidden="true" /> If it isn&apos;t the right fit, call us and we&apos;ll help you find another option.</li>
          </ol>
          {referral.urgency === "EMERGENCY" && (
            <p className="mt-5 flex gap-2 rounded-2xl bg-warning-bg p-4 text-sm font-semibold text-warning">
              <Siren className="mt-0.5 size-4 shrink-0" aria-hidden="true" /> For an urgent problem, you can also call the practice directly now. For a medical emergency, call 911.
            </p>
          )}
        </Card>
      )}

      <p className="mt-8 text-center text-sm text-ink-muted">
        Questions? Call <a href={siteConfig.phoneHref} className="font-bold text-navy">{siteConfig.phone}</a> and mention your reference code.
      </p>
    </div>
  );
}
