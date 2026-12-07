import Link from "next/link";
import { ArrowLeft, Hammer } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Container } from "@/components/ui/section";
import { siteConfig } from "@/config/site";

/**
 * Temporary page for routes scheduled in later build phases, so no link on
 * the site leads to a dead end while the platform is being built.
 */
export function ComingSoon({
  title,
  phase,
  description,
  children,
}: {
  title: string;
  phase: number;
  description: string;
  children?: React.ReactNode;
}) {
  return (
    <section className="bg-sky py-20 md:py-28">
      <Container className="max-w-3xl text-center">
        <span className="mx-auto grid size-16 place-items-center rounded-2xl bg-white text-brand shadow-card">
          <Hammer className="size-8" strokeWidth={1.75} aria-hidden="true" />
        </span>
        <Badge variant="warning" className="mt-6">
          In development · Build phase {phase}
        </Badge>
        <h1 className="mt-5 text-4xl font-extrabold md:text-5xl">{title}</h1>
        <p className="mx-auto mt-5 max-w-xl text-lg leading-relaxed text-ink-muted">{description}</p>
        {children}
        <div className="mt-10 flex flex-wrap justify-center gap-3">
          <Button asChild variant="outline">
            <Link href="/">
              <ArrowLeft aria-hidden="true" /> Back to home
            </Link>
          </Button>
          <Button asChild>
            <a href={siteConfig.phoneHref}>Call {siteConfig.phone}</a>
          </Button>
        </div>
      </Container>
    </section>
  );
}
