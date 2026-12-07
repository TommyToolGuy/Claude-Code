import * as React from "react";
import { cva, type VariantProps } from "class-variance-authority";
import { cn } from "@/lib/utils";

const badgeVariants = cva(
  "inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-xs font-bold uppercase tracking-wider [&_svg]:size-3.5",
  {
    variants: {
      variant: {
        brand: "bg-brand-100 text-navy",
        teal: "bg-teal-100 text-teal-700",
        light: "bg-white/15 text-white ring-1 ring-white/25",
        // Used to mark anything not yet verified or not real (sample content, unverified data).
        warning: "bg-warning-bg text-warning ring-1 ring-warning/20",
      },
    },
    defaultVariants: { variant: "brand" },
  },
);

export function Badge({
  className,
  variant,
  ...props
}: React.HTMLAttributes<HTMLSpanElement> & VariantProps<typeof badgeVariants>) {
  return <span className={cn(badgeVariants({ variant }), className)} {...props} />;
}
