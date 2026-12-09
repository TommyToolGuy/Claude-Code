import Link from "next/link";
import { ArrowRight } from "lucide-react";
import { Button } from "@/components/ui/button";
import { PageHeader, Panel, Stat } from "@/components/portal/ui";
import { ColumnChart } from "@/components/admin/bar-chart";
import { requireAdmin } from "@/server/auth/session";
import { getOverview, requestsByWeek } from "@/server/admin/stats";
import { pct, usd } from "@/lib/format";

export const metadata = { title: "Overview" };


export default async function AdminOverview({ searchParams }: PageProps<"/admin">) {
  await requireAdmin("analytics.view");
  const [o, weeks, sp] = await Promise.all([getOverview(), requestsByWeek(8), searchParams]);
  const weekLabel = (d: Date) => d.toLocaleDateString("en-US", { month: "short", day: "numeric", timeZone: "UTC" });

  return (
    <>
      {sp.denied && <p className="rounded-2xl bg-warning-bg px-4 py-3 text-sm font-semibold text-warning">Your admin role doesn&apos;t include that page.</p>}
      <PageHeader title="Overview" description="Last 30 days unless noted. Counts only; no patient details on this page." />
      <div className="grid grid-cols-2 gap-4 xl:grid-cols-4">
        <Stat label="Practices" value={o.totalPractices} hint={`${o.activePractices} live and verified`} />
        <Stat label="Waiting for verification" value={o.pendingReview} />
        <Stat label="Patient requests" value={o.requests30} hint={`${o.sentToPractices30} sent to practices`} />
        <Stat label="Acceptance rate" value={pct(o.acceptanceRate)} hint="Of requests practices answered" />
        <Stat label="Active memberships" value={o.activeMemberships} hint={o.manualMemberships ? `${o.manualMemberships} arranged manually` : undefined} />
        <Stat label="Monthly recurring revenue" value={usd(o.mrrCents)} hint="Stripe memberships" />
        <Stat label="Collected" value={usd(o.paid30Cents)} hint="Paid invoices" />
      </div>
      <Panel title="Patient requests per week" description="Last 8 weeks, weeks starting Sunday.">
        <ColumnChart title="Patient requests per week, last 8 weeks" valueLabel="requests" data={weeks.map((w) => ({ label: weekLabel(w.weekStart), value: w.count }))} />
      </Panel>
      <div className="flex flex-wrap gap-3">
        <Button asChild variant="outline" size="sm">
          <Link href="/admin/analytics">
            Full analytics <ArrowRight aria-hidden />
          </Link>
        </Button>
        {o.pendingReview > 0 && (
          <Button asChild size="sm">
            <Link href="/admin/verifications">Review {o.pendingReview} practice{o.pendingReview === 1 ? "" : "s"}</Link>
          </Button>
        )}
      </div>
    </>
  );
}
