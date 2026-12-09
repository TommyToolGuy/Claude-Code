"use client";

import { Suspense, useEffect, useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import * as Dialog from "@radix-ui/react-dialog";
import { Menu, Phone, X } from "lucide-react";
import { Logo } from "./logo";
import { Button } from "@/components/ui/button";
import { Container } from "@/components/ui/section";
import { mainNav, siteConfig } from "@/config/site";
import { cn } from "@/lib/utils";

export function SiteHeader() {
  const [open, setOpen] = useState(false);
  const [scrolled, setScrolled] = useState(false);

  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 8);
    onScroll();
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, []);

  return (
    <header
      className={cn(
        "sticky top-0 z-40 border-b bg-white/90 backdrop-blur-md transition-shadow",
        scrolled ? "border-line shadow-[0_6px_20px_-14px_rgb(23_59_99_/_0.35)]" : "border-transparent",
      )}
    >
      <Container className="flex h-18 items-center justify-between gap-6">
        <Logo priority />

        <nav aria-label="Main" className="hidden lg:block">
          <Suspense fallback={<DesktopLinks pathname={null} />}>
            <DesktopLinksWithPath />
          </Suspense>
        </nav>

        <div className="hidden items-center gap-3 lg:flex">
          <Link href="/for-dentists" className="rounded-full px-3 py-2 text-[0.95rem] font-bold text-brand-600 hover:text-navy">
            For Dentists
          </Link>
          <Button asChild>
            <Link href="/find-a-dentist">Find a Dentist</Link>
          </Button>
        </div>

        <Dialog.Root open={open} onOpenChange={setOpen}>
          <Dialog.Trigger asChild>
            <Button variant="ghost" size="icon" className="lg:hidden" aria-label="Open menu">
              <Menu className="size-6!" />
            </Button>
          </Dialog.Trigger>
          <Dialog.Portal>
            <Dialog.Overlay className="fixed inset-0 z-50 bg-navy-900/40 backdrop-blur-sm lg:hidden" />
            <Dialog.Content className="fixed inset-y-0 right-0 z-50 flex w-[min(22rem,90vw)] flex-col bg-white p-6 shadow-2xl lg:hidden">
              <div className="flex items-center justify-between">
                <Dialog.Title className="sr-only">Menu</Dialog.Title>
                <Dialog.Description className="sr-only">Site navigation</Dialog.Description>
                <Logo />
                <Dialog.Close asChild>
                  <Button variant="ghost" size="icon" aria-label="Close menu">
                    <X className="size-6!" />
                  </Button>
                </Dialog.Close>
              </div>
              <nav aria-label="Mobile" className="mt-8">
                <Suspense fallback={<MobileLinks pathname={null} onNavigate={() => setOpen(false)} />}>
                  <MobileLinksWithPath onNavigate={() => setOpen(false)} />
                </Suspense>
              </nav>
              <div className="mt-auto space-y-3">
                <Button asChild size="lg" className="w-full">
                  <Link href="/find-a-dentist" onClick={() => setOpen(false)}>
                    Find a Dentist
                  </Link>
                </Button>
                <Button asChild variant="outline" size="lg" className="w-full">
                  <a href={siteConfig.phoneHref}>
                    <Phone aria-hidden="true" /> {siteConfig.phone}
                  </a>
                </Button>
              </div>
            </Dialog.Content>
          </Dialog.Portal>
        </Dialog.Root>
      </Container>
    </header>
  );
}

/**
 * Nav links. Reading the current address (to highlight the active page) is
 * wrapped in Suspense so pages that load data at request time can still stream.
 */
function isActive(pathname: string | null, href: string) {
  if (!pathname || href.includes("#")) return false;
  return href === "/" ? pathname === "/" : pathname.startsWith(href);
}

function DesktopLinksWithPath() {
  return <DesktopLinks pathname={usePathname()} />;
}

function DesktopLinks({ pathname }: { pathname: string | null }) {
  return (
    <ul className="flex items-center gap-1">
      {mainNav.map((item) => {
        const active = isActive(pathname, item.href);
        return (
          <li key={item.href}>
            <Link
              href={item.href}
              aria-current={active ? "page" : undefined}
              className={cn(
                "rounded-full px-4 py-2 text-[0.95rem] font-semibold text-ink transition-colors hover:bg-sky hover:text-navy",
                active && "bg-sky text-navy",
              )}
            >
              {item.label}
            </Link>
          </li>
        );
      })}
    </ul>
  );
}

function MobileLinksWithPath({ onNavigate }: { onNavigate: () => void }) {
  return <MobileLinks pathname={usePathname()} onNavigate={onNavigate} />;
}

function MobileLinks({ pathname, onNavigate }: { pathname: string | null; onNavigate: () => void }) {
  return (
    <ul className="space-y-1">
      {[...mainNav, { label: "For Dentists", href: "/for-dentists" }].map((item) => {
        const active = isActive(pathname, item.href);
        return (
          <li key={item.href}>
            <Link
              href={item.href}
              onClick={onNavigate}
              aria-current={active ? "page" : undefined}
              className={cn("block rounded-xl px-4 py-3 text-lg font-semibold text-navy hover:bg-sky", active && "bg-sky")}
            >
              {item.label}
            </Link>
          </li>
        );
      })}
    </ul>
  );
}
