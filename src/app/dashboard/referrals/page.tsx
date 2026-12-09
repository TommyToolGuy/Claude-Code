import Link from "next/link";
import { ChevronRight, Inbox } from "lucide-react";
import { EmptyState, MatchStatusPill, PageHeader, formatDateTime, paymentLabel, timeLeft, urgencyLabel } from "@/components/portal/ui";
import { requirePractice } from "@/server/auth/practice";
import { inboxCounts, listInbox, type InboxTab } from "@/server/portal/referrals";
import { cn } from "@/lib/utils";

export const metadata = { title: "Referrals" };

const TABS: { key: InboxTab; label: string; empty: string }[] = [
  { key: "new", label: "New", empty: "No new requests right now. New patient requests appear here." },
  { key: "active", label: "In progress", empty: "Requests you accept stay here until you record the outcome." },
  { key: "history", label: "History", empty: "Finished, declined and expired requests appear here." },
];

export default async function ReferralsPage({ searchParams }: PageProps<"/dashboard/referrals">) {
  const ctx = await requirePractice();
  const sp = await searchParams;
  const tab = TABS.find((t) => t.key === sp.tab)?.key ?? "new";
  const [rows, counts] = await Promise.all([listInbox(ctx, tab), inboxCounts(ctx)]);
  const countFor = { new: counts.newCount, active: counts.activeCount, history: undefined } as const;

  return (
    <>
      <PageHeader
        title="Referral inbox"
        description="Patients chose to send these requests to your practice. Contact details appear after you accept."
      />
      <div role="tablist" aria-label="Referral lists" className="flex gap-2 overflow-x-auto">
        {TABS.map((t) => (
          <Link
            key={t.key}
            role="tab"
            aria-selected={t.key === tab}
            href={`/dashboard/referrals?tab=${t.key}`}
            className={cn(
              "flex items-center gap-2 rounded-full px-4 py-2 text-sm font-bold whitespace-nowrap",
              t.key === tab ? "bg-navy text-white" : "bg-white text-navy ring-1 ring-line hover:bg-sky",
            )}
          >
            {t.label}
            {countFor[t.key] ? <span className="rounded-full bg-teal px-2 text-xs text-navy-900">{countFor[t.key]}</span> : null}
          </Link>
        ))}
      </div>

      <div role="tabpanel" className="rounded-card border border-line/70 bg-white shadow-card">
        {rows.length === 0 ? (
          <div className="p-6">
            <EmptyState icon={Inbox} title="Nothing here">
              {TABS.find((t) => t.key === tab)!.empty}
            </EmptyState>
          </div>
        ) : (
          <ul className="divide-y divide-line">
            {rows.map((m) => (
              <li key={m.id}>
                <Link href={`/dashboard/referrals/${m.id}`} className="flex items-center gap-4 px-5 py-4 hover:bg-sky-50 sm:px-6">
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <p className="font-bold text-navy">{m.referral.service.name}</p>
                      <MatchStatusPill status={m.status} outcome={m.outcome} />
                    </div>
                    <p className="mt-1 text-sm text-ink-muted">
                      {urgencyLabel(m.referral.urgency)} · {m.referral.insurancePlan?.name ?? paymentLabel(m.referral.paymentPreference)} · ZIP {m.referral.zip}
                      {m.distanceMiles != null && ` · ${m.distanceMiles.toFixed(1)} mi from ${m.location.name ?? m.location.city}`}
                    </p>
                    <p className="mt-0.5 text-xs text-ink-muted">
                      {m.referral.reference} · received {formatDateTime(m.offeredAt)}
                    </p>
                  </div>
                  {m.status === "OFFERED" && <span className="hidden text-xs font-bold text-warning sm:inline">{timeLeft(m.expiresAt)}</span>}
                  <ChevronRight className="size-5 shrink-0 text-ink-muted" aria-hidden />
                </Link>
              </li>
            ))}
          </ul>
        )}
      </div>
    </>
  );
}
