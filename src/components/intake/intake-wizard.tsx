"use client";

import { useEffect, useRef, useState, useTransition } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  ArrowLeft,
  ArrowRight,
  Check,
  CircleAlert,
  FlaskConical,
  LoaderCircle,
  Lock,
  MapPin,
  Navigation,
  PhoneCall,
  Send,
  Users,
} from "lucide-react";
import { previewMatches, submitReferral, type PreviewMatch } from "@/app/find-a-dentist/actions";
import { Button } from "@/components/ui/button";
import { dentalServices } from "@/content/services";
import { shareConsentText, TERMS_CONSENT_TEXT, contactConsentText, SMS_UPDATES_CONSENT_TEXT } from "@/content/consent";
import { siteConfig } from "@/config/site";
import { CONTACT_METHODS, PAYMENT_OPTIONS, URGENCY_OPTIONS, contactSchema, contactMethodIssues, fieldErrors, type MatchRequestInput, type SubmitInput } from "@/lib/intake";
import { checkZip } from "@/lib/zip";
import { cn } from "@/lib/utils";

type Option = { slug: string; name: string };
type Mode = "EXCLUSIVE" | "MULTIPLE" | "DIRECT";

const STEPS = ["Location", "Care", "Timing", "Insurance", "Matches", "Your details"] as const;

export function IntakeWizard({
  initial,
  insurancePlans,
}: {
  initial: { zip?: string; service?: string; practice?: string };
  insurancePlans: Option[];
}) {
  const router = useRouter();
  const validInitialZip = initial.zip && checkZip(initial.zip).ok ? initial.zip : "";
  const validInitialService = dentalServices.some((s) => s.slug === initial.service) ? initial.service! : "";

  const [step, setStep] = useState(validInitialZip ? (validInitialService ? 2 : 1) : 0);
  const [zip, setZip] = useState(validInitialZip);
  const [service, setService] = useState(validInitialService);
  const [urgency, setUrgency] = useState<MatchRequestInput["urgency"] | "">("");
  const [payment, setPayment] = useState<MatchRequestInput["paymentPreference"] | "">("");
  const [plan, setPlan] = useState("");
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [formError, setFormError] = useState<string | null>(null);

  const [matches, setMatches] = useState<PreviewMatch[] | null>(null);
  const [matchInfo, setMatchInfo] = useState<{ inServiceArea: boolean; city: string; notice?: string } | null>(null);
  const [mode, setMode] = useState<Mode>("EXCLUSIVE");
  const [selected, setSelected] = useState<string[]>([]);

  const [contact, setContact] = useState({
    firstName: "",
    lastName: "",
    phone: "",
    email: "",
    preferredContact: "phone" as "phone" | "sms" | "email",
    consentShare: false,
    consentTerms: false,
    updatesBySms: false,
    consentSms: false,
  });

  const [pending, startTransition] = useTransition();
  const headingRef = useRef<HTMLHeadingElement>(null);
  const firstRender = useRef(true);

  // Move keyboard/screen-reader focus to the new step's heading.
  useEffect(() => {
    if (firstRender.current) {
      firstRender.current = false;
      return;
    }
    headingRef.current?.focus();
  }, [step]);

  const request = (): MatchRequestInput => ({
    zip,
    service,
    urgency: urgency as MatchRequestInput["urgency"],
    paymentPreference: payment as MatchRequestInput["paymentPreference"],
    insurancePlan: payment === "INSURANCE" && plan ? plan : null,
    preferredPractice: initial.practice ?? null,
  });

  const selectedMatches = (matches ?? []).filter((m) => selected.includes(m.locationId));

  function go(next: number) {
    setErrors({});
    setFormError(null);
    setStep(next);
  }

  function loadMatches() {
    setFormError(null);
    startTransition(async () => {
      const res = await previewMatches(request());
      if (!res.ok) {
        setFormError(res.error);
        if (res.fields?.zip) go(0);
        return;
      }
      setMatches(res.matches);
      setMatchInfo({ inServiceArea: res.inServiceArea, city: res.city, notice: res.notice });
      setSelected(res.matches[0] ? [res.matches[0].locationId] : []);
      setMode("EXCLUSIVE");
      go(4);
    });
  }

  function next() {
    const e: Record<string, string> = {};
    if (step === 0) {
      const z = checkZip(zip);
      if (!z.ok) e.zip = z.error;
    }
    if (step === 1 && !service) e.service = "Please choose the type of care you need.";
    if (step === 2 && !urgency) e.urgency = "Please tell us how soon you'd like to be seen.";
    if (step === 3 && !payment) e.payment = "Please choose how you plan to pay.";
    if (Object.keys(e).length) {
      setErrors(e);
      return;
    }
    if (step === 3) return loadMatches();
    if (step === 4) {
      if (mode === "DIRECT") return submit();
      if (mode === "MULTIPLE" && selected.length < 2) return setErrors({ selection: "Choose at least two practices, or switch to one practice." });
      if (selected.length === 0) return setErrors({ selection: "Choose a practice." });
      return go(5);
    }
    if (step === 5) return submit();
    go(step + 1);
  }

  function submit() {
    setFormError(null);
    let payload: SubmitInput = { mode: "DIRECT", request: request() };
    if (mode !== "DIRECT") {
      const check = contactSchema.safeParse(contact);
      if (!check.success) {
        setErrors({ ...contactMethodIssues(contact), ...fieldErrors(check.error) });
        setFormError("Please fix the highlighted fields.");
        return;
      }
      payload = { mode, request: request(), locationIds: selected, contact: check.data };
    }
    startTransition(async () => {
      const res = await submitReferral(payload);
      if (!res.ok) {
        setFormError(res.error);
        if (res.fields) setErrors(Object.fromEntries(Object.entries(res.fields).map(([k, v]) => [k.replace(/^contact\./, ""), v])));
        return;
      }
      router.push(`/find-a-dentist/confirmation?ref=${encodeURIComponent(res.reference)}`);
    });
  }

  const nextLabel =
    step === 3 ? "See my matches" : step === 4 ? (mode === "DIRECT" ? "Show me their contact info" : "Continue") : step === 5 ? "Send my request" : "Next";

  return (
    <div className="mx-auto w-full max-w-3xl">
      <Progress step={step} />

      <div className="mt-8 rounded-card bg-white p-6 shadow-card ring-1 ring-line sm:p-10">
        <form
          noValidate
          onSubmit={(e) => {
            e.preventDefault();
            next();
          }}
        >
          {step === 0 && (
            <Step headingRef={headingRef} title="Where are you looking for a dentist?" hint="We'll look for participating offices near this ZIP code.">
              <label htmlFor="intake-zip" className="mb-2 block font-bold text-navy">
                ZIP code
              </label>
              <div className="relative max-w-xs">
                <MapPin className="pointer-events-none absolute top-1/2 left-4 size-5 -translate-y-1/2 text-brand-600" aria-hidden="true" />
                <input
                  id="intake-zip"
                  inputMode="numeric"
                  autoComplete="postal-code"
                  maxLength={5}
                  value={zip}
                  onChange={(e) => setZip(e.target.value.replace(/\D/g, "").slice(0, 5))}
                  aria-invalid={errors.zip ? true : undefined}
                  aria-describedby={errors.zip ? "err-zip" : undefined}
                  placeholder="e.g. 89052"
                  className="h-14 w-full rounded-full border border-line pr-4 pl-12 text-lg font-semibold text-navy focus-visible:border-brand aria-invalid:border-danger"
                />
              </div>
              <FieldError id="err-zip" message={errors.zip} />
            </Step>
          )}

          {step === 1 && (
            <Step headingRef={headingRef} title="What kind of dental care do you need?" hint="Choose the closest fit. The practice will confirm the details with you.">
              <fieldset aria-describedby={errors.service ? "err-service" : undefined}>
                <legend className="sr-only">Type of care</legend>
                <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                  {dentalServices.map((s) => (
                    <ChoiceCard key={s.slug} name="service" value={s.slug} checked={service === s.slug} onChange={() => setService(s.slug)} icon={<s.icon className="size-5" aria-hidden="true" />} label={s.name} hint={s.summary} />
                  ))}
                </div>
              </fieldset>
              <FieldError id="err-service" message={errors.service} />
            </Step>
          )}

          {step === 2 && (
            <Step headingRef={headingRef} title="How soon would you like to be seen?">
              <fieldset aria-describedby={errors.urgency ? "err-urgency" : undefined}>
                <legend className="sr-only">Timing</legend>
                <div className="grid grid-cols-1 gap-3">
                  {URGENCY_OPTIONS.map((o) => (
                    <ChoiceCard key={o.value} name="urgency" value={o.value} checked={urgency === o.value} onChange={() => setUrgency(o.value)} label={o.label} hint={o.hint} />
                  ))}
                </div>
              </fieldset>
              <FieldError id="err-urgency" message={errors.urgency} />
              {urgency === "EMERGENCY" && (
                <p className="mt-5 flex gap-2 rounded-2xl bg-warning-bg p-4 text-sm font-semibold text-warning ring-1 ring-warning/20" role="note">
                  <CircleAlert className="mt-0.5 size-4 shrink-0" aria-hidden="true" />
                  If you have severe swelling, trouble breathing or swallowing, or bleeding that won&apos;t stop, call 911 or go to the nearest emergency room now.
                </p>
              )}
            </Step>
          )}

          {step === 3 && (
            <Step headingRef={headingRef} title="How do you plan to pay?" hint="This helps us find practices that work with your insurance or budget.">
              <fieldset aria-describedby={errors.payment ? "err-payment" : undefined}>
                <legend className="sr-only">Payment</legend>
                <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                  {PAYMENT_OPTIONS.map((o) => (
                    <ChoiceCard key={o.value} name="payment" value={o.value} checked={payment === o.value} onChange={() => setPayment(o.value)} label={o.label} />
                  ))}
                </div>
              </fieldset>
              <FieldError id="err-payment" message={errors.payment} />
              {payment === "INSURANCE" && (
                <div className="mt-6">
                  <label htmlFor="intake-plan" className="mb-2 block font-bold text-navy">
                    Which plan? <span className="font-normal text-ink-muted">(optional)</span>
                  </label>
                  <select
                    id="intake-plan"
                    value={plan}
                    onChange={(e) => setPlan(e.target.value)}
                    className="h-12 w-full max-w-md rounded-full border border-line bg-white px-5 font-semibold text-navy focus-visible:border-brand"
                  >
                    <option value="">My plan isn&apos;t listed / not sure</option>
                    {insurancePlans.map((p) => (
                      <option key={p.slug} value={p.slug}>
                        {p.name}
                      </option>
                    ))}
                  </select>
                </div>
              )}
            </Step>
          )}

          {step === 4 && matches && (
            <Step
              headingRef={headingRef}
              title={matches.length ? "Here are your matches" : "We couldn't find a match yet"}
              hint={
                matches.length
                  ? "Only licensed, verified practices that offer this care and are taking new patients are included. You choose what happens next."
                  : undefined
              }
            >
              {matchInfo?.notice && <Notice>{matchInfo.notice}</Notice>}
              {matchInfo && !matchInfo.inServiceArea && <Notice>{matchInfo.city} is outside our launch area, so options may be limited.</Notice>}

              {matches.length === 0 ? (
                <div className="rounded-2xl bg-sky-50 p-6 ring-1 ring-line">
                  <p className="text-ink">
                    None of our participating practices near {zip} can take this request right now. You can try a different type of care or ZIP code,
                    or call us and we&apos;ll help you find care.
                  </p>
                  <div className="mt-5 flex flex-wrap gap-3">
                    <Button type="button" variant="outline" onClick={() => go(0)}>
                      Change my answers
                    </Button>
                    <Button asChild>
                      <a href={siteConfig.phoneHref}>
                        <PhoneCall aria-hidden="true" /> Call {siteConfig.phone}
                      </a>
                    </Button>
                  </div>
                </div>
              ) : (
                <>
                  <fieldset>
                    <legend className="mb-3 font-bold text-navy">How would you like to connect?</legend>
                    <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
                      <ModeCard checked={mode === "EXCLUSIVE"} onChange={() => { setMode("EXCLUSIVE"); setSelected((s) => s.slice(0, 1)); }} icon={<Send className="size-5" />} label="Have one practice contact me" hint="We send your request to the practice you choose." />
                      {matches.length > 1 && (
                        <ModeCard checked={mode === "MULTIPLE"} onChange={() => { setMode("MULTIPLE"); setSelected(matches.slice(0, 2).map((m) => m.locationId)); }} icon={<Users className="size-5" />} label="Contact up to 3 practices" hint="Only the practices you check receive your request." />
                      )}
                      <ModeCard checked={mode === "DIRECT"} onChange={() => setMode("DIRECT")} icon={<PhoneCall className="size-5" />} label="I'll contact them myself" hint="We show their contact info. Nothing about you is shared." />
                    </div>
                  </fieldset>

                  <fieldset className="mt-8" aria-describedby={errors.selection ? "err-selection" : undefined}>
                    <legend className="mb-3 font-bold text-navy">
                      {mode === "EXCLUSIVE" ? "Choose a practice" : mode === "MULTIPLE" ? "Choose 2 or 3 practices" : "Matching practices"}
                    </legend>
                    <ul className="space-y-3">
                      {matches.map((m, i) => {
                        const isChecked = selected.includes(m.locationId);
                        const toggle = () =>
                          setSelected((s) =>
                            mode === "MULTIPLE" ? (s.includes(m.locationId) ? s.filter((x) => x !== m.locationId) : [...s, m.locationId]) : [m.locationId],
                          );
                        return (
                          <li key={m.locationId}>
                            <MatchCard match={m} rank={i} mode={mode} checked={isChecked} onToggle={toggle} />
                          </li>
                        );
                      })}
                    </ul>
                  </fieldset>
                  <FieldError id="err-selection" message={errors.selection} />
                </>
              )}
            </Step>
          )}

          {step === 5 && (
            <Step headingRef={headingRef} title="How can the practice reach you?" hint="We only ask for this now, because you've chosen who receives it.">
              <div className="mb-6 rounded-2xl bg-sky-50 p-5 ring-1 ring-line">
                <p className="text-sm font-bold text-navy">Your request will go to:</p>
                <ul className="mt-2 space-y-1">
                  {selectedMatches.map((m) => (
                    <li key={m.locationId} className="flex items-center gap-2 font-semibold text-navy">
                      <Check className="size-4 text-teal" aria-hidden="true" /> {m.practiceName}
                      <span className="text-sm font-normal text-ink-muted">({m.address})</span>
                    </li>
                  ))}
                </ul>
                <p className="mt-2 text-xs text-ink-muted">No other practice will see your information.</p>
              </div>

              <div className="grid grid-cols-1 gap-5 sm:grid-cols-2">
                <TextField id="firstName" label="First name" autoComplete="given-name" value={contact.firstName} error={errors.firstName} onChange={(v) => setContact({ ...contact, firstName: v })} />
                <TextField id="lastName" label="Last name" autoComplete="family-name" value={contact.lastName} error={errors.lastName} onChange={(v) => setContact({ ...contact, lastName: v })} />
                <TextField id="phone" label="Mobile phone" type="tel" autoComplete="tel" value={contact.phone} error={errors.phone} onChange={(v) => setContact({ ...contact, phone: v })} />
                <TextField id="email" label="Email" type="email" autoComplete="email" value={contact.email} error={errors.email} onChange={(v) => setContact({ ...contact, email: v })} />
              </div>

              <fieldset className="mt-6">
                <legend className="mb-2 font-bold text-navy">Best way to reach you</legend>
                <div className="flex flex-wrap gap-2">
                  {CONTACT_METHODS.map((m) => (
                    <label
                      key={m.value}
                      className={cn(
                        "cursor-pointer rounded-full border px-4 py-2 text-sm font-bold transition-colors has-[:focus-visible]:outline-3 has-[:focus-visible]:outline-teal",
                        contact.preferredContact === m.value ? "border-brand bg-brand text-white" : "border-line text-navy hover:border-brand",
                      )}
                    >
                      <input type="radio" name="preferredContact" value={m.value} className="sr-only" checked={contact.preferredContact === m.value} onChange={() => setContact({ ...contact, preferredContact: m.value })} />
                      {m.label}
                    </label>
                  ))}
                </div>
              </fieldset>

              <div className="mt-8 rounded-2xl border border-line p-5">
                <p className="flex items-center gap-2 font-bold text-navy">
                  <Lock className="size-4 text-brand-600" aria-hidden="true" /> How we use your information
                </p>
                <ul className="mt-2 list-disc space-y-1 pl-5 text-sm leading-relaxed text-ink-muted">
                  <li>We share your name, contact details and request only with the practice{selectedMatches.length > 1 ? "s" : ""} listed above.</li>
                  <li>We never sell your information or share it with advertisers.</li>
                  <li>This service is free, and you are not obligated to book.</li>
                  <li>If you give an email, we&apos;ll send updates and a private link where you can check your request, cancel it or delete your information. Our messages never include details about your care.</li>
                  <li>
                    You can ask us to delete your information at any time. See our{" "}
                    <Link href="/legal/privacy" className="font-semibold text-brand-600 underline" target="_blank">
                      Privacy Policy
                    </Link>
                    .
                  </li>
                </ul>
                <div className="mt-5 space-y-3">
                  <Checkbox id="consentShare" checked={contact.consentShare} onChange={(v) => setContact({ ...contact, consentShare: v })} error={errors.consentShare}>
                    {shareConsentText(selectedMatches.map((m) => m.practiceName))}
                  </Checkbox>
                  {contact.preferredContact === "sms" && (
                    <Checkbox id="consentSms" checked={contact.consentSms} onChange={(v) => setContact({ ...contact, consentSms: v })} error={errors.consentSms}>
                      {contactConsentText("sms")}
                    </Checkbox>
                  )}
                  {contact.phone.replace(/\D/g, "").length >= 10 && (
                    <Checkbox id="updatesBySms" checked={contact.updatesBySms} onChange={(v) => setContact({ ...contact, updatesBySms: v })}>
                      {SMS_UPDATES_CONSENT_TEXT} <span className="text-ink-muted">(Optional)</span>
                    </Checkbox>
                  )}
                  <Checkbox id="consentTerms" checked={contact.consentTerms} onChange={(v) => setContact({ ...contact, consentTerms: v })} error={errors.consentTerms}>
                    {TERMS_CONSENT_TEXT}
                  </Checkbox>
                </div>
              </div>
            </Step>
          )}

          {formError && (
            <p role="alert" className="mt-6 flex items-start gap-2 rounded-2xl bg-[#fdecea] p-4 text-sm font-semibold text-danger">
              <CircleAlert className="mt-0.5 size-4 shrink-0" aria-hidden="true" /> {formError}
            </p>
          )}

          {!(step === 4 && matches?.length === 0) && (
            <div className="mt-10 flex items-center justify-between gap-3 border-t border-line pt-6">
              {step > 0 ? (
                <Button type="button" variant="ghost" onClick={() => go(step === 5 ? 4 : step - 1)} disabled={pending}>
                  <ArrowLeft aria-hidden="true" /> Back
                </Button>
              ) : (
                <span />
              )}
              <Button type="submit" size="lg" disabled={pending}>
                {pending && <LoaderCircle className="animate-spin" aria-hidden="true" />}
                {pending ? (step === 3 ? "Finding matches…" : "Sending…") : nextLabel}
                {!pending && <ArrowRight aria-hidden="true" />}
              </Button>
            </div>
          )}
        </form>
      </div>
      <p className="mt-6 text-center text-sm text-ink-muted">
        Prefer to talk? Call{" "}
        <a href={siteConfig.phoneHref} className="font-bold text-navy hover:underline">
          {siteConfig.phone}
        </a>
      </p>
    </div>
  );
}

function Progress({ step }: { step: number }) {
  const pct = Math.round(((step + 1) / STEPS.length) * 100);
  return (
    <div>
      <div className="flex items-center justify-between text-sm font-bold">
        <span className="text-navy">
          Step {step + 1} of {STEPS.length}: {STEPS[step]}
        </span>
        <span className="text-ink-muted">{pct}%</span>
      </div>
      <div className="mt-3 h-2 overflow-hidden rounded-full bg-white ring-1 ring-line" role="progressbar" aria-valuenow={step + 1} aria-valuemin={1} aria-valuemax={STEPS.length} aria-label="Form progress">
        <div className="h-full rounded-full bg-gradient-to-r from-brand to-teal transition-all duration-500" style={{ width: `${pct}%` }} />
      </div>
      <ol className="mt-3 hidden justify-between text-xs font-semibold text-ink-muted sm:flex">
        {STEPS.map((s, i) => (
          <li key={s} className={cn(i <= step && "text-navy")} aria-current={i === step ? "step" : undefined}>
            {s}
          </li>
        ))}
      </ol>
    </div>
  );
}

function Step({ title, hint, headingRef, children }: { title: string; hint?: string; headingRef: React.RefObject<HTMLHeadingElement | null>; children: React.ReactNode }) {
  return (
    <section>
      <h2 ref={headingRef} tabIndex={-1} className="text-2xl font-extrabold outline-none md:text-3xl">
        {title}
      </h2>
      {hint && <p className="mt-2 text-ink-muted">{hint}</p>}
      <div className="mt-7">{children}</div>
    </section>
  );
}

function FieldError({ id, message }: { id: string; message?: string }) {
  if (!message) return null;
  return (
    <p id={id} role="alert" className="mt-2 text-sm font-semibold text-danger">
      {message}
    </p>
  );
}

function Notice({ children }: { children: React.ReactNode }) {
  return (
    <p className="mb-5 flex gap-2 rounded-2xl bg-warning-bg p-4 text-sm font-semibold text-warning ring-1 ring-warning/20" role="status">
      <CircleAlert className="mt-0.5 size-4 shrink-0" aria-hidden="true" /> {children}
    </p>
  );
}

const choiceBase =
  "flex h-full cursor-pointer items-start gap-3 rounded-2xl border-2 p-4 transition-all has-[:focus-visible]:outline-3 has-[:focus-visible]:outline-offset-2 has-[:focus-visible]:outline-teal";

function ChoiceCard({ name, value, checked, onChange, label, hint, icon }: { name: string; value: string; checked: boolean; onChange: () => void; label: string; hint?: string; icon?: React.ReactNode }) {
  return (
    <label className={cn(choiceBase, checked ? "border-brand bg-sky-50" : "border-line hover:border-brand/40")}>
      <input type="radio" name={name} value={value} checked={checked} onChange={onChange} className="sr-only" />
      {icon && <span className={cn("grid size-10 shrink-0 place-items-center rounded-xl", checked ? "bg-brand text-white" : "bg-sky text-brand-600")}>{icon}</span>}
      <span className="flex-1">
        <span className="block font-bold text-navy">{label}</span>
        {hint && <span className="mt-0.5 block text-sm text-ink-muted">{hint}</span>}
      </span>
      <span className={cn("mt-0.5 grid size-5 shrink-0 place-items-center rounded-full border-2", checked ? "border-brand bg-brand text-white" : "border-line")} aria-hidden="true">
        {checked && <Check className="size-3" strokeWidth={3} />}
      </span>
    </label>
  );
}

function ModeCard({ checked, onChange, icon, label, hint }: { checked: boolean; onChange: () => void; icon: React.ReactNode; label: string; hint: string }) {
  return (
    <label className={cn(choiceBase, "flex-col gap-2", checked ? "border-brand bg-sky-50" : "border-line hover:border-brand/40")}>
      <input type="radio" name="mode" checked={checked} onChange={onChange} className="sr-only" />
      <span className={cn("grid size-9 place-items-center rounded-xl", checked ? "bg-brand text-white" : "bg-sky text-brand-600")} aria-hidden="true">
        {icon}
      </span>
      <span className="font-bold text-navy">{label}</span>
      <span className="text-sm text-ink-muted">{hint}</span>
    </label>
  );
}

function MatchCard({ match: m, rank, mode, checked, onToggle }: { match: PreviewMatch; rank: number; mode: Mode; checked: boolean; onToggle: () => void }) {
  const selectable = mode !== "DIRECT";
  const body = (
    <>
      <span className="flex flex-wrap items-center gap-2">
        {rank === 0 && (
          <span className="rounded-full bg-teal px-2.5 py-0.5 text-[0.7rem] font-extrabold uppercase tracking-wider text-navy-900">
            {m.chosenByPatient ? "Your pick" : "Closest fit"}
          </span>
        )}
        {m.isSampleData && (
          <span className="inline-flex items-center gap-1 rounded-full bg-warning-bg px-2 py-0.5 text-[0.7rem] font-bold text-warning">
            <FlaskConical className="size-3" aria-hidden="true" /> Fictional sample
          </span>
        )}
      </span>
      <span className="mt-1.5 block text-lg font-extrabold text-navy">{m.practiceName}</span>
      <span className="block text-sm text-ink-muted">{m.locationName ? `${m.locationName} · ` : ""}{m.address}</span>
      <span className="mt-3 flex flex-wrap gap-x-4 gap-y-1.5 text-sm text-ink">
        {m.reasons.map((r, i) => (
          <span key={r} className="inline-flex items-center gap-1.5">
            {i === 0 ? <Navigation className="size-3.5 text-brand-600" aria-hidden="true" /> : <Check className="size-3.5 text-teal" aria-hidden="true" />}
            {r}
          </span>
        ))}
      </span>
    </>
  );

  if (!selectable)
    return (
      <div className="rounded-2xl border-2 border-line p-5">
        {body}
        <Link href={`/dentists/${m.practiceSlug}`} target="_blank" className="mt-3 inline-block text-sm font-bold text-brand-600 hover:underline">
          View profile
        </Link>
      </div>
    );

  return (
    <label className={cn(choiceBase, "p-5", checked ? "border-brand bg-sky-50" : "border-line hover:border-brand/40")}>
      <input type={mode === "MULTIPLE" ? "checkbox" : "radio"} name="practice" checked={checked} onChange={onToggle} className="sr-only" />
      <span className={cn("mt-1 grid size-6 shrink-0 place-items-center border-2", mode === "MULTIPLE" ? "rounded-md" : "rounded-full", checked ? "border-brand bg-brand text-white" : "border-line")} aria-hidden="true">
        {checked && <Check className="size-3.5" strokeWidth={3} />}
      </span>
      <span className="flex-1">{body}</span>
    </label>
  );
}

function TextField({ id, label, value, onChange, error, type = "text", autoComplete }: { id: string; label: string; value: string; onChange: (v: string) => void; error?: string; type?: string; autoComplete?: string }) {
  return (
    <div>
      <label htmlFor={id} className="mb-1.5 block font-bold text-navy">
        {label}
      </label>
      <input
        id={id}
        type={type}
        autoComplete={autoComplete}
        value={value}
        onChange={(e) => onChange(e.target.value)}
        aria-invalid={error ? true : undefined}
        aria-describedby={error ? `err-${id}` : undefined}
        className="h-12 w-full rounded-full border border-line px-5 text-base text-navy focus-visible:border-brand aria-invalid:border-danger"
      />
      <FieldError id={`err-${id}`} message={error} />
    </div>
  );
}

function Checkbox({ id, checked, onChange, error, children }: { id: string; checked: boolean; onChange: (v: boolean) => void; error?: string; children: React.ReactNode }) {
  return (
    <div>
      <label htmlFor={id} className="flex cursor-pointer items-start gap-3 text-sm leading-relaxed text-ink">
        <input
          id={id}
          type="checkbox"
          checked={checked}
          onChange={(e) => onChange(e.target.checked)}
          aria-invalid={error ? true : undefined}
          aria-describedby={error ? `err-${id}` : undefined}
          className="mt-0.5 size-5 shrink-0 accent-brand"
        />
        <span>{children}</span>
      </label>
      <FieldError id={`err-${id}`} message={error} />
    </div>
  );
}
