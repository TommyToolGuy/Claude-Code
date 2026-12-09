import type { Metadata } from "next";
import Link from "next/link";
import { KeyRound } from "lucide-react";
import { AuthCard } from "@/components/auth/auth-card";
import { ActionForm } from "@/components/forms/action-form";
import { TextField } from "@/components/forms/fields";
import { resetPasswordAction } from "../actions";

export const metadata: Metadata = { title: "Choose a new password", robots: { index: false }, referrer: "no-referrer" };

export default async function ResetPage({ searchParams }: PageProps<"/login/reset">) {
  const { token } = await searchParams;
  if (typeof token !== "string") {
    return (
      <AuthCard icon={KeyRound} title="Link not valid" description="This reset link is incomplete. Please ask for a new one.">
        <Link href="/login/forgot" className="mt-6 inline-block font-bold text-brand-600 hover:underline">
          Get a new link
        </Link>
      </AuthCard>
    );
  }
  return (
    <AuthCard icon={KeyRound} title="Choose a new password" description="Use at least 10 characters. You'll be signed out on all devices.">
      <ActionForm action={resetPasswordAction} submitLabel="Save new password" className="mt-7">
        <input type="hidden" name="token" value={token} />
        <TextField name="password" label="New password" type="password" autoComplete="new-password" required />
        <TextField name="confirm" label="Type it again" type="password" autoComplete="new-password" required />
      </ActionForm>
    </AuthCard>
  );
}
