import type { Metadata } from "next";
import Link from "next/link";
import { KeyRound } from "lucide-react";
import { AuthCard } from "@/components/auth/auth-card";
import { ActionForm } from "@/components/forms/action-form";
import { TextField } from "@/components/forms/fields";
import { requestPasswordResetAction } from "../actions";

export const metadata: Metadata = { title: "Reset password", robots: { index: false } };

export default function ForgotPage() {
  return (
    <AuthCard icon={KeyRound} title="Reset your password" description="Enter the email you sign in with. We'll email you a link to choose a new password.">
      <ActionForm action={requestPasswordResetAction} submitLabel="Email me a reset link" className="mt-7">
        <TextField name="email" label="Email" type="email" autoComplete="email" required />
      </ActionForm>
      <p className="mt-6 border-t border-line pt-5 text-sm">
        <Link href="/login" className="font-bold text-brand-600 hover:underline">
          Back to sign in
        </Link>
      </p>
    </AuthCard>
  );
}
