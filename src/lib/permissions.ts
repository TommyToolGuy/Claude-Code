import type { AdminRole } from "@/generated/prisma/client";

/**
 * What each kind of admin can do. Checked on the server for every admin page
 * and action (hiding a button is never the only protection).
 */
export type Permission =
  | "analytics.view" // reports with no patient identity
  | "dentists.view"
  | "dentists.manage" // edit, approve, suspend practices; verify licenses
  | "referrals.view" // request details without patient identity
  | "referrals.view_identity" // see a patient's name and contact details (logged)
  | "referrals.manage" // cancel, resend with consent, delete patient data
  | "matching.manage" // matching weights, coverage, limits
  | "billing.view"
  | "billing.manage" // plans, prices, manual memberships
  | "compliance.view" // consent records, audit logs, sent messages
  | "support.manage" // privacy requests and contact messages (contain personal details)
  | "team.manage"; // add or change admin accounts

const MATRIX: Record<AdminRole, Permission[]> = {
  OWNER: [
    "analytics.view",
    "dentists.view",
    "dentists.manage",
    "referrals.view",
    "referrals.view_identity",
    "referrals.manage",
    "matching.manage",
    "billing.view",
    "billing.manage",
    "compliance.view",
    "support.manage",
    "team.manage",
  ],
  OPERATIONS: ["analytics.view", "dentists.view", "dentists.manage", "referrals.view", "referrals.view_identity", "referrals.manage", "billing.view", "compliance.view", "support.manage"],
  ANALYST: ["analytics.view", "dentists.view", "referrals.view", "billing.view"],
};

export function can(role: AdminRole | null | undefined, permission: Permission) {
  return role ? MATRIX[role].includes(permission) : false;
}

export const ADMIN_ROLE_LABELS: Record<AdminRole, { label: string; description: string }> = {
  OWNER: { label: "Owner", description: "Everything, including billing, matching rules and the admin team." },
  OPERATIONS: { label: "Operations", description: "Practices, verification and referrals, including patient contact details." },
  ANALYST: { label: "Analyst", description: "Reports and read-only lists. Never sees patient names or contact details." },
};
