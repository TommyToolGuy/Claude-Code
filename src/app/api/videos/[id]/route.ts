import { getCurrentUser } from "@/server/auth/session";
import { getDb } from "@/server/db";
import { can } from "@/lib/permissions";
import { getVideo } from "@/server/video-storage";

/**
 * Plays a practice video. Approved videos are public (on a live practice).
 * Anything else is visible only to admins who manage practices and to that practice's own team.
 */
export async function GET(req: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  if (!/^[a-z0-9]{20,40}$/.test(id)) return new Response("Not found", { status: 404 });
  const db = await getDb();
  const video = await db.practiceVideo.findUnique({ where: { id }, include: { dentist: { select: { status: true } } } });
  if (!video || video.status === "REPLACED") return new Response("Not found", { status: 404 });

  const isPublic = video.status === "APPROVED" && (video.dentist.status === "ACTIVE" || video.dentist.status === "PAUSED");
  if (!isPublic) {
    const user = await getCurrentUser();
    const allowed =
      (user?.role === "ADMIN" && !user.needsTwoStepSetup && can(user.adminRole, "dentists.view")) ||
      (user?.role === "DENTIST" && (await db.practiceMember.count({ where: { userId: user.id, dentistId: video.dentistId } })) > 0);
    if (!allowed) return new Response("Not found", { status: 404 });
  }

  const m = /^bytes=(\d*)-(\d*)$/.exec(req.headers.get("range") ?? "");
  const range = m && (m[1] || m[2]) ? (m[1] ? { start: Number(m[1]), end: m[2] ? Number(m[2]) : undefined } : { start: -1, end: Number(m[2]) }) : undefined;
  // "bytes=-500" means the last 500 bytes: resolve once the size is known.
  let file = range && range.start === -1 ? null : await getVideo(video.storageKey, range);
  if (range && range.start === -1) {
    const whole = await getVideo(video.storageKey);
    if (whole) {
      await whole.body.cancel();
      file = await getVideo(video.storageKey, { start: Math.max(0, whole.size - (range.end ?? 0)) });
    }
  }
  if (!file) return new Response("Not found", { status: 404 });

  const headers = new Headers({
    "Content-Type": file.contentType,
    "Accept-Ranges": "bytes",
    "Cache-Control": isPublic ? "public, max-age=3600" : "private, no-store",
    "X-Content-Type-Options": "nosniff",
  });
  if (file.range) {
    headers.set("Content-Range", `bytes ${file.range.start}-${file.range.end}/${file.size}`);
    headers.set("Content-Length", String(file.range.end - file.range.start + 1));
    return new Response(file.body, { status: 206, headers });
  }
  headers.set("Content-Length", String(file.size));
  return new Response(file.body, { status: 200, headers });
}
