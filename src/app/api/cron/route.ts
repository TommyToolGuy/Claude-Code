import { NextResponse } from "next/server";
import { runScheduledJobs } from "@/server/jobs";
import { sha256 } from "@/server/auth/password";

/**
 * Scheduled housekeeping. Called every 15 minutes by the Cloudflare Cron
 * Trigger (see cloudflare/worker.ts), or by any scheduler with the secret.
 */
export async function POST(req: Request) {
  const secret = process.env.CRON_SECRET;
  if (!secret || secret.length < 24) return NextResponse.json({ error: "CRON_SECRET is not set" }, { status: 503 });
  const given = req.headers.get("authorization")?.replace(/^Bearer /, "") ?? "";
  // Compare hashes so the check takes the same time whatever was sent.
  if ((await sha256(given)) !== (await sha256(secret))) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  try {
    return NextResponse.json({ ok: true, ...(await runScheduledJobs()) });
  } catch (e) {
    console.error("scheduled jobs failed", e);
    return NextResponse.json({ ok: false }, { status: 500 });
  }
}
