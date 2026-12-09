import { MapPin, Search } from "lucide-react";
import { Button } from "@/components/ui/button";
import { RADIUS_OPTIONS } from "@/lib/search-params";
import { cn } from "@/lib/utils";

type Option = { slug: string; name: string };

const fieldLabel = "mb-1.5 block text-xs font-bold uppercase tracking-[0.12em] text-ink-muted";
const selectCls =
  "h-12 w-full appearance-none rounded-full border border-line bg-white bg-[url(\"data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='16' height='16' fill='none' stroke='%232678A9' stroke-width='2.5' viewBox='0 0 24 24'%3E%3Cpath d='m6 9 6 6 6-6'/%3E%3C/svg%3E\")] bg-[length:16px] bg-[right_1rem_center] bg-no-repeat pr-10 pl-5 text-base font-semibold text-navy transition-colors hover:border-brand/50 focus-visible:border-brand";

/**
 * Location search filters. A plain HTML form (GET), so it works even before
 * JavaScript loads and every search has a shareable address.
 */
export function SearchForm({
  values,
  services,
  insurancePlans,
  zipError,
  className,
}: {
  values: { zip?: string; radius: number; service?: string; insurance?: string; emergency: boolean; accepting: boolean };
  services: Option[];
  insurancePlans: Option[];
  zipError?: string;
  className?: string;
}) {
  return (
    <form action="/dentists" method="get" className={cn("rounded-card bg-white p-5 shadow-card ring-1 ring-line sm:p-6", className)} aria-label="Search for dentists">
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-[1.1fr_0.7fr_1fr_1fr_auto] lg:items-end">
        <div>
          <label htmlFor="zip" className={fieldLabel}>
            ZIP code
          </label>
          <div className="relative">
            <MapPin className="pointer-events-none absolute top-1/2 left-4 size-5 -translate-y-1/2 text-brand-600" aria-hidden="true" />
            <input
              id="zip"
              name="zip"
              inputMode="numeric"
              autoComplete="postal-code"
              maxLength={5}
              pattern="\d{5}"
              required
              defaultValue={values.zip}
              placeholder="e.g. 89052"
              aria-invalid={zipError ? true : undefined}
              aria-describedby={zipError ? "zip-error" : undefined}
              className="h-12 w-full rounded-full border border-line bg-white pr-4 pl-11 text-base font-semibold text-navy placeholder:font-medium placeholder:text-ink-muted/60 focus-visible:border-brand aria-invalid:border-danger"
            />
          </div>
        </div>
        <div>
          <label htmlFor="radius" className={fieldLabel}>
            Distance
          </label>
          <select id="radius" name="radius" defaultValue={values.radius} className={selectCls}>
            {RADIUS_OPTIONS.map((r) => (
              <option key={r} value={r}>
                {r} miles
              </option>
            ))}
          </select>
        </div>
        <div>
          <label htmlFor="service" className={fieldLabel}>
            Type of care
          </label>
          <select id="service" name="service" defaultValue={values.service ?? ""} className={selectCls}>
            <option value="">Any service</option>
            {services.map((s) => (
              <option key={s.slug} value={s.slug}>
                {s.name}
              </option>
            ))}
          </select>
        </div>
        <div>
          <label htmlFor="insurance" className={fieldLabel}>
            Insurance
          </label>
          <select id="insurance" name="insurance" defaultValue={values.insurance ?? ""} className={selectCls}>
            <option value="">Any / not sure</option>
            {insurancePlans.map((p) => (
              <option key={p.slug} value={p.slug}>
                {p.name}
              </option>
            ))}
          </select>
        </div>
        <Button type="submit" size="lg" className="h-12 sm:col-span-2 lg:col-span-1">
          <Search aria-hidden="true" /> Search
        </Button>
      </div>
      <div className="mt-4 flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap gap-x-6 gap-y-2">
          <label className="inline-flex cursor-pointer items-center gap-2.5 text-sm font-semibold text-navy">
            <input type="checkbox" name="accepting" value="1" defaultChecked={values.accepting} className="size-5 rounded accent-brand" />
            Accepting new patients
          </label>
          <label className="inline-flex cursor-pointer items-center gap-2.5 text-sm font-semibold text-navy">
            <input type="checkbox" name="emergency" value="1" defaultChecked={values.emergency} className="size-5 rounded accent-brand" />
            Offers emergency visits
          </label>
        </div>
        {zipError && (
          <p id="zip-error" role="alert" className="text-sm font-semibold text-danger">
            {zipError}
          </p>
        )}
      </div>
    </form>
  );
}
