import { BadgeCheck, Clock, XCircle } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { PageHeader, Panel } from "@/components/portal/ui";
import { ProviderForm, RemoveProviderButton } from "@/components/portal/provider-form";
import { canManagePractice, requirePractice } from "@/server/auth/practice";
import { getProviders } from "@/server/portal/practice";

export const metadata = { title: "Dentists & licenses" };

function LicenseStatus({ status }: { status: string }) {
  if (status === "VERIFIED")
    return (
      <Badge variant="teal">
        <BadgeCheck aria-hidden /> License verified
      </Badge>
    );
  if (status === "REJECTED")
    return (
      <Badge variant="warning">
        <XCircle aria-hidden /> Couldn&apos;t verify
      </Badge>
    );
  return (
    <Badge variant="warning">
      <Clock aria-hidden /> {status === "PENDING" ? "Being checked" : "Not checked yet"}
    </Badge>
  );
}

export default async function DentistsPage({ searchParams }: PageProps<"/dashboard/dentists">) {
  const ctx = await requirePractice();
  const [providers, sp] = await Promise.all([getProviders(ctx), searchParams]);
  const canEdit = canManagePractice(ctx);
  return (
    <>
      <PageHeader title="Dentists & licenses" description="List every dentist who sees patients at your practice. We check each license with the Nevada State Board of Dental Examiners before it's shown as verified." />
      {sp.saved && <p className="rounded-2xl bg-teal-100 px-4 py-3 text-sm font-semibold text-teal-700">Dentist added.</p>}
      {sp.removed && <p className="rounded-2xl bg-teal-100 px-4 py-3 text-sm font-semibold text-teal-700">Dentist removed.</p>}
      {providers.map((p) => (
        <Panel key={p.id}>
          <div className="mb-5 flex flex-wrap items-center justify-between gap-3">
            <h2 className="text-xl font-extrabold">
              {p.fullName}
              {p.credentials && <span className="font-semibold text-ink-muted">, {p.credentials}</span>}
            </h2>
            <LicenseStatus status={p.verificationStatus} />
          </div>
          {canEdit ? (
            <>
              <ProviderForm defaults={p} />
              {providers.length > 1 && (
                <div className="mt-4 border-t border-line pt-4">
                  <RemoveProviderButton id={p.id} name={p.fullName} />
                </div>
              )}
            </>
          ) : (
            <p className="text-sm text-ink-muted">License {p.licenseNumber ?? "not added"}</p>
          )}
        </Panel>
      ))}
      {canEdit && (
        <Panel title="Add a dentist">
          <ProviderForm defaults={{}} />
        </Panel>
      )}
    </>
  );
}
