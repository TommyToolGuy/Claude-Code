import { Quote } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Card } from "@/components/ui/card";
import { Section, SectionHeading } from "@/components/ui/section";

/**
 * SAMPLE CONTENT ONLY. These are placeholders written for layout purposes.
 * Replace them with real patient stories collected with written permission
 * before launch. Never publish invented reviews (FTC rules ban fake reviews).
 */
const sampleTestimonials = [
  {
    quote: "I'd put off finding a new dentist for two years. This took a minute, and the office called me back the same afternoon.",
    name: "Sample Patient A",
    area: "Henderson",
    service: "General dentistry",
  },
  {
    quote: "I cracked a tooth on a Friday and had no idea where to go. I was matched with an office that could see me the next morning.",
    name: "Sample Patient B",
    area: "Summerlin",
    service: "Emergency care",
  },
  {
    quote: "I liked that they told me exactly which office would get my info before anything was sent.",
    name: "Sample Patient C",
    area: "Southwest Las Vegas",
    service: "Orthodontics",
  },
];

export function Testimonials() {
  return (
    <Section tone="sky" aria-labelledby="testimonials-title">
      <SectionHeading id="testimonials-title" eyebrow="Patient stories" title="Stories from patients like you" />
      <div className="mt-5 flex justify-center">
        <Badge variant="warning">Sample stories: placeholders until real patient reviews are collected</Badge>
      </div>
      <ul className="mt-12 grid grid-cols-1 gap-6 lg:grid-cols-3">
        {sampleTestimonials.map((t) => (
          <li key={t.name}>
            <Card className="flex h-full flex-col p-8">
              <Quote className="size-9 text-teal" aria-hidden="true" />
              <blockquote className="mt-4 flex-1 text-lg leading-relaxed text-navy">“{t.quote}”</blockquote>
              <div className="mt-6 flex items-center gap-3 border-t border-line pt-5">
                <span className="grid size-11 place-items-center rounded-full bg-brand-100 font-extrabold text-navy" aria-hidden="true">
                  {t.name.slice(-1)}
                </span>
                <div>
                  <p className="font-bold text-navy">{t.name}</p>
                  <p className="text-sm text-ink-muted">
                    {t.area} · {t.service}
                  </p>
                </div>
              </div>
            </Card>
          </li>
        ))}
      </ul>
    </Section>
  );
}
