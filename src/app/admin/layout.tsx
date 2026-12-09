import type { Metadata } from "next";
import { LogOut } from "lucide-react";
import { Container } from "@/components/ui/section";
import { PortalNav } from "@/components/portal/portal-nav";
import { requireUser } from "@/server/auth/session";
import { logoutAction } from "@/app/login/actions";

export const metadata: Metadata = { title: { template: "%s | Admin", default: "Admin" }, robots: { index: false } };

export default async function AdminLayout({ children }: LayoutProps<"/admin">) {
  const admin = await requireUser(["ADMIN"]);
  return (
    <div className="bg-sky-50 py-8 md:py-12">
      <Container className="grid gap-8 lg:grid-cols-[250px_1fr]">
        <aside className="lg:sticky lg:top-24 lg:self-start">
          <div className="mb-4 hidden lg:block">
            <p className="text-xs font-bold uppercase tracking-wider text-ink-muted">Admin</p>
            <p className="mt-1 truncate font-extrabold text-navy">{admin.email}</p>
          </div>
          <PortalNav label="Admin" items={[{ href: "/admin/verifications", label: "Verification queue", icon: "queue" }]} />
          <p className="mt-4 hidden px-3.5 text-xs text-ink-muted lg:block">The full admin dashboard arrives in Phase 5.</p>
          <form action={logoutAction} className="mt-3">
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
