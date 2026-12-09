import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { ArrowLeft } from "lucide-react";
import { PageHeader, Panel } from "@/components/portal/ui";
import { LocationForm } from "@/components/portal/location-form";
import { canManagePractice, requirePractice } from "@/server/auth/practice";
import { getLocation } from "@/server/portal/practice";
import { fromTriState } from "@/lib/dentist-forms";

export const metadata = { title: "Office" };

export default async function LocationEditPage({ params }: PageProps<"/dashboard/locations/[id]">) {
  const ctx = await requirePractice();
  if (!canManagePractice(ctx)) redirect("/dashboard/locations");
  const { id } = await params;
  const isNew = id === "new";
  const l = isNew ? null : await getLocation(ctx, id);
  if (!isNew && !l) notFound();

  return (
    <>
      <Link href="/dashboard/locations" className="inline-flex items-center gap-1.5 text-sm font-bold text-brand-600 hover:underline">
        <ArrowLeft className="size-4" aria-hidden /> All offices
      </Link>
      <PageHeader title={isNew ? "Add an office" : `Edit ${l?.name ?? "office"}`} />
      <Panel>
        <LocationForm
          isNew={isNew}
          defaults={
            l
              ? {
                  id: l.id,
                  name: l.name,
                  addressLine1: l.addressLine1,
                  addressLine2: l.addressLine2,
                  city: l.city,
                  zip: l.zip,
                  phone: l.phone,
                  availability: l.availability,
                  offersEmergencyVisits: fromTriState(l.offersEmergencyVisits),
                  isPrimary: l.isPrimary,
                  isActive: l.isActive,
                  hours: l.hours as Record<string, [string, string][]> | null,
                }
              : {}
          }
        />
      </Panel>
    </>
  );
}
