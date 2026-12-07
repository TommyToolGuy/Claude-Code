import { BadgeCheck, CircleAlert, CircleDashed, FlaskConical } from "lucide-react";
import type { AvailabilityStatus, VerificationStatus } from "@/generated/prisma/enums";
import { cn } from "@/lib/utils";

const pill = "inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-xs font-bold [&_svg]:size-3.5 [&_svg]:shrink-0";

/** Shown on every fictional development practice so sample data is never mistaken for a real office. */
export function SampleBadge({ className }: { className?: string }) {
  return (
    <span className={cn(pill, "bg-warning-bg text-warning ring-1 ring-warning/25", className)}>
      <FlaskConical aria-hidden="true" /> Fictional sample practice
    </span>
  );
}

export function VerificationBadge({ status, className }: { status: VerificationStatus; className?: string }) {
  if (status === "VERIFIED")
    return (
      <span className={cn(pill, "bg-teal-100 text-teal-700", className)}>
        <BadgeCheck aria-hidden="true" /> License verified
      </span>
    );
  return (
    <span className={cn(pill, "bg-sky text-ink-muted ring-1 ring-line", className)}>
      <CircleDashed aria-hidden="true" /> {status === "PENDING" ? "Verification in progress" : "Not yet verified"}
    </span>
  );
}

/** Only states availability the practice has confirmed. Unknown availability shows nothing. */
export function AvailabilityNote({ status, className }: { status: AvailabilityStatus; className?: string }) {
  if (status === "UNKNOWN") return null;
  const map = {
    ACCEPTING_NEW_PATIENTS: { text: "Accepting new patients", cls: "text-teal-700", Icon: BadgeCheck },
    LIMITED: { text: "Limited new-patient openings", cls: "text-warning", Icon: CircleAlert },
    NOT_ACCEPTING: { text: "Not accepting new patients", cls: "text-ink-muted", Icon: CircleAlert },
  } as const;
  const { text, cls, Icon } = map[status];
  return (
    <span className={cn("inline-flex items-center gap-1.5 text-sm font-semibold", cls, className)}>
      <Icon className="size-4" aria-hidden="true" /> {text}
    </span>
  );
}

export function UnverifiedTag({ children = "Not yet confirmed" }: { children?: React.ReactNode }) {
  return <span className="ml-1.5 rounded bg-warning-bg px-1.5 py-0.5 text-[0.7rem] font-bold text-warning">{children}</span>;
}
