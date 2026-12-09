import { NextResponse } from "next/server";
import { recordEvent } from "@/server/analytics";
import { rateLimit } from "@/server/rate-limit";
import { getRequestMeta } from "@/server/request-meta";

/** Page-view counter for public pages. Accepts only a path; nothing else is stored. */
const PUBLIC_PATH = /^\/(?!dashboard|admin|login|api|request)[a-z0-9\-/]{0,120}$/;

export async function POST(req: Request) {
  const meta = await getRequestMeta();
  if (!(await rateLimit(`pv:${meta.ipHash}`, 120, 60_000)).ok) return new NextResponse(null, { status: 204 });
  let path: unknown;
  try {
    path = (await req.json())?.path;
  } catch {
    return new NextResponse(null, { status: 400 });
  }
  if (typeof path !== "string" || !PUBLIC_PATH.test(path)) return new NextResponse(null, { status: 204 });
  await recordEvent({ type: "page_view", path });
  return new NextResponse(null, { status: 204 });
}
