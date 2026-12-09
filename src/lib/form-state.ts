import type { z } from "zod";

/** What a server action returns to a form. */
export type FormState = {
  ok?: boolean;
  message?: string;
  error?: string;
  fieldErrors?: Record<string, string>;
  redirectTo?: string;
} | null;

export function zodFieldErrors(error: z.ZodError) {
  const out: Record<string, string> = {};
  for (const issue of error.issues) {
    const key = issue.path.join(".");
    if (!out[key]) out[key] = issue.message;
  }
  return out;
}

export function invalid(error: z.ZodError): FormState {
  return { ok: false, error: "Please fix the highlighted fields.", fieldErrors: zodFieldErrors(error) };
}

/** Turns FormData into a plain object; repeated names (checkbox groups) become arrays. */
export function formObject(data: FormData, arrays: string[] = []) {
  const out: Record<string, unknown> = {};
  for (const key of new Set(data.keys())) {
    if (key.startsWith("$ACTION")) continue;
    const all = data.getAll(key).map((v) => (typeof v === "string" ? v.trim() : v));
    out[key] = arrays.includes(key) ? all : all[0];
  }
  for (const key of arrays) if (!(key in out)) out[key] = [];
  return out;
}
