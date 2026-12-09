import Link from "next/link";
import { PageHeader, formatDateTime, urgencyLabel } from "@/components/portal/ui";
import { FilterBar, FilterSelect, FilterText, Pager, StatusText, Table, enumLabel, firstParam, pageParam, statusTone } from "@/components/admin/list";
import { requireAdmin } from "@/server/auth/session";
import { listReferrals } from "@/server/admin/data";
import type { ReferralStatus } from "@/generated/prisma/client";

export const metadata = { title: "Referrals" };

const STATUSES: ReferralStatus[] = ["SENT_TO_PRACTICE", "ACCEPTED", "APPOINTMENT_SCHEDULED", "COMPLETED", "DECLINED_ALL", "EXPIRED", "CANCELLED", "SUBMITTED", "NO_MATCH"];
const MODE: Record<string, string> = { EXCLUSIVE: "One practice", MULTIPLE: "Up to 3", DIRECT: "Patient calls" };

export default async function ReferralsAdminPage({ searchParams }: PageProps<"/admin/referrals">) {
  await requireAdmin("referrals.view");
  const sp = await searchParams;
  const q = firstParam(sp.q)?.trim().slice(0, 20);
  const status = STATUSES.find((s) => s === firstParam(sp.status));
  const page = pageParam(sp.page);
  const { rows, total, pageSize } = await listReferrals({ q, status, page });

  return (
    <>
      <PageHeader title="Referrals" description="Every patient request. Patient names are not shown in this list." />
      <FilterBar action="/admin/referrals">
        <FilterText name="q" label="Reference or ZIP" value={q} placeholder="S7-… or 89123" />
        <FilterSelect name="status" label="Status" value={status} options={STATUSES.map((s) => ({ value: s, label: enumLabel(s) }))} />
      </FilterBar>
      <Table head={["Reference", "Received", "Care", "Timing", "ZIP", "Type", "Sent to", "Status"]}>
        {rows.map((r) => (
          <tr key={r.id} className="hover:bg-sky-50">
            <td className="px-4 py-3 whitespace-nowrap">
              <Link href={`/admin/referrals/${r.id}`} className="font-bold text-navy hover:text-brand-600 hover:underline">
                {r.reference}
              </Link>
              {r.source === "sample" && <span className="ml-1 text-xs text-warning">sample</span>}
            </td>
            <td className="px-4 py-3 whitespace-nowrap">{formatDateTime(r.createdAt)}</td>
            <td className="px-4 py-3">{r.service.name}</td>
            <td className="px-4 py-3">{urgencyLabel(r.urgency)}</td>
            <td className="px-4 py-3">{r.zip}</td>
            <td className="px-4 py-3 whitespace-nowrap">{MODE[r.mode]}</td>
            <td className="px-4 py-3">{r.matches.map((m) => m.dentist.practiceName).join(", ") || "—"}</td>
            <td className="px-4 py-3">
              <StatusText tone={statusTone(r.status)}>{enumLabel(r.status)}</StatusText>
            </td>
          </tr>
        ))}
      </Table>
      <Pager base="/admin/referrals" params={{ q, status }} page={page} total={total} pageSize={pageSize} />
    </>
  );
}
