import Link from "next/link";
import { connection } from "next/server";
import { ArrowRight } from "lucide-react";
import { FeaturedCard, FeaturedNote } from "@/components/practice/featured";
import { Button } from "@/components/ui/button";
import { Section, SectionHeading } from "@/components/ui/section";
import { getFeaturedPractices } from "@/server/practices";

/**
 * Home page row of paid Featured practices (up to 4, fair random order).
 * Renders nothing when no practice has a Featured spot.
 */
export async function FeaturedPractices() {
  await connection(); // re-pick on every visit so each featured practice gets a fair turn
  const featured = await getFeaturedPractices(4);
  if (featured.length === 0) return null;
  return (
    <Section aria-labelledby="featured-title" className="py-16 md:py-20">
      <div className="flex flex-col items-start justify-between gap-6 md:flex-row md:items-end">
        <SectionHeading
          id="featured-title"
          align="left"
          eyebrow="Featured practices"
          title="Practices you can request today"
          description="A few participating Las Vegas and Henderson offices, shown in a different order each visit."
        />
        <Button asChild variant="link" className="text-base">
          <Link href="/dentists">
            Browse all dentists <ArrowRight aria-hidden="true" />
          </Link>
        </Button>
      </div>
      <ul className="mt-10 grid grid-cols-1 gap-6 sm:grid-cols-2 lg:grid-cols-4">
        {featured.map((p) => (
          <li key={p.id}>
            <FeaturedCard practice={p} location={p.locations[0]} />
          </li>
        ))}
      </ul>
      <FeaturedNote className="mt-6" />
    </Section>
  );
}
