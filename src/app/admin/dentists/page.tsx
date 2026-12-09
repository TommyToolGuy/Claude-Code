import Link from "next/link";
import { PageHeader } from "@/components/portal/ui";
import { FilterBar, FilterSelect, FilterText, Pager, StatusText, Table, enumLabel as label, firstParam, pageParam, statusTone } from "@/components/admin/list";
import { Badge } from "@/components/ui/badge";
import { requireAdmin } from "@/server/auth/session";
import { listPractices } from "@/server/admin/data";
import type { PracticeStatus, VerificationStatus } from "@/generated/prisma/client";

export const metadata = { title: "Practices" };

const STATUSES: PracticeStatus[] = ["DRAFT", "PENDING_REVIEW", "ACTIVE", "PAUSED", "SUSPENDED", "ARCHIVED"];
const VERIFS: VerificationStatus[] = ["UNVERIFIED", "PENDING", "VERIFIED", "REJECTED"];

export default async function PracticesPage({ searchParams }: PageProps<"/admin/dentists">) {
  await requireAdmin("dentists.view");
  const sp = await searchParams;
  const q = firstParam(sp.q)?.slice(0, 80);
  const status = STATUSES.find((s) => s === firstParam(sp.status));
  const verification = VERIFS.find((s) => s === firstParam(sp.verification));
  const page = pageParam(sp.page);
  const { rows, total, pageSize } = await listPractices({ q, status, verification, page });

  return (
    <>
      <PageHeader title="Practices" description="Every registered practice. Archived practices are hidden unless you filter for them." />
      <FilterBar action="/admin/dentists">
        <FilterText name="q" label="Search" value={q} placeholder="Name, email or ZIP" />
        <FilterSelect name="status" label="Status" value={status} options={STATUSES.map((s) => ({ value: s, label: label(s) }))} />
        <FilterSelect name="verification" label="Verification" value={verification} options={VERIFS.map((s) => ({ value: s, label: label(s) }))} />
      </FilterBar>
      <Table head={["Practice", "Area", "Status", "Verification", "Membership", "Open requests"]}>
        {rows.map((d) => (
          <tr key={d.id} className="hover:bg-sky-50">
            <td className="px-4 py-3">
              <Link href={`/admin/dentists/${d.id}`} className="font-bold text-navy hover:text-brand-600 hover:underline">
                {d.practiceName}
              </Link>
              {d.isSampleData && (
                <Badge variant="warning" className="ml-2">
                  Sample
                </Badge>
              )}
            </td>
            <td className="px-4 py-3 whitespace-nowrap">{d.locations[0] ? `${d.locations[0].city} ${d.locations[0].zip}` : "—"}</td>
            <td className="px-4 py-3">
              <StatusText tone={statusTone(d.status)}>{label(d.status)}</StatusText>
            </td>
            <td className="px-4 py-3">
              <StatusText tone={statusTone(d.verificationStatus)}>{label(d.verificationStatus)}</StatusText>
            </td>
            <td className="px-4 py-3 whitespace-nowrap">{d.subscriptions[0] ? `${d.subscriptions[0].plan.name}${d.subscriptions[0].status === "PAST_DUE" ? " (past due)" : ""}` : "None"}</td>
            <td className="px-4 py-3 tabular-nums">{d._count.matches}</td>
          </tr>
        ))}
      </Table>
      <Pager base="/admin/dentists" params={{ q, status, verification }} page={page} total={total} pageSize={pageSize} />
    </>
  );
}
