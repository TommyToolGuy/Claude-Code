import type { Metadata } from "next";
import Link from "next/link";
import { Clock, Mail, MapPin, Phone, ShieldCheck, Stethoscope } from "lucide-react";
import { Card } from "@/components/ui/card";
import { Container } from "@/components/ui/section";
import { ActionForm } from "@/components/forms/action-form";
import { SelectField, TextArea, TextField } from "@/components/forms/fields";
import { siteConfig } from "@/config/site";
import { submitContactAction } from "@/app/privacy/actions";

export const metadata: Metadata = { title: "Contact", description: "Questions about finding a dentist or joining Smile 702? Send us a message or call." };

const TOPICS = [
  { value: "", label: "Choose a topic" },
  { value: "patient", label: "Help finding a dentist" },
  { value: "dentist", label: "Joining as a dental practice" },
  { value: "privacy", label: "Privacy question" },
  { value: "other", label: "Something else" },
];

export default function ContactPage() {
  return (
    <section className="bg-sky py-14 md:py-20">
      <Container className="grid max-w-5xl gap-8 md:grid-cols-[1fr_1.4fr]">
        <div>
          <h1 className="text-4xl font-extrabold">Contact us</h1>
          <p className="mt-4 text-lg leading-relaxed text-ink-muted">We&apos;re a small Las Vegas team. Send a message or call, and a real person will get back to you.</p>
          <ul className="mt-8 space-y-4 text-ink">
            <li className="flex gap-3">
              <Phone className="mt-0.5 size-5 shrink-0 text-brand-600" aria-hidden="true" />
              <a href={siteConfig.phoneHref} className="font-bold text-navy">
                {siteConfig.phone}
              </a>
            </li>
            <li className="flex gap-3">
              <Mail className="mt-0.5 size-5 shrink-0 text-brand-600" aria-hidden="true" /> {siteConfig.email}
            </li>
            <li className="flex gap-3">
              <Clock className="mt-0.5 size-5 shrink-0 text-brand-600" aria-hidden="true" /> {siteConfig.hours}
            </li>
            <li className="flex gap-3">
              <MapPin className="mt-0.5 size-5 shrink-0 text-brand-600" aria-hidden="true" /> Serving {siteConfig.serviceArea.join(" and ")}, Nevada
            </li>
          </ul>
          <Card className="mt-8 p-5">
            <p className="flex gap-3 text-sm">
              <Stethoscope className="mt-0.5 size-5 shrink-0 text-brand-600" aria-hidden="true" />
              <span>
                <strong className="text-navy">Looking for a dentist?</strong> The quickest way is our{" "}
                <Link href="/find-a-dentist" className="font-semibold text-brand-600 underline">
                  guided search
                </Link>
                . {siteConfig.medicalDisclaimer}
              </span>
            </p>
          </Card>
          <p className="mt-4 flex gap-3 text-sm text-ink-muted">
            <ShieldCheck className="mt-0.5 size-5 shrink-0 text-brand-600" aria-hidden="true" />
            <span>
              To see, stop sharing or delete your information, use{" "}
              <Link href="/privacy/request" className="font-semibold text-brand-600 underline">
                Your Privacy Choices
              </Link>
              .
            </span>
          </p>
        </div>
        <Card className="p-6 md:p-8">
          <h2 className="text-2xl font-extrabold">Send a message</h2>
          <p className="mt-1 text-sm text-ink-muted">Please don&apos;t include details about your health or dental condition.</p>
          <ActionForm action={submitContactAction} submitLabel="Send message" className="mt-6 space-y-5">
            <TextField name="name" label="Name" autoComplete="name" required />
            <div className="grid gap-4 sm:grid-cols-2">
              <TextField name="email" label="Email" type="email" autoComplete="email" required />
              <TextField name="phone" label="Phone" type="tel" autoComplete="tel" optional />
            </div>
            <SelectField name="topic" label="Topic" options={TOPICS} required />
            <TextArea name="message" label="Message" rows={5} required />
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
