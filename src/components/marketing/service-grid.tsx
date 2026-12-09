import Link from "next/link";
import { ArrowUpRight } from "lucide-react";
import { dentalServices } from "@/content/services";

/** Service categories. Each card opens the guided search with that service preselected. */
export function ServiceGrid() {
  return (
    <ul className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
      {dentalServices.map((s) => (
        <li key={s.slug}>
          <Link
            href={`/find-a-dentist?service=${s.slug}`}
            className="group flex h-full items-start gap-4 rounded-card border border-line/70 bg-white p-6 shadow-card transition-all duration-300 hover:-translate-y-1 hover:border-brand/30 hover:shadow-card-hover"
          >
            <span className="grid size-13 shrink-0 place-items-center rounded-2xl bg-sky text-brand-600 transition-colors duration-300 group-hover:bg-brand group-hover:text-white">
              <s.icon className="size-6" strokeWidth={1.75} aria-hidden="true" />
            </span>
            <span className="flex-1">
              <span className="flex items-center justify-between gap-2 text-lg font-extrabold text-navy">
                {s.name}
                <ArrowUpRight
                  className="size-5 shrink-0 text-brand-600 opacity-0 transition-all duration-300 group-hover:translate-x-0.5 group-hover:opacity-100"
                  aria-hidden="true"
                />
              </span>
              <span className="mt-1.5 block leading-relaxed text-ink-muted">{s.summary}</span>
            </span>
          </Link>
        </li>
      ))}
    </ul>
  );
}
