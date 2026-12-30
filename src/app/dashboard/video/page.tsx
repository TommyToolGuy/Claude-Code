import Link from "next/link";
import { Clapperboard, Lock } from "lucide-react";
import { PageHeader, Panel, formatDateTime } from "@/components/portal/ui";
import { VideoUploader } from "@/components/portal/video-uploader";
import { StatusText } from "@/components/admin/list";
import { Button } from "@/components/ui/button";
import { canManagePractice, requirePractice } from "@/server/auth/practice";
import { getDb } from "@/server/db";
import { videoUploadAccess } from "@/server/videos";
import { videoStorageReady } from "@/server/video-storage";

export const metadata = { title: "Intro video" };

const LABEL = { PENDING: "Waiting for review", APPROVED: "Live on your profile", REJECTED: "Not approved", REPLACED: "Replaced" } as const;
const TONE = { PENDING: "warn", APPROVED: "good", REJECTED: "bad", REPLACED: "neutral" } as const;

export default async function VideoPage() {
  const ctx = await requirePractice();
  const db = await getDb();
  const [access, ready, videos] = await Promise.all([
    videoUploadAccess(ctx.dentistId),
    videoStorageReady(),
    db.practiceVideo.findMany({ where: { dentistId: ctx.dentistId, status: { not: "REPLACED" } }, orderBy: { createdAt: "desc" }, take: 5 }),
  ]);
  const live = videos.find((v) => v.status === "APPROVED");
  const canEdit = canManagePractice(ctx);

  return (
    <>
      <PageHeader
        title="Intro video"
        description="Introduce your office to patients with a short video on your public profile. Included with a paid membership. We watch every video before it goes live."
      />

      {live && (
        <Panel title="Your live video">
          <video controls preload="metadata" playsInline className="aspect-video w-full max-w-2xl rounded-2xl bg-navy" src={`/api/videos/${live.id}`} />
        </Panel>
      )}

      <Panel title={live ? "Replace your video" : "Upload a video"}>
        {!canEdit ? (
          <p className="text-sm text-ink-muted">Only practice owners and managers can upload a video.</p>
        ) : !access.ok ? (
          <div className="flex flex-col items-start gap-4">
            <p className="flex items-start gap-2 text-sm">
              <Lock className="mt-0.5 size-4 shrink-0 text-brand-600" aria-hidden="true" />
              <span>An intro video is included with a paid membership. Start your membership to unlock uploads.</span>
            </p>
            <Button asChild>
              <Link href="/dashboard/billing">See membership plans</Link>
            </Button>
          </div>
        ) : !ready ? (
          <p className="text-sm text-ink-muted">Video uploads aren&apos;t switched on yet. Please check back soon.</p>
        ) : (
          <>
            <ul className="mb-5 list-disc space-y-1 pl-5 text-sm text-ink-muted">
              <li>Keep it short and friendly: who you are, your team, what a first visit is like.</li>
              <li>Hold your phone sideways, in a quiet, well-lit room.</li>
              <li>Don&apos;t include patients, prices, guarantees, or words like &ldquo;best&rdquo; or &ldquo;top.&rdquo;</li>
            </ul>
            <VideoUploader />
          </>
        )}
      </Panel>

      {videos.length > 0 && (
        <Panel title="Your uploads">
          <ul className="divide-y divide-line text-sm">
            {videos.map((v) => (
              <li key={v.id} className="flex flex-wrap items-center justify-between gap-2 py-3">
                <span className="flex items-center gap-2">
                  <Clapperboard className="size-4 text-brand-600" aria-hidden="true" /> Uploaded {formatDateTime(v.createdAt)} · {v.sizeBytes < 1048576 ? `${Math.max(1, Math.round(v.sizeBytes / 1024))} KB` : `${(v.sizeBytes / 1048576).toFixed(1)} MB`}
                </span>
                <span className="text-right">
                  <StatusText tone={TONE[v.status]}>{LABEL[v.status]}</StatusText>
                  {v.status === "REJECTED" && v.reviewNote && <span className="mt-1 block text-ink-muted">Reason: {v.reviewNote}</span>}
                </span>
              </li>
            ))}
          </ul>
        </Panel>
      )}
    </>
  );
}
