"use client";

import Link from "next/link";
import { ActionForm } from "@/components/forms/action-form";
import { CheckboxField, GroupError, SelectField, TextField } from "@/components/forms/fields";
import { CREDENTIAL_OPTIONS } from "@/lib/dentist-forms";
import { registerPractice } from "@/app/for-dentists/join/actions";
import { ATTESTATION_TEXT } from "@/content/legal/dentist-agreement";

function Group({ title, intro, children }: { title: string; intro?: string; children: React.ReactNode }) {
  return (
    <fieldset className="space-y-5 rounded-card border border-line/70 bg-white p-6 shadow-card sm:p-8">
      <legend className="sr-only">{title}</legend>
      <div>
        <h2 className="text-xl font-extrabold">{title}</h2>
        {intro && <p className="mt-1 text-sm text-ink-muted">{intro}</p>}
      </div>
      {children}
    </fieldset>
  );
}

export function RegistrationForm({ services }: { services: { slug: string; name: string }[] }) {
  return (
    <ActionForm action={registerPractice} submitLabel="Create practice account" className="space-y-6">
      <Group title="Your practice">
        <TextField name="practiceName" label="Practice name" autoComplete="organization" required />
        <div className="grid gap-5 sm:grid-cols-2">
          <TextField name="practicePhone" label="Main phone" type="tel" autoComplete="tel" required />
          <TextField name="website" label="Website" optional placeholder="www.yourpractice.com" />
        </div>
      </Group>

      <Group title="Main office" intro="You can add more offices from your dashboard later.">
        <TextField name="addressLine1" label="Street address" autoComplete="address-line1" required />
        <TextField name="addressLine2" label="Suite or unit" optional autoComplete="address-line2" />
        <div className="grid gap-5 sm:grid-cols-[2fr_1fr]">
          <TextField name="city" label="City" autoComplete="address-level2" required />
          <TextField name="zip" label="ZIP code" inputMode="numeric" maxLength={5} autoComplete="postal-code" required />
        </div>
      </Group>

      <Group title="Lead dentist" intro="We check every license with the Nevada State Board of Dental Examiners before a practice goes live.">
        <div className="grid gap-5 sm:grid-cols-[2fr_1fr]">
          <TextField name="dentistName" label="Full name" placeholder="First and last name" required />
          <SelectField name="credentials" label="Degree" options={CREDENTIAL_OPTIONS.map((c) => ({ value: c, label: c }))} />
        </div>
        <TextField name="licenseNumber" label="Nevada dental license number" required />
      </Group>

      <Group title="Services you offer" intro="Patients are only matched with practices for services they offer. You can change these later.">
        <div className="grid gap-3 sm:grid-cols-2">
          {services.map((s) => (
            <CheckboxField key={s.slug} name="services" value={s.slug} label={s.name} />
          ))}
        </div>
        <GroupError name="services" />
      </Group>

      <Group title="Your sign-in" intro="You'll use these to sign in to your dentist dashboard.">
        <div className="grid gap-5 sm:grid-cols-2">
          <TextField name="firstName" label="Your first name" autoComplete="given-name" required />
          <TextField name="lastName" label="Your last name" autoComplete="family-name" required />
        </div>
        <TextField name="email" label="Email" type="email" autoComplete="email" required />
        <div className="grid gap-5 sm:grid-cols-2">
          <TextField name="password" label="Password" type="password" autoComplete="new-password" hint="At least 10 characters, with a number or symbol." required />
          <TextField name="confirmPassword" label="Confirm password" type="password" autoComplete="new-password" required />
        </div>
      </Group>

      <Group title="Agreement">
        <CheckboxField
          name="agreeAgreement"
          label={
            <>
              I have read and agree to the{" "}
              <Link href="/legal/dentist-agreement" target="_blank" className="font-bold text-brand-600 underline">
                Dentist Participation Agreement
              </Link>{" "}
              (draft) and the{" "}
              <Link href="/legal/terms" target="_blank" className="font-bold text-brand-600 underline">
                Terms of Service
              </Link>
              .
            </>
          }
        />
        <CheckboxField name="attest" label={ATTESTATION_TEXT} />
        <p className="rounded-2xl bg-sky px-4 py-3 text-sm text-ink-muted">
          Creating an account is free. Your practice stays hidden from patients until we&apos;ve verified it. Membership billing is set up separately, and fees never depend on how many patients you receive.
        </p>
      </Group>
    </ActionForm>
  );
}
