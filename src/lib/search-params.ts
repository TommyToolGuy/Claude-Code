import { z } from "zod";

export const RADIUS_OPTIONS = [5, 10, 15, 25] as const;

/** Validates the search filters from the page address so bad input can't reach the database. */
export const searchFiltersSchema = z.object({
  zip: z
    .string()
    .trim()
    .regex(/^\d{5}$/, "ZIP codes are 5 digits, like 89052.")
    .optional()
    .or(z.literal("").transform(() => undefined)),
  radius: z.coerce
    .number()
    .refine((n) => (RADIUS_OPTIONS as readonly number[]).includes(n))
    .catch(10),
  service: z.string().regex(/^[a-z-]{1,40}$/).optional().catch(undefined),
  insurance: z.string().regex(/^[a-z0-9-]{1,60}$/).optional().catch(undefined),
  emergency: z
    .string()
    .optional()
    .transform((v) => v === "1" || v === "on"),
  accepting: z
    .string()
    .optional()
    .transform((v) => v === "1" || v === "on"),
});

export type SearchFilters = z.infer<typeof searchFiltersSchema>;

export function parseSearchFilters(params: Record<string, string | string[] | undefined>) {
  const first = (v: string | string[] | undefined) => (Array.isArray(v) ? v[0] : v);
  return searchFiltersSchema.safeParse({
    zip: first(params.zip) ?? "",
    radius: first(params.radius) ?? 10,
    service: first(params.service) || undefined,
    insurance: first(params.insurance) || undefined,
    emergency: first(params.emergency),
    accepting: first(params.accepting),
  });
}
