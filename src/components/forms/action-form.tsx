"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import { AlertCircle, CheckCircle2, Loader2 } from "lucide-react";
import { Button, type ButtonProps } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import type { FormState } from "@/lib/form-state";

const FormStateContext = React.createContext<{ state: FormState; pending: boolean; idPrefix: string }>({ state: null, pending: false, idPrefix: "" });

/**
 * False until the page's JavaScript has loaded. Before that, a click on a submit
 * button would do a plain page reload (the form is handled in JavaScript), which
 * looks like the button did nothing. So buttons stay disabled until then.
 */
const noopSubscribe = () => () => {};
export function useHydrated() {
  return React.useSyncExternalStore(
    noopSubscribe,
    () => true,
    () => false,
  );
}

/** Element id for a field. Forms repeated on one page pass idPrefix so ids stay unique. */
export function useFieldId(name: string) {
  return `${React.useContext(FormStateContext).idPrefix}f-${name}`;
}

export function useFieldError(name: string) {
  return React.useContext(FormStateContext).state?.fieldErrors?.[name];
}

/**
 * A form wired to a server action. Shows a saving spinner, a success message,
 * a summary error and per-field errors. Values the user typed are kept when
 * there's an error (the form isn't reset).
 */
export function ActionForm({
  action,
  children,
  submitLabel = "Save changes",
  submitVariant = "primary",
  className,
  footer,
  hideSubmit,
  confirm,
  idPrefix = "",
}: {
  action: (prev: FormState, data: FormData) => Promise<FormState>;
  children?: React.ReactNode;
  submitLabel?: string;
  submitVariant?: ButtonProps["variant"];
  className?: string;
  footer?: React.ReactNode;
  hideSubmit?: boolean;
  /** Ask the user to confirm before submitting. */
  confirm?: string;
  idPrefix?: string;
}) {
  const [state, formAction, pending] = React.useActionState(action, null);
  const hydrated = useHydrated();
  const router = useRouter();
  const statusRef = React.useRef<HTMLDivElement>(null);

  React.useEffect(() => {
    if (!state) return;
    if (state.redirectTo?.startsWith("https://")) window.location.assign(state.redirectTo);
    else if (state.redirectTo) router.push(state.redirectTo);
    else statusRef.current?.focus();
  }, [state, router]);

  return (
    <FormStateContext.Provider value={{ state, pending, idPrefix }}>
      <form
        noValidate
        className={cn("space-y-5", className)}
        onSubmit={(e) => {
          e.preventDefault();
          if (pending) return;
          if (confirm && !window.confirm(confirm)) return;
          const data = new FormData(e.currentTarget);
          React.startTransition(() => formAction(data));
        }}
      >
        {children}
        <div ref={statusRef} tabIndex={-1} aria-live="polite" className="outline-none">
          {state?.error && (
            <p className="flex items-start gap-2 rounded-2xl bg-danger/8 px-4 py-3 text-sm font-semibold text-danger">
              <AlertCircle className="mt-0.5 size-4 shrink-0" aria-hidden /> {state.error}
            </p>
          )}
          {state?.ok && state.message && (
            <p className="flex items-start gap-2 rounded-2xl bg-teal-100 px-4 py-3 text-sm font-semibold text-teal-700">
              <CheckCircle2 className="mt-0.5 size-4 shrink-0" aria-hidden /> {state.message}
            </p>
          )}
        </div>
        {!hideSubmit && (
          <div className="flex flex-wrap items-center gap-3">
            <Button type="submit" variant={submitVariant} disabled={pending || !hydrated} aria-busy={pending || !hydrated}>
              {(pending || !hydrated) && <Loader2 className="animate-spin" aria-hidden />}
              {pending ? "Saving…" : submitLabel}
            </Button>
            {footer}
          </div>
        )}
      </form>
    </FormStateContext.Provider>
  );
}

export function SubmitButton({ children, ...props }: ButtonProps) {
  const { pending } = React.useContext(FormStateContext);
  const hydrated = useHydrated();
  return (
    <Button type="submit" disabled={pending || !hydrated} {...props}>
      {(pending || !hydrated) && <Loader2 className="animate-spin" aria-hidden />}
      {children}
    </Button>
  );
}
