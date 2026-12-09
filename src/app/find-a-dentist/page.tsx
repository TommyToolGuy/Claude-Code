import type { Metadata } from "next";
import { Suspense } from "react";
import { BadgeCheck, Lock, Wallet } from "lucide-react";
import { IntakeWizard } from "@/components/intake/intake-wizard";
import { Badge } from "@/components/ui/badge";
import { Container } from "@/components/ui/section";
import { getFilterOptions } from "@/server/practices";

export const metadata: Metadata = {
  title: "Find a Dentist",
  description: "Answer a few quick questions and get matched with a verified, participating dentist in Las Vegas or Henderson. Free for patients.",
};

export default function FindADentistPage({ searchParams }: PageProps<"/find-a-dentist">) {
  return (
    <section className="bg-sky py-12 md:py-16">
      <Container>
        <div className="mx-auto max-w-3xl text-center">
          <Badge>Free for patients</Badge>
          <h1 className="mt-4 text-4xl font-extrabold md:text-5xl">Let&apos;s find your dentist</h1>
          <p className="mt-3 text-lg text-ink-muted">A few quick questions, about a minute. No account needed.</p>
          <ul className="mt-5 flex flex-wrap justify-center gap-x-6 gap-y-2 text-sm font-semibold text-navy">
            <li className="inline-flex items-center gap-1.5"><BadgeCheck className="size-4 text-teal" aria-hidden="true" /> Verified practices only</li>
            <li className="inline-flex items-center gap-1.5"><Lock className="size-4 text-teal" aria-hidden="true" /> Nothing shared without your OK</li>
            <li className="inline-flex items-center gap-1.5"><Wallet className="size-4 text-teal" aria-hidden="true" /> Never a cost to you</li>
          </ul>
        </div>
        <div className="mt-10">
          <Suspense fallback={<div className="mx-auto h-[32rem] max-w-3xl animate-pulse rounded-card bg-white/70 ring-1 ring-line" role="status" aria-label="Loading form" />}>
            <Wizard searchParams={searchParams} />
          </Suspense>
        </div>
      </Container>
    </section>
  );
}

async function Wizard({ searchParams }: { searchParams: PageProps<"/find-a-dentist">["searchParams"] }) {
  const params = await searchParams;
  const str = (v: string | string[] | undefined) => (typeof v === "string" ? v : undefined);
  const { insurancePlans } = await getFilterOptions();
  const practice = str(params.practice);
  return (
    <IntakeWizard
      initial={{
        zip: str(params.zip),
        service: str(params.service),
        practice: practice && /^[a-z0-9-]{1,80}$/.test(practice) ? practice : undefined,
      }}
      insurancePlans={insurancePlans}
    />
  );
}
