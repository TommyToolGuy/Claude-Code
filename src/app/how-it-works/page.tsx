import type { Metadata } from "next";
import Link from "next/link";
import {
  ArrowRight,
  BadgeCheck,
  BadgeDollarSign,
  CircleCheckBig,
  ClipboardCheck,
  FileLock2,
  HelpCircle,
  ListX,
  PhoneOff,
  ScrollText,
  ShieldQuestion,
  Timer,
} from "lucide-react";
import { Photo } from "@/components/marketing/photo";
import { Steps } from "@/components/marketing/steps";
import { Benefits } from "@/components/marketing/benefits";
import { FaqList } from "@/components/marketing/faq-list";
import { FinalCta } from "@/components/marketing/final-cta";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Container, Section, SectionHeading } from "@/components/ui/section";
import { photos } from "@/content/images";
import { patientFaqs } from "@/content/faqs";
import { siteConfig } from "@/config/site";

export const metadata: Metadata = {
  title: "How It Works",
  description: `Learn how ${siteConfig.name} matches Las Vegas and Henderson patients with verified, participating local dentists, free of charge.`,
};

const problems = [
  { icon: ListX, title: "Too many choices, too little information", body: "Search results and review sites list hundreds of offices but rarely tell you who is a good fit for you." },
  { icon: ShieldQuestion, title: "Insurance guesswork", body: "Figuring out which offices work with your plan often means calling one after another." },
  { icon: PhoneOff, title: "Calls that go nowhere", body: "Voicemail, hold music, and offices that aren't taking new patients waste time you don't have." },
  { icon: Timer, title: "Urgent needs can't wait", body: "When a tooth hurts, you need someone who can see you soon, not a three-week wait." },
];

const credibility = [
  { icon: BadgeCheck, title: "License verification", body: "We confirm every practice's dentist licenses with the Nevada State Board of Dental Examiners before the practice can receive requests, and we recheck them regularly." },
  { icon: ClipboardCheck, title: "Practice-confirmed details", body: "Services, insurance and hours come from the practice itself. When something hasn't been confirmed yet, we label it clearly." },
  { icon: FileLock2, title: "Consent before sharing", body: "You'll see which practice will receive your request before you agree. We record your choice and never share more than needed." },
  { icon: BadgeDollarSign, title: "No pay-per-patient deals", body: "Practices pay a flat monthly membership, never a fee per patient. Matches are based on fit: the care offered, distance, insurance and timing." },
];

export default function HowItWorksPage() {
  return (
    <>
      {/* Hero */}
      <section className="relative isolate overflow-hidden bg-sky" aria-labelledby="hiw-title">
        <div
          className="absolute inset-0 -z-10 bg-[radial-gradient(50rem_26rem_at_90%_0%,rgb(53_175_160_/_0.16),transparent)]"
          aria-hidden="true"
        />
        <Container className="grid grid-cols-1 items-center gap-12 py-16 md:py-24 lg:grid-cols-[1.1fr_1fr]">
          <div>
            <Badge>How it works</Badge>
            <h1 id="hiw-title" className="mt-6 text-4xl leading-[1.08] font-extrabold sm:text-5xl lg:text-6xl">
              Finding a great dentist shouldn&apos;t be a gamble
            </h1>
            <p className="mt-6 max-w-xl text-lg leading-relaxed text-ink-muted md:text-xl">
              {siteConfig.name} is a free matching service for people in Las Vegas and Henderson. We learn what you need, then
              connect you with a verified, participating local practice that fits.
            </p>
            <div className="mt-9 flex flex-wrap gap-3">
              <Button asChild size="lg">
                <Link href="/find-a-dentist">
                  Find a Dentist <ArrowRight aria-hidden="true" />
                </Link>
              </Button>
              <Button asChild size="lg" variant="outline">
                <a href="#faq">
                  <HelpCircle aria-hidden="true" /> Common questions
                </a>
              </Button>
            </div>
          </div>
          <Photo photo={photos.howItWorksHero} priority className="aspect-[4/3] w-full shadow-card-hover" />
        </Container>
      </section>

      {/* The problem */}
      <Section aria-labelledby="problem-title">
        <div className="grid grid-cols-1 gap-12 lg:grid-cols-[0.9fr_1.1fr] lg:gap-16">
          <SectionHeading
            id="problem-title"
            align="left"
            eyebrow="The problem"
            title="Why finding a dentist is so frustrating"
            description="Whether you just moved to the valley, changed jobs and insurance, or haven't been to the dentist in a while, the usual process makes it hard to know where to start."
          />
          <ul className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            {problems.map((p) => (
              <li key={p.title} className="rounded-card border border-line bg-sky-50 p-6">
                <p.icon className="size-7 text-brand-600" strokeWidth={1.75} aria-hidden="true" />
                <h3 className="mt-4 text-lg font-extrabold">{p.title}</h3>
                <p className="mt-2 leading-relaxed text-ink-muted">{p.body}</p>
              </li>
            ))}
          </ul>
        </div>
      </Section>

      {/* The solution */}
      <Section tone="sky" aria-labelledby="solution-title">
        <div className="mx-auto max-w-4xl text-center">
          <p className="text-sm font-bold uppercase tracking-[0.16em] text-brand-600">Our solution</p>
          <h2 id="solution-title" className="mt-3 text-3xl leading-tight font-extrabold md:text-[2.75rem]">
            One short request. One well-matched local practice.
          </h2>
          <p className="mx-auto mt-5 max-w-3xl text-lg leading-relaxed text-ink-muted">
            Instead of handing you a list and wishing you luck, we do the sorting. Our matching looks at what matters most to
            you: the care you need, how close the office is, your insurance, and how soon you want to be seen. Then we connect
            you with one practice at a time, only with your permission.
          </p>
        </div>
        <Card className="mx-auto mt-12 grid grid-cols-1 max-w-4xl gap-6 p-8 sm:grid-cols-3 sm:p-10">
          {["You choose what's shared", "One practice at a time", "Change your mind anytime"].map((t) => (
            <div key={t} className="flex items-center gap-3 font-bold text-navy">
              <CircleCheckBig className="size-6 shrink-0 text-teal" aria-hidden="true" />
              {t}
            </div>
          ))}
        </Card>
      </Section>

      {/* Three-step process */}
      <Section aria-labelledby="steps-title">
        <SectionHeading
          id="steps-title"
          eyebrow="Three easy steps"
          title="From search to scheduled, without the runaround"
        />
        <Steps detailed className="mt-16" />
        <div className="mt-14 flex justify-center">
          <Button asChild size="lg">
            <Link href="/find-a-dentist">
              Start my search <ArrowRight aria-hidden="true" />
            </Link>
          </Button>
        </div>
      </Section>

      {/* Benefits */}
      <Section tone="sky" aria-labelledby="hiw-benefits-title">
        <SectionHeading
          id="hiw-benefits-title"
          eyebrow="Benefits"
          title="What you get with every match"
          description="Our service is designed around your time, your budget and your privacy."
        />
        <Benefits className="mt-14" />
      </Section>

      {/* Trust and credibility */}
      <Section aria-labelledby="credibility-title">
        <div className="grid grid-cols-1 gap-12 lg:grid-cols-[0.85fr_1.15fr] lg:gap-16">
          <div>
            <SectionHeading
              id="credibility-title"
              align="left"
              eyebrow="Trust & credibility"
              title="How we keep the network trustworthy"
              description="We take our responsibility to patients seriously. Here's what happens behind the scenes before a practice ever appears in your results."
            />
            <div className="mt-8 rounded-card border border-line bg-sky-50 p-6">
              <div className="flex items-center gap-2 font-bold text-navy">
                <ScrollText className="size-5 text-brand-600" aria-hidden="true" /> How we&apos;re paid
              </div>
              <p className="mt-2 text-sm leading-relaxed text-ink-muted">{siteConfig.paidDisclosure}</p>
            </div>
          </div>
          <ul className="grid grid-cols-1 gap-5 sm:grid-cols-2">
            {credibility.map((c) => (
              <li key={c.title}>
                <Card interactive className="h-full p-7">
                  <span className="grid size-12 place-items-center rounded-xl bg-navy text-white">
                    <c.icon className="size-6" strokeWidth={1.75} aria-hidden="true" />
                  </span>
                  <h3 className="mt-5 text-lg font-extrabold">{c.title}</h3>
                  <p className="mt-2 leading-relaxed text-ink-muted">{c.body}</p>
                </Card>
              </li>
            ))}
          </ul>
        </div>
      </Section>

      {/* FAQ */}
      <Section tone="sky" id="faq" aria-labelledby="faq-title" className="scroll-mt-20">
        <div className="grid grid-cols-1 gap-12 lg:grid-cols-[0.8fr_1.2fr] lg:gap-16">
          <div>
            <SectionHeading
              id="faq-title"
              align="left"
              eyebrow="Questions & answers"
              title="Good questions to ask before you choose"
            />
            <p className="mt-5 leading-relaxed text-ink-muted">
              Still have questions? Call{" "}
              <a href={siteConfig.phoneHref} className="font-bold text-navy hover:underline">
                {siteConfig.phone}
              </a>{" "}
              or{" "}
              <Link href="/contact" className="font-bold text-navy hover:underline">
                send us a message
              </Link>
              .
            </p>
          </div>
          <FaqList items={patientFaqs} />
        </div>
      </Section>

      <FinalCta title="Let's find your dentist" />
    </>
  );
}
