import { Check, ExternalLink, Receipt } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Card } from "@/components/ui/card";
import { ActionForm } from "@/components/forms/action-form";
import { EmptyState, PageHeader, Panel, formatDate, formatDateTime } from "@/components/portal/ui";
import { canManagePractice, requirePractice } from "@/server/auth/practice";
import { getBilling, getInvoices } from "@/server/portal/practice";
import { formatPrice, getPublicPlans } from "@/server/plans";
import { stripeConfigured, stripeTestMode } from "@/server/billing/stripe";
import { siteConfig } from "@/config/site";
import { openBillingPortalAction, startCheckoutAction } from "../actions";

export const metadata = { title: "Membership & billing" };

const STATUS: Record<string, string> = {
  TRIALING: "Trial",
  ACTIVE: "Active",
  PAST_DUE: "Payment past due",
  UNPAID: "Unpaid",
  CANCELED: "Canceled",
  INCOMPLETE: "Waiting for payment",
};

const money = (cents: number, currency: string) => (cents / 100).toLocaleString("en-US", { style: "currency", currency: currency.toUpperCase() });

export default async function BillingPage({ searchParams }: PageProps<"/dashboard/billing">) {
  const ctx = await requirePractice();
  const [subs, plans, invoices, sp] = await Promise.all([getBilling(ctx), getPublicPlans(), getInvoices(ctx), searchParams]);
  const current = subs.find((s) => ["ACTIVE", "TRIALING", "PAST_DUE", "INCOMPLETE"].includes(s.status));
  const online = stripeConfigured();
  const canEdit = canManagePractice(ctx);

  return (
    <>
      <PageHeader title="Membership & billing" description={siteConfig.paidDisclosure} />
      {sp.checkout === "success" && (
        <p className="rounded-2xl bg-teal-100 px-4 py-3 text-sm font-semibold text-teal-700">Thanks! Your payment went through. Your membership will show here in a moment (refresh if it doesn&apos;t).</p>
      )}
      {sp.checkout === "cancelled" && <p className="rounded-2xl bg-sky px-4 py-3 text-sm font-semibold text-navy">Checkout was cancelled. You haven&apos;t been charged.</p>}
      {online && stripeTestMode() && <Badge variant="warning">Stripe test mode: no real charges</Badge>}

      <Panel title="Your membership">
        {current ? (
          <div className="space-y-4">
            <div className="flex flex-wrap items-center gap-3">
              <p className="text-2xl font-extrabold text-navy">{current.plan.name}</p>
              <Badge variant={current.status === "PAST_DUE" || current.status === "INCOMPLETE" ? "warning" : "teal"}>{STATUS[current.status]}</Badge>
              {current.source === "manual" && <Badge>Arranged with our team</Badge>}
            </div>
            <p className="text-ink-muted">
              {formatPrice(current.plan.monthlyPriceCents)}
              {current.plan.monthlyPriceCents !== null && " per month"}
              {current.currentPeriodEnd && ` · ${current.cancelAtPeriodEnd ? "ends" : "renews"} ${formatDate(current.currentPeriodEnd)}`}
            </p>
            {current.source === "stripe" && canEdit && (
              <ActionForm action={openBillingPortalAction} submitLabel="Manage billing" submitVariant="outline" footer={<span className="text-sm text-ink-muted">Change plan, update your card, download invoices or cancel.</span>} />
            )}
          </div>
        ) : (
          <p className="text-ink-muted">
            You don&apos;t have a membership yet. {online ? "Choose a plan below to start." : `Online sign-up isn't connected yet. To start now, call us at ${siteConfig.phone}.`}
          </p>
        )}
      </Panel>

      <div>
        <h2 className="text-xl font-extrabold">Plans</h2>
        <p className="mt-1 text-sm text-ink-muted">All plans get the same fair matching. Proposed test prices. Founding members can enter a promotion code at checkout.</p>
        <div className="mt-4 grid gap-4 md:grid-cols-2 2xl:grid-cols-4">
          {plans.map((p) => {
            const isCurrent = current?.plan.name === p.name;
            return (
              <Card key={p.code} className={isCurrent ? "flex flex-col p-6 ring-2 ring-brand" : "flex flex-col p-6"}>
                <p className="font-extrabold text-navy">{p.name}</p>
                <p className="mt-1">
                  <span className="text-2xl font-extrabold text-navy">{formatPrice(p.priceCents)}</span>
                  {p.priceCents !== null && <span className="text-sm text-ink-muted"> /mo</span>}
                </p>
                <ul className="mt-4 flex-1 space-y-1.5 text-sm">
                  {p.features.map((f) => (
                    <li key={f} className="flex gap-2">
                      <Check className="mt-0.5 size-4 shrink-0 text-teal" aria-hidden /> {f}
                    </li>
                  ))}
                </ul>
                <div className="mt-5">
                  {isCurrent ? (
                    <Badge variant="teal">Your plan</Badge>
                  ) : p.priceCents === null ? (
                    <a href={siteConfig.phoneHref} className="text-sm font-bold text-brand-600 hover:underline">
                      Call us for pricing
                    </a>
                  ) : online && canEdit && !current ? (
                    <ActionForm action={startCheckoutAction} submitLabel={`Choose ${p.name}`} submitVariant="outline">
                      <input type="hidden" name="plan" value={p.code} />
                    </ActionForm>
                  ) : null}
                </div>
              </Card>
            );
          })}
        </div>
      </div>

      <Panel title="Billing history">
        {invoices.length === 0 ? (
          <EmptyState icon={Receipt} title="No invoices yet">
            Invoices and receipts appear here after your first payment.
          </EmptyState>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="text-ink-muted">
                <tr>
                  <th className="py-2 pr-4 font-semibold">Date</th>
                  <th className="py-2 pr-4 font-semibold">Invoice</th>
                  <th className="py-2 pr-4 font-semibold">Amount</th>
                  <th className="py-2 pr-4 font-semibold">Status</th>
                  <th className="py-2 font-semibold">
                    <span className="sr-only">Link</span>
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-line">
                {invoices.map((i) => (
                  <tr key={i.id}>
                    <td className="py-3 pr-4">{formatDateTime(i.paidAt ?? i.createdAt)}</td>
                    <td className="py-3 pr-4">{i.number ?? "—"}</td>
                    <td className="py-3 pr-4 font-semibold text-navy">{money(i.status === "paid" ? i.amountPaidCents : i.amountDueCents, i.currency)}</td>
                    <td className="py-3 pr-4 capitalize">{i.status}</td>
                    <td className="py-3">
                      {i.hostedInvoiceUrl && (
                        <a href={i.hostedInvoiceUrl} target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-1 font-bold text-brand-600 hover:underline">
                          View <ExternalLink className="size-3.5" aria-hidden />
                        </a>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </Panel>
    </>
  );
}
