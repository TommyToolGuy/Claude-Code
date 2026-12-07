import Link from "next/link";
import { Mail, MapPin, Phone } from "lucide-react";
import { Logo } from "./logo";
import { Container } from "@/components/ui/section";
import { footerNav, siteConfig } from "@/config/site";

export function SiteFooter() {
  return (
    <footer className="bg-navy-900 text-white/80">
      <Container className="py-16">
        <div className="grid grid-cols-1 gap-12 lg:grid-cols-[1.3fr_2fr]">
          <div className="max-w-sm">
            <Logo variant="light" />
            <p className="mt-5 leading-relaxed">{siteConfig.description}</p>
            <ul className="mt-6 space-y-3 text-sm">
              <li>
                <a href={siteConfig.phoneHref} className="inline-flex items-center gap-2.5 hover:text-white">
                  <Phone className="size-4 text-teal" aria-hidden="true" /> {siteConfig.phone}
                </a>
              </li>
              <li>
                <a href={`mailto:${siteConfig.email}`} className="inline-flex items-center gap-2.5 hover:text-white">
                  <Mail className="size-4 text-teal" aria-hidden="true" /> {siteConfig.email}
                </a>
              </li>
              <li className="inline-flex items-center gap-2.5">
                <MapPin className="size-4 text-teal" aria-hidden="true" /> Serving {siteConfig.serviceArea.join(" & ")}, NV
              </li>
            </ul>
          </div>
          <div className="grid grid-cols-1 grid-cols-2 gap-10 sm:grid-cols-4">
            {footerNav.map((group) => (
              <nav key={group.heading} aria-label={group.heading}>
                <h2 className="text-sm font-bold uppercase tracking-[0.14em] text-white">{group.heading}</h2>
                <ul className="mt-4 space-y-3 text-sm">
                  {group.links.map((link) => (
                    <li key={link.href}>
                      <Link href={link.href} className="transition-colors hover:text-teal">
                        {link.label}
                      </Link>
                    </li>
                  ))}
                </ul>
              </nav>
            ))}
          </div>
        </div>

        <div className="mt-14 space-y-3 border-t border-white/10 pt-8 text-xs leading-relaxed text-white/60">
          <p>
            <strong className="font-semibold text-white/80">How we&apos;re paid:</strong> {siteConfig.paidDisclosure}
          </p>
          <p>{siteConfig.medicalDisclaimer}</p>
          <p>
            © <CopyrightYear /> {siteConfig.name}. All rights reserved. Practice information shown during development is fictional sample data.
          </p>
        </div>
      </Container>
    </footer>
  );
}

/** Cached at build time so the page can stay static; refreshes on each deploy. */
async function CopyrightYear() {
  "use cache";
  return <>{new Date().getFullYear()}</>;
}
