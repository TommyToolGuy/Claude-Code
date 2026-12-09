import Image from "next/image";
import Link from "next/link";
import { siteConfig } from "@/config/site";
import { cn } from "@/lib/utils";
import logoColor from "../../../public/brand/logo-color.png";
import logoLight from "../../../public/brand/logo-light.png";

/**
 * The Smile702 logo (navy "Smile", teal "702", teal swoosh).
 * variant="light" is for dark backgrounds: "Smile" turns white, the teal stays.
 * Source files: public/brand/ (transparent PNGs; "-full" versions are high resolution).
 */
export function Logo({ variant = "dark", className, priority }: { variant?: "dark" | "light"; className?: string; priority?: boolean }) {
  return (
    <Link href="/" className={cn("inline-flex shrink-0 items-center rounded-lg transition-opacity hover:opacity-85", className)} aria-label={`${siteConfig.name} home`}>
      <Image
        src={variant === "light" ? logoLight : logoColor}
        alt={siteConfig.name}
        priority={priority}
        loading={priority ? undefined : "eager"}
        sizes="180px"
        className="h-11 w-auto sm:h-12"
      />
    </Link>
  );
}
