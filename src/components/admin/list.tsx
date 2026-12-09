import Link from "next/link";
import { cn } from "@/lib/utils";

/** Plain GET filter form: works without JavaScript and keeps filters in the URL. */
export function FilterBar({ action, children }: { action: string; children: React.ReactNode }) {
  return (
    <form action={action} className="flex flex-wrap items-end gap-3 rounded-card border border-line/70 bg-white p-4 shadow-card">
      {children}
      <button type="submit" className="h-10 rounded-full bg-navy px-5 text-sm font-bold text-white hover:bg-navy-700">
        Apply
      </button>
      <Link href={action} className="h-10 px-2 text-sm leading-10 font-semibold text-brand-600 hover:underline">
        Reset
      </Link>
    </form>
  );
}

export function FilterSelect({ name, label, value, options }: { name: string; label: string; value?: string; options: { value: string; label: string }[] }) {
  return (
    <label className="text-sm">
      <span className="mb-1 block font-bold text-navy">{label}</span>
      <select name={name} defaultValue={value ?? ""} className="h-10 rounded-lg border border-line bg-white px-3">
        <option value="">All</option>
        {options.map((o) => (
          <option key={o.value} value={o.value}>
            {o.label}
          </option>
        ))}
      </select>
    </label>
  );
}

export function FilterText({ name, label, value, placeholder }: { name: string; label: string; value?: string; placeholder?: string }) {
  return (
    <label className="text-sm">
      <span className="mb-1 block font-bold text-navy">{label}</span>
      <input name={name} defaultValue={value ?? ""} placeholder={placeholder} className="h-10 w-56 rounded-lg border border-line bg-white px-3" />
    </label>
  );
}

export function Pager({ base, params, page, total, pageSize }: { base: string; params: Record<string, string | undefined>; page: number; total: number; pageSize: number }) {
  const pages = Math.max(1, Math.ceil(total / pageSize));
  const href = (p: number) => {
    const q = new URLSearchParams(Object.entries({ ...params, page: String(p) }).filter(([, v]) => v) as [string, string][]);
    return `${base}?${q}`;
  };
  return (
    <div className="flex items-center justify-between text-sm text-ink-muted">
      <span>
        {total} result{total === 1 ? "" : "s"}
      </span>
      {pages > 1 && (
        <span className="flex gap-2">
          {page > 1 && (
            <Link href={href(page - 1)} className="font-bold text-brand-600 hover:underline">
              Previous
            </Link>
          )}
          <span>
            Page {page} of {pages}
          </span>
          {page < pages && (
            <Link href={href(page + 1)} className="font-bold text-brand-600 hover:underline">
              Next
            </Link>
          )}
        </span>
      )}
    </div>
  );
}

export function Table({ head, children, className }: { head: string[]; children: React.ReactNode; className?: string }) {
  return (
    <div className={cn("overflow-x-auto rounded-card border border-line/70 bg-white shadow-card", className)}>
      <table className="w-full text-left text-sm">
        <thead className="border-b border-line bg-sky-50 text-ink-muted">
          <tr>
            {head.map((h) => (
              <th key={h} className="px-4 py-3 font-semibold whitespace-nowrap">
                {h}
              </th>
            ))}
          </tr>
        </thead>
        <tbody className="divide-y divide-line">{children}</tbody>
      </table>
    </div>
  );
}

export const firstParam = (v: string | string[] | undefined) => (Array.isArray(v) ? v[0] : v) || undefined;
export const pageParam = (v: string | string[] | undefined) => Math.max(1, Math.min(1000, Number(firstParam(v)) || 1));

export function StatusText({ children, tone = "neutral" }: { children: React.ReactNode; tone?: "good" | "warn" | "bad" | "neutral" }) {
  return (
    <span
      className={cn(
        "inline-flex rounded-full px-2.5 py-0.5 text-xs font-bold whitespace-nowrap",
        tone === "good" && "bg-teal-100 text-teal-700",
        tone === "warn" && "bg-warning-bg text-warning",
        tone === "bad" && "bg-danger/10 text-danger",
        tone === "neutral" && "bg-sky text-navy",
      )}
    >
      {children}
    </span>
  );
}

export const enumLabel = (s: string) => s.charAt(0) + s.slice(1).toLowerCase().replaceAll("_", " ");
export const statusTone = (s: string): "good" | "warn" | "bad" | "neutral" =>
  ["ACTIVE", "VERIFIED", "ACCEPTED", "COMPLETED", "APPOINTMENT_SCHEDULED", "TRIALING", "paid"].includes(s)
    ? "good"
    : ["SUSPENDED", "REJECTED", "DECLINED_ALL", "CANCELED", "CANCELLED", "UNPAID", "EXPIRED"].includes(s)
      ? "bad"
      : ["PENDING_REVIEW", "PENDING", "PAUSED", "PAST_DUE", "SENT_TO_PRACTICE", "INCOMPLETE"].includes(s)
        ? "warn"
        : "neutral";
