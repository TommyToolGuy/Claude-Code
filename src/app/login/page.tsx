import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { LockKeyhole } from "lucide-react";
import { Card } from "@/components/ui/card";
import { Container } from "@/components/ui/section";
import { ActionForm } from "@/components/forms/action-form";
import { TextField } from "@/components/forms/fields";
import { getCurrentUser } from "@/server/auth/session";
import { siteConfig } from "@/config/site";
import { loginAction } from "./actions";

export const metadata: Metadata = { title: "Dentist Login", robots: { index: false } };

const NOTICES: Record<string, string> = {
  forbidden: "Your account doesn't have access to that page.",
  "no-practice": "Your account isn't linked to a practice yet. Please contact us.",
};

export default async function LoginPage({ searchParams }: PageProps<"/login">) {
  const sp = await searchParams;
  const user = await getCurrentUser();
  if (user && !sp.error) redirect(user.role === "ADMIN" ? "/admin" : "/dashboard");
  const error = typeof sp.error === "string" ? NOTICES[sp.error] : undefined;

  return (
    <div className="bg-sky py-16 md:py-24">
      <Container className="max-w-lg">
        <Card className="p-7 sm:p-10">
          <span className="grid size-12 place-items-center rounded-2xl bg-brand-100 text-brand-600">
            <LockKeyhole className="size-6" aria-hidden />
          </span>
          <h1 className="mt-5 text-3xl font-extrabold">Practice sign in</h1>
          <p className="mt-2 text-ink-muted">For participating dental practices and {siteConfig.name} staff.</p>
          {sp.reset && <p className="mt-5 rounded-2xl bg-teal-100 px-4 py-3 text-sm font-semibold text-teal-700">Your password was changed. Please sign in.</p>}
          {sp.signedOut && <p className="mt-5 rounded-2xl bg-teal-100 px-4 py-3 text-sm font-semibold text-teal-700">You&apos;re signed out.</p>}
          {error && <p className="mt-5 rounded-2xl bg-warning-bg px-4 py-3 text-sm font-semibold text-warning">{error}</p>}
          <ActionForm action={loginAction} submitLabel="Sign in" className="mt-7">
            <input type="hidden" name="next" value={typeof sp.next === "string" ? sp.next : ""} />
            <TextField name="email" label="Email" type="email" autoComplete="email" required />
            <TextField name="password" label="Password" type="password" autoComplete="current-password" required />
          </ActionForm>
          <div className="mt-7 space-y-2 border-t border-line pt-6 text-sm text-ink-muted">
            <p>
              New practice?{" "}
              <Link href="/for-dentists/join" className="font-bold text-brand-600 hover:underline">
                Register your practice
              </Link>
            </p>
            <p>
              <Link href="/login/forgot" className="font-bold text-brand-600 hover:underline">
                Forgot your password?
              </Link>
            </p>
          </div>
        </Card>
      </Container>
    </div>
  );
}
