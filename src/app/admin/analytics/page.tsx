import Link from "next/link";
import { PageHeader, Panel, Stat } from "@/components/portal/ui";
import { RankedBars } from "@/components/admin/bar-chart";
import { requireAdmin } from "@/server/auth/session";
import { getAnalytics } from "@/server/admin/stats";
import { pct, usd } from "@/lib/format";
import { cn } from "@/lib/utils";

export const metadata = { title: "Analytics" };

const RANGES = [7, 30, 90] as const;

function Funnel({ steps }: { steps: { label: string; value: number; note?: string }[] }) {
  const max = Math.max(1, ...steps.map((s) => s.value));
  return (
    <ol className="space-y-3">
      {steps.map((s, i) => (
        <li key={s.label} className="grid grid-cols-[minmax(0,13rem)_1fr_auto] items-center gap-3 text-sm">
          <span className="font-semibold text-navy">
            {i + 1}. {s.label}
          </span>
          <span className="h-3 rounded-full bg-sky">
            <span className="block h-full rounded-full bg-brand" style={{ width: `${(s.value / max) * 100}%`, minWidth: s.value ? 4 : 0 }} />
          </span>
          <span className="w-28 text-right tabular-nums text-ink-muted">
            {s.value}
            {s.note && <span className="block text-xs">{s.note}</span>}
          </span>
        </li>
      ))}
    </ol>
  );
}

export default async function AnalyticsPage({ searchParams }: PageProps<"/admin/analytics">) {
  await requireAdmin("analytics.view");
  const sp = await searchParams;
  const days = RANGES.find((r) => String(r) === sp.days) ?? 30;
  const a = await getAnalytics(days);

  return (
    <>
      <PageHeader
        title="Analytics"
        description="Counted by this site itself: no cookies, no ad pixels, no third-party trackers, and nothing that identifies a patient."
        actions={
          <nav aria-label="Date range" className="flex gap-1 rounded-full bg-white p-1 ring-1 ring-line">
            {RANGES.map((r) => (
              <Link
                key={r}
                href={`/admin/analytics?days=${r}`}
                aria-current={r === days ? "page" : undefined}
                className={cn("rounded-full px-4 py-1.5 text-sm font-bold", r === days ? "bg-navy text-white" : "text-navy hover:bg-sky")}
              >
                {r} days
              </Link>
            ))}
          </nav>
        }
      />

      <div className="grid grid-cols-2 gap-4 xl:grid-cols-4">
        <Stat label="Visitors" value={a.visitors} hint="Unique per day; can't be tracked across days" />
        <Stat label="Page views" value={a.pageViews} />
        <Stat label="ZIP searches" value={a.zipSearches + a.previews} hint={`${a.zipSearches} browse, ${a.previews} guided`} />
        <Stat label="Patient requests" value={a.totalReferrals} hint={`${a.directReferrals} chose to call practices themselves`} />
        <Stat label="Guided search to request" value={pct(a.searchToRequest)} hint="Requests ÷ guided searches" />
        <Stat label="Acceptance rate" value={pct(a.acceptanceRate)} hint={`${a.accepted} accepted, ${a.declined} declined, ${a.expired} expired`} />
        <Stat label="Completion rate" value={pct(a.completionRate)} hint="Accepted requests marked completed" />
        <Stat label="Revenue collected" value={usd(a.revenueCents)} hint="Paid Stripe invoices" />
      </div>

      <Panel title="Patient journey" description={`Last ${days} days. Each step counts events, so one person can count more than once.`}>
        <Funnel
          steps={[
            { label: "Guided searches", value: a.previews },
            { label: "Requests submitted", value: a.totalReferrals },
            { label: "Sent to practices", value: a.sentReferrals },
            { label: "Accepted by a practice", value: a.accepted, note: a.pendingOffers ? `${a.pendingOffers} still waiting` : undefined },
            { label: "Visit completed", value: a.completed },
          ]}
        />
      </Panel>

      <div className="grid gap-6 xl:grid-cols-3">
        <Panel title="Top ZIP codes searched">
          <RankedBars rows={a.topZips.map((z) => ({ label: z.zip, value: z.count }))} empty="No searches yet." />
        </Panel>
        <Panel title="Care requested">
          <RankedBars rows={a.topServices.map((s) => ({ label: s.name, value: s.count }))} empty="No requests yet." />
        </Panel>
        <Panel title="Most viewed pages">
          <RankedBars rows={a.topPages.map((p) => ({ label: p.path, value: p.count }))} empty="No page views yet." />
        </Panel>
      </div>
    </>
  );
}
