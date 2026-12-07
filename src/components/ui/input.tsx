import * as React from "react";
import { cn } from "@/lib/utils";

export function Input({ className, type = "text", ...props }: React.InputHTMLAttributes<HTMLInputElement>) {
  return (
    <input
      type={type}
      className={cn(
        "h-12 w-full rounded-full border border-line bg-white px-5 text-base text-ink placeholder:text-ink-muted/70 transition-colors focus-visible:border-brand focus-visible:outline-3 focus-visible:outline-offset-0 focus-visible:outline-brand/25 aria-invalid:border-danger disabled:opacity-60",
        className,
      )}
      {...props}
    />
  );
}
