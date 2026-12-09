import * as React from "react";
import { cn } from "@/lib/utils";

/** Page-width wrapper used by every section so edges line up across the site. */
export function Container({ className, ...props }: React.HTMLAttributes<HTMLDivElement>) {
  return <div className={cn("mx-auto w-full max-w-7xl px-5 sm:px-8", className)} {...props} />;
}

/**
 * A full-width band. Sections alternate "white" and "sky" (light blue)
 * backgrounds; "navy" is for high-emphasis bands.
 */
export function Section({
  tone = "white",
  className,
  children,
  ...props
}: React.HTMLAttributes<HTMLElement> & { tone?: "white" | "sky" | "navy" }) {
  return (
    <section
      className={cn(
        "py-20 md:py-28",
        tone === "sky" && "bg-sky",
        tone === "navy" && "bg-navy text-white",
        className,
      )}
      {...props}
    >
      <Container>{children}</Container>
    </section>
  );
}

export function SectionHeading({
  eyebrow,
  title,
  description,
  align = "center",
  tone = "default",
  id,
  className,
}: {
  eyebrow?: string;
  title: React.ReactNode;
  description?: React.ReactNode;
  align?: "center" | "left";
  tone?: "default" | "light";
  id?: string;
  className?: string;
}) {
  const light = tone === "light";
  return (
    <div className={cn("max-w-3xl", align === "center" && "mx-auto text-center", className)}>
      {eyebrow && (
        <p className={cn("mb-3 text-sm font-bold uppercase tracking-[0.16em]", light ? "text-teal-300" : "text-brand-600")}>
          {eyebrow}
        </p>
      )}
      <h2 id={id} className={cn("text-3xl font-extrabold leading-tight md:text-[2.75rem]", light && "text-white")}>
        {title}
      </h2>
      {description && (
        <p className={cn("mt-5 text-lg leading-relaxed", light ? "text-white/80" : "text-ink-muted")}>{description}</p>
      )}
    </div>
  );
}
