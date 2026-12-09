import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { Smartphone } from "lucide-react";
import { AuthCard } from "@/components/auth/auth-card";
import { ActionForm } from "@/components/forms/action-form";
import { TextField } from "@/components/forms/fields";
import { getPendingTwoStep } from "@/server/auth/session";
import { cancelTwoStepAction, verifyTwoStepAction } from "../actions";

export const metadata: Metadata = { title: "Two-step sign-in", robots: { index: false } };

export default async function VerifyPage({ searchParams }: PageProps<"/login/verify">) {
  const pending = await getPendingTwoStep();
  if (!pending) redirect("/login");
  const sp = await searchParams;
  return (
    <AuthCard icon={Smartphone} title="Enter your code" description="Open your authenticator app and enter the 6-digit code for Smile702.">
      <ActionForm action={verifyTwoStepAction} submitLabel="Verify" className="mt-7">
        <input type="hidden" name="next" value={typeof sp.next === "string" ? sp.next : ""} />
        <TextField name="code" label="6-digit code" inputMode="numeric" autoComplete="one-time-code" pattern="[0-9 ]{6,7}" maxLength={7} required autoFocus />
      </ActionForm>
      <form action={cancelTwoStepAction} className="mt-6 border-t border-line pt-5 text-sm">
        <button type="submit" className="font-bold text-brand-600 hover:underline">
          Cancel and sign in again
        </button>
        <p className="mt-2 text-ink-muted">Lost your phone? Ask a Smile702 owner to reset your two-step sign-in.</p>
      </form>
    </AuthCard>
  );
}
