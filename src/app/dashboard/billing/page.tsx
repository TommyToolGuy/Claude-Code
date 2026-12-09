import { Check, Receipt } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Card } from "@/components/ui/card";
import { EmptyState, PageHeader, Panel, formatDateTime } from "@/components/portal/ui";
import { requirePractice } from "@/server/auth/practice";
import { getBilling } from "@/server/portal/practice";
import { formatPrice, getPublicPlans } from "@/server/plans";
import { siteConfig } from "@/config/site";

export const metadata = { title: "Membership & billing" };

const STATUS: Record<string, string> = {
  TRIALING: "Trial",
  ACTIVE: "Active",
  PAST_DUE: "Payment past due",
  UNPAID: "Unpaid",
  CANCELED: "Canceled",
  INCOMPLETE: "Incomplete",
};

export default async function BillingPage() {
  const ctx = await requirePractice();
  const [subs, plans] = await Promise.all([getBilling(ctx), getPublicPlans()]);
  const current = subs.find((s) => ["ACTIVE", "TRIALING", "PAST_DUE"].includes(s.status));

  return (
    <>
      <PageHeader title="Membership & billing" description={siteConfig.paidDisclosure} />

      <Panel title="Your membership">
        {current ? (
          <div className="flex flex-wrap items-center gap-3">
            <p className="text-2xl font-extrabold text-navy">{current.plan.name}</p>
            <Badge variant={current.status === "PAST_DUE" ? "warning" : "teal"}>{STATUS[current.status]}</Badge>
            <p className="w-full text-ink-muted">
              {formatPrice(current.plan.monthlyPriceCents)}
              {current.plan.monthlyPriceCents !== null && " per month"}
              {current.currentPeriodEnd && ` · renews ${formatDateTime(current.currentPeriodEnd)}`}
            </p>
          </div>
        ) : (
          <p className="text-ink-muted">You don&apos;t have a membership yet. Online sign-up with secure card payment (Stripe) is being added. To start now, call us at {siteConfig.phone}.</p>
        )}
      </Panel>

      <div>
        <h2 className="text-xl font-extrabold">Plans</h2>
        <p className="mt-1 text-sm text-ink-muted">All plans get the same fair matching. Proposed test prices.</p>
        <div className="mt-4 grid gap-4 md:grid-cols-2 2xl:grid-cols-4">
          {plans.map((p) => (
            <Card key={p.code} className={current?.plan.name === p.name ? "p-6 ring-2 ring-brand" : "p-6"}>
              <p className="font-extrabold text-navy">{p.name}</p>
              <p className="mt-1">
                <span className="text-2xl font-extrabold text-navy">{formatPrice(p.priceCents)}</span>
                {p.priceCents !== null && <span className="text-sm text-ink-muted"> /mo</span>}
              </p>
              <ul className="mt-4 space-y-1.5 text-sm">
                {p.features.map((f) => (
                  <li key={f} className="flex gap-2">
                    <Check className="mt-0.5 size-4 shrink-0 text-teal" aria-hidden /> {f}
                  </li>
                ))}
              </ul>
            </Card>
          ))}
        </div>
      </div>

      <Panel title="Billing history">
        <EmptyState icon={Receipt} title="No invoices yet">
          Invoices and receipts will appear here once online billing is turned on.
        </EmptyState>
      </Panel>
    </>
  );
}
