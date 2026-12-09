import { ActionForm } from "@/components/forms/action-form";
import { Badge } from "@/components/ui/badge";
import { PageHeader, Panel } from "@/components/portal/ui";
import { canManagePractice, requirePractice } from "@/server/auth/practice";
import { getInsuranceChoices } from "@/server/portal/practice";
import { saveInsuranceAction } from "../actions";

export const metadata = { title: "Insurance" };

const TYPE_LABELS: Record<string, string> = {
  PPO: "PPO plans",
  HMO: "HMO plans",
  DHMO: "Dental HMO (DHMO) plans",
  MEDICAID: "Medicaid",
  MEDICARE_ADVANTAGE: "Medicare Advantage",
  INDEMNITY: "Indemnity plans",
  DISCOUNT_PLAN: "Discount plans",
  OTHER: "Other",
};

export default async function InsurancePage() {
  const ctx = await requirePractice();
  const plans = await getInsuranceChoices(ctx);
  const grouped = new Map<string, typeof plans>();
  for (const p of plans) grouped.set(p.planType, [...(grouped.get(p.planType) ?? []), p]);
  const groups = [...grouped.entries()];
  const disabled = !canManagePractice(ctx);

  return (
    <>
      <PageHeader
        title="Insurance"
        description="Tell patients which plans you work with. Changes show as “practice-provided” until we confirm them. Only list plans you currently participate in or file claims for."
      />
      <Panel>
        <ActionForm action={saveInsuranceAction} submitLabel="Save insurance">
          <fieldset disabled={disabled} className="space-y-8">
            <legend className="sr-only">Insurance plans</legend>
            {groups.map(([type, list]) => (
              <div key={type}>
                <h2 className="text-lg font-extrabold">{TYPE_LABELS[type] ?? type}</h2>
                <ul className="mt-3 divide-y divide-line rounded-2xl border border-line">
                  {list.map((p) => (
                    <li key={p.id} className="flex flex-wrap items-center gap-3 px-4 py-3">
                      <label htmlFor={`plan-${p.id}`} className="min-w-0 flex-1">
                        <span className="font-semibold text-navy">{p.name}</span>
                        {p.carrier !== p.name && <span className="block text-sm text-ink-muted">{p.carrier}</span>}
                      </label>
                      {p.verificationStatus === "VERIFIED" && <Badge variant="teal">Confirmed</Badge>}
                      {p.verificationStatus === "UNVERIFIED" && <Badge variant="warning">Practice-provided</Badge>}
                      <select
                        id={`plan-${p.id}`}
                        name={`plan.${p.id}`}
                        defaultValue={p.participation ?? "NONE"}
                        className="h-10 rounded-lg border border-line bg-white px-3 text-sm"
                      >
                        <option value="NONE">Not accepted</option>
                        <option value="IN_NETWORK">In network</option>
                        <option value="OUT_OF_NETWORK_ACCEPTED">Out of network (we file claims)</option>
                      </select>
                    </li>
                  ))}
                </ul>
              </div>
            ))}
          </fieldset>
        </ActionForm>
      </Panel>
    </>
  );
}
