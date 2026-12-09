import Link from "next/link";
import { ArrowRight, Clock, MapPin, Navigation, Phone, ShieldCheck } from "lucide-react";
import { AvailabilityNote, SampleBadge, VerificationBadge } from "./badges";
import { Photo } from "@/components/marketing/photo";
import { Button } from "@/components/ui/button";
import { getServiceIcon } from "@/content/services";
import { summarizeHours } from "@/lib/hours";
import type { searchPractices } from "@/server/practices";

type Result = Extract<Awaited<ReturnType<typeof searchPractices>>, { ok: true }>["results"][number];

export function PracticeCard({ result, zip }: { result: Result; zip: string }) {
  const { practice, location, distanceMiles } = result;
  const hours = summarizeHours(location.hours);
  const plans = practice.insurance;
  const verifiedPlans = plans.filter((p) => p.verificationStatus === "VERIFIED").length;
  const profileHref = `/dentists/${practice.slug}`;
  const telHref = location.phone ? `tel:+1${location.phone.replace(/\D/g, "")}` : null;

  return (
    <article className="group grid grid-cols-1 overflow-hidden rounded-card border border-line/70 bg-white shadow-card transition-all duration-300 hover:border-brand/30 hover:shadow-card-hover md:grid-cols-[15rem_1fr]">
      <Photo
        photo={{ src: location.photoUrls[0] ?? null, alt: `${practice.practiceName} office`, subject: "Office exterior or reception" }}
        className="aspect-[16/7] rounded-none md:aspect-auto md:h-full"
        sizes="(min-width: 768px) 240px, 100vw"
      />
      <div className="flex flex-col gap-4 p-6">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <div className="mb-2 flex flex-wrap gap-2">
              {practice.isSampleData && <SampleBadge />}
              <VerificationBadge status={practice.verificationStatus} />
            </div>
            <h3 className="text-xl font-extrabold">
              <Link href={profileHref} className="hover:text-brand-600 focus-visible:text-brand-600">
                {practice.practiceName}
              </Link>
            </h3>
            {location.name && <p className="text-sm font-semibold text-ink-muted">{location.name}</p>}
          </div>
          <p className="inline-flex items-center gap-1.5 rounded-full bg-sky px-3 py-1.5 text-sm font-bold text-navy">
            <Navigation className="size-4 text-brand-600" aria-hidden="true" />
            {distanceMiles} mi<span className="sr-only"> from ZIP {zip}</span>
          </p>
        </div>

        <ul className="grid grid-cols-1 gap-2 text-sm text-ink sm:grid-cols-2">
          <li className="flex items-start gap-2">
            <MapPin className="mt-0.5 size-4 shrink-0 text-brand-600" aria-hidden="true" />
            <span>
              {location.addressLine1}
              {location.addressLine2 ? `, ${location.addressLine2}` : ""}, {location.city}, {location.state} {location.zip}
            </span>
          </li>
          {location.phone && telHref && (
            <li className="flex items-center gap-2">
              <Phone className="size-4 shrink-0 text-brand-600" aria-hidden="true" />
              <a href={telHref} className="font-semibold text-navy hover:underline">
                {location.phone}
              </a>
            </li>
          )}
          <li className="flex items-start gap-2">
            <Clock className="mt-0.5 size-4 shrink-0 text-brand-600" aria-hidden="true" />
            <span>{hours ?? <span className="text-ink-muted">Hours not provided yet</span>}</span>
          </li>
          <li className="flex items-start gap-2">
            <ShieldCheck className="mt-0.5 size-4 shrink-0 text-brand-600" aria-hidden="true" />
            <span>
              {plans.length === 0 ? (
                <span className="text-ink-muted">Insurance not listed yet</span>
              ) : (
                <>
                  Works with {plans.length} insurance plan{plans.length === 1 ? "" : "s"}
                  {verifiedPlans < plans.length && <span className="text-ink-muted"> ({plans.length - verifiedPlans} not yet confirmed)</span>}
                </>
              )}
              {practice.acceptsSelfPay && <span className="text-ink-muted"> · Self-pay welcome</span>}
            </span>
          </li>
        </ul>

        <ul className="flex flex-wrap gap-2" aria-label="Services">
          {practice.services.map(({ service }) => {
            const Icon = getServiceIcon(service.slug);
            return (
              <li key={service.slug} className="inline-flex items-center gap-1.5 rounded-full border border-line px-3 py-1 text-xs font-semibold text-navy">
                <Icon className="size-3.5 text-brand-600" aria-hidden="true" /> {service.name}
              </li>
            );
          })}
        </ul>

        <div className="mt-auto flex flex-wrap items-center justify-between gap-3 border-t border-line pt-4">
          <AvailabilityNote status={location.availability} />
          <div className="flex flex-wrap gap-2">
            <Button asChild variant="outline" size="sm">
              <Link href={profileHref}>View profile</Link>
            </Button>
            <Button asChild size="sm">
              <Link href={`/find-a-dentist?practice=${practice.slug}&zip=${zip}`}>
                Request appointment <ArrowRight aria-hidden="true" />
              </Link>
            </Button>
          </div>
        </div>
      </div>
    </article>
  );
}
