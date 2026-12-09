import { ActionForm } from "@/components/forms/action-form";
import { TextArea, TextField } from "@/components/forms/fields";
import { PageHeader, Panel, formatDateTime } from "@/components/portal/ui";
import { StatusText } from "@/components/admin/list";
import { requireAdmin } from "@/server/auth/session";
import { getDb } from "@/server/db";
import { parseWeights } from "@/lib/matching/engine";
import { activateMatchingVersionAction, saveMatchingAction, toggleServiceAreaAction } from "../actions";
import { WeightsError } from "@/components/admin/weights-error";

export const metadata = { title: "Matching rules" };

const WEIGHTS = [
  { key: "proximity", label: "Distance", hint: "Closer offices score higher." },
  { key: "specialty", label: "Type of care", hint: "Offers the service; specialists for specialist care." },
  { key: "insurance", label: "Insurance fit", hint: "In network, or self-pay / savings plan options." },
  { key: "availability", label: "Availability", hint: "Accepting new patients; emergency visits when urgent." },
  { key: "network", label: "Verification", hint: "Verified licenses and confirmed details. Never the paid plan." },
] as const;

export default async function MatchingPage() {
  await requireAdmin("matching.manage");
  const db = await getDb();
  const [configs, areas] = await Promise.all([
    db.matchingConfig.findMany({ orderBy: { version: "desc" }, take: 10, include: { createdBy: { select: { email: true } } } }),
    db.serviceArea.findMany({ orderBy: { name: "asc" }, include: { _count: { select: { zipCodes: true } } } }),
  ]);
  const active = configs.find((c) => c.isActive) ?? configs[0];
  const w = parseWeights(active?.weights);

  return (
    <>
      <PageHeader title="Matching rules" description="How practices are ranked for each patient request. Practices that don't meet the basic rules (offers the care, within distance, verified, has room this month) are never shown, whatever the weights." />

      <Panel title={`Active rules${active ? ` (version ${active.version})` : ""}`} description="Saving creates a new version. You can switch back to an older one below.">
        <ActionForm action={saveMatchingAction} submitLabel="Save new version" confirm="Save these rules? New patient requests will use them immediately.">
          <fieldset className="grid gap-4 sm:grid-cols-2 xl:grid-cols-5">
            <legend className="mb-2 text-sm font-bold text-navy">Scoring weights (must add up to 100)</legend>
            {WEIGHTS.map((x) => (
              <TextField key={x.key} name={x.key} label={x.label} type="number" min={0} max={100} defaultValue={w[x.key]} hint={x.hint} />
            ))}
          </fieldset>
          <WeightsError />
          <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
            <TextField name="maxDistanceMiles" label="Max distance (miles)" type="number" step="0.5" defaultValue={active?.maxDistanceMiles ?? 25} />
            <TextField name="offerExpiryHours" label="Hours to answer a request" type="number" defaultValue={active?.offerExpiryHours ?? 48} hint="After this, the request expires." />
            <TextField name="maxPracticesPerReferral" label="Practices per multi request" type="number" min={1} max={3} defaultValue={active?.maxPracticesPerReferral ?? 3} hint="1 to 3." />
            <TextField name="defaultMonthlyCapacity" label="Starting monthly capacity" type="number" defaultValue={active?.defaultMonthlyCapacity ?? 20} hint="For newly registered practices." />
          </div>
          <TextArea name="notes" label="Why are you changing this?" optional rows={2} />
        </ActionForm>
      </Panel>

      <Panel title="Coverage area" description="Patients outside an active area still see results, with a note that we're focused on the active areas. New cities need ZIP code data loaded first.">
        <ul className="divide-y divide-line">
          {areas.map((a) => (
            <li key={a.id} className="flex flex-wrap items-center gap-4 py-3">
              <span className="min-w-48 flex-1">
                <strong className="text-navy">{a.name}</strong>
                <span className="text-sm text-ink-muted"> · {a.state} · {a._count.zipCodes} ZIP codes</span>
              </span>
              <StatusText tone={a.isActive ? "good" : "neutral"}>{a.isActive ? "On" : "Off"}</StatusText>
              <ActionForm action={toggleServiceAreaAction} submitLabel={a.isActive ? "Turn off" : "Turn on"} submitVariant="outline" className="space-y-0" idPrefix={`${a.id}-`}>
                <input type="hidden" name="areaId" value={a.id} />
              </ActionForm>
            </li>
          ))}
        </ul>
      </Panel>

      <Panel title="Version history">
        <ul className="divide-y divide-line text-sm">
          {configs.map((c) => {
            const cw = parseWeights(c.weights);
            return (
              <li key={c.id} className="flex flex-wrap items-center gap-3 py-3">
                <strong className="w-24 text-navy">Version {c.version}</strong>
                <span className="flex-1 text-ink-muted">
                  {WEIGHTS.map((x) => `${x.label} ${cw[x.key]}`).join(" · ")} · {c.maxDistanceMiles} mi · {c.offerExpiryHours} h
                  <br />
                  {formatDateTime(c.createdAt)}
                  {c.createdBy && ` by ${c.createdBy.email}`}
                  {c.notes && ` · “${c.notes}”`}
                </span>
                {c.isActive ? (
                  <StatusText tone="good">Active</StatusText>
                ) : (
                  <ActionForm action={activateMatchingVersionAction} submitLabel="Use this version" submitVariant="ghost" className="space-y-0" idPrefix={`v${c.version}-`}>
                    <input type="hidden" name="version" value={c.version} />
                  </ActionForm>
                )}
              </li>
            );
          })}
        </ul>
      </Panel>
    </>
  );
}
