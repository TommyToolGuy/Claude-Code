import type { Metadata } from "next";
import Link from "next/link";
import { ShieldCheck } from "lucide-react";
import { Card } from "@/components/ui/card";
import { Container } from "@/components/ui/section";
import { ActionForm } from "@/components/forms/action-form";
import { SelectField, TextArea, TextField } from "@/components/forms/fields";
import { siteConfig } from "@/config/site";
import { submitPrivacyRequestAction } from "../actions";

export const metadata: Metadata = {
  title: "Privacy request",
  description: "Ask what information we hold about you, who received it, or ask us to stop sharing or delete it.",
};

const TYPES = [
  { value: "", label: "Choose one" },
  { value: "ACCESS", label: "Tell me what information you have about me" },
  { value: "LIST_RECIPIENTS", label: "Tell me which practices received my information" },
  { value: "STOP_SHARING", label: "Stop sharing my information (withdraw consent)" },
  { value: "DELETE", label: "Delete my information" },
  { value: "CORRECT", label: "Correct my information" },
  { value: "APPEAL", label: "Appeal a decision about an earlier request" },
];

export default function PrivacyRequestPage() {
  return (
    <section className="bg-sky py-14 md:py-20">
      <Container className="grid max-w-5xl gap-8 md:grid-cols-[1fr_1.4fr]">
        <div>
          <span className="grid size-12 place-items-center rounded-full bg-brand text-white">
            <ShieldCheck className="size-6" aria-hidden="true" />
          </span>
          <h1 className="mt-5 text-4xl font-extrabold">Your privacy choices</h1>
          <p className="mt-4 text-lg leading-relaxed text-ink-muted">
            You can ask what we hold about you, who received it, or ask us to stop sharing or delete it. It&apos;s free, and we&apos;ll answer within 45 days.
          </p>
          <ul className="mt-6 space-y-3 text-ink">
            <li>
              <strong className="text-navy">Have your private request link?</strong> You can cancel your request or delete your information there right away.
            </li>
            <li>
              <strong className="text-navy">We confirm it&apos;s you</strong> before sharing or deleting anything, usually by contacting you at the email or phone you used.
            </li>
            <li>
              <strong className="text-navy">Not happy with our answer?</strong> Choose &quot;Appeal&quot; below. If we deny an appeal, we&apos;ll tell you how to contact the Nevada Attorney General.
            </li>
          </ul>
          <p className="mt-6 text-sm text-ink-muted">
            Prefer to call? {siteConfig.phone}. See our{" "}
            <Link href="/legal/privacy" className="font-semibold text-brand-600 underline">
              Privacy Policy
            </Link>
            .
          </p>
        </div>
        <Card className="p-6 md:p-8">
          <ActionForm action={submitPrivacyRequestAction} submitLabel="Send privacy request">
            <SelectField name="type" label="What would you like us to do?" options={TYPES} required />
            <TextField name="name" label="Full name" autoComplete="name" required />
            <div className="grid gap-4 sm:grid-cols-2">
              <TextField name="email" label="Email" type="email" autoComplete="email" optional />
              <TextField name="phone" label="Phone" type="tel" autoComplete="tel" optional />
            </div>
            <TextField name="reference" label="Request reference" optional hint="If you have one, for example S7-4K9QX2AB. It helps us find your information." />
            <TextArea name="details" label="Anything else we should know" optional rows={4} hint="Please don't include details about your health." />
            <div className="hidden" aria-hidden="true">
              <label>
                Leave empty <input name="website" tabIndex={-1} autoComplete="off" />
              </label>
            </div>
          </ActionForm>
        </Card>
      </Container>
    </section>
  );
}
