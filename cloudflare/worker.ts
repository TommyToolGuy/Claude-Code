/**
 * Cloudflare Worker entry. Serves the site with OpenNext's generated handler
 * and adds a scheduled() handler for the Cron Trigger in wrangler.jsonc, which
 * runs the site's housekeeping jobs (POST /api/cron) every 15 minutes.
 * https://opennext.js.org/cloudflare/howtos/custom-worker
 */
// eslint-disable-next-line @typescript-eslint/ban-ts-comment
// @ts-ignore `.open-next/worker.js` is generated at build time
import { default as handler } from "../.open-next/worker.js";

type Env = { CRON_SECRET?: string; SITE_URL?: string; NEXT_PUBLIC_SITE_URL?: string };
type Ctx = { waitUntil(p: Promise<unknown>): void };

const worker = {
  fetch: handler.fetch,

  async scheduled(_event: unknown, env: Env, ctx: Ctx) {
    // A scheduled run has no visitor, so the site's address comes from SITE_URL.
    // Without it the jobs still run, but steps that email links wait (see src/server/jobs.ts).
    const origin = (env.SITE_URL || env.NEXT_PUBLIC_SITE_URL || "https://smile702.invalid").trim().replace(/\/$/, "");
    const req = new Request(`${origin}/api/cron`, { method: "POST", headers: { authorization: `Bearer ${env.CRON_SECRET ?? ""}` } });
    ctx.waitUntil(
      handler.fetch(req, env, ctx).then(async (res: Response) => {
        if (!res.ok) console.error("cron failed", res.status, await res.text());
      }),
    );
  },
};

export default worker;
