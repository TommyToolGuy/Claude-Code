import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { Container } from "@/components/ui/section";
import { RegistrationForm } from "@/components/portal/registration-form";
import { getDb } from "@/server/db";
import { getCurrentUser } from "@/server/auth/session";

export const metadata: Metadata = { title: "Register Your Practice", robots: { index: false } };

export default async function JoinPage() {
  const user = await getCurrentUser();
  if (user?.role === "DENTIST") redirect("/dashboard");
  const db = await getDb();
  const services = await db.service.findMany({ where: { isActive: true }, orderBy: { sortOrder: "asc" }, select: { slug: true, name: true } });
  return (
    <div className="bg-sky py-14 md:py-20">
      <Container className="max-w-3xl">
        <p className="text-sm font-bold uppercase tracking-[0.16em] text-brand-600">For dental practices</p>
        <h1 className="mt-3 text-4xl font-extrabold md:text-5xl">Register your practice</h1>
        <p className="mt-4 text-lg text-ink-muted">
          It&apos;s free to register. We&apos;ll verify your license, then your practice can go live. Already registered?{" "}
          <Link href="/login" className="font-bold text-brand-600 hover:underline">
            Sign in
          </Link>
          .
        </p>
        <div className="mt-10">
          <RegistrationForm services={services} />
        </div>
      </Container>
    </div>
  );
}
