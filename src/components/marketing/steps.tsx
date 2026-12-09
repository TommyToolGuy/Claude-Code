import { CalendarCheck, ClipboardList, UserCheck } from "lucide-react";
import { cn } from "@/lib/utils";

export const steps = [
  {
    icon: ClipboardList,
    title: "Tell us what you need",
    short: "Answer a few quick questions about your location, the care you need, timing and insurance.",
    long: "Enter your ZIP code, choose the kind of care you're looking for, tell us how soon you'd like to be seen, and share your insurance preference. It takes about a minute, and you don't need to create an account.",
  },
  {
    icon: UserCheck,
    title: "Get matched with a local practice",
    short: "We look at verified, participating practices near you and find one that fits your answers.",
    long: "Our matching looks only at licensed, verified practices that are accepting new patients and offer the care you asked for. Then we weigh distance, insurance fit and how soon they can see you. You'll see who the practice is before anything is shared.",
  },
  {
    icon: CalendarCheck,
    title: "Connect and book your visit",
    short: "With your permission, we pass your request to the practice so they can reach out to schedule.",
    long: "Once you say yes, we send your request to that one practice so their team can contact you and set up a time. If it isn't the right fit, let us know and we'll help you find another option.",
  },
];

export function Steps({ detailed = false, className }: { detailed?: boolean; className?: string }) {
  return (
    <ol className={cn("relative grid gap-6 md:grid-cols-3 md:gap-8", className)}>
      {/* Connector line between steps on desktop */}
      <div className="absolute top-10 right-[16%] left-[16%] hidden h-0.5 bg-[repeating-linear-gradient(90deg,var(--color-brand-100)_0_10px,transparent_10px_18px)] md:block" aria-hidden="true" />
      {steps.map((step, i) => (
        <li key={step.title} className="relative flex flex-col items-center text-center">
          <div className="relative grid size-20 place-items-center rounded-3xl bg-white text-brand-600 shadow-card ring-1 ring-line">
            <step.icon className="size-9" strokeWidth={1.75} aria-hidden="true" />
            <span className="absolute -top-2 -right-2 grid size-8 place-items-center rounded-full bg-teal text-sm font-extrabold text-navy-900 ring-4 ring-white">
              {i + 1}
            </span>
          </div>
          <h3 className="mt-6 text-xl font-extrabold">
            <span className="sr-only">Step {i + 1}: </span>
            {step.title}
          </h3>
          <p className="mt-3 max-w-sm leading-relaxed text-ink-muted">{detailed ? step.long : step.short}</p>
        </li>
      ))}
    </ol>
  );
}
