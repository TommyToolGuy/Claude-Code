import type { Metadata } from "next";
import { Suspense } from "react";
import Link from "next/link";
import { Building2, MapPin, Search } from "lucide-react";
import { Button } from "@/components/ui/button";
import { getPracticeProfile } from "@/server/practices";
import { ComingSoon } from "@/components/marketing/coming-soon";
import { dentalServices } from "@/content/services";
import { checkZip } from "@/lib/zip";

export const metadata: Metadata = { title: "Find a Dentist" };

export default function FindADentistPage({ searchParams }: PageProps<"/find-a-dentist">) {
  return (
    <ComingSoon
      title="Find a Dentist"
      phase={3}
      description="The guided request form (ZIP, type of care, timing, insurance and contact details) is built in Phase 3. In the meantime you can browse participating practices near you."
    >
      <Suspense fallback={null}>
        <SearchSummary searchParams={searchParams} />
      </Suspense>
    </ComingSoon>
  );
}

async function SearchSummary({ searchParams }: { searchParams: PageProps<"/find-a-dentist">["searchParams"] }) {
  const params = await searchParams;
  const zipParam = typeof params.zip === "string" ? params.zip : "";
  const serviceParam = typeof params.service === "string" ? params.service : "";
  const practiceParam = typeof params.practice === "string" && /^[a-z0-9-]{1,80}$/.test(params.practice) ? params.practice : "";
  const zip = zipParam ? checkZip(zipParam) : null;
  const service = dentalServices.find((s) => s.slug === serviceParam);
  const practice = practiceParam ? await getPracticeProfile(practiceParam) : null;
  const browse = new URLSearchParams({ ...(zip?.ok ? { zip: zip.zip } : {}), ...(service ? { service: service.slug } : {}) });
  const browseButton = (
    <Button asChild size="lg" className="mt-8">
      <Link href={`/dentists${browse.size ? `?${browse}` : ""}`}>
        <Search aria-hidden="true" /> Browse dentists{zip?.ok ? ` near ${zip.zip}` : ""}
      </Link>
    </Button>
  );
  if (!zip && !service && !practice) return browseButton;

  return (
    <>
    <div className="mx-auto mt-8 max-w-md rounded-card bg-white p-6 text-left shadow-card">
      <p className="text-xs font-bold uppercase tracking-[0.14em] text-ink-muted">Your search so far</p>
      {zip?.ok && (
        <p className="mt-3 flex items-center gap-2 font-bold text-navy">
          <MapPin className="size-5 text-brand" aria-hidden="true" /> ZIP {zip.zip}
        </p>
      )}
      {zip?.ok && !zip.inServiceArea && (
        <p className="mt-2 text-sm text-warning">
          This ZIP is outside our launch area (Las Vegas &amp; Henderson). We&apos;re expanding soon.
        </p>
      )}
      {zip && !zip.ok && <p className="mt-2 text-sm text-danger">{zip.error}</p>}
      {practice && (
        <p className="mt-3 flex items-center gap-2 font-bold text-navy">
          <Building2 className="size-5 text-brand" aria-hidden="true" /> {practice.practiceName}
        </p>
      )}
      {service && (
        <p className="mt-3 flex items-center gap-2 font-bold text-navy">
          <service.icon className="size-5 text-brand" aria-hidden="true" /> {service.name}
        </p>
      )}
    </div>
    {browseButton}
    </>
  );
}
