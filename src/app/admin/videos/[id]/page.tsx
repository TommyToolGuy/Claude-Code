import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft, Check, X } from "lucide-react";
import { ActionForm } from "@/components/forms/action-form";
import { TextField } from "@/components/forms/fields";
import { PageHeader, Panel, formatDateTime } from "@/components/portal/ui";
import { StatusText } from "@/components/admin/list";
import { Badge } from "@/components/ui/badge";
import { requireAdmin } from "@/server/auth/session";
import { getDb } from "@/server/db";
import { reviewVideoAction } from "../../actions";

export const metadata = { title: "Review video" };

/** Opened from the phone alert, so it's laid out for a phone screen first. */
export default async function ReviewVideoPage({ params }: PageProps<"/admin/videos/[id]">) {
  await requireAdmin("dentists.manage");
  const { id } = await params;
  if (!/^[a-z0-9]{20,40}$/.test(id)) notFound();
  const db = await getDb();
  const v = await db.practiceVideo.findUnique({ where: { id }, include: { dentist: { select: { id: true, practiceName: true, isSampleData: true } } } });
  if (!v) notFound();
  const playable = v.status === "PENDING" || v.status === "APPROVED";

  return (
    <>
      <Link href="/admin/videos" className="inline-flex items-center gap-1.5 text-sm font-bold text-brand-600 hover:underline">
        <ArrowLeft className="size-4" aria-hidden /> All videos
      </Link>
      <PageHeader
        title={v.dentist.practiceName}
        description={
          <span className="flex flex-wrap items-center gap-2">
            <StatusText tone={v.status === "PENDING" ? "warn" : v.status === "APPROVED" ? "good" : v.status === "REJECTED" ? "bad" : "neutral"}>
              {{ PENDING: "Waiting for review", APPROVED: "Approved", REJECTED: "Rejected", REPLACED: "Replaced" }[v.status]}
            </StatusText>
            {v.dentist.isSampleData && <Badge variant="warning">Fictional sample</Badge>}
            <span>Uploaded {formatDateTime(v.createdAt)}</span>
            <span>{v.sizeBytes < 1048576 ? `${Math.max(1, Math.round(v.sizeBytes / 1024))} KB` : `${(v.sizeBytes / 1048576).toFixed(1)} MB`}</span>
          </span>
        }
      />
      <Panel>
        {playable ? (
          <video controls preload="metadata" playsInline className="aspect-video w-full max-w-3xl rounded-2xl bg-navy" src={`/api/videos/${v.id}`} />
        ) : (
          <p className="text-sm text-ink-muted">This file was removed after it was {v.status === "REJECTED" ? "rejected" : "replaced"}.</p>
        )}
        <p className="mt-3 text-sm">
          <Link href={`/admin/dentists/${v.dentist.id}`} className="font-bold text-brand-600 hover:underline">
            Practice details
          </Link>
        </p>
      </Panel>
      {v.status === "PENDING" ? (
        <Panel title="Your decision" description="Check that no patients appear, and there are no prices, guarantees, or claims like “best” or “top.”">
          <div className="grid gap-6 md:grid-cols-2">
            <ActionForm action={reviewVideoAction} submitLabel="Approve and publish">
              <input type="hidden" name="videoId" value={v.id} />
              <input type="hidden" name="decision" value="approve" />
              <p className="flex items-center gap-2 text-sm text-ink-muted">
                <Check className="size-4 text-teal-700" aria-hidden /> Shows on the practice&apos;s public profile right away.
              </p>
            </ActionForm>
            <ActionForm action={reviewVideoAction} submitLabel="Reject" submitVariant="outline">
              <input type="hidden" name="videoId" value={v.id} />
              <input type="hidden" name="decision" value="reject" />
              <TextField name="note" label="Reason (the practice sees this)" placeholder="A patient's face is visible at 0:12" />
              <p className="flex items-center gap-2 text-sm text-ink-muted">
                <X className="size-4 text-danger" aria-hidden /> The file is deleted. The practice can upload a new one.
              </p>
            </ActionForm>
          </div>
        </Panel>
      ) : (
        v.reviewNote && (
          <Panel title="Review note">
            <p className="text-sm">{v.reviewNote}</p>
          </Panel>
        )
      )}
    </>
  );
}
