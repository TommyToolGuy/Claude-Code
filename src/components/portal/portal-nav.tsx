"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  BadgeCheck,
  BarChart3,
  Building2,
  FileLock2,
  SlidersHorizontal,
  Users,
  CreditCard,
  Inbox,
  LayoutDashboard,
  type LucideIcon,
  MapPin,
  Settings,
  ShieldCheck,
  Stethoscope,
  UserRound,
  Mail,
  MessageSquareLock,
  KeyRound,
  Clapperboard,
} from "lucide-react";
import { cn } from "@/lib/utils";

const ICONS: Record<string, LucideIcon> = {
  overview: LayoutDashboard,
  referrals: Inbox,
  profile: Building2,
  locations: MapPin,
  services: Stethoscope,
  insurance: ShieldCheck,
  dentists: UserRound,
  verification: BadgeCheck,
  billing: CreditCard,
  settings: Settings,
  queue: BadgeCheck,
  matching: SlidersHorizontal,
  analytics: BarChart3,
  compliance: FileLock2,
  team: Users,
  requests: MessageSquareLock,
  messages: Mail,
  security: KeyRound,
  video: Clapperboard,
};

export type PortalNavItem = { href: string; label: string; icon: keyof typeof ICONS; badge?: number };

export function PortalNav({ items, label }: { items: PortalNavItem[]; label: string }) {
  const pathname = usePathname();
  const root = items[0]?.href;
  return (
    <nav aria-label={label} className="-mx-1 flex gap-1 overflow-x-auto pb-2 lg:mx-0 lg:flex-col lg:overflow-visible lg:pb-0">
      {items.map((item) => {
        const active = item.href === root ? pathname === root : pathname.startsWith(item.href);
        const Icon = ICONS[item.icon];
        return (
          <Link
            key={item.href}
            href={item.href}
            aria-current={active ? "page" : undefined}
            className={cn(
              "flex shrink-0 items-center gap-3 rounded-xl px-3.5 py-2.5 text-sm font-semibold whitespace-nowrap transition-colors",
              active ? "bg-navy text-white" : "text-navy hover:bg-sky",
            )}
          >
            <Icon className="size-4.5 shrink-0" aria-hidden />
            <span className="flex-1">{item.label}</span>
            {item.badge ? (
              <span className={cn("rounded-full px-2 py-0.5 text-xs font-bold", active ? "bg-white text-navy" : "bg-teal text-navy-900")}>
                {item.badge}
                <span className="sr-only"> new</span>
              </span>
            ) : null}
          </Link>
        );
      })}
    </nav>
  );
}
