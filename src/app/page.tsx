import Link from "next/link";
import { ArrowRight } from "lucide-react";
import { HomeHero } from "@/components/marketing/home-hero";
import { Steps } from "@/components/marketing/steps";
import { ServiceGrid } from "@/components/marketing/service-grid";
import { Suspense } from "react";
import { FeaturedPractices } from "@/components/marketing/featured-practices";
import { Benefits } from "@/components/marketing/benefits";
import { TrustBand } from "@/components/marketing/trust-band";
import { Testimonials } from "@/components/marketing/testimonials";
import { DentistPartner } from "@/components/marketing/dentist-partner";
import { FinalCta } from "@/components/marketing/final-cta";
import { Button } from "@/components/ui/button";
import { Section, SectionHeading } from "@/components/ui/section";
import { siteConfig } from "@/config/site";

export default function HomePage() {
  return (
    <>
      <HomeHero />

      <Section aria-labelledby="how-title">
        <SectionHeading
          id="how-title"
          eyebrow="How it works"
          title="Three simple steps to your next appointment"
          description="No endless lists or reviews to sort through. Just answer a few questions and we'll handle the matching."
        />
        <Steps className="mt-16" />
        <div className="mt-14 flex justify-center">
          <Button asChild variant="outline" size="lg">
            <Link href="/how-it-works">
              Learn more about how it works <ArrowRight aria-hidden="true" />
            </Link>
          </Button>
        </div>
      </Section>

      <Section tone="sky" id="services" aria-labelledby="services-title" className="scroll-mt-20">
        <div className="flex flex-col items-start justify-between gap-6 md:flex-row md:items-end">
          <SectionHeading
            id="services-title"
            align="left"
            eyebrow="Dental services"
            title="Whatever you need, start here"
            description="Choose the kind of care you're looking for and we'll match you with practices that offer it."
          />
          <Button asChild variant="link" className="text-base">
            <Link href="/find-a-dentist">
              Not sure? Start a guided search <ArrowRight aria-hidden="true" />
            </Link>
          </Button>
        </div>
        <div className="mt-12">
          <ServiceGrid />
        </div>
      </Section>

      <Suspense fallback={null}>
        <FeaturedPractices />
      </Suspense>

      <Section aria-labelledby="benefits-title">
        <SectionHeading
          id="benefits-title"
          eyebrow={`Why use ${siteConfig.name}`}
          title="A smarter way to choose a dentist"
          description="We built this for anyone who's new to town, lost their dentist, changed insurance, or just needs help fast."
        />
        <Benefits className="mt-14" />
      </Section>

      <TrustBand />
      <Testimonials />
      <DentistPartner />
      <FinalCta />
    </>
  );
}
