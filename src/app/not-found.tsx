import Link from "next/link";
import { ArrowLeft, Search } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Container } from "@/components/ui/section";

export default function NotFound() {
  return (
    <section className="bg-sky py-20 md:py-28">
      <Container className="max-w-3xl text-center">
        <span className="mx-auto grid size-16 place-items-center rounded-2xl bg-white text-brand-600 shadow-card">
          <Search className="size-8" strokeWidth={1.75} aria-hidden="true" />
        </span>
        <h1 className="mt-6 text-4xl font-extrabold md:text-5xl">Page not found</h1>
        <p className="mx-auto mt-5 max-w-xl text-lg leading-relaxed text-ink-muted">
          We couldn&apos;t find that page. It may have moved, or the link may be mistyped.
        </p>
        <div className="mt-10 flex flex-wrap justify-center gap-3">
          <Button asChild variant="outline">
            <Link href="/">
              <ArrowLeft aria-hidden="true" /> Back to home
            </Link>
          </Button>
          <Button asChild>
            <Link href="/find-a-dentist">Find a dentist</Link>
          </Button>
        </div>
      </Container>
    </section>
  );
}
