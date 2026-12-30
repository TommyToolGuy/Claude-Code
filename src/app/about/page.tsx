import type { Metadata } from "next";
import Link from "next/link";
import { BadgeCheck, HandCoins, HeartHandshake, Lock, MapPinned, Scale } from "lucide-react";
import { Card } from "@/components/ui/card";
import { Container, Section, SectionHeading } from "@/components/ui/section";
import { FinalCta } from "@/components/marketing/final-cta";
import { siteConfig } from "@/config/site";

export const metadata: Metadata = {
  title: "About Us",
  description: "Smile 702 is a free, local service that helps people in Las Vegas and Henderson find a participating dentist that fits their needs.",
};

const PRINCIPLES = [
  {
    icon: HeartHandshake,
    title: "Free for patients, always",
    body: "You never pay us, and you're never obligated to book. We make it easier to find a practice that fits, then step out of the way.",
  },
  {
    icon: Scale,
    title: "Fair matching",
    body: "Practices are ranked by distance, the care you need, insurance fit, availability and verified details. Paying more never moves a practice up. Paid Featured spots are shown separately and always labeled.",
  },
  {
    icon: HandCoins,
    title: "Open about how we're paid",
    body: siteConfig.paidDisclosure,
  },
  {
    icon: BadgeCheck,
    title: "Checked, not assumed",
    body: "We check each dentist's license with the Nevada State Board of Dental Examiners before a practice goes live, and we label anything we haven't verified.",
  },
  {
    icon: Lock,
    title: "Your information stays yours",
    body: "We share your details only with the practice you choose, never sell them, and never use advertising trackers. You can delete your information any time.",
  },
  {
    icon: MapPinned,
    title: "Local first",
    body: "We started in Las Vegas and Henderson, so we can get to know the practices we work with before growing to more of Nevada.",
  },
];

export default function AboutPage() {
  return (
    <>
      <section className="bg-sky py-16 md:py-24">
        <Container className="max-w-3xl text-center">
          <p className="text-sm font-bold uppercase tracking-[0.16em] text-brand-600">About {siteConfig.name}</p>
          <h1 className="mt-3 text-4xl font-extrabold leading-tight md:text-5xl">Finding a dentist shouldn&apos;t feel like guesswork</h1>
          <p className="mt-6 text-lg leading-relaxed text-ink-muted">
            Most people pick a dentist from a list of names and hope it works out. Will they take my insurance? Can they see me soon? Do they do what I need? {siteConfig.name} exists
            to answer those questions up front, so you can spend less time calling around and more time getting care.
          </p>
        </Container>
      </section>

      <Section>
        <Container className="grid gap-10 md:grid-cols-2 md:items-center">
          <div>
            <SectionHeading align="left" eyebrow="Our mission" title="Connect every Las Vegan with a dentist who fits" />
            <p className="mt-5 text-lg leading-relaxed text-ink-muted">
              Tell us your ZIP code, the care you need, how soon, and how you&apos;d like to pay. We show participating practices that match, and with your permission, send your
              request to the one you choose. The practice contacts you to schedule.
            </p>
            <p className="mt-4 text-lg leading-relaxed text-ink-muted">
              We&apos;re not a dental office and we don&apos;t give dental advice. We&apos;re the local guide that helps you get to the right one.
            </p>
            <Link href="/how-it-works" className="mt-6 inline-block font-bold text-brand-600 underline">
              See how it works
            </Link>
          </div>
          <Card className="p-8">
            <h2 className="text-xl font-extrabold">The commitments we hold ourselves to</h2>
            <ul className="mt-5 space-y-3 text-ink">
              <li>We never charge patients.</li>
              <li>We never sell or advertise with your information.</li>
              <li>We never call a paid placement &quot;best&quot; or &quot;top&quot;.</li>
              <li>We never invent reviews, credentials or availability.</li>
              <li>We ask before sharing your details with any practice.</li>
            </ul>
          </Card>
        </Container>
      </Section>

      <Section tone="sky">
        <Container>
          <SectionHeading eyebrow="What we stand for" title="How we work" />
          <div className="mt-12 grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
            {PRINCIPLES.map((p) => (
              <Card key={p.title} className="p-7">
                <span className="grid size-12 place-items-center rounded-2xl bg-sky text-brand-600">
                  <p.icon className="size-6" aria-hidden="true" />
                </span>
                <h3 className="mt-5 text-lg font-extrabold">{p.title}</h3>
                <p className="mt-2 leading-relaxed text-ink-muted">{p.body}</p>
              </Card>
            ))}
          </div>
        </Container>
      </Section>

      <FinalCta />
    </>
  );
}
