import type { Metadata } from "next";
import Link from "next/link";
import QRCode from "qrcode";
import { ArrowLeft, KeyRound, ShieldCheck } from "lucide-react";
import { Card } from "@/components/ui/card";
import { Container } from "@/components/ui/section";
import { ActionForm } from "@/components/forms/action-form";
import { TextField } from "@/components/forms/fields";
import { adminTwoStepRequired, requireUser } from "@/server/auth/session";
import { getDb } from "@/server/db";
import { decryptText } from "@/server/crypto";
import { otpauthUri } from "@/lib/totp";
import { confirmTwoStepAction, disableTwoStepAction, signOutOtherDevicesAction, startTwoStepSetupAction } from "../actions";

export const metadata: Metadata = { title: "Sign-in security", robots: { index: false } };

export default async function SecurityPage({ searchParams }: PageProps<"/account/security">) {
  const user = await requireUser();
  const sp = await searchParams;
  const db = await getDb();
  const cred = await db.userCredential.findUnique({ where: { userId: user.id }, select: { totpEnabledAt: true, totpPendingEnc: true } });
  const pendingSecret = !cred?.totpEnabledAt && cred?.totpPendingEnc ? await decryptText(cred.totpPendingEnc) : null;
  const qr = pendingSecret ? await QRCode.toString(otpauthUri(pendingSecret, user.email), { type: "svg", margin: 1, color: { dark: "#173B63", light: "#ffffff" } }) : null;
  const required = user.role === "ADMIN" && adminTwoStepRequired();
  const back = user.role === "ADMIN" ? "/admin" : "/dashboard";

  return (
    <div className="bg-sky py-12 md:py-16">
      <Container className="max-w-2xl space-y-6">
        {!user.needsTwoStepSetup && (
          <Link href={back} className="inline-flex items-center gap-2 text-sm font-bold text-brand-600 hover:underline">
            <ArrowLeft className="size-4" aria-hidden /> Back to {user.role === "ADMIN" ? "admin" : "your dashboard"}
          </Link>
        )}
        <h1 className="text-3xl font-extrabold">Sign-in security</h1>
        {sp.required && user.needsTwoStepSetup && (
          <p role="alert" className="rounded-2xl bg-warning-bg px-4 py-3 text-sm font-semibold text-warning">
            Smile702 staff accounts must use two-step sign-in. Set it up below to continue to the admin area.
          </p>
        )}

        <Card className="p-7">
          <h2 className="flex items-center gap-2 text-xl font-extrabold">
            <ShieldCheck className="size-5 text-brand-600" aria-hidden /> Two-step sign-in
          </h2>
          {cred?.totpEnabledAt ? (
            <>
              <p className="mt-2 text-ink-muted">On since {cred.totpEnabledAt.toLocaleDateString("en-US", { timeZone: "America/Los_Angeles" })}. You enter a code from your authenticator app each time you sign in.</p>
              {required ? (
                <p className="mt-4 text-sm text-ink-muted">Required for staff accounts, so it can&apos;t be turned off. If you lose your phone, an owner can reset it from Admin team.</p>
              ) : (
                <ActionForm action={disableTwoStepAction} submitLabel="Turn off two-step sign-in" submitVariant="outline" className="mt-5" idPrefix="off-">
                  <div className="grid gap-4 sm:grid-cols-2">
                    <TextField name="password" label="Your password" type="password" autoComplete="current-password" required />
                    <TextField name="code" label="Current code" inputMode="numeric" autoComplete="one-time-code" required />
                  </div>
                </ActionForm>
              )}
            </>
          ) : pendingSecret && qr ? (
            <div className="mt-4 grid gap-6 sm:grid-cols-[180px_1fr]">
              <div className="size-44 rounded-2xl bg-white p-2 ring-1 ring-line" role="img" aria-label="QR code to add Smile702 to your authenticator app" dangerouslySetInnerHTML={{ __html: qr }} />
              <div>
                <ol className="list-decimal space-y-2 pl-5 text-sm">
                  <li>Open an authenticator app (for example Google Authenticator, Microsoft Authenticator or 1Password).</li>
                  <li>If the app already has a Smile702 entry from an earlier setup, delete it first, because its codes won&apos;t work anymore.</li>
                  <li>Scan the QR code, or type this key:</li>
                </ol>
                <p className="mt-2 break-all rounded-xl bg-sky px-3 py-2 font-mono text-sm tracking-wider text-navy" data-testid="totp-secret">
                  {pendingSecret.match(/.{1,4}/g)?.join(" ")}
                </p>
                <ActionForm action={confirmTwoStepAction} submitLabel="Turn on" className="mt-4" idPrefix="on-">
                  <TextField name="code" label="Enter the 6-digit code from the app" inputMode="numeric" autoComplete="one-time-code" required />
                </ActionForm>
              </div>
            </div>
          ) : (
            <>
              <p className="mt-2 text-ink-muted">
                Protects your account even if someone learns your password. {required ? "Required for staff accounts." : "Recommended for every practice account."}
              </p>
              <ActionForm action={startTwoStepSetupAction} submitLabel="Set up two-step sign-in" className="mt-5" idPrefix="start-" />
            </>
          )}
        </Card>

        {!user.needsTwoStepSetup && (
          <Card className="p-7">
            <h2 className="flex items-center gap-2 text-xl font-extrabold">
              <KeyRound className="size-5 text-brand-600" aria-hidden /> Devices
            </h2>
            <p className="mt-2 text-ink-muted">Signed in somewhere you don&apos;t recognize? Sign out everywhere else, then change your password.</p>
            <ActionForm action={signOutOtherDevicesAction} submitLabel="Sign out other devices" submitVariant="outline" className="mt-5" idPrefix="dev-" />
          </Card>
        )}
      </Container>
    </div>
  );
}
