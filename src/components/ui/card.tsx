import * as React from "react";
import { cn } from "@/lib/utils";

export function Card({ className, interactive, ...props }: React.HTMLAttributes<HTMLDivElement> & { interactive?: boolean }) {
  return (
    <div
      className={cn(
        "rounded-card border border-line/70 bg-white shadow-card",
        interactive && "transition-all duration-300 hover:-translate-y-1 hover:border-brand/30 hover:shadow-card-hover",
        className,
      )}
      {...props}
    />
  );
}
