import Link from "next/link";
import { ActionForm } from "@/components/forms/action-form";
import { CheckboxField, TextArea, TextField } from "@/components/forms/fields";
import { PageHeader, Panel, formatDate, formatDateTime } from "@/components/portal/ui";
import { StatusText, Table, enumLabel, statusTone } from "@/components/admin/list";
import { Badge } from "@/components/ui/badge";
import { requireAdmin } from "@/server/auth/session";
import { getDb } from "@/server/db";
import { can } from "@/lib/permissions";
import { formatPrice } from "@/server/plans";
import { siteOrigin, stripeConfigured, stripeTestMode } from "@/server/billing/stripe";
import { savePlanAction, syncPlanAction } from "../actions";

export const metadata = { title: "Plans & subscriptions" };

export default async function SubscriptionsPage() {
  const admin = await requireAdmin("billing.view");
  const canEdit = can(admin.adminRole, "billing.manage");
  const db = await getDb();
  const [plans, subs] = await Promise.all([
    db.subscriptionPlan.findMany({ orderBy: { sortOrder: "asc" }, include: { _count: { select: { subscriptions: { where: { status: { in: ["ACTIVE", "TRIALING", "PAST_DUE"] } } } } } } }),
    db.subscription.findMany({ orderBy: { updatedAt: "desc" }, take: 50, include: { plan: { select: { name: true } }, dentist: { select: { id: true, practiceName: true, isSampleData: true } } } }),
  ]);
  const online = stripeConfigured();
  const webhookUrl = `${await siteOrigin()}/api/stripe/webhook`;

  return (
    <>
      <PageHeader title="Plans & subscriptions" description="Flat monthly memberships. Prices never depend on referrals, and plans can't promise patient volume." />

      <Panel title="Stripe connection">
        {online ? (
          <div className="space-y-2 text-sm">
            <p className="flex items-center gap-2">
              <StatusText tone="good">Connected</StatusText>
              {stripeTestMode() ? <Badge variant="warning">Test mode</Badge> : <Badge variant="teal">Live mode</Badge>}
              {!process.env.STRIPE_WEBHOOK_SECRET && <StatusText tone="bad">Webhook secret missing</StatusText>}
            </p>
            <p className="text-ink-muted">
              Webhook address to add in Stripe (Developers → Webhooks): <code className="rounded bg-sky px-1.5 py-0.5 text-navy">{webhookUrl}</code>
            </p>
          </div>
        ) : (
          <div className="space-y-2 text-sm text-ink-muted">
            <p>
              <StatusText tone="warn">Not connected</StatusText>
            </p>
            <p>Practices can&apos;t pay online yet. You can still add memberships by hand from a practice&apos;s page. Setup steps are in docs/STRIPE.md.</p>
          </div>
        )}
      </Panel>

      <div className="space-y-4">
        <h2 className="text-xl font-extrabold">Plans</h2>
        {plans.map((p) => (
          <Panel key={p.id}>
            <div className="mb-4 flex flex-wrap items-center gap-2">
              <h3 className="text-lg font-extrabold">{p.name}</h3>
              <span className="text-ink-muted">{formatPrice(p.monthlyPriceCents)}/mo</span>
              {!p.isActive && <StatusText tone="neutral">Off</StatusText>}
              {p.isActive && !p.isPublic && <StatusText tone="neutral">Hidden</StatusText>}
              {p.stripePriceId ? <StatusText tone="good">Online checkout ready</StatusText> : p.monthlyPriceCents !== null ? <StatusText tone="warn">Not in Stripe yet</StatusText> : null}
              <span className="text-sm text-ink-muted">· {p._count.subscriptions} active</span>
            </div>
            {canEdit ? (
              <div className="space-y-4">
                <ActionForm action={savePlanAction} submitLabel="Save plan" idPrefix={`${p.id}-`}>
                  <input type="hidden" name="planId" value={p.id} />
                  <div className="grid gap-4 sm:grid-cols-[1fr_160px]">
                    <TextField name="name" label="Name" defaultValue={p.name} />
                    <TextField name="price" label="Monthly price ($)" defaultValue={p.monthlyPriceCents === null ? "" : (p.monthlyPriceCents / 100).toFixed(2)} hint="Blank = custom" />
                  </div>
                  <TextField name="description" label="Short description" defaultValue={p.description ?? ""} />
                  <TextArea name="features" label="Features (one per line)" rows={4} defaultValue={Array.isArray(p.features) ? (p.features as string[]).join("\n") : ""} hint="Profile and account features only. Never referral counts." />
                  <div className="flex flex-wrap gap-6">
                    <CheckboxField name="isActive" label="Plan is available" defaultChecked={p.isActive} />
                    <CheckboxField name="isPublic" label="Show on the For Dentists page" defaultChecked={p.isPublic} />
                  </div>
                </ActionForm>
                {online && !p.stripePriceId && p.monthlyPriceCents !== null && (
                  <ActionForm action={syncPlanAction} submitLabel="Connect to Stripe" submitVariant="outline" idPrefix={`sync-${p.id}-`}>
                    <input type="hidden" name="planId" value={p.id} />
                  </ActionForm>
                )}
              </div>
            ) : (
              <p className="text-sm text-ink-muted">{p.description}</p>
            )}
          </Panel>
        ))}
      </div>

      <div className="space-y-3">
        <h2 className="text-xl font-extrabold">Recent memberships</h2>
        <Table head={["Practice", "Plan", "Status", "Source", "Period ends", "Updated"]}>
          {subs.map((s) => (
            <tr key={s.id}>
              <td className="px-4 py-3">
                <Link href={`/admin/dentists/${s.dentist.id}`} className="font-semibold text-navy hover:underline">
                  {s.dentist.practiceName}
                </Link>
                {s.dentist.isSampleData && <span className="ml-1 text-xs text-warning">sample</span>}
              </td>
              <td className="px-4 py-3">{s.plan.name}</td>
              <td className="px-4 py-3">
                <StatusText tone={statusTone(s.status)}>{enumLabel(s.status)}</StatusText>
                {s.cancelAtPeriodEnd && <span className="ml-1 text-xs text-ink-muted">cancels at period end</span>}
              </td>
              <td className="px-4 py-3">{s.source === "manual" ? "Manual" : "Stripe"}</td>
              <td className="px-4 py-3 whitespace-nowrap">{s.currentPeriodEnd ? formatDate(s.currentPeriodEnd) : "—"}</td>
              <td className="px-4 py-3 whitespace-nowrap">{formatDateTime(s.updatedAt)}</td>
            </tr>
          ))}
        </Table>
      </div>
    </>
  );
}
