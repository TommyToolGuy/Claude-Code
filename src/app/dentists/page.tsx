import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { Info, MapPinOff, SearchX } from "lucide-react";
import { PracticeCard } from "@/components/practice/practice-card";
import { FeaturedCard, FeaturedNote } from "@/components/practice/featured";
import { SearchForm } from "@/components/practice/search-form";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Container } from "@/components/ui/section";
import { siteConfig } from "@/config/site";
import { parseSearchFilters, RADIUS_OPTIONS } from "@/lib/search-params";
import { getFilterOptions, pickSponsored, searchPractices } from "@/server/practices";
import { recordEvent } from "@/server/analytics";

export const metadata: Metadata = {
  title: "Browse Dentists Near You",
  description: "Search participating dental practices in Las Vegas and Henderson by ZIP code, distance, service and insurance.",
};

export default function DentistsPage({ searchParams }: PageProps<"/dentists">) {
  return (
    <>
      <section className="bg-sky pt-12 pb-10 md:pt-16">
        <Container>
          <Badge>Browse dentists</Badge>
          <h1 className="mt-4 text-4xl font-extrabold md:text-5xl">Dentists near you</h1>
          <p className="mt-3 max-w-2xl text-lg text-ink-muted">
            Search participating practices by ZIP code, distance, type of care and insurance. Results are sorted by distance only.
          </p>
          <Suspense fallback={<FormSkeleton />}>
            <SearchArea searchParams={searchParams} part="form" />
          </Suspense>
        </Container>
      </section>
      <section className="py-12 md:py-16">
        <Container>
          <Suspense fallback={<ResultsSkeleton />}>
            <SearchArea searchParams={searchParams} part="results" />
          </Suspense>
          <p className="mt-12 flex items-start gap-2 rounded-2xl bg-sky-50 p-5 text-sm leading-relaxed text-ink-muted ring-1 ring-line">
            <Info className="mt-0.5 size-4 shrink-0 text-brand-600" aria-hidden="true" />
            <span>
              <strong className="text-navy">About these results:</strong> {siteConfig.paidDisclosure} Distances are estimated from ZIP code
              centers. Insurance and hours come from each practice; please confirm your coverage with the office before your visit.
            </span>
          </p>
        </Container>
      </section>
    </>
  );
}

async function SearchArea({ searchParams, part }: { searchParams: PageProps<"/dentists">["searchParams"]; part: "form" | "results" }) {
  const parsed = parseSearchFilters(await searchParams);
  const options = await getFilterOptions();
  const zipError = parsed.success ? undefined : parsed.error.issues.find((i) => i.path[0] === "zip")?.message;
  const values = parsed.success ? parsed.data : { radius: 10, emergency: false, accepting: false };
  if (parsed.success && parsed.data.zip) await recordEvent({ type: "zip_search", path: "/dentists", zip: parsed.data.zip, serviceSlug: parsed.data.service });

  if (part === "form") {
    return <SearchForm className="mt-8" values={values} zipError={zipError} {...options} />;
  }

  if (!parsed.success || !parsed.data.zip) {
    return (
      <EmptyState
        icon={<SearchX className="size-8" aria-hidden="true" />}
        title={zipError ? "Please check your ZIP code" : "Enter your ZIP code to see practices near you"}
        body="We currently serve Las Vegas, Henderson and North Las Vegas."
      />
    );
  }

  const f = parsed.data;
  const zip = f.zip!;
  const search = await searchPractices({ zip, radiusMiles: f.radius, service: f.service, insurance: f.insurance, emergencyOnly: f.emergency, acceptingOnly: f.accepting });

  if (!search.ok) {
    return <EmptyState icon={<MapPinOff className="size-8" aria-hidden="true" />} title={`We couldn't find ZIP ${zip}`} body="Please double-check it. We currently serve Nevada ZIP codes in the Las Vegas valley." />;
  }

  const { origin, results } = search;
  // Paid spots come only from this search's own results (same filters and distance),
  // shown in a separate labeled box. The list below stays sorted by distance only.
  const sponsored = pickSponsored(results, 2);
  const serviceName = options.services.find((s) => s.slug === f.service)?.name;
  const planName = options.insurancePlans.find((p) => p.slug === f.insurance)?.name;
  const nextRadius = RADIUS_OPTIONS.find((r) => r > f.radius);
  const widerHref = nextRadius
    ? `/dentists?${new URLSearchParams({ zip, radius: String(nextRadius), ...(f.service ? { service: f.service } : {}), ...(f.insurance ? { insurance: f.insurance } : {}), ...(f.emergency ? { emergency: "1" } : {}), ...(f.accepting ? { accepting: "1" } : {}) })}`
    : null;

  return (
    <div>
      {!origin.inServiceArea && (
        <p className="mb-6 rounded-2xl bg-warning-bg p-4 text-sm font-semibold text-warning ring-1 ring-warning/20" role="status">
          {origin.city} is outside our launch area (Las Vegas, Henderson and North Las Vegas). We&apos;re expanding soon, and any practices
          within your distance are shown below.
        </p>
      )}
      <h2 className="text-2xl font-extrabold" aria-live="polite">
        {results.length} {results.length === 1 ? "office" : "offices"} within {f.radius} miles of {zip}
        <span className="font-semibold text-ink-muted"> ({origin.city})</span>
      </h2>
      {(serviceName || planName || f.emergency || f.accepting) && (
        <p className="mt-2 text-ink-muted">
          Showing {[serviceName, planName && `practices that work with ${planName}`, f.accepting && "accepting new patients", f.emergency && "emergency visits"].filter(Boolean).join(" · ")}
        </p>
      )}

      {results.length === 0 ? (
        <EmptyState
          className="mt-8"
          icon={<SearchX className="size-8" aria-hidden="true" />}
          title="No matching offices yet"
          body="Try a wider distance or fewer filters. Our network is growing, and you can also call us for help."
          action={
            widerHref ? (
              <Button asChild>
                <Link href={widerHref}>Search within {nextRadius} miles</Link>
              </Button>
            ) : (
              <Button asChild>
                <a href={siteConfig.phoneHref}>Call {siteConfig.phone}</a>
              </Button>
            )
          }
        />
      ) : (
        <>
        {sponsored.length > 0 && (
          <aside aria-labelledby="sponsored-title" className="mt-8 rounded-card bg-sky-50 p-5 ring-1 ring-line md:p-6">
            <h3 id="sponsored-title" className="text-sm font-bold tracking-[0.14em] text-ink-muted uppercase">
              Sponsored
            </h3>
            <ul className={`mt-4 grid grid-cols-1 gap-5 ${sponsored.length > 1 ? "md:grid-cols-2" : "md:max-w-md"}`}>
              {sponsored.map((r) => (
                <li key={r.practice.id}>
                  <FeaturedCard practice={r.practice} location={r.location} label="Sponsored" distanceMiles={r.distanceMiles} zip={zip} headingLevel="h4" />
                </li>
              ))}
            </ul>
            <FeaturedNote className="mt-4" />
            <p className="mt-1 pl-6 text-sm text-ink-muted">Sponsored practices are also listed in the results below, in their usual place.</p>
          </aside>
        )}
        <h3 className="sr-only">All results, sorted by distance</h3>
        <ul className="mt-8 space-y-6">
          {results.map((r) => (
            <li key={r.location.id}>
              <PracticeCard result={r} zip={zip} />
            </li>
          ))}
        </ul>
        </>
      )}
    </div>
  );
}

function EmptyState({ icon, title, body, action, className }: { icon: React.ReactNode; title: string; body: string; action?: React.ReactNode; className?: string }) {
  return (
    <div className={`flex flex-col items-center rounded-card border border-dashed border-line bg-sky-50 px-6 py-14 text-center ${className ?? ""}`}>
      <span className="grid size-16 place-items-center rounded-2xl bg-white text-brand-600 shadow-card">{icon}</span>
      <h2 className="mt-5 text-2xl font-extrabold">{title}</h2>
      <p className="mt-2 max-w-md text-ink-muted">{body}</p>
      {action && <div className="mt-6">{action}</div>}
    </div>
  );
}

function FormSkeleton() {
  return <div className="mt-8 h-40 animate-pulse rounded-card bg-white/70 ring-1 ring-line lg:h-32" aria-hidden="true" />;
}

function ResultsSkeleton() {
  return (
    <div role="status" aria-label="Loading results" className="space-y-6">
      <div className="h-8 w-80 animate-pulse rounded-lg bg-sky" />
      {[0, 1, 2].map((i) => (
        <div key={i} className="h-56 animate-pulse rounded-card bg-sky-50 ring-1 ring-line" />
      ))}
    </div>
  );
}
