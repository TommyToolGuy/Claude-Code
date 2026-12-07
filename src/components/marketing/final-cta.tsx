import { Phone } from "lucide-react";
import { ZipSearch } from "./zip-search";
import { Container } from "@/components/ui/section";
import { siteConfig } from "@/config/site";

export function FinalCta({
  title = "Ready to find your dentist?",
  description = "Enter your ZIP code to get started. It's free, takes about a minute, and there's no obligation.",
}: {
  title?: string;
  description?: string;
}) {
  return (
    <section aria-labelledby="final-cta-title" className="relative isolate overflow-hidden bg-gradient-to-br from-brand via-brand-600 to-navy py-20 md:py-24">
      <svg className="absolute inset-0 -z-10 size-full text-white/[0.06]" aria-hidden="true">
        <defs>
          <pattern id="cta-dots" width="28" height="28" patternUnits="userSpaceOnUse">
            <circle cx="2" cy="2" r="2" fill="currentColor" />
          </pattern>
        </defs>
        <rect width="100%" height="100%" fill="url(#cta-dots)" />
      </svg>
      <Container className="flex flex-col items-center text-center">
        <h2 id="final-cta-title" className="text-3xl font-extrabold text-white md:text-5xl">
          {title}
        </h2>
        <p className="mt-5 max-w-2xl text-lg text-white/85">{description}</p>
        <ZipSearch tone="dark" className="mt-9" />
        <p className="text-sm text-white/80">
          Or call us at{" "}
          <a href={siteConfig.phoneHref} className="inline-flex items-center gap-1 font-bold text-white underline-offset-4 hover:underline">
            <Phone className="size-4" aria-hidden="true" />
            {siteConfig.phone}
          </a>
        </p>
      </Container>
    </section>
  );
}
