import Link from "next/link";
import { BadgeCheck, ChevronRight } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { EmptyState, PageHeader, formatDateTime } from "@/components/portal/ui";
import { requireAdmin } from "@/server/auth/session";
import { getVerificationQueue } from "@/server/admin/verification";

export const metadata = { title: "Verification queue" };

export default async function VerificationQueuePage({ searchParams }: PageProps<"/admin/verifications">) {
  await requireAdmin("dentists.manage");
  const [queue, sp] = await Promise.all([getVerificationQueue(), searchParams]);
  return (
    <>
      <PageHeader title="Verification queue" description="Practices waiting for a license check, oldest first." />
      {sp.approved && <p className="rounded-2xl bg-teal-100 px-4 py-3 text-sm font-semibold text-teal-700">Practice verified. It&apos;s now visible to patients.</p>}
      {sp.returned && <p className="rounded-2xl bg-sky px-4 py-3 text-sm font-semibold text-navy">Sent back to the practice with your message.</p>}
      <div className="rounded-card border border-line/70 bg-white shadow-card">
        {queue.length === 0 ? (
          <div className="p-6">
            <EmptyState icon={BadgeCheck} title="All caught up">
              No practices are waiting for review.
            </EmptyState>
          </div>
        ) : (
          <ul className="divide-y divide-line">
            {queue.map((d) => (
              <li key={d.id}>
                <Link href={`/admin/verifications/${d.id}`} className="flex items-center gap-4 px-6 py-4 hover:bg-sky-50">
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <p className="font-bold text-navy">{d.practiceName}</p>
                      <Badge variant={d.verificationStatus === "PENDING" ? "brand" : "warning"}>{d.verificationStatus === "PENDING" ? "New practice" : "New or changed license"}</Badge>
                      {d.isSampleData && <Badge variant="warning">Sample</Badge>}
                    </div>
                    <p className="mt-1 text-sm text-ink-muted">
                      {d.locations[0]?.city ?? "No office"} · {d._count.providers} dentist{d._count.providers === 1 ? "" : "s"}
                      {d.verificationSubmittedAt && ` · submitted ${formatDateTime(d.verificationSubmittedAt)}`}
                    </p>
                  </div>
                  <ChevronRight className="size-5 text-ink-muted" aria-hidden />
                </Link>
              </li>
            ))}
          </ul>
        )}
      </div>
    </>
  );
}
