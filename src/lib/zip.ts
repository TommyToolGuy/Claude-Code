/**
 * ZIP code helpers.
 * Phase 1 checks the format and whether the ZIP is in the launch area
 * (Las Vegas and Henderson). In Phase 2 the service area moves into the
 * database so the admin can add new cities without code changes.
 */

// ZIP prefixes covering the Las Vegas valley, including Henderson and North Las Vegas.
const LAUNCH_AREA_PREFIXES = ["889", "890", "891"];

export type ZipCheck =
  | { ok: true; zip: string; inServiceArea: boolean }
  | { ok: false; error: string };

export function checkZip(raw: string): ZipCheck {
  const zip = raw.trim();
  if (zip.length === 0) return { ok: false, error: "Please enter your ZIP code." };
  if (!/^\d{5}$/.test(zip)) return { ok: false, error: "ZIP codes are 5 digits, like 89052." };
  return { ok: true, zip, inServiceArea: LAUNCH_AREA_PREFIXES.some((p) => zip.startsWith(p)) };
}
