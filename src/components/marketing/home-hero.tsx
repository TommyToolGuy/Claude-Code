import { CalendarCheck2, Check, MapPin, Phone, ShieldCheck } from "lucide-react";
import { ZipSearch } from "./zip-search";
import { Photo } from "./photo";
import { Badge } from "@/components/ui/badge";
import { Container } from "@/components/ui/section";
import { photos } from "@/content/images";
import { siteConfig } from "@/config/site";

const heroPoints = ["Free for patients, no obligation", "Only licensed, verified practices", "Nothing shared without your OK"];

export function HomeHero() {
  return (
    <section className="relative isolate overflow-hidden bg-sky" aria-labelledby="hero-title">
      <div
        className="absolute inset-0 -z-10 bg-[radial-gradient(60rem_30rem_at_85%_-10%,rgb(53_175_160_/_0.16),transparent),radial-gradient(50rem_30rem_at_-10%_110%,rgb(38_120_169_/_0.14),transparent)]"
        aria-hidden="true"
      />
      <Container className="grid grid-cols-1 items-center gap-14 pt-14 pb-20 md:pt-20 lg:grid-cols-[1.08fr_1fr] lg:pb-28">
        <div>
          <Badge variant="teal">
            <MapPin aria-hidden="true" /> Now serving Las Vegas &amp; Henderson
          </Badge>
          <h1 id="hero-title" className="mt-6 text-[2.6rem] leading-[1.05] font-extrabold sm:text-6xl lg:text-[4.1rem]">
            The easier way to find <span className="relative whitespace-nowrap text-brand">your dentist<HeroUnderline /></span> in Las Vegas.
          </h1>
          <p className="mt-6 max-w-xl text-lg leading-relaxed text-ink-muted md:text-xl">
            Tell us what you need, where you are, and how you plan to pay. We&apos;ll connect you with a participating local
            practice that fits, so you can skip the guesswork and get booked.
          </p>

          <ZipSearch className="mt-9" />

          <ul className="mt-2 grid grid-cols-1 gap-x-6 gap-y-2 text-[0.95rem] font-semibold text-navy sm:grid-cols-2 xl:grid-cols-3">
            {heroPoints.map((p) => (
              <li key={p} className="flex items-start gap-2">
                <span className="mt-0.5 grid size-5 shrink-0 place-items-center rounded-full bg-teal text-white">
                  <Check className="size-3.5" strokeWidth={3} aria-hidden="true" />
                </span>
                {p}
              </li>
            ))}
          </ul>

          <p className="mt-8 text-sm text-ink-muted">
            Prefer to talk to a person?{" "}
            <a href={siteConfig.phoneHref} className="inline-flex items-center gap-1 font-bold text-navy underline-offset-4 hover:underline">
              <Phone className="size-4 text-brand" aria-hidden="true" />
              {siteConfig.phone}
            </a>
          </p>
        </div>

        <div className="relative mx-auto w-full max-w-md lg:max-w-none">
          <Photo photo={photos.heroPatient} priority className="aspect-[4/5] w-full shadow-card-hover lg:aspect-[5/6]" />

          {/* Illustrative example of what a match looks like. Clearly labeled; not a real practice. */}
          <div className="absolute -bottom-8 -left-4 w-[17.5rem] rounded-2xl bg-white p-4 shadow-card-hover ring-1 ring-line sm:-left-10">
            <div className="flex items-center justify-between">
              <span className="text-[0.7rem] font-bold uppercase tracking-[0.14em] text-ink-muted">Example match</span>
              <span className="rounded-full bg-teal-100 px-2 py-0.5 text-[0.7rem] font-bold text-teal-700">Verified</span>
            </div>
            <p className="mt-2 font-extrabold text-navy">Sample Family Dental</p>
            <p className="text-sm text-ink-muted">General dentistry · 2.4 mi away</p>
            <div className="mt-3 flex flex-wrap gap-1.5 text-xs font-semibold">
              <span className="inline-flex items-center gap-1 rounded-full bg-sky px-2.5 py-1 text-navy">
                <ShieldCheck className="size-3.5 text-brand" aria-hidden="true" /> Works with PPO plans
              </span>
              <span className="inline-flex items-center gap-1 rounded-full bg-sky px-2.5 py-1 text-navy">
                <CalendarCheck2 className="size-3.5 text-brand" aria-hidden="true" /> New patients welcome
              </span>
            </div>
          </div>

          <div className="absolute top-6 -right-3 hidden rounded-2xl bg-navy px-4 py-3 text-white shadow-card-hover sm:block">
            <p className="text-2xl font-extrabold leading-none">$0</p>
            <p className="mt-1 text-xs font-semibold text-white/75">cost to patients</p>
          </div>
        </div>
      </Container>
    </section>
  );
}

function HeroUnderline() {
  return (
    <svg viewBox="0 0 300 18" className="absolute -bottom-2 left-0 h-3 w-full text-teal" preserveAspectRatio="none" aria-hidden="true">
      <path d="M3 13C70 4 190 2 297 9" fill="none" stroke="currentColor" strokeWidth="6" strokeLinecap="round" />
    </svg>
  );
}
