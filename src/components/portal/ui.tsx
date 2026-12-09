import * as React from "react";
import { Card } from "@/components/ui/card";
import { cn } from "@/lib/utils";
import { URGENCY_OPTIONS } from "@/lib/intake";
import type { MatchOutcome, MatchStatus } from "@/generated/prisma/client";
import { OUTCOME_LABELS } from "@/lib/referral-status";

export function PageHeader({ title, description, actions }: { title: string; description?: React.ReactNode; actions?: React.ReactNode }) {
  return (
    <div className="flex flex-wrap items-end justify-between gap-4">
      <div>
        <h1 className="text-3xl font-extrabold md:text-4xl">{title}</h1>
        {description && <p className="mt-2 max-w-2xl text-ink-muted">{description}</p>}
      </div>
      {actions}
    </div>
  );
}

export function Panel({ title, description, children, className, id }: { title?: string; description?: React.ReactNode; children: React.ReactNode; className?: string; id?: string }) {
  return (
    <Card id={id} className={cn("p-6 sm:p-8", className)}>
      {title && <h2 className="text-xl font-extrabold">{title}</h2>}
      {description && <p className="mt-1 text-sm text-ink-muted">{description}</p>}
      <div className={title || description ? "mt-6" : undefined}>{children}</div>
    </Card>
  );
}

export function Stat({ label, value, hint }: { label: string; value: React.ReactNode; hint?: string }) {
  return (
    <Card className="p-5">
      <p className="text-sm font-semibold text-ink-muted">{label}</p>
      <p className="mt-1 text-3xl font-extrabold text-navy">{value}</p>
      {hint && <p className="mt-1 text-xs text-ink-muted">{hint}</p>}
    </Card>
  );
}

export function EmptyState({ icon: Icon, title, children }: { icon: React.ComponentType<{ className?: string }>; title: string; children?: React.ReactNode }) {
  return (
    <div className="rounded-2xl border-2 border-dashed border-line px-6 py-12 text-center">
      <Icon className="mx-auto size-8 text-brand-600" />
      <p className="mt-3 font-bold text-navy">{title}</p>
      {children && <div className="mx-auto mt-1 max-w-md text-sm text-ink-muted">{children}</div>}
    </div>
  );
}

export const urgencyLabel = (v: string) => URGENCY_OPTIONS.find((o) => o.value === v)?.label ?? v;
const PAYMENT_LABELS: Record<string, string> = {
  INSURANCE: "Using dental insurance",
  SELF_PAY: "Paying out of pocket",
  IN_OFFICE_MEMBERSHIP: "Interested in an in-office savings plan",
  NOT_SURE: "Not sure yet",
};
export const paymentLabel = (v: string) => PAYMENT_LABELS[v] ?? v;

const STATUS_STYLES: Record<string, string> = {
  OFFERED: "bg-teal-100 text-teal-700",
  ACCEPTED: "bg-brand-100 text-navy",
  DECLINED: "bg-line/60 text-ink-muted",
  EXPIRED: "bg-line/60 text-ink-muted",
};
const STATUS_LABELS: Record<string, string> = { OFFERED: "New", ACCEPTED: "Accepted", DECLINED: "Declined", EXPIRED: "Expired" };

export function MatchStatusPill({ status, outcome }: { status: MatchStatus; outcome?: MatchOutcome | null }) {
  const label = status === "ACCEPTED" && outcome ? OUTCOME_LABELS[outcome] : (STATUS_LABELS[status] ?? status);
  return <span className={cn("inline-flex rounded-full px-2.5 py-1 text-xs font-bold", STATUS_STYLES[status] ?? "bg-line text-ink")}>{label}</span>;
}

export function formatDateTime(d: Date | null | undefined) {
  if (!d) return "";
  return d.toLocaleString("en-US", { timeZone: "America/Los_Angeles", month: "short", day: "numeric", hour: "numeric", minute: "2-digit" });
}

/** Date only, with the year (for dates months away such as renewals and deletion dates). */
export function formatDate(d: Date | null | undefined) {
  if (!d) return "";
  return d.toLocaleDateString("en-US", { timeZone: "America/Los_Angeles", month: "short", day: "numeric", year: "numeric" });
}

export function timeLeft(d: Date | null | undefined) {
  if (!d) return null;
  const ms = d.getTime() - Date.now();
  if (ms <= 0) return "Expired";
  const h = Math.floor(ms / 3_600_000);
  if (h >= 24) return `${Math.floor(h / 24)}d ${h % 24}h left`;
  return h >= 1 ? `${h}h left` : `${Math.max(1, Math.floor(ms / 60_000))}m left`;
}
