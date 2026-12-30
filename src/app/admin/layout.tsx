import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { LogOut } from "lucide-react";
import { Container } from "@/components/ui/section";
import { PortalNav, type PortalNavItem } from "@/components/portal/portal-nav";
import { requireUser } from "@/server/auth/session";
import { getDb } from "@/server/db";
import { can, ADMIN_ROLE_LABELS, type Permission } from "@/lib/permissions";
import { logoutAction } from "@/app/login/actions";

export const metadata: Metadata = { title: { template: "%s | Admin", default: "Admin" }, robots: { index: false } };

export default async function AdminLayout({ children }: LayoutProps<"/admin">) {
  const admin = await requireUser(["ADMIN"]);
  if (admin.needsTwoStepSetup) redirect("/account/security?required=1");
  const db = await getDb();
  const [pending, openRequests, videosWaiting] = await Promise.all([
    db.dentist.count({ where: { verificationStatus: "PENDING" } }),
    can(admin.adminRole, "support.manage")
      ? Promise.all([db.privacyRequest.count({ where: { status: { in: ["RECEIVED", "VERIFYING"] } } }), db.contactMessage.count({ where: { handledAt: null } })]).then(([a, b]) => a + b)
      : 0,
    db.practiceVideo.count({ where: { status: "PENDING" } }),
  ]);

  const all: (PortalNavItem & { perm: Permission })[] = [
    { href: "/admin", label: "Overview", icon: "overview", perm: "analytics.view" },
    { href: "/admin/verifications", label: "Verification queue", icon: "queue", badge: pending, perm: "dentists.manage" },
    { href: "/admin/dentists", label: "Practices", icon: "profile", perm: "dentists.view" },
    { href: "/admin/videos", label: "Intro videos", icon: "video", badge: videosWaiting, perm: "dentists.manage" },
    { href: "/admin/referrals", label: "Referrals", icon: "referrals", perm: "referrals.view" },
    { href: "/admin/matching", label: "Matching rules", icon: "matching", perm: "matching.manage" },
    { href: "/admin/subscriptions", label: "Plans & subscriptions", icon: "billing", perm: "billing.view" },
    { href: "/admin/analytics", label: "Analytics", icon: "analytics", perm: "analytics.view" },
    { href: "/admin/requests", label: "Privacy & messages", icon: "requests", badge: openRequests, perm: "support.manage" },
    { href: "/admin/compliance", label: "Compliance", icon: "compliance", perm: "compliance.view" },
    { href: "/admin/notifications", label: "Sent messages", icon: "messages", perm: "compliance.view" },
    { href: "/admin/team", label: "Admin team", icon: "team", perm: "team.manage" },
    { href: "/account/security", label: "My sign-in security", icon: "security", perm: "analytics.view" },
  ];
  const items = all.filter((i) => can(admin.adminRole, i.perm));

  return (
    <div className="bg-sky-50 py-8 md:py-12">
      <Container className="grid grid-cols-1 gap-8 lg:grid-cols-[250px_minmax(0,1fr)]">
        <aside className="min-w-0 lg:sticky lg:top-24 lg:self-start">
          <div className="mb-4 hidden lg:block">
            <p className="text-xs font-bold uppercase tracking-wider text-ink-muted">Admin · {admin.adminRole ? ADMIN_ROLE_LABELS[admin.adminRole].label : ""}</p>
            <p className="mt-1 truncate font-extrabold text-navy">{admin.email}</p>
          </div>
          <PortalNav label="Admin" items={items} />
          <form action={logoutAction} className="mt-3 hidden lg:block">
            <button type="submit" className="flex w-full items-center gap-3 rounded-xl px-3.5 py-2.5 text-sm font-semibold text-ink-muted hover:bg-sky hover:text-navy">
              <LogOut className="size-4.5" aria-hidden /> Sign out
            </button>
          </form>
        </aside>
        <div className="min-w-0 space-y-6">{children}</div>
      </Container>
    </div>
  );
}
