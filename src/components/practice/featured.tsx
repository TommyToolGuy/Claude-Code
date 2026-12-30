import Link from "next/link";
import { ArrowRight, Info, MapPin, Megaphone, Navigation } from "lucide-react";
import { AvailabilityNote, SampleBadge, VerificationBadge } from "./badges";
import { Photo } from "@/components/marketing/photo";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";

/** Shown on every paid spot. Paid placement is always labeled, never called "top" or "best". */
export function PaidLabel({ text = "Featured", className }: { text?: "Featured" | "Sponsored"; className?: string }) {
  return (
    <span className={cn("inline-flex items-center gap-1.5 rounded-full bg-navy px-3 py-1 text-xs font-bold text-white [&_svg]:size-3.5", className)}>
      <Megaphone aria-hidden="true" /> {text}
      <span className="sr-only">: this practice pays for this spot</span>
    </span>
  );
}

export const FEATURED_NOTE =
  "Featured practices pay a flat monthly fee for this spot. It doesn't change how we match patients or the order of search results.";

type CardPractice = {
  slug: string;
  practiceName: string;
  isSampleData: boolean;
  verificationStatus: Parameters<typeof VerificationBadge>[0]["status"];
  services: { service: { slug: string; name: string } }[];
};
type CardLocation = {
  city: string;
  addressLine1: string;
  photoUrls: string[];
  availability: Parameters<typeof AvailabilityNote>[0]["status"];
};

/** Compact card for a paid spot. */
export function FeaturedCard({
  practice,
  location,
  label = "Featured",
  distanceMiles,
  zip,
  headingLevel = "h3",
}: {
  practice: CardPractice;
  location: CardLocation | undefined;
  label?: "Featured" | "Sponsored";
  distanceMiles?: number;
  zip?: string;
  headingLevel?: "h3" | "h4";
}) {
  const H = headingLevel;
  const profileHref = `/dentists/${practice.slug}`;
  const requestHref = `/find-a-dentist?practice=${practice.slug}${zip ? `&zip=${zip}` : ""}`;
  return (
    <article className="flex h-full flex-col overflow-hidden rounded-card border border-line/70 bg-white shadow-card transition-shadow hover:shadow-card-hover">
      <Photo
        photo={{ src: location?.photoUrls[0] ?? null, alt: `${practice.practiceName} office`, subject: "Office exterior or reception" }}
        className={cn("rounded-none", label === "Sponsored" ? "aspect-[16/5]" : "aspect-[16/8]")}
        sizes="(min-width: 1024px) 300px, (min-width: 640px) 50vw, 100vw"
      />
      <div className="flex flex-1 flex-col gap-3 p-5">
        <div className="flex flex-wrap gap-2">
          <PaidLabel text={label} />
          {practice.isSampleData && <SampleBadge />}
        </div>
        <H className="text-lg leading-snug font-extrabold">
          <Link href={profileHref} className="hover:text-brand-600 focus-visible:text-brand-600">
            {practice.practiceName}
          </Link>
        </H>
        {location && (
          <p className="flex items-start gap-1.5 text-sm text-ink-muted">
            <MapPin className="mt-0.5 size-4 shrink-0 text-brand-600" aria-hidden="true" />
            <span>
              {location.city}
              {distanceMiles !== undefined && (
                <>
                  {" · "}
                  <Navigation className="inline size-3.5 text-brand-600" aria-hidden="true" /> {distanceMiles} mi
                  <span className="sr-only"> from ZIP {zip}</span>
                </>
              )}
            </span>
          </p>
        )}
        <VerificationBadge status={practice.verificationStatus} className="self-start" />
        {practice.services.length > 0 && (
          <p className="text-sm text-ink">
            {practice.services
              .slice(0, 3)
              .map((s) => s.service.name)
              .join(" · ")}
            {practice.services.length > 3 && <span className="text-ink-muted"> +{practice.services.length - 3} more</span>}
          </p>
        )}
        {location && <AvailabilityNote status={location.availability} />}
        <div className="mt-auto flex flex-wrap gap-2 pt-2">
          <Button asChild variant="outline" size="sm">
            <Link href={profileHref}>View profile</Link>
          </Button>
          <Button asChild size="sm">
            <Link href={requestHref}>
              Request appointment <ArrowRight aria-hidden="true" />
            </Link>
          </Button>
        </div>
      </div>
    </article>
  );
}

export function FeaturedNote({ className, tone = "default" }: { className?: string; tone?: "default" | "sky" }) {
  return (
    <p className={cn("flex items-start gap-2 text-sm text-ink-muted", tone === "sky" && "rounded-2xl bg-white/70 p-3 ring-1 ring-line", className)}>
      <Info className="mt-0.5 size-4 shrink-0 text-brand-600" aria-hidden="true" />
      <span>{FEATURED_NOTE}</span>
    </p>
  );
}
