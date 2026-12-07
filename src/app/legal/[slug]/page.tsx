import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { ComingSoon } from "@/components/marketing/coming-soon";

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
  return (
    <ComingSoon
      title={title}
      phase={2}
      description="A draft of this document is being prepared. All legal documents on this site will be marked as drafts until reviewed and approved by an attorney."
    />
  );
}
