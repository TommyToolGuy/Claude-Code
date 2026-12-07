import type { ComponentType, SVGProps } from "react";
import { Activity, Baby, HeartPulse, Scissors, ShieldPlus, Siren, Smile, Sparkles } from "lucide-react";
import { ToothIcon } from "@/components/icons/tooth";
import { serviceCatalog, type ServiceSlug } from "./service-catalog";

export type DentalService = {
  slug: ServiceSlug;
  name: string;
  summary: string;
  icon: ComponentType<SVGProps<SVGSVGElement>>;
};

const icons: Record<ServiceSlug, DentalService["icon"]> = {
  general: ToothIcon,
  cosmetic: Sparkles,
  implants: ShieldPlus,
  orthodontics: Smile,
  emergency: Siren,
  pediatric: Baby,
  periodontics: HeartPulse,
  endodontics: Activity,
  "oral-surgery": Scissors,
};

/** Service categories with their icons, for the website. Summaries are general education, not medical advice. */
export const dentalServices: DentalService[] = serviceCatalog.map((s) => ({ ...s, icon: icons[s.slug] }));

export function getServiceIcon(slug: string) {
  return icons[slug as ServiceSlug] ?? ToothIcon;
}
