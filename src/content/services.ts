import type { ComponentType, SVGProps } from "react";
import { Baby, HeartPulse, Scissors, ShieldPlus, Siren, Smile, Sparkles, Activity } from "lucide-react";
import { ToothIcon } from "@/components/icons/tooth";

export type DentalService = {
  slug: string;
  name: string;
  summary: string;
  icon: ComponentType<SVGProps<SVGSVGElement>>;
};

/**
 * The nine service categories patients can search by.
 * In Phase 2 these move into the database "services" table; the slugs stay the same.
 * Summaries are general education, not medical advice.
 */
export const dentalServices: DentalService[] = [
  { slug: "general", name: "General Dentistry", summary: "Checkups, cleanings, fillings and everyday care for the whole family.", icon: ToothIcon },
  { slug: "cosmetic", name: "Cosmetic Dentistry", summary: "Whitening, veneers, bonding and smile makeovers.", icon: Sparkles },
  { slug: "implants", name: "Dental Implants", summary: "Long-term replacement options for missing teeth.", icon: ShieldPlus },
  { slug: "orthodontics", name: "Orthodontics", summary: "Braces and clear aligners for teens and adults.", icon: Smile },
  { slug: "emergency", name: "Emergency Dentistry", summary: "Toothaches, broken teeth and urgent problems.", icon: Siren },
  { slug: "pediatric", name: "Pediatric Dentistry", summary: "Gentle care designed for babies, kids and teens.", icon: Baby },
  { slug: "periodontics", name: "Periodontics", summary: "Gum disease treatment and gum health.", icon: HeartPulse },
  { slug: "endodontics", name: "Endodontics", summary: "Root canal therapy to save natural teeth.", icon: Activity },
  { slug: "oral-surgery", name: "Oral Surgery", summary: "Extractions, wisdom teeth and surgical care.", icon: Scissors },
];

