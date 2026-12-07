/**
 * The nine service categories (plain data, no icons) shared by the website
 * and the database seed. Slugs are permanent IDs used in links and the database.
 */
export const serviceCatalog = [
  { slug: "general", name: "General Dentistry", summary: "Checkups, cleanings, fillings and everyday care for the whole family." },
  { slug: "cosmetic", name: "Cosmetic Dentistry", summary: "Whitening, veneers, bonding and smile makeovers." },
  { slug: "implants", name: "Dental Implants", summary: "Long-term replacement options for missing teeth." },
  { slug: "orthodontics", name: "Orthodontics", summary: "Braces and clear aligners for teens and adults." },
  { slug: "emergency", name: "Emergency Dentistry", summary: "Toothaches, broken teeth and urgent problems." },
  { slug: "pediatric", name: "Pediatric Dentistry", summary: "Gentle care designed for babies, kids and teens." },
  { slug: "periodontics", name: "Periodontics", summary: "Gum disease treatment and gum health." },
  { slug: "endodontics", name: "Endodontics", summary: "Root canal therapy to save natural teeth." },
  { slug: "oral-surgery", name: "Oral Surgery", summary: "Extractions, wisdom teeth and surgical care." },
] as const;

export type ServiceSlug = (typeof serviceCatalog)[number]["slug"];
