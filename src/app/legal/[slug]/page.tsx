import type { Metadata } from "next";
import { notFound } from "next/navigation";
import Link from "next/link";
import { Container } from "@/components/ui/section";
import { Badge } from "@/components/ui/badge";
import { DENTIST_AGREEMENT_SECTIONS, DENTIST_AGREEMENT_VERSION } from "@/content/legal/dentist-agreement";
import { COOKIE_POLICY, PATIENT_CONSENT, PRIVACY_POLICY, TERMS } from "@/content/legal/public-policies";

const legalPages: Record<string, string> = {
  privacy: "Privacy Policy",
  terms: "Terms of Service",
  cookies: "Cookie Policy",
  "patient-consent": "Patient Consent Information",
  "dentist-agreement": "Dentist Participation Agreement",
};

export function generateStaticParams() {
  return Object.keys(legalPages).map((slug) => ({ slug }));
}

export async function generateMetadata({ params }: PageProps<"/legal/[slug]">): Promise<Metadata> {
  const { slug } = await params;
  return { title: legalPages[slug] ?? "Legal" };
}

export default async function LegalPage({ params }: PageProps<"/legal/[slug]">) {
  const { slug } = await params;
  const title = legalPages[slug];
  if (!title) notFound();

  const doc =
    slug === "dentist-agreement"
      ? { version: DENTIST_AGREEMENT_VERSION, summary: "", sections: DENTIST_AGREEMENT_SECTIONS }
      : { privacy: PRIVACY_POLICY, terms: TERMS, cookies: COOKIE_POLICY, "patient-consent": PATIENT_CONSENT }[slug];
  if (!doc) notFound();

  return (
    <div className="bg-white py-16 md:py-20">
      <Container className="max-w-3xl">
        <Badge variant="warning">Draft · requires attorney review</Badge>
        <h1 className="mt-5 text-4xl font-extrabold">{title}</h1>
        {doc.summary && <p className="mt-3 text-lg text-ink-muted">{doc.summary}</p>}
        <p className="mt-3 text-sm text-ink-muted">Version {doc.version}. This draft has not been reviewed or approved by an attorney and is not yet in effect.</p>
        {slug === "privacy" && (
          <p className="mt-6 rounded-2xl bg-sky p-4 text-sm">
            Want to see, stop sharing or delete your information?{" "}
            <Link href="/privacy/request" className="font-semibold text-brand-600 underline">
              Make a privacy request
            </Link>
            .
          </p>
        )}
        <div className="mt-10 space-y-8">
          {doc.sections.map((s) => (
            <section key={s.heading}>
              <h2 className="text-xl font-extrabold">{s.heading}</h2>
              {s.body.map((p) => (
                <p key={p} className="mt-3 leading-relaxed">
                  {p}
                </p>
              ))}
            </section>
          ))}
        </div>
      </Container>
    </div>
  );
}
