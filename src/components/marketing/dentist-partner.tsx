import Link from "next/link";
import { ArrowRight, Check, LogIn } from "lucide-react";
import { Photo } from "./photo";
import { Button } from "@/components/ui/button";
import { Section } from "@/components/ui/section";
import { photos } from "@/content/images";

const points = [
  "Receive requests from local patients who are ready to book",
  "Show your services, insurance and hours on a full practice profile",
  "Accept or decline each request from a simple online inbox",
  "One flat monthly membership. No per-patient fees, ever",
];

export function DentistPartner() {
  return (
    <Section aria-labelledby="partner-title">
      <div className="grid grid-cols-1 overflow-hidden rounded-[2rem] bg-navy lg:grid-cols-2">
        <div className="p-8 sm:p-12 lg:p-16">
          <p className="text-sm font-bold uppercase tracking-[0.16em] text-teal-300">For dental practices</p>
          <h2 id="partner-title" className="mt-3 text-3xl leading-tight font-extrabold text-white md:text-[2.5rem]">
            Grow your practice with patients who are looking for you
          </h2>
          <p className="mt-5 text-lg leading-relaxed text-white/80">
            Join our network of Las Vegas and Henderson practices. We do the outreach and screening, so your front
            desk gets clear, consented requests instead of cold leads.
          </p>
          <ul className="mt-8 space-y-3.5">
            {points.map((p) => (
              <li key={p} className="flex items-start gap-3 text-white/90">
                <span className="mt-0.5 grid size-6 shrink-0 place-items-center rounded-full bg-teal/20 text-teal">
                  <Check className="size-4" strokeWidth={3} aria-hidden="true" />
                </span>
                {p}
              </li>
            ))}
          </ul>
          <div className="mt-10 flex flex-wrap gap-3">
            <Button asChild variant="accent" size="lg">
              <Link href="/for-dentists">
                Join the network <ArrowRight aria-hidden="true" />
              </Link>
            </Button>
            <Button asChild variant="outline-light" size="lg">
              <Link href="/login">
                <LogIn aria-hidden="true" /> Dentist login
              </Link>
            </Button>
          </div>
        </div>
        <Photo photo={photos.dentistPartner} className="min-h-80 rounded-none lg:min-h-full" />
      </div>
    </Section>
  );
}
