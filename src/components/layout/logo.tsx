import Link from "next/link";
import { siteConfig } from "@/config/site";
import { cn } from "@/lib/utils";

/**
 * Original brand mark: a rounded tile with a tooth outline and a smile arc.
 * If the brand name changes, update the wordmark below and siteConfig.name.
 */
export function Logo({ variant = "dark", className }: { variant?: "dark" | "light"; className?: string }) {
  const light = variant === "light";
  return (
    <Link
      href="/"
      className={cn("group inline-flex items-center gap-2.5 rounded-lg", className)}
      aria-label={`${siteConfig.name} home`}
    >
      <svg viewBox="0 0 40 40" className="size-9 shrink-0 transition-transform duration-300 group-hover:-rotate-6" aria-hidden="true">
        <rect width="40" height="40" rx="12" fill={light ? "#FFFFFF" : "#173B63"} />
        <path
          d="M20 10.6c-1.9-1.5-3.6-2.6-5.8-2.6-3.6 0-5.5 2.9-5.5 6.5 0 3 1.2 5 2.1 7.4 1 2.8 1.3 5.8 2 7.9.4 1.3 1.2 2 2.1 2 1.3 0 2-1 2.4-2.9l.8-3.9c.3-1.3.9-2.1 1.9-2.1s1.6.8 1.9 2.1l.8 3.9c.4 1.9 1.1 2.9 2.4 2.9.9 0 1.7-.7 2.1-2 .7-2.1 1-5.1 2-7.9.9-2.4 2.1-4.4 2.1-7.4 0-3.6-1.9-6.5-5.5-6.5-2.2 0-3.9 1.1-5.8 2.6Z"
          fill="none"
          stroke={light ? "#173B63" : "#FFFFFF"}
          strokeWidth="2.4"
          strokeLinejoin="round"
        />
        <path d="M15.5 15.5c2.6 2.6 6.4 2.6 9 0" fill="none" stroke="#35AFA0" strokeWidth="2.6" strokeLinecap="round" />
      </svg>
      <span className={cn("text-xl font-extrabold tracking-tight", light ? "text-white" : "text-navy")}>
        Smile<span className="text-teal">702</span>
      </span>
    </Link>
  );
}
