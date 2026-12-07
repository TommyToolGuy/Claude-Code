import type { Metadata } from "next";
import { Suspense } from "react";
import { MapPin } from "lucide-react";
import { ComingSoon } from "@/components/marketing/coming-soon";
import { dentalServices } from "@/content/services";
import { checkZip } from "@/lib/zip";

export const metadata: Metadata = { title: "Find a Dentist" };

export default function FindADentistPage({ searchParams }: PageProps<"/find-a-dentist">) {
  return (
    <ComingSoon
      title="Find a Dentist"
      phase={3}
      description="The guided search (ZIP, type of care, timing and insurance) is built in Phase 3. Your search choices already carry over to this page."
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
  const zip = zipParam ? checkZip(zipParam) : null;
  const service = dentalServices.find((s) => s.slug === serviceParam);
  if (!zip && !service) return null;

  return (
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
      {service && (
        <p className="mt-3 flex items-center gap-2 font-bold text-navy">
          <service.icon className="size-5 text-brand" aria-hidden="true" /> {service.name}
        </p>
      )}
    </div>
  );
}
