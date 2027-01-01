import { NextResponse } from "next/server";
import { getCurrentUser } from "@/server/auth/session";
import { getDb } from "@/server/db";
import { rateLimit } from "@/server/rate-limit";
import { getRequestMeta } from "@/server/request-meta";
import { siteOrigin } from "@/server/site";
import { MAX_VIDEO_BYTES, VIDEO_TYPES, deleteVideo, putVideo, videoStorageReady } from "@/server/video-storage";
import { sendReviewAlert, videoUploadAccess } from "@/server/videos";

/**
 * A practice uploads its intro video. The raw file is the request body.
 * Checks, in order: same-site request, signed-in owner/manager, paid membership,
 * the no-patients confirmation, file type and size, upload limit. The video
 * stays private until an admin approves it.
 */
export async function POST(req: Request) {
  const fail = (status: number, error: string) => NextResponse.json({ ok: false, error }, { status });

  // Only this site's own pages may upload (cookies alone aren't proof).
  const origin = req.headers.get("origin");
  const host = req.headers.get("x-forwarded-host") ?? req.headers.get("host");
  if (!origin || !host || new URL(origin).host !== host) return fail(403, "Please upload from your Smile 702 dashboard.");

  const user = await getCurrentUser();
  if (!user || user.role !== "DENTIST") return fail(401, "Please sign in again.");
  const db = await getDb();
  const member = await db.practiceMember.findFirst({
    where: { userId: user.id, role: { in: ["OWNER", "MANAGER"] }, dentist: { status: { notIn: ["ARCHIVED", "SUSPENDED"] } } },
    orderBy: { createdAt: "asc" },
    select: { dentistId: true },
  });
  if (!member) return fail(403, "Only practice owners and managers can upload a video.");
  const dentistId = member.dentistId;

  if (!(await videoUploadAccess(dentistId)).ok) return fail(402, "An active paid membership is needed before you can upload a video.");
  if (req.headers.get("x-no-patients") !== "yes") return fail(400, "Please confirm that no patients appear in the video.");

  const contentType = (req.headers.get("content-type") ?? "").split(";")[0].trim().toLowerCase();
  const ext = VIDEO_TYPES[contentType];
  if (!ext) return fail(415, "Please upload an MP4, MOV or WebM video.");
  const size = Number(req.headers.get("content-length"));
  if (!Number.isInteger(size) || size <= 0) return fail(411, "The upload didn't say how big the file is. Please try again.");
  if (size > MAX_VIDEO_BYTES) return fail(413, "That video is too large. Please keep it under 95 MB (about 1 minute of phone video).");
  if (!req.body) return fail(400, "No video received.");
  if (!(await videoStorageReady())) return fail(503, "Video uploads aren't switched on yet. Please try again later.");
  if (!(await rateLimit(`video-upload:${dentistId}`, 5, 24 * 60 * 60_000)).ok) return fail(429, "That's the upload limit for today. Please try again tomorrow.");

  const key = `practice-videos/${dentistId}/${crypto.randomUUID()}.${ext}`;
  try {
    await putVideo(key, req.body, size, contentType);
  } catch (e) {
    console.error("video upload failed", e);
    return fail(500, "The upload didn't finish. Please try again.");
  }

  // A newer upload replaces any video still waiting for review.
  const waiting = await db.practiceVideo.findMany({ where: { dentistId, status: "PENDING" }, select: { id: true, storageKey: true } });
  const video = await db.$transaction(async (tx) => {
    if (waiting.length) await tx.practiceVideo.updateMany({ where: { id: { in: waiting.map((w) => w.id) } }, data: { status: "REPLACED" } });
    return tx.practiceVideo.create({ data: { dentistId, storageKey: key, contentType, sizeBytes: size, uploadedById: user.id } });
  });
  for (const w of waiting) await deleteVideo(w.storageKey).catch(() => {});

  const alert = await sendReviewAlert(`${await siteOrigin()}/admin/videos/${video.id}`);
  const meta = await getRequestMeta();
  await db.auditLog.create({
    data: {
      actorUserId: user.id,
      actorRole: "DENTIST",
      action: "practice.video_uploaded",
      entityType: "practice_video",
      entityId: video.id,
      ipHash: meta.ipHash,
      metadata: { dentistId, sizeBytes: size, phoneAlert: alert.status, ...("httpStatus" in alert && alert.httpStatus ? { ntfyStatus: alert.httpStatus } : {}) },
    },
  });

  return NextResponse.json({ ok: true, id: video.id });
}
