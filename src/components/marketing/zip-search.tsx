"use client";

import { useId, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { ArrowRight, LoaderCircle, MapPin } from "lucide-react";
import { Button } from "@/components/ui/button";
import { checkZip } from "@/lib/zip";
import { cn } from "@/lib/utils";

/**
 * ZIP code search used in the hero and final call-to-action.
 * Validates the ZIP, then opens the guided Find a Dentist flow with the ZIP prefilled.
 * Nothing typed here is stored or sent to any third party.
 */
export function ZipSearch({
  tone = "light",
  size = "lg",
  className,
  buttonLabel = "Find a Dentist",
}: {
  tone?: "light" | "dark";
  size?: "md" | "lg";
  className?: string;
  buttonLabel?: string;
}) {
  const router = useRouter();
  const inputId = useId();
  const errorId = `${inputId}-error`;
  const [zip, setZip] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();

  function onSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const result = checkZip(zip);
    if (!result.ok) {
      setError(result.error);
      return;
    }
    setError(null);
    startTransition(() => router.push(`/find-a-dentist?zip=${result.zip}`));
  }

  const large = size === "lg";

  return (
    <form onSubmit={onSubmit} noValidate className={cn("w-full max-w-xl", className)} role="search" aria-label="Find a dentist by ZIP code">
      <div
        className={cn(
          "flex items-center gap-2 rounded-full bg-white p-2 shadow-field ring-1 ring-line transition-shadow focus-within:ring-2 focus-within:ring-brand",
          error && "ring-2 ring-danger focus-within:ring-danger",
        )}
      >
        <label htmlFor={inputId} className="sr-only">
          Your ZIP code
        </label>
        <MapPin className={cn("ml-3 shrink-0 text-brand-600", large ? "size-6" : "size-5")} aria-hidden="true" />
        <input
          id={inputId}
          name="zip"
          inputMode="numeric"
          autoComplete="postal-code"
          maxLength={5}
          placeholder="Enter your ZIP code"
          value={zip}
          onChange={(e) => {
            setZip(e.target.value.replace(/\D/g, "").slice(0, 5));
            if (error) setError(null);
          }}
          aria-invalid={error ? true : undefined}
          aria-describedby={error ? errorId : undefined}
          className={cn(
            "min-w-0 flex-1 bg-transparent font-semibold text-navy placeholder:font-medium placeholder:text-ink-muted/70 focus:outline-none",
            large ? "h-12 text-lg" : "h-10 text-base",
          )}
        />
        <Button type="submit" size={large ? "lg" : "md"} disabled={pending} className={cn(large && "h-12 px-6 sm:px-8")}>
          {pending ? <LoaderCircle className="animate-spin" aria-hidden="true" /> : null}
          <span className="hidden sm:inline">{buttonLabel}</span>
          <span className="sm:hidden">Search</span>
          {!pending && <ArrowRight aria-hidden="true" />}
        </Button>
      </div>
      <p
        id={errorId}
        role="alert"
        className={cn("mt-2 min-h-5 pl-6 text-sm font-semibold", tone === "dark" ? "text-[#ffd0cc]" : "text-danger")}
      >
        {error}
      </p>
    </form>
  );
}
