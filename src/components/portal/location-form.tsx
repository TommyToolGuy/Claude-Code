"use client";

import { ActionForm, useFieldError } from "@/components/forms/action-form";
import { CheckboxField, SelectField, TextField } from "@/components/forms/fields";
import { saveLocationAction } from "@/app/dashboard/actions";
import { DAYS } from "@/lib/hours";

export type LocationDefaults = {
  id?: string;
  name?: string | null;
  addressLine1?: string;
  addressLine2?: string | null;
  city?: string;
  zip?: string;
  phone?: string | null;
  availability?: string;
  offersEmergencyVisits?: "yes" | "no" | "unknown";
  isPrimary?: boolean;
  isActive?: boolean;
  hours?: Record<string, [string, string][]> | null;
};

function DayRow({ day, label, ranges }: { day: string; label: string; ranges?: [string, string][] }) {
  const error = useFieldError(`hours.${day}`);
  const open = ranges?.[0]?.[0] ?? (day === "sat" || day === "sun" ? "" : "08:00");
  const close = ranges?.at(-1)?.[1] ?? (day === "sat" || day === "sun" ? "" : "17:00");
  const closed = ranges ? ranges.length === 0 : day === "sat" || day === "sun";
  return (
    <div className="grid grid-cols-1 items-center gap-x-3 gap-y-2 py-2 sm:grid-cols-[110px_minmax(0,1fr)_auto]">
      <span className="font-semibold text-navy">{label}</span>
      <div className="flex min-w-0 items-center gap-2">
        <input aria-label={`${label} opens`} type="time" name={`hours.${day}.open`} defaultValue={open} className="h-10 min-w-0 flex-1 rounded-lg border border-line px-1.5 text-sm sm:flex-none sm:px-2 sm:text-base" />
        <span className="text-ink-muted">to</span>
        <input aria-label={`${label} closes`} type="time" name={`hours.${day}.close`} defaultValue={close} className="h-10 min-w-0 flex-1 rounded-lg border border-line px-1.5 text-sm sm:flex-none sm:px-2 sm:text-base" />
      </div>
      <label className="flex items-center gap-2 text-sm">
        <input type="checkbox" name={`hours.${day}.closed`} defaultChecked={closed} className="size-4 accent-brand" /> Closed
      </label>
      {error && <p className="col-span-full text-sm font-semibold text-danger">{error}</p>}
    </div>
  );
}

export function LocationForm({ defaults, isNew }: { defaults: LocationDefaults; isNew: boolean }) {
  const hasHours = Boolean(defaults.hours);
  return (
    <ActionForm action={saveLocationAction} submitLabel={isNew ? "Add office" : "Save office"}>
      {defaults.id && <input type="hidden" name="id" value={defaults.id} />}
      <TextField name="name" label="Office name" optional defaultValue={defaults.name ?? ""} hint="Helpful if you have more than one office, e.g. “Summerlin office”." />
      <TextField name="addressLine1" label="Street address" defaultValue={defaults.addressLine1 ?? ""} required />
      <TextField name="addressLine2" label="Suite or unit" optional defaultValue={defaults.addressLine2 ?? ""} />
      <div className="grid gap-5 sm:grid-cols-[2fr_1fr]">
        <TextField name="city" label="City" defaultValue={defaults.city ?? ""} required />
        <TextField name="zip" label="ZIP code" inputMode="numeric" maxLength={5} defaultValue={defaults.zip ?? ""} required />
      </div>
      <TextField name="phone" label="Office phone" type="tel" optional defaultValue={defaults.phone ?? ""} hint="Leave blank to use the practice's main number." />
      <div className="grid gap-5 sm:grid-cols-2">
        <SelectField
          name="availability"
          label="New patients"
          defaultValue={defaults.availability ?? "UNKNOWN"}
          hint="Shown to patients. Update it whenever it changes."
          options={[
            { value: "UNKNOWN", label: "Don't show" },
            { value: "ACCEPTING_NEW_PATIENTS", label: "Accepting new patients" },
            { value: "LIMITED", label: "Limited openings" },
            { value: "NOT_ACCEPTING", label: "Not accepting right now" },
          ]}
        />
        <SelectField
          name="offersEmergencyVisits"
          label="Same-day emergency visits"
          defaultValue={defaults.offersEmergencyVisits ?? "unknown"}
          options={[
            { value: "unknown", label: "Don't show" },
            { value: "yes", label: "Yes, when we can" },
            { value: "no", label: "No" },
          ]}
        />
      </div>
      <fieldset className="rounded-2xl border border-line p-5">
        <legend className="px-2 text-sm font-bold text-navy">Office hours</legend>
        {!hasHours && !isNew && <p className="mb-2 text-sm text-warning">No hours are shown to patients yet. Check these and save.</p>}
        {DAYS.map((d) => (
          <DayRow key={d.key} day={d.key} label={d.label} ranges={hasHours ? (defaults.hours?.[d.key] ?? []) : undefined} />
        ))}
        <p className="mt-2 text-xs text-ink-muted">One opening and closing time per day.</p>
      </fieldset>
      <div className="space-y-3">
        <CheckboxField name="isPrimary" label="This is our main office" defaultChecked={defaults.isPrimary} />
        {!isNew && <CheckboxField name="isActive" label="Show this office to patients" hint="Untick if the office has closed or moved." defaultChecked={defaults.isActive ?? true} />}
      </div>
    </ActionForm>
  );
}
