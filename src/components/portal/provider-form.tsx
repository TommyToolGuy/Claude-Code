"use client";

import { ActionForm } from "@/components/forms/action-form";
import { SelectField, TextArea, TextField } from "@/components/forms/fields";
import { removeProviderAction, saveProviderAction } from "@/app/dashboard/actions";
import { CREDENTIAL_OPTIONS } from "@/lib/dentist-forms";

export type ProviderDefaults = {
  id?: string;
  fullName?: string;
  credentials?: string | null;
  specialty?: string | null;
  bio?: string | null;
  licenseNumber?: string | null;
};

export function ProviderForm({ defaults }: { defaults: ProviderDefaults }) {
  const key = defaults.id ?? "new";
  return (
    <ActionForm action={saveProviderAction} submitLabel={defaults.id ? "Save dentist" : "Add dentist"} idPrefix={`${key}-`}>
      {defaults.id && <input type="hidden" name="id" value={defaults.id} />}
      <div className="grid gap-5 sm:grid-cols-[2fr_1fr]">
        <TextField name="fullName" label="Full name" defaultValue={defaults.fullName ?? ""} required />
        <SelectField name="credentials" label="Degree" defaultValue={defaults.credentials ?? "DDS"} options={CREDENTIAL_OPTIONS.map((c) => ({ value: c, label: c }))} />
      </div>
      <div className="grid gap-5 sm:grid-cols-2">
        <TextField name="licenseNumber" label="Nevada license number" defaultValue={defaults.licenseNumber ?? ""} required hint="Changing this sends the license back for verification." />
        <TextField name="specialty" label="Specialty" optional defaultValue={defaults.specialty ?? ""} hint="Only a specialty recognized by the Nevada board, e.g. Orthodontics." />
      </div>
      <TextArea name="bio" label="Short bio" optional rows={3} defaultValue={defaults.bio ?? ""} maxLength={800} />
    </ActionForm>
  );
}

export function RemoveProviderButton({ id, name }: { id: string; name: string }) {
  return (
    <ActionForm action={removeProviderAction} submitLabel={`Remove ${name}`} submitVariant="ghost" confirm={`Remove ${name} from your practice?`}>
      <input type="hidden" name="id" value={id} />
    </ActionForm>
  );
}
