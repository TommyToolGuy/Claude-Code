import Link from "next/link";
import { ActionForm } from "@/components/forms/action-form";
import { PageHeader, Panel, Stat, formatDateTime } from "@/components/portal/ui";
import { FilterBar, FilterSelect, FilterText, Pager, Table, enumLabel, firstParam, pageParam } from "@/components/admin/list";
import { requireAdmin } from "@/server/auth/session";
import { listAuditLog, listConsents, retentionSummary } from "@/server/admin/data";
import { can } from "@/lib/permissions";
import { cn } from "@/lib/utils";
import { purgeExpiredPatientsAction } from "../actions";

export const metadata = { title: "Compliance" };

const TABS = [
  { key: "access", label: "Access history" },
  { key: "audit", label: "Audit log" },
  { key: "consent", label: "Consent records" },
  { key: "retention", label: "Retention" },
] as const;

const CONSENT_TYPES = ["TERMS_OF_SERVICE", "PRIVACY_POLICY", "SHARE_WITH_PRACTICE", "SHARE_WITH_MULTIPLE_PRACTICES", "CONTACT_BY_EMAIL", "CONTACT_BY_SMS", "CONTACT_BY_PHONE", "STATUS_UPDATES_BY_SMS"];

export default async function CompliancePage({ searchParams }: PageProps<"/admin/compliance">) {
  const admin = await requireAdmin("compliance.view");
  const sp = await searchParams;
  const tab = TABS.find((t) => t.key === firstParam(sp.tab))?.key ?? "access";
  const page = pageParam(sp.page);
  const action = firstParam(sp.action)?.replace(/[^a-z_.]/g, "").slice(0, 40);
  const type = CONSENT_TYPES.find((t) => t === firstParam(sp.type));

  return (
    <>
      <PageHeader title="Compliance" description="Who saw what, what patients agreed to, and when personal details are deleted. Records can't be edited from here." />
      <nav aria-label="Compliance sections" className="flex flex-wrap gap-2">
        {TABS.map((t) => (
          <Link
            key={t.key}
            href={`/admin/compliance?tab=${t.key}`}
            aria-current={t.key === tab ? "page" : undefined}
            className={cn("rounded-full px-4 py-2 text-sm font-bold", t.key === tab ? "bg-navy text-white" : "bg-white text-navy ring-1 ring-line hover:bg-sky")}
          >
            {t.label}
          </Link>
        ))}
      </nav>

      {(tab === "access" || tab === "audit") && (
        <AuditTable tab={tab} action={action} page={page} />
      )}
      {tab === "consent" && <ConsentTable type={type} page={page} />}
      {tab === "retention" && <Retention canPurge={can(admin.adminRole, "referrals.manage")} />}
    </>
  );
}

async function AuditTable({ tab, action, page }: { tab: "access" | "audit"; action?: string; page: number }) {
  const { rows, total, pageSize } = await listAuditLog({ access: tab === "access", action, page });
  return (
    <>
      {tab === "audit" ? (
        <FilterBar action="/admin/compliance">
          <input type="hidden" name="tab" value="audit" />
          <FilterText name="action" label="Action starts with" value={action} placeholder="practice. or referral." />
        </FilterBar>
      ) : (
        <p className="text-sm text-ink-muted">Every time anyone viewed a patient&apos;s contact details, plus sign-ins and failed sign-ins.</p>
      )}
      <Table head={["When", "Who", "Action", "Record", "Details"]}>
        {rows.map((r) => (
          <tr key={r.id}>
            <td className="px-4 py-3 whitespace-nowrap">{formatDateTime(r.createdAt)}</td>
            <td className="px-4 py-3">{r.actor?.email ?? (r.actorRole ? enumLabel(r.actorRole) : "System / patient")}</td>
            <td className="px-4 py-3 font-semibold text-navy">{r.action}</td>
            <td className="px-4 py-3 whitespace-nowrap">
              {r.entityType === "referral" && r.entityId ? (
                <Link href={`/admin/referrals/${r.entityId}`} className="text-brand-600 hover:underline">
                  referral
                </Link>
              ) : r.entityType === "dentist" && r.entityId ? (
                <Link href={`/admin/dentists/${r.entityId}`} className="text-brand-600 hover:underline">
                  practice
                </Link>
              ) : (
                r.entityType
              )}
            </td>
            <td className="max-w-md truncate px-4 py-3 text-xs text-ink-muted">{r.metadata ? JSON.stringify(r.metadata) : ""}</td>
          </tr>
        ))}
      </Table>
      <Pager base="/admin/compliance" params={{ tab, action }} page={page} total={total} pageSize={pageSize} />
    </>
  );
}

async function ConsentTable({ type, page }: { type?: string; page: number }) {
  const { rows, total, pageSize } = await listConsents({ type, page });
  return (
    <>
      <FilterBar action="/admin/compliance">
        <input type="hidden" name="tab" value="consent" />
        <FilterSelect name="type" label="Type" value={type} options={CONSENT_TYPES.map((t) => ({ value: t, label: enumLabel(t) }))} />
      </FilterBar>
      <Table head={["When", "Type", "Practice", "Request", "Version", "Wording the patient agreed to"]}>
        {rows.map((c) => (
          <tr key={c.id}>
            <td className="px-4 py-3 whitespace-nowrap">{formatDateTime(c.grantedAt)}</td>
            <td className="px-4 py-3 whitespace-nowrap">{enumLabel(c.type)}</td>
            <td className="px-4 py-3">{c.dentist?.practiceName ?? "—"}</td>
            <td className="px-4 py-3 whitespace-nowrap">
              {c.referral ? (
                <Link href={`/admin/referrals/${c.referral.id}`} className="text-brand-600 hover:underline">
                  {c.referral.reference}
                </Link>
              ) : (
                "—"
              )}
            </td>
            <td className="px-4 py-3 whitespace-nowrap">{c.version}</td>
            <td className="min-w-80 px-4 py-3 text-xs text-ink-muted">{c.textSnapshot}</td>
          </tr>
        ))}
      </Table>
      <Pager base="/admin/compliance" params={{ tab: "consent", type }} page={page} total={total} pageSize={pageSize} />
    </>
  );
}

async function Retention({ canPurge }: { canPurge: boolean }) {
  const r = await retentionSummary();
  return (
    <>
      <div className="grid grid-cols-2 gap-4 xl:grid-cols-4">
        <Stat label="Patients with contact details" value={r.active} />
        <Stat label="Past their delete-by date" value={r.due} />
        <Stat label="Already deleted" value={r.deleted} />
        <Stat label="Next due" value={r.nextDue ? formatDateTime(r.nextDue) : "—"} />
      </div>
      <Panel
        title="Retention policy (draft)"
        description="Patient names and contact details are kept for 24 months after a request, then deleted. The anonymous request (ZIP, type of care, timing) is kept for statistics. Consent records are kept as proof of permission. Requires attorney review."
      >
        {canPurge ? (
          <ActionForm action={purgeExpiredPatientsAction} submitLabel="Delete details past their date" submitVariant="outline" confirm="Delete the names and contact details of every patient past their delete-by date? This can't be undone." />
        ) : (
          <p className="text-sm text-ink-muted">Ask an owner or operations admin to run deletions.</p>
        )}
        <p className="mt-4 text-xs text-ink-muted">Phase 6 will run this automatically every night.</p>
      </Panel>
    </>
  );
}
