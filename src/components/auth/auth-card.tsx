import { Card } from "@/components/ui/card";
import { Container } from "@/components/ui/section";
import type { LucideIcon } from "lucide-react";

/** The centered card used by sign-in, two-step and password pages. */
export function AuthCard({ icon: Icon, title, description, children }: { icon: LucideIcon; title: string; description?: React.ReactNode; children: React.ReactNode }) {
  return (
    <div className="bg-sky py-16 md:py-24">
      <Container className="max-w-lg">
        <Card className="p-7 sm:p-10">
          <span className="grid size-12 place-items-center rounded-2xl bg-brand-100 text-brand-600">
            <Icon className="size-6" aria-hidden />
          </span>
          <h1 className="mt-5 text-3xl font-extrabold">{title}</h1>
          {description && <p className="mt-2 text-ink-muted">{description}</p>}
          {children}
        </Card>
      </Container>
    </div>
  );
}
