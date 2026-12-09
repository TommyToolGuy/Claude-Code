"use client";

import * as React from "react";
import { Input } from "@/components/ui/input";
import { cn } from "@/lib/utils";
import { useFieldError, useFieldId } from "./action-form";

type Common = { name: string; label: React.ReactNode; hint?: React.ReactNode; className?: string; optional?: boolean };

function FieldShell({ name, label, hint, className, optional, children }: Common & { children: React.ReactNode }) {
  const error = useFieldError(name);
  const id = useFieldId(name);
  return (
    <div className={cn("space-y-1.5", className)}>
      <label htmlFor={id} className="block text-sm font-bold text-navy">
        {label}
        {optional && <span className="ml-1.5 font-medium text-ink-muted">(optional)</span>}
      </label>
      {children}
      {hint && !error && (
        <p id={`${id}-hint`} className="text-sm text-ink-muted">
          {hint}
        </p>
      )}
      {error && (
        <p id={`${id}-error`} className="text-sm font-semibold text-danger">
          {error}
        </p>
      )}
    </div>
  );
}

function describedBy(id: string, error?: string, hint?: React.ReactNode) {
  return error ? `${id}-error` : hint ? `${id}-hint` : undefined;
}

export function TextField({
  name,
  label,
  hint,
  className,
  optional,
  ...props
}: Common & Omit<React.InputHTMLAttributes<HTMLInputElement>, "name">) {
  const error = useFieldError(name);
  const id = useFieldId(name);
  return (
    <FieldShell name={name} label={label} hint={hint} className={className} optional={optional}>
      <Input
        id={id}
        name={name}
        aria-invalid={error ? true : undefined}
        aria-describedby={describedBy(id, error, hint)}
        className="rounded-xl"
        {...props}
      />
    </FieldShell>
  );
}

export function TextArea({
  name,
  label,
  hint,
  className,
  optional,
  ...props
}: Common & Omit<React.TextareaHTMLAttributes<HTMLTextAreaElement>, "name">) {
  const error = useFieldError(name);
  const id = useFieldId(name);
  return (
    <FieldShell name={name} label={label} hint={hint} className={className} optional={optional}>
      <textarea
        id={id}
        name={name}
        rows={5}
        aria-invalid={error ? true : undefined}
        aria-describedby={describedBy(id, error, hint)}
        className="w-full rounded-xl border border-line bg-white px-4 py-3 text-base text-ink placeholder:text-ink-muted/70 focus-visible:border-brand focus-visible:outline-3 focus-visible:outline-brand/25 aria-invalid:border-danger"
        {...props}
      />
    </FieldShell>
  );
}

export function SelectField({
  name,
  label,
  hint,
  className,
  optional,
  options,
  ...props
}: Common & { options: { value: string; label: string }[] } & Omit<React.SelectHTMLAttributes<HTMLSelectElement>, "name">) {
  const error = useFieldError(name);
  const id = useFieldId(name);
  return (
    <FieldShell name={name} label={label} hint={hint} className={className} optional={optional}>
      <select
        id={id}
        name={name}
        aria-invalid={error ? true : undefined}
        aria-describedby={describedBy(id, error, hint)}
        className="h-12 w-full rounded-xl border border-line bg-white px-4 text-base text-ink focus-visible:border-brand focus-visible:outline-3 focus-visible:outline-brand/25 aria-invalid:border-danger"
        {...props}
      >
        {options.map((o) => (
          <option key={o.value} value={o.value}>
            {o.label}
          </option>
        ))}
      </select>
    </FieldShell>
  );
}

export function CheckboxField({
  name,
  label,
  hint,
  value = "on",
  defaultChecked,
  className,
}: { name: string; label: React.ReactNode; hint?: React.ReactNode; value?: string; defaultChecked?: boolean; className?: string }) {
  const error = useFieldError(name);
  const id = `${useFieldId(name)}-${value}`;
  return (
    <div className={className}>
      <label htmlFor={id} className="flex cursor-pointer items-start gap-3 text-sm text-ink">
        <input
          id={id}
          type="checkbox"
          name={name}
          value={value}
          defaultChecked={defaultChecked}
          aria-invalid={error ? true : undefined}
          className="mt-0.5 size-5 shrink-0 cursor-pointer rounded accent-brand"
        />
        <span>
          {label}
          {hint && <span className="mt-0.5 block text-ink-muted">{hint}</span>}
        </span>
      </label>
      {error && value === "on" && <p className="mt-1 text-sm font-semibold text-danger">{error}</p>}
    </div>
  );
}

/** Shows the error for a group of checkboxes that share a name. */
export function GroupError({ name }: { name: string }) {
  const error = useFieldError(name);
  return error ? <p className="text-sm font-semibold text-danger">{error}</p> : null;
}
