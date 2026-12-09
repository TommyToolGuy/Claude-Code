import Link from "next/link";
import { ArrowRight, CheckCircle2, Circle, Inbox, PartyPopper } from "lucide-react";
import { Button } from "@/components/ui/button";
import { EmptyState, PageHeader, Panel, Stat, MatchStatusPill, timeLeft, urgencyLabel } from "@/components/portal/ui";
import { requirePractice } from "@/server/auth/practice";
import { getPracticeSummary } from "@/server/portal/practice";
import { inboxCounts, listInbox } from "@/server/portal/referrals";

export const metadata = { title: "Overview" };

export default async function DashboardHome({ searchParams }: PageProps<"/dashboard">) {
  const ctx = await requirePractice();
  const [{ welcome }, summary, counts, newOnes] = await Promise.all([searchParams, getPracticeSummary(ctx), inboxCounts(ctx), listInbox(ctx, "new")]);
  const capacity = summary.monthlyReferralCapacity;
  const done = summary.checklist.filter((c) => c.done).length;

  return (
    <>
      {welcome && (
        <div className="flex items-start gap-3 rounded-2xl bg-teal-100 px-5 py-4 text-teal-700">
          <PartyPopper className="mt-0.5 size-5 shrink-0" aria-hidden />
          <p>
            <strong>Welcome, {ctx.user.firstName}!</strong> Your practice account is created. Finish the checklist below, then submit your practice for verification.
          </p>
        </div>
      )}
      <PageHeader title={`Hello, ${ctx.user.firstName ?? "there"}`} description={summary.practiceName} />

      <div className="grid grid-cols-2 gap-4 xl:grid-cols-4">
        <Stat label="New requests" value={counts.newCount} hint="Waiting for your answer" />
        <Stat label="In progress" value={counts.activeCount} hint="Accepted, not finished" />
        <Stat label="Accepted this month" value={counts.acceptedThisMonth} />
        <Stat label="Monthly capacity" value={capacity ? `${counts.receivedThisMonth} / ${capacity}` : "Not set"} hint="Requests received vs. your limit" />
      </div>

      <div className="grid gap-6 xl:grid-cols-[1.3fr_1fr]">
        <Panel title="Waiting for your answer" description="Requests expire if they aren't answered in time.">
          {newOnes.length === 0 ? (
            <EmptyState icon={Inbox} title="No new requests">
              New patient requests will appear here.
            </EmptyState>
          ) : (
            <ul className="divide-y divide-line">
              {newOnes.slice(0, 5).map((m) => (
                <li key={m.id}>
                  <Link href={`/dashboard/referrals/${m.id}`} className="-mx-3 flex items-center gap-4 rounded-xl px-3 py-3.5 hover:bg-sky">
                    <div className="min-w-0 flex-1">
                      <p className="font-bold text-navy">{m.referral.service.name}</p>
                      <p className="text-sm text-ink-muted">
                        {urgencyLabel(m.referral.urgency)} · ZIP {m.referral.zip}
                      </p>
                    </div>
                    <span className="text-xs font-bold text-warning">{timeLeft(m.expiresAt)}</span>
                    <MatchStatusPill status={m.status} />
                  </Link>
                </li>
              ))}
            </ul>
          )}
          <Button asChild variant="outline" size="sm" className="mt-5">
            <Link href="/dashboard/referrals">
              Open referral inbox <ArrowRight aria-hidden />
            </Link>
          </Button>
        </Panel>

        <Panel title="Profile checklist" description={`${done} of ${summary.checklist.length} done. A complete profile helps patients choose you.`}>
          <ul className="space-y-1">
            {summary.checklist.map((c) => (
              <li key={c.key}>
                <Link href={c.href} className="-mx-3 flex items-center gap-3 rounded-xl px-3 py-2.5 hover:bg-sky">
                  {c.done ? <CheckCircle2 className="size-5 shrink-0 text-teal" aria-label="Done" /> : <Circle className="size-5 shrink-0 text-line" aria-label="To do" />}
                  <span className={c.done ? "text-ink-muted line-through" : "font-semibold text-navy"}>{c.label}</span>
                </Link>
              </li>
            ))}
          </ul>
          {summary.verificationStatus !== "VERIFIED" && summary.verificationStatus !== "PENDING" && (
            <Button asChild size="sm" className="mt-5">
              <Link href="/dashboard/verification">Submit for verification</Link>
            </Button>
          )}
        </Panel>
      </div>
    </>
  );
}
