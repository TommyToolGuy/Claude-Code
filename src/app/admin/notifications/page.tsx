import { Mail } from "lucide-react";
import { EmptyState, PageHeader, Panel, Stat, formatDateTime } from "@/components/portal/ui";
import { Pager, StatusText, Table, enumLabel, pageParam } from "@/components/admin/list";
import { requireAdmin } from "@/server/auth/session";
import { getDb } from "@/server/db";
import { messagingStatus } from "@/server/notify";

export const metadata = { title: "Sent messages" };
const PAGE = 50;

export default async function NotificationsPage({ searchParams }: PageProps<"/admin/notifications">) {
  await requireAdmin("compliance.view");
  const page = pageParam((await searchParams).page);
  const db = await getDb();
  const [rows, total, failed, queued] = await Promise.all([
    db.notification.findMany({
      orderBy: { createdAt: "desc" },
      skip: (page - 1) * PAGE,
      take: PAGE,
      select: { id: true, channel: true, template: true, recipientMasked: true, status: true, provider: true, attempts: true, error: true, createdAt: true, sentAt: true, previewText: true },
    }),
    db.notification.count(),
    db.notification.count({ where: { status: "FAILED" } }),
    db.notification.count({ where: { status: "QUEUED" } }),
  ]);
  const mode = messagingStatus();
  return (
    <>
      <PageHeader
        title="Sent messages"
        description="Every email and text the platform sends. Messages never include health details, and addresses are masked once a message is sent."
      />
      <div className="grid gap-4 sm:grid-cols-3">
        <Stat label="Email" value={mode.email === "log" ? "Not sending" : mode.email.toUpperCase()} hint={mode.email === "log" ? "Test mode: messages are only shown here" : "Live"} />
        <Stat label="Text messages" value={mode.sms === "off" ? "Off" : mode.sms === "log" ? "Not sending" : "Twilio"} hint={mode.sms === "off" ? "Turn on with SMS_PROVIDER" : undefined} />
        <Stat label="Waiting / failed" value={`${queued} / ${failed}`} hint="Retried automatically up to 5 times" />
      </div>
      <Panel title="Recent messages">
        {rows.length === 0 ? (
          <EmptyState icon={Mail} title="Nothing sent yet" />
        ) : (
          <Table head={["When", "Message", "To", "Status", ""]}>
            {rows.map((n) => (
              <tr key={n.id} className="align-top">
                <td className="whitespace-nowrap px-4 py-3">{formatDateTime(n.createdAt)}</td>
                <td className="px-4 py-3">
                  <span className="font-semibold text-navy">{enumLabel(n.template.toUpperCase())}</span>
                  <span className="block text-xs text-ink-muted">{n.channel === "SMS" ? "Text" : "Email"}</span>
                </td>
                <td className="px-4 py-3 font-mono text-xs">{n.recipientMasked}</td>
                <td className="px-4 py-3">
                  <StatusText tone={n.status === "SENT" ? "good" : n.status === "FAILED" ? "bad" : "warn"}>{enumLabel(n.status)}</StatusText>
                  {n.provider && <span className="block text-xs text-ink-muted">{n.provider === "log" ? "test mode" : n.provider}</span>}
                  {n.error && <span className="block max-w-56 text-xs text-danger">{n.error}</span>}
                </td>
                <td className="px-4 py-3">
                  {n.previewText && (
                    <details>
                      <summary className="cursor-pointer text-sm font-semibold text-brand-600">Preview</summary>
                      <pre className="mt-2 max-w-md whitespace-pre-wrap rounded-xl bg-sky p-3 text-xs">{n.previewText}</pre>
                    </details>
                  )}
                </td>
              </tr>
            ))}
          </Table>
        )}
        <Pager base="/admin/notifications" params={{}} page={page} total={total} pageSize={PAGE} />
      </Panel>
    </>
  );
}
