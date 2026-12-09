import Link from "next/link";
import { Mail, ShieldCheck } from "lucide-react";
import { ActionForm } from "@/components/forms/action-form";
import { SelectField, TextArea } from "@/components/forms/fields";
import { EmptyState, PageHeader, Panel, formatDate, formatDateTime } from "@/components/portal/ui";
import { StatusText, enumLabel, firstParam } from "@/components/admin/list";
import { requireAdmin } from "@/server/auth/session";
import { getDb } from "@/server/db";
import { cn } from "@/lib/utils";
import { daysUntil } from "@/lib/format";
import { markContactHandledAction, updatePrivacyRequestAction } from "../actions";

export const metadata = { title: "Privacy & messages" };

const TYPE_LABELS: Record<string, string> = {
  ACCESS: "See my information",
  LIST_RECIPIENTS: "Who received my information",
  STOP_SHARING: "Stop sharing",
  DELETE: "Delete my information",
  CORRECT: "Correct my information",
  APPEAL: "Appeal",
};

const STEPS: Record<string, string> = {
  ACCESS: "Confirm identity, then send a copy of their name, contact details, requests and consent records.",
  LIST_RECIPIENTS: "Confirm identity, then list the practices on each of their requests (Compliance → Consent records).",
  STOP_SHARING: "Confirm identity, then cancel open requests. Use Delete if they also want their data gone.",
  DELETE: "Confirm identity, open their request and use Delete patient details. That also asks practices to delete it. Finish within 30 days of confirming.",
  CORRECT: "Confirm identity, then correct the details on their request.",
  APPEAL: "Have someone other than the first reviewer look again. Answer in writing within 45 days; if denied, include how to contact the Nevada Attorney General.",
};

export default async function RequestsPage({ searchParams }: PageProps<"/admin/requests">) {
  await requireAdmin("support.manage");
  const sp = await searchParams;
  const tab = firstParam(sp.tab) === "messages" ? "messages" : "privacy";
  return (
    <>
      <PageHeader title="Privacy requests & messages" description="Nevada law gives people 45 days for an answer. These records contain personal details; every change is logged." />
      <nav aria-label="Sections" className="flex flex-wrap gap-2">
        {[
          { key: "privacy", label: "Privacy requests" },
          { key: "messages", label: "Contact messages" },
        ].map((t) => (
          <Link
            key={t.key}
            href={`/admin/requests?tab=${t.key}`}
            aria-current={t.key === tab ? "page" : undefined}
            className={cn("rounded-full px-4 py-2 text-sm font-bold", t.key === tab ? "bg-navy text-white" : "bg-white text-navy ring-1 ring-line hover:bg-sky")}
          >
            {t.label}
          </Link>
        ))}
      </nav>
      {tab === "privacy" ? <PrivacyRequests /> : <Messages />}
    </>
  );
}

async function PrivacyRequests() {
  const db = await getDb();
  const rows = await db.privacyRequest.findMany({ orderBy: [{ completedAt: { sort: "desc", nulls: "first" } }, { dueAt: "asc" }], take: 100 });
  const refs = rows.map((r) => r.reference).filter((x): x is string => Boolean(x));
  const referrals = refs.length ? await db.referral.findMany({ where: { reference: { in: refs } }, select: { id: true, reference: true } }) : [];
  const byRef = new Map(referrals.map((r) => [r.reference, r.id]));
  if (rows.length === 0) return <EmptyState icon={ShieldCheck} title="No privacy requests yet">Requests from the Your Privacy Choices page appear here.</EmptyState>;
  return (
    <div className="space-y-4">
      {rows.map((r) => {
        const open = r.status === "RECEIVED" || r.status === "VERIFYING";
        const daysLeft = daysUntil(r.dueAt);
        const refId = r.reference ? byRef.get(r.reference) : undefined;
        return (
          <Panel key={r.id} title={`${TYPE_LABELS[r.type]} · ${r.name}`}>
            <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-sm">
              <StatusText tone={open ? (daysLeft <= 7 ? "bad" : "warn") : r.status === "COMPLETED" ? "good" : "neutral"}>{enumLabel(r.status)}</StatusText>
              <span className="text-ink-muted">Received {formatDateTime(r.createdAt)}</span>
              {open && <span className={cn("font-semibold", daysLeft <= 7 ? "text-danger" : "text-navy")}>{daysLeft < 0 ? `${-daysLeft} days overdue` : `Due ${formatDate(r.dueAt)} (${daysLeft} days)`}</span>}
            </div>
            <dl className="mt-4 grid gap-x-6 gap-y-1 text-sm sm:grid-cols-[auto_1fr]">
              <dt className="text-ink-muted">Email</dt>
              <dd>{r.email ?? "—"}</dd>
              <dt className="text-ink-muted">Phone</dt>
              <dd>{r.phone ?? "—"}</dd>
              <dt className="text-ink-muted">Reference</dt>
              <dd>
                {r.reference ?? "—"}
                {refId && (
                  <Link href={`/admin/referrals/${refId}`} className="ml-2 font-semibold text-brand-600 underline">
                    Open request
                  </Link>
                )}
                {r.reference && !refId && <span className="ml-2 text-ink-muted">(no request with this reference)</span>}
              </dd>
              {r.details && (
                <>
                  <dt className="text-ink-muted">Details</dt>
                  <dd className="whitespace-pre-wrap">{r.details}</dd>
                </>
              )}
            </dl>
            <p className="mt-4 rounded-xl bg-sky p-3 text-sm">
              <strong className="text-navy">Steps: </strong>
              {STEPS[r.type]}
            </p>
            <ActionForm action={updatePrivacyRequestAction} submitLabel="Save" idPrefix={`p-${r.id}-`} className="mt-4 space-y-4">
              <input type="hidden" name="requestId" value={r.id} />
              <SelectField
                name="status"
                label="Status"
                defaultValue={r.status}
                options={[
                  { value: "RECEIVED", label: "Received" },
                  { value: "VERIFYING", label: "Confirming identity" },
                  { value: "COMPLETED", label: "Completed" },
                  { value: "DENIED", label: "Denied (they can appeal)" },
                ]}
              />
              <TextArea name="response" label="What we did / our answer" defaultValue={r.response ?? ""} rows={3} optional />
            </ActionForm>
          </Panel>
        );
      })}
    </div>
  );
}

async function Messages() {
  const db = await getDb();
  const rows = await db.contactMessage.findMany({ orderBy: [{ handledAt: { sort: "desc", nulls: "first" } }, { createdAt: "desc" }], take: 100 });
  if (rows.length === 0) return <EmptyState icon={Mail} title="No messages yet">Messages from the Contact page appear here.</EmptyState>;
  return (
    <div className="space-y-4">
      {rows.map((m) => (
        <Panel key={m.id} title={`${m.name} · ${enumLabel(m.topic.toUpperCase())}`}>
          <p className="text-sm text-ink-muted">
            {formatDateTime(m.createdAt)} · <a href={`mailto:${m.email}`} className="font-semibold text-brand-600 underline">{m.email}</a>
            {m.phone && ` · ${m.phone}`}
          </p>
          <p className="mt-3 whitespace-pre-wrap">{m.message}</p>
          {m.handledAt ? (
            <p className="mt-3 text-sm"><StatusText tone="good">Handled {formatDate(m.handledAt)}</StatusText></p>
          ) : (
            <ActionForm action={markContactHandledAction} submitLabel="Mark handled" submitVariant="outline" idPrefix={`m-${m.id}-`} className="mt-3">
              <input type="hidden" name="messageId" value={m.id} />
            </ActionForm>
          )}
        </Panel>
      ))}
    </div>
  );
}
