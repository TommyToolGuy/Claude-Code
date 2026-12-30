import type { Metadata } from "next";
import Link from "next/link";
import { ArrowRight, BadgeCheck, Check, ClipboardCheck, Inbox, LogIn, MapPin, ShieldCheck, SlidersHorizontal, UserRoundCheck } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Container, Section } from "@/components/ui/section";
import { getPublicPlans, formatPrice } from "@/server/plans";
import { siteConfig } from "@/config/site";

export const metadata: Metadata = {
  title: "For Dentists",
  description: "Join the Smile 702 network of Las Vegas and Henderson dental practices. Flat monthly membership, no per-patient fees.",
};

const benefits = [
  { icon: UserRoundCheck, title: "Patients who are ready to book", body: "Each request tells you the care needed, timing and how the patient plans to pay, before you accept." },
  { icon: Inbox, title: "A simple referral inbox", body: "Accept or decline each request in one click. Patient contact details appear once you accept." },
  { icon: SlidersHorizontal, title: "You stay in control", body: "Set your monthly capacity, pause new requests any time, and keep services, insurance and hours current." },
  { icon: ShieldCheck, title: "Built around privacy", body: "Patients choose which practice gets their details. Nothing is sold, and every access is logged." },
];

const steps = [
  { title: "A patient asks for help", body: "They tell us their ZIP code, the care they need, when, and how they'll pay." },
  { title: "We match on fit, not fees", body: "Our matching looks at distance, services, insurance, availability and verification. Your membership plan never changes your rank. Optional Featured spots are separate, labeled and limited." },
  { title: "The patient picks you", body: "With their permission, we send their request to your inbox. You accept or decline before the deadline." },
  { title: "You reach out and book", body: "Contact the patient, then record the outcome so we can keep improving matches." },
];

const verification = [
  "Every dentist's Nevada license is checked with the Nevada State Board of Dental Examiners.",
  "Your practice stays hidden from patients until it's approved.",
  "Insurance and services you add are labeled as practice-provided until confirmed.",
  "We re-check licenses when they change and before they expire.",
];

export default async function ForDentistsPage() {
  const plans = await getPublicPlans();
  return (
    <>
      <section className="bg-navy py-20 text-white md:py-28">
        <Container className="grid items-center gap-12 lg:grid-cols-[1.2fr_1fr]">
          <div>
            <p className="text-sm font-bold uppercase tracking-[0.16em] text-teal-300">For dental practices</p>
            <h1 className="mt-4 text-4xl leading-[1.08] font-extrabold text-white md:text-6xl">Meet patients in your neighborhood who are looking for you</h1>
            <p className="mt-6 max-w-xl text-lg leading-relaxed text-white/80">
              Join a network of Las Vegas and Henderson practices. One flat monthly membership, with no per-patient or per-referral fees.
            </p>
            <div className="mt-9 flex flex-wrap gap-3">
              <Button asChild variant="accent" size="lg">
                <Link href="/for-dentists/join">
                  Register your practice <ArrowRight aria-hidden />
                </Link>
              </Button>
              <Button asChild variant="outline-light" size="lg">
                <Link href="/login">
                  <LogIn aria-hidden /> Dentist login
                </Link>
              </Button>
            </div>
          </div>
          <Card className="space-y-4 p-7 text-ink">
            <p className="text-sm font-bold uppercase tracking-wider text-brand-600">How we&apos;re paid</p>
            <p className="text-lg font-bold text-navy">{siteConfig.paidDisclosure}</p>
            <p className="text-sm text-ink-muted">Referral or success fees are not offered. Online billing opens soon; registering is free.</p>
          </Card>
        </Container>
      </section>

      <Section aria-labelledby="benefits-title">
        <h2 id="benefits-title" className="max-w-2xl text-3xl font-extrabold md:text-4xl">Why practices join</h2>
        <div className="mt-10 grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-4">
          {benefits.map((b) => (
            <Card key={b.title} className="p-6">
              <span className="grid size-12 place-items-center rounded-2xl bg-brand-100 text-brand-600">
                <b.icon className="size-6" aria-hidden />
              </span>
              <h3 className="mt-5 text-lg font-extrabold">{b.title}</h3>
              <p className="mt-2 text-ink-muted">{b.body}</p>
            </Card>
          ))}
        </div>
      </Section>

      <Section tone="sky" aria-labelledby="how-title">
        <h2 id="how-title" className="text-3xl font-extrabold md:text-4xl">How referrals work</h2>
        <ol className="mt-10 grid grid-cols-1 gap-5 md:grid-cols-2 lg:grid-cols-4">
          {steps.map((s, i) => (
            <li key={s.title} className="rounded-card bg-white p-6 shadow-card">
              <span className="grid size-10 place-items-center rounded-full bg-teal text-lg font-extrabold text-navy-900">{i + 1}</span>
              <h3 className="mt-4 text-lg font-extrabold">{s.title}</h3>
              <p className="mt-2 text-ink-muted">{s.body}</p>
            </li>
          ))}
        </ol>
      </Section>

      <Section id="plans" aria-labelledby="plans-title">
        <div className="flex flex-wrap items-end justify-between gap-4">
          <div>
            <h2 id="plans-title" className="text-3xl font-extrabold md:text-4xl">Membership plans</h2>
            <p className="mt-3 max-w-2xl text-ink-muted">Every plan gets the same fair matching. Plans differ in profile and account features, never in how many patients you&apos;re sent.</p>
          </div>
          <Badge variant="warning">Proposed test prices</Badge>
        </div>
        <div className="mt-10 grid grid-cols-1 gap-5 md:grid-cols-2 xl:grid-cols-4">
          {plans.map((p) => (
            <Card key={p.code} className="flex flex-col p-7">
              <h3 className="text-xl font-extrabold">{p.name}</h3>
              <p className="mt-3">
                <span className="text-4xl font-extrabold text-navy">{formatPrice(p.priceCents)}</span>
                {p.priceCents !== null && <span className="text-ink-muted"> /month</span>}
              </p>
              {p.description && <p className="mt-3 text-sm text-ink-muted">{p.description}</p>}
              <ul className="mt-6 flex-1 space-y-2.5 text-sm">
                {p.features.map((f) => (
                  <li key={f} className="flex gap-2.5">
                    <Check className="mt-0.5 size-4 shrink-0 text-teal" strokeWidth={3} aria-hidden /> {f}
                  </li>
                ))}
              </ul>
              <Button asChild variant={p.code === "growth" ? "primary" : "outline"} className="mt-7">
                <Link href={p.priceCents === null ? "/contact" : "/for-dentists/join"}>{p.priceCents === null ? "Talk to us" : "Get started"}</Link>
              </Button>
            </Card>
          ))}
        </div>
      </Section>

      <Section tone="sky" aria-labelledby="verify-title">
        <div className="grid items-start gap-10 lg:grid-cols-2">
          <div>
            <span className="grid size-12 place-items-center rounded-2xl bg-teal-100 text-teal-700">
              <BadgeCheck className="size-6" aria-hidden />
            </span>
            <h2 id="verify-title" className="mt-5 text-3xl font-extrabold md:text-4xl">Practice verification</h2>
            <p className="mt-4 text-lg text-ink-muted">Patients trust the network because every practice is checked before it goes live.</p>
          </div>
          <ul className="space-y-4">
            {verification.map((v) => (
              <li key={v} className="flex gap-3 rounded-2xl bg-white p-5 shadow-card">
                <ClipboardCheck className="mt-0.5 size-5 shrink-0 text-brand-600" aria-hidden /> {v}
              </li>
            ))}
          </ul>
        </div>
      </Section>

      <Section aria-labelledby="join-title">
        <div className="rounded-[2rem] bg-navy px-8 py-14 text-center text-white sm:px-14">
          <MapPin className="mx-auto size-8 text-teal" aria-hidden />
          <h2 id="join-title" className="mt-4 text-3xl font-extrabold text-white md:text-4xl">Ready to join?</h2>
          <p className="mx-auto mt-4 max-w-xl text-white/80">Registration takes about five minutes. Have your Nevada license number handy.</p>
          <div className="mt-8 flex flex-wrap justify-center gap-3">
            <Button asChild variant="accent" size="lg">
              <Link href="/for-dentists/join">Register your practice</Link>
            </Button>
            <Button asChild variant="outline-light" size="lg">
              <a href={siteConfig.phoneHref}>Call {siteConfig.phone}</a>
            </Button>
          </div>
        </div>
      </Section>
    </>
  );
}
