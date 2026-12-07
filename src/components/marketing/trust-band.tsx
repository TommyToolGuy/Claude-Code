import { BadgeCheck, BadgeDollarSign, Lock, MapPin } from "lucide-react";
import { Section, SectionHeading } from "@/components/ui/section";

/**
 * Trust indicators. These describe policies the platform actually follows.
 * Do not add patient counts, ratings or awards until they are real and verifiable.
 */
const indicators = [
  { icon: BadgeCheck, title: "License-checked", body: "We confirm each practice's Nevada dental license before it joins." },
  { icon: Lock, title: "Private by design", body: "Your details go only to the practice you approve. Never to advertisers." },
  { icon: BadgeDollarSign, title: "Transparent", body: "Practices pay a flat membership fee. Patients never pay us." },
  { icon: MapPin, title: "Local focus", body: "Built for Las Vegas and Henderson by people who live here." },
];

export function TrustBand() {
  return (
    <Section tone="navy" aria-labelledby="trust-title" className="relative overflow-hidden">
      <div className="pointer-events-none absolute -top-40 -right-40 size-[30rem] rounded-full bg-brand/30 blur-3xl" aria-hidden="true" />
      <SectionHeading
        id="trust-title"
        eyebrow="Why you can trust us"
        title="Built on honesty, privacy and verified care"
        description="Finding a dentist is personal. These are the commitments behind every match we make."
        tone="light"
      />
      <ul className="relative mt-14 grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-4">
        {indicators.map((t) => (
          <li key={t.title} className="rounded-card bg-white/[0.06] p-7 ring-1 ring-white/10 transition-colors hover:bg-white/[0.1]">
            <t.icon className="size-8 text-teal" strokeWidth={1.75} aria-hidden="true" />
            <h3 className="mt-5 text-lg font-extrabold text-white">{t.title}</h3>
            <p className="mt-2 leading-relaxed text-white/75">{t.body}</p>
          </li>
        ))}
      </ul>
    </Section>
  );
}
