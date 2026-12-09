import type { Metadata } from "next";
import Link from "next/link";
import { CircleCheckBig } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Container } from "@/components/ui/section";

export const metadata: Metadata = { title: "Information deleted", robots: { index: false, follow: false } };

export default function DeletedPage() {
  return (
    <section className="bg-sky py-14 md:py-20">
      <Container className="max-w-2xl">
        <Card className="p-10 text-center">
          <span className="mx-auto grid size-14 place-items-center rounded-full bg-teal text-white">
            <CircleCheckBig className="size-7" aria-hidden="true" />
          </span>
          <h1 className="mt-5 text-3xl font-extrabold">Your information was deleted</h1>
          <p className="mt-3 text-ink-muted">
            We deleted your name, phone number and email, stopped all sharing, and asked any practice that received them to delete them too. Backup copies are overwritten on a rolling schedule.
          </p>
          <Button asChild className="mt-6">
            <Link href="/">Back to the homepage</Link>
          </Button>
        </Card>
      </Container>
    </section>
  );
}
