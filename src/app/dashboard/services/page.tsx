import { ActionForm } from "@/components/forms/action-form";
import { CheckboxField, GroupError } from "@/components/forms/fields";
import { PageHeader, Panel } from "@/components/portal/ui";
import { canManagePractice, requirePractice } from "@/server/auth/practice";
import { getServiceChoices } from "@/server/portal/practice";
import { saveServicesAction } from "../actions";

export const metadata = { title: "Services" };

export default async function ServicesPage() {
  const ctx = await requirePractice();
  const services = await getServiceChoices(ctx);
  return (
    <>
      <PageHeader title="Services" description="Patients are only matched with practices that offer the care they need. Only choose services your dentists provide in your offices." />
      <Panel>
        <ActionForm action={saveServicesAction} submitLabel="Save services">
          <fieldset disabled={!canManagePractice(ctx)} className="grid gap-4 sm:grid-cols-2">
            <legend className="sr-only">Services you offer</legend>
            {services.map((s) => (
              <CheckboxField key={s.id} name="services" value={s.id} label={<strong className="text-navy">{s.name}</strong>} hint={s.description ?? undefined} defaultChecked={s.selected} />
            ))}
          </fieldset>
          <GroupError name="services" />
        </ActionForm>
      </Panel>
    </>
  );
}
