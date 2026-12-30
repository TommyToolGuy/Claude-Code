import type { Metadata } from "next";
import Link from "next/link";
import { AlertTriangle, Clock, LogOut, PauseCircle, XCircle } from "lucide-react";
import { Container } from "@/components/ui/section";
import { Badge } from "@/components/ui/badge";
import { PortalNav, type PortalNavItem } from "@/components/portal/portal-nav";
import { requirePractice } from "@/server/auth/practice";
import { getPracticeSummary } from "@/server/portal/practice";
import { inboxCounts } from "@/server/portal/referrals";
import { logoutAction } from "@/app/login/actions";

export const metadata: Metadata = { title: { template: "%s | Dentist Dashboard", default: "Dentist Dashboard" }, robots: { index: false } };

function StatusBanner({ summary }: { summary: Awaited<ReturnType<typeof getPracticeSummary>> }) {
  const base = "flex items-start gap-3 rounded-2xl px-5 py-4 text-sm";
  if (summary.status === "SUSPENDED")
    return (
      <div className={`${base} bg-danger/8 text-danger`}>
        <XCircle className="mt-0.5 size-5 shrink-0" aria-hidden />
        <p>
          <strong>Your practice is suspended.</strong> It&apos;s hidden from patients and won&apos;t receive requests. Please contact us.
        </p>
      </div>
    );
  if (summary.verificationStatus === "REJECTED")
    return (
      <div className={`${base} bg-warning-bg text-warning`}>
        <AlertTriangle className="mt-0.5 size-5 shrink-0" aria-hidden />
        <p>
          <strong>We couldn&apos;t verify your practice yet.</strong> {summary.reviewMessage ?? "Please check your details."}{" "}
          <Link href="/dashboard/verification" className="font-bold underline">
            Review and resubmit
          </Link>
        </p>
      </div>
    );
  if (summary.verificationStatus === "PENDING")
    return (
      <div className={`${base} bg-sky text-navy`}>
        <Clock className="mt-0.5 size-5 shrink-0" aria-hidden />
        <p>
          <strong>We&apos;re reviewing your practice.</strong> We check each dentist&apos;s license with the Nevada State Board of Dental Examiners. You can keep editing your profile meanwhile.
        </p>
      </div>
    );
  if (summary.status === "PENDING_REVIEW" || summary.status === "DRAFT")
    return (
      <div className={`${base} bg-warning-bg text-warning`}>
        <AlertTriangle className="mt-0.5 size-5 shrink-0" aria-hidden />
        <p>
          <strong>Your practice isn&apos;t visible to patients yet.</strong> Finish your profile and{" "}
          <Link href="/dashboard/verification" className="font-bold underline">
            submit it for verification
          </Link>
          .
        </p>
      </div>
    );
  if (summary.status === "PAUSED")
    return (
      <div className={`${base} bg-sky text-navy`}>
        <PauseCircle className="mt-0.5 size-5 shrink-0" aria-hidden />
        <p>
          <strong>New requests are paused.</strong> Your profile is still visible.{" "}
          <Link href="/dashboard/profile#availability" className="font-bold underline">
            Resume requests
          </Link>
        </p>
      </div>
    );
  if (summary.membership?.status === "PAST_DUE")
    return (
      <div className={`${base} bg-warning-bg text-warning`}>
        <AlertTriangle className="mt-0.5 size-5 shrink-0" aria-hidden />
        <p>
          <strong>Your last membership payment didn&apos;t go through.</strong> Please update your card so requests keep coming.{" "}
          <Link href="/dashboard/billing" className="font-bold underline">
            Update billing
          </Link>
        </p>
      </div>
    );
  if (summary.status === "ACTIVE" && !summary.membership)
    return (
      <div className={`${base} bg-sky text-navy`}>
        <Clock className="mt-0.5 size-5 shrink-0" aria-hidden />
        <p>
          <strong>Your profile is live.</strong> Patient requests begin once your membership starts.{" "}
          <Link href="/dashboard/billing" className="font-bold underline">
            See membership
          </Link>
        </p>
      </div>
    );
  return null;
}

export default async function DashboardLayout({ children }: LayoutProps<"/dashboard">) {
  const ctx = await requirePractice();
  const [summary, counts] = await Promise.all([getPracticeSummary(ctx), inboxCounts(ctx)]);

  const items: PortalNavItem[] = [
    { href: "/dashboard", label: "Overview", icon: "overview" },
    { href: "/dashboard/referrals", label: "Referrals", icon: "referrals", badge: counts.newCount },
    { href: "/dashboard/profile", label: "Practice profile", icon: "profile" },
    { href: "/dashboard/video", label: "Intro video", icon: "video" },
    { href: "/dashboard/locations", label: "Offices", icon: "locations" },
    { href: "/dashboard/services", label: "Services", icon: "services" },
    { href: "/dashboard/insurance", label: "Insurance", icon: "insurance" },
    { href: "/dashboard/dentists", label: "Dentists & licenses", icon: "dentists" },
    { href: "/dashboard/verification", label: "Verification", icon: "verification" },
    { href: "/dashboard/billing", label: "Membership & billing", icon: "billing" },
    { href: "/dashboard/settings", label: "Account settings", icon: "settings" },
  ];

  return (
    <div className="bg-sky-50 py-8 md:py-12">
      <Container className="grid grid-cols-1 gap-8 lg:grid-cols-[250px_minmax(0,1fr)]">
        <aside className="min-w-0 lg:sticky lg:top-24 lg:self-start">
          <div className="mb-4 hidden lg:block">
            <p className="text-xs font-bold uppercase tracking-wider text-ink-muted">Practice</p>
            <p className="mt-1 font-extrabold text-navy">{summary.practiceName}</p>
            {summary.isSampleData && (
              <Badge variant="warning" className="mt-2">
                Fictional sample
              </Badge>
            )}
          </div>
          <PortalNav items={items} label="Dentist dashboard" />
          <form action={logoutAction} className="mt-3 hidden lg:block">
            <button type="submit" className="flex w-full items-center gap-3 rounded-xl px-3.5 py-2.5 text-sm font-semibold text-ink-muted hover:bg-sky hover:text-navy">
              <LogOut className="size-4.5" aria-hidden /> Sign out
            </button>
          </form>
        </aside>
        <div className="min-w-0 space-y-6">
          <StatusBanner summary={summary} />
          {children}
          <form action={logoutAction} className="lg:hidden">
            <button type="submit" className="flex items-center gap-2 text-sm font-semibold text-ink-muted hover:text-navy">
              <LogOut className="size-4" aria-hidden /> Sign out
            </button>
          </form>
        </div>
      </Container>
    </div>
  );
}
