import { Clock, HandHeart, Route, ShieldCheck, Siren, Wallet } from "lucide-react";
import { Card } from "@/components/ui/card";
import { cn } from "@/lib/utils";

export const patientBenefits = [
  { icon: Clock, title: "Save hours of searching", body: "Skip calling office after office to ask who's taking new patients. We do the narrowing down for you." },
  { icon: Wallet, title: "Insurance-aware matching", body: "Tell us your plan or that you're paying out of pocket, and we'll focus on practices that work with it." },
  { icon: Siren, title: "Help for urgent problems", body: "Choose emergency care and we prioritize practices that offer same-day or next-day appointments." },
  { icon: ShieldCheck, title: "Verified before they join", body: "Every participating practice's Nevada dental license is checked before it can receive patient requests." },
  { icon: Route, title: "Close to home or work", body: "Matches start with distance, so you can find care in your part of the valley." },
  { icon: HandHeart, title: "Always free, never pushy", body: "No cost, no account required, and no obligation to book. You stay in control the whole way." },
];

export function Benefits({ items = patientBenefits, className }: { items?: typeof patientBenefits; className?: string }) {
  return (
    <ul className={cn("grid gap-5 sm:grid-cols-2 lg:grid-cols-3", className)}>
      {items.map((b) => (
        <li key={b.title}>
          <Card interactive className="h-full p-7">
            <span className="grid size-12 place-items-center rounded-xl bg-teal-100 text-teal-700">
              <b.icon className="size-6" strokeWidth={1.75} aria-hidden="true" />
            </span>
            <h3 className="mt-5 text-lg font-extrabold">{b.title}</h3>
            <p className="mt-2 leading-relaxed text-ink-muted">{b.body}</p>
          </Card>
        </li>
      ))}
    </ul>
  );
}
