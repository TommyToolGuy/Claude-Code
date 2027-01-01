import Link from "next/link";
import { Clapperboard } from "lucide-react";
import { EmptyState, PageHeader, Panel, formatDateTime } from "@/components/portal/ui";
import { StatusText } from "@/components/admin/list";
import { ActionForm } from "@/components/forms/action-form";
import { NTFY_TOPIC_RULE, topicHint } from "@/server/videos";
import { testPhoneAlertAction } from "../actions";
import { requireAdmin } from "@/server/auth/session";
import { getDb } from "@/server/db";

export const metadata = { title: "Intro videos" };

export default async function AdminVideosPage() {
  await requireAdmin("dentists.manage");
  const db = await getDb();
  const [waiting, recent] = await Promise.all([
    db.practiceVideo.findMany({ where: { status: "PENDING" }, orderBy: { createdAt: "asc" }, include: { dentist: { select: { practiceName: true } } } }),
    db.practiceVideo.findMany({ where: { status: { in: ["APPROVED", "REJECTED"] } }, orderBy: { reviewedAt: "desc" }, take: 20, include: { dentist: { select: { practiceName: true } } } }),
  ]);
  return (
    <>
      <PageHeader title="Intro videos" description="Practices upload a short intro video. Nothing shows on the site until you approve it here." />
      <Panel title={`Waiting for review (${waiting.length})`}>
        {waiting.length === 0 ? (
          <EmptyState icon={Clapperboard} title="Nothing to review">
            New uploads show up here, and you get a phone alert if ntfy is set up.
          </EmptyState>
        ) : (
          <ul className="divide-y divide-line">
            {waiting.map((v) => (
              <li key={v.id} className="flex flex-wrap items-center justify-between gap-2 py-3">
                <Link href={`/admin/videos/${v.id}`} className="font-bold text-brand-600 hover:underline">
                  {v.dentist.practiceName}
                </Link>
                <span className="text-sm text-ink-muted">Uploaded {formatDateTime(v.createdAt)}</span>
              </li>
            ))}
          </ul>
        )}
      </Panel>
      <Panel title="Phone alerts" description="New uploads send an alert through ntfy. Send a test to check your phone gets it.">
        <p className="mb-4 text-sm">
          {(() => {
            const topic = process.env.NTFY_TOPIC?.trim();
            if (!topic) return <span className="text-danger">NTFY_TOPIC isn&apos;t set, so no alerts are sent.</span>;
            return (
              <>
                Topic {topicHint(topic)}
                {!NTFY_TOPIC_RULE.test(topic) && <span className="text-danger"> (not a valid ntfy topic: use only letters, numbers, - and _)</span>}
                {" · "}server {(process.env.NTFY_SERVER?.trim() || "https://ntfy.sh").replace(/^https?:\/\//, "")}
                {process.env.NTFY_TOKEN?.trim() ? " · with access token" : ""}
              </>
            );
          })()}
        </p>
        <ActionForm action={testPhoneAlertAction} submitLabel="Send test alert" submitVariant="outline" />
      </Panel>
      {recent.length > 0 && (
        <Panel title="Recently reviewed">
          <ul className="divide-y divide-line text-sm">
            {recent.map((v) => (
              <li key={v.id} className="flex flex-wrap items-center justify-between gap-2 py-3">
                <Link href={`/admin/videos/${v.id}`} className="font-semibold text-navy hover:underline">
                  {v.dentist.practiceName}
                </Link>
                <span className="flex items-center gap-2">
                  <StatusText tone={v.status === "APPROVED" ? "good" : "bad"}>{v.status === "APPROVED" ? "Approved" : "Rejected"}</StatusText>
                  <span className="text-ink-muted">{formatDateTime(v.reviewedAt)}</span>
                </span>
              </li>
            ))}
          </ul>
        </Panel>
      )}
    </>
  );
}
