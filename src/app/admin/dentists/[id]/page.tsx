import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft, ExternalLink } from "lucide-react";
import { ActionForm } from "@/components/forms/action-form";
import { SelectField, TextArea, TextField } from "@/components/forms/fields";
import { PageHeader, Panel, Stat, formatDate, formatDateTime } from "@/components/portal/ui";
import { StatusText, enumLabel, statusTone } from "@/components/admin/list";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { requireAdmin } from "@/server/auth/session";
import { getPracticeAdmin } from "@/server/admin/data";
import { getDb } from "@/server/db";
import { can } from "@/lib/permissions";
import { formatPrice } from "@/server/plans";
import { endManualMembershipAction, grantMembershipAction, setFeaturedAction, setPracticeStatusAction, updatePracticeAction } from "../../actions";
import { isFeaturedNow } from "@/server/practices";

export const metadata = { title: "Practice" };

export default async function PracticeAdminPage({ params }: PageProps<"/admin/dentists/[id]">) {
  const admin = await requireAdmin("dentists.view");
  const { id } = await params;
  if (!/^[a-z0-9]{20,40}$/.test(id)) notFound();
  const d = await getPracticeAdmin(id);
  if (!d) notFound();
  const canManage = can(admin.adminRole, "dentists.manage");
  const canBill = can(admin.adminRole, "billing.manage");
  const db = await getDb();
  const plans = canBill ? await db.subscriptionPlan.findMany({ where: { isActive: true }, orderBy: { sortOrder: "asc" } }) : [];
  const activeSub = d.subscriptions.find((s) => ["ACTIVE", "TRIALING", "PAST_DUE"].includes(s.status));
  const s = d.matchStats as Record<string, number>;
  const featuredNow = isFeaturedNow(d);
  const canFeature = d.status === "ACTIVE" && d.verificationStatus === "VERIFIED";

  return (
    <>
      <Link href="/admin/dentists" className="inline-flex items-center gap-1.5 text-sm font-bold text-brand-600 hover:underline">
        <ArrowLeft className="size-4" aria-hidden /> All practices
      </Link>
      <PageHeader
        title={d.practiceName}
        description={
          <span className="flex flex-wrap items-center gap-2">
            <StatusText tone={statusTone(d.status)}>{enumLabel(d.status)}</StatusText>
            <StatusText tone={statusTone(d.verificationStatus)}>{enumLabel(d.verificationStatus)}</StatusText>
            {d.isSampleData && <Badge variant="warning">Fictional sample</Badge>}
            {featuredNow && <Badge>Featured</Badge>}
            <span>Registered {formatDateTime(d.createdAt)}</span>
          </span>
        }
        actions={
          <div className="flex gap-2">
            {(d.status === "ACTIVE" || d.status === "PAUSED") && (
              <Button asChild variant="outline" size="sm">
                <Link href={`/dentists/${d.slug}`} target="_blank">
                  Public profile <ExternalLink aria-hidden />
                </Link>
              </Button>
            )}
            {canManage && d.verificationStatus !== "VERIFIED" && (
              <Button asChild size="sm">
                <Link href={`/admin/verifications/${d.id}`}>Verify</Link>
              </Button>
            )}
          </div>
        }
      />

      <div className="grid grid-cols-2 gap-4 xl:grid-cols-4">
        <Stat label="Requests this month" value={`${d.thisMonth} / ${d.monthlyReferralCapacity ?? "—"}`} hint="Received vs. capacity" />
        <Stat label="Accepted (all time)" value={s.ACCEPTED ?? 0} />
        <Stat label="Declined" value={s.DECLINED ?? 0} />
        <Stat label="Expired unanswered" value={s.EXPIRED ?? 0} />
      </div>

      <div className="grid gap-6 xl:grid-cols-2">
        <Panel title="Details">
          {canManage ? (
            <ActionForm action={updatePracticeAction} submitLabel="Save practice">
              <input type="hidden" name="dentistId" value={d.id} />
              <TextField name="practiceName" label="Practice name" defaultValue={d.practiceName} />
              <div className="grid gap-4 sm:grid-cols-2">
                <TextField name="phone" label="Phone" defaultValue={d.phone ?? ""} />
                <TextField name="website" label="Website" defaultValue={d.website ?? ""} />
              </div>
              <TextArea name="description" label="Description" rows={4} defaultValue={d.description ?? ""} />
              <TextField name="monthlyReferralCapacity" label="Monthly capacity" type="number" defaultValue={d.monthlyReferralCapacity ?? 20} className="max-w-xs" />
              <TextArea name="verificationNotes" label="Internal notes" rows={3} defaultValue={d.verificationNotes ?? ""} hint="Only admins see these." />
            </ActionForm>
          ) : (
            <p className="text-sm text-ink-muted">{d.description ?? "No description."}</p>
          )}
        </Panel>

        <div className="space-y-6">
          {canManage && (
            <Panel title="Status" description="Suspending or archiving hides the practice and withdraws its open requests.">
              <ActionForm action={setPracticeStatusAction} submitLabel="Change status" submitVariant="outline" confirm="Change this practice's status?">
                <input type="hidden" name="dentistId" value={d.id} />
                <SelectField
                  name="status"
                  label="New status"
                  defaultValue={d.status === "ACTIVE" ? "SUSPENDED" : "ACTIVE"}
                  options={[
                    { value: "ACTIVE", label: "Live (visible, receives requests)" },
                    { value: "PAUSED", label: "Paused (visible, no new requests)" },
                    { value: "SUSPENDED", label: "Suspended (hidden)" },
                    { value: "ARCHIVED", label: "Archived (removed)" },
                  ]}
                />
                <TextField name="reason" label="Reason" optional hint="Required for suspend or archive. Kept in the audit log." />
              </ActionForm>
            </Panel>
          )}

          <Panel
            title="Featured spot"
            description="A paid spot in the home page Featured row and the Sponsored box above matching search results. Always labeled. It never changes matching or search order."
          >
            <p className="mb-4 text-sm">
              {featuredNow ? (
                <>
                  <strong className="text-navy">Featured</strong> until {formatDate(d.featuredUntil!)}
                </>
              ) : d.featuredUntil ? (
                <span className="text-ink-muted">Not featured. Last spot ended {formatDate(d.featuredUntil)}.</span>
              ) : (
                <span className="text-ink-muted">Not featured.</span>
              )}
            </p>
            {canBill ? (
              canFeature || featuredNow ? (
                <ActionForm action={setFeaturedAction} submitLabel={featuredNow ? "Update" : "Feature practice"} submitVariant="outline">
                  <input type="hidden" name="dentistId" value={d.id} />
                  <SelectField
                    name="months"
                    label={featuredNow ? "Change" : "Feature for"}
                    defaultValue="1"
                    options={[
                      { value: "1", label: featuredNow ? "Add 1 month" : "1 month" },
                      { value: "3", label: featuredNow ? "Add 3 months" : "3 months" },
                      { value: "6", label: featuredNow ? "Add 6 months" : "6 months" },
                      { value: "12", label: featuredNow ? "Add 12 months" : "12 months" },
                      ...(featuredNow ? [{ value: "0", label: "End the spot now" }] : []),
                    ]}
                  />
                </ActionForm>
              ) : (
                <p className="text-sm text-ink-muted">Only live, license-verified practices can be featured.</p>
              )
            ) : null}
          </Panel>

          <Panel title="Membership">
            {activeSub ? (
              <div className="space-y-3">
                <p className="flex flex-wrap items-center gap-2">
                  <strong className="text-navy">{activeSub.plan.name}</strong>
                  <StatusText tone={statusTone(activeSub.status)}>{enumLabel(activeSub.status)}</StatusText>
                  <Badge>{activeSub.source === "manual" ? "Arranged manually" : "Stripe"}</Badge>
                </p>
                <p className="text-sm text-ink-muted">
                  {formatPrice(activeSub.plan.monthlyPriceCents)}/mo
                  {activeSub.currentPeriodEnd && ` · until ${formatDate(activeSub.currentPeriodEnd)}`}
                  {activeSub.notes && ` · ${activeSub.notes}`}
                </p>
                {canBill && activeSub.source === "manual" && (
                  <ActionForm action={endManualMembershipAction} submitLabel="End membership" submitVariant="outline" confirm="End this membership now? The practice will stop receiving requests.">
                    <input type="hidden" name="subscriptionId" value={activeSub.id} />
                  </ActionForm>
                )}
              </div>
            ) : canBill ? (
              <ActionForm action={grantMembershipAction} submitLabel="Add membership">
                <p className="text-sm text-ink-muted">No active membership. Practices can pay online from their billing page, or you can add one arranged another way (for example a founding-member trial or payment by check).</p>
                <input type="hidden" name="dentistId" value={d.id} />
                <div className="grid gap-4 sm:grid-cols-2">
                  <SelectField name="planId" label="Plan" options={plans.map((p) => ({ value: p.id, label: `${p.name} (${formatPrice(p.monthlyPriceCents)})` }))} />
                  <TextField name="months" label="Months (0 = until ended)" type="number" min={0} max={36} defaultValue={3} />
                </div>
                <TextField name="notes" label="Why" placeholder="Founding member, 3-month trial" />
              </ActionForm>
            ) : (
              <p className="text-sm text-ink-muted">No active membership.</p>
            )}
            {d.invoices.length > 0 && (
              <ul className="mt-5 divide-y divide-line border-t border-line text-sm">
                {d.invoices.map((i) => (
                  <li key={i.id} className="flex justify-between py-2">
                    <span>
                      {formatDateTime(i.paidAt ?? i.createdAt)} · {i.number ?? "Invoice"}
                    </span>
                    <span className="font-semibold">
                      ${(i.amountPaidCents / 100).toFixed(2)} {i.status}
                    </span>
                  </li>
                ))}
              </ul>
            )}
          </Panel>
        </div>
      </div>

      <div className="grid gap-6 xl:grid-cols-2">
        <Panel title="Dentists & licenses">
          <ul className="divide-y divide-line text-sm">
            {d.providers.map((p) => (
              <li key={p.id} className="flex flex-wrap items-center justify-between gap-2 py-2.5">
                <span>
                  <strong className="text-navy">{p.fullName}</strong>
                  {p.credentials && `, ${p.credentials}`} · License {p.licenseNumber ?? "—"}
                  {p.licenseExpiresAt && ` · expires ${formatDateTime(p.licenseExpiresAt)}`}
                </span>
                <StatusText tone={statusTone(p.verificationStatus)}>{enumLabel(p.verificationStatus)}</StatusText>
              </li>
            ))}
          </ul>
        </Panel>
        <Panel title="Offices">
          <ul className="divide-y divide-line text-sm">
            {d.locations.map((l) => (
              <li key={l.id} className="py-2.5">
                <strong className="text-navy">{l.name ?? l.city}</strong>
                {l.isPrimary && " (main)"}
                {!l.isActive && " (hidden)"}: {l.addressLine1}, {l.city}, NV {l.zip} · {enumLabel(l.availability)}
              </li>
            ))}
          </ul>
        </Panel>
        <Panel title="Services & insurance">
          <p className="text-sm">
            <strong className="text-navy">Services:</strong> {d.services.map((x) => x.service.name).join(", ") || "None"}
          </p>
          <p className="mt-3 text-sm">
            <strong className="text-navy">Insurance:</strong> {d.insurance.map((x) => `${x.insurancePlan.name}${x.verificationStatus === "VERIFIED" ? " ✓" : ""}`).join(", ") || "None listed"}
          </p>
        </Panel>
        <Panel title="Practice users">
          <ul className="divide-y divide-line text-sm">
            {d.members.map((m) => (
              <li key={m.id} className="py-2.5">
                <strong className="text-navy">
                  {m.user.firstName} {m.user.lastName}
                </strong>{" "}
                · {m.user.email} · {enumLabel(m.role)}
                {m.user.lastLoginAt && ` · last sign-in ${formatDateTime(m.user.lastLoginAt)}`}
              </li>
            ))}
          </ul>
        </Panel>
      </div>
    </>
  );
}
