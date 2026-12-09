import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { ComingSoon } from "@/components/marketing/coming-soon";
import { Container } from "@/components/ui/section";
import { Badge } from "@/components/ui/badge";
import { DENTIST_AGREEMENT_SECTIONS, DENTIST_AGREEMENT_VERSION } from "@/content/legal/dentist-agreement";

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

  if (slug === "dentist-agreement") {
    return (
      <div className="bg-white py-16 md:py-20">
        <Container className="max-w-3xl">
          <Badge variant="warning">Draft · requires attorney review</Badge>
          <h1 className="mt-5 text-4xl font-extrabold">{title}</h1>
          <p className="mt-3 text-ink-muted">Version {DENTIST_AGREEMENT_VERSION}. This draft has not been reviewed or approved by an attorney and is not yet in effect.</p>
          <div className="mt-10 space-y-8">
            {DENTIST_AGREEMENT_SECTIONS.map((s) => (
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

  return (
    <ComingSoon
      title={title}
      phase={6}
      description="A draft of this document is being prepared. All legal documents on this site will be marked as drafts until reviewed and approved by an attorney."
    />
  );
}
