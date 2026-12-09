import Link from "next/link";
import { MapPin, Plus } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { PageHeader } from "@/components/portal/ui";
import { canManagePractice, requirePractice } from "@/server/auth/practice";
import { getLocations } from "@/server/portal/practice";
import { summarizeHours, type WeeklyHours } from "@/lib/hours";

export const metadata = { title: "Offices" };

const AVAIL: Record<string, string> = {
  UNKNOWN: "New-patient status not shown",
  ACCEPTING_NEW_PATIENTS: "Accepting new patients",
  LIMITED: "Limited openings",
  NOT_ACCEPTING: "Not accepting new patients",
};

export default async function LocationsPage({ searchParams }: PageProps<"/dashboard/locations">) {
  const ctx = await requirePractice();
  const [locations, sp] = await Promise.all([getLocations(ctx), searchParams]);
  const canEdit = canManagePractice(ctx);
  return (
    <>
      <PageHeader
        title="Offices"
        description="Patients are matched to your nearest office. Keep hours and new-patient status current."
        actions={
          canEdit ? (
            <Button asChild size="sm">
              <Link href="/dashboard/locations/new">
                <Plus aria-hidden /> Add office
              </Link>
            </Button>
          ) : null
        }
      />
      {sp.saved && <p className="rounded-2xl bg-teal-100 px-4 py-3 text-sm font-semibold text-teal-700">Office added.</p>}
      <div className="grid gap-4 md:grid-cols-2">
        {locations.map((l) => (
          <Card key={l.id} className={l.isActive ? "p-6" : "p-6 opacity-70"}>
            <div className="flex items-start gap-3">
              <MapPin className="mt-1 size-5 shrink-0 text-brand-600" aria-hidden />
              <div className="min-w-0 flex-1">
                <div className="flex flex-wrap items-center gap-2">
                  <p className="font-extrabold text-navy">{l.name ?? l.city}</p>
                  {l.isPrimary && <Badge variant="teal">Main office</Badge>}
                  {!l.isActive && <Badge variant="warning">Hidden</Badge>}
                </div>
                <p className="mt-1 text-sm">
                  {l.addressLine1}
                  {l.addressLine2 && `, ${l.addressLine2}`}, {l.city}, NV {l.zip}
                </p>
                <p className="mt-2 text-sm text-ink-muted">{summarizeHours(l.hours as WeeklyHours | null) ?? "Hours not added yet"}</p>
                <p className="mt-1 text-sm text-ink-muted">{AVAIL[l.availability]}</p>
              </div>
            </div>
            {canEdit && (
              <Button asChild variant="outline" size="sm" className="mt-5">
                <Link href={`/dashboard/locations/${l.id}`}>Edit office</Link>
              </Button>
            )}
          </Card>
        ))}
      </div>
    </>
  );
}
