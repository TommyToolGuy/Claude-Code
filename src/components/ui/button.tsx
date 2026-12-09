import * as React from "react";
import { Slot } from "@radix-ui/react-slot";
import { cva, type VariantProps } from "class-variance-authority";
import { cn } from "@/lib/utils";

/** shadcn/ui-style button, restyled with the brand tokens. */
const buttonVariants = cva(
  "inline-flex shrink-0 items-center justify-center gap-2 whitespace-nowrap rounded-full font-bold transition-all duration-200 disabled:pointer-events-none disabled:opacity-60 [&_svg]:pointer-events-none [&_svg]:size-[1.1em] [&_svg]:shrink-0 focus-visible:outline-3 focus-visible:outline-offset-2 focus-visible:outline-teal cursor-pointer",
  {
    variants: {
      variant: {
        primary:
          "bg-brand text-white shadow-[0_8px_20px_-8px_rgb(38_120_169_/_0.7)] hover:bg-brand-600 hover:-translate-y-0.5 hover:shadow-[0_12px_24px_-8px_rgb(38_120_169_/_0.75)] active:translate-y-0",
        accent:
          "bg-teal text-navy-900 shadow-[0_8px_20px_-8px_rgb(53_175_160_/_0.8)] hover:bg-[#2c9d8f] hover:-translate-y-0.5 active:translate-y-0",
        navy: "bg-navy text-white hover:bg-navy-700 hover:-translate-y-0.5 active:translate-y-0",
        outline:
          "border-2 border-brand/25 bg-white text-navy hover:border-brand hover:text-brand-600",
        "outline-light": "border-2 border-white/40 text-white hover:border-white hover:bg-white/10",
        ghost: "text-navy hover:bg-sky",
        link: "rounded-md px-0 text-brand-600 underline-offset-4 hover:underline",
      },
      size: {
        sm: "h-9 px-4 text-sm",
        md: "h-11 px-6 text-[0.95rem]",
        lg: "h-14 px-8 text-base",
        icon: "size-11",
      },
    },
    defaultVariants: { variant: "primary", size: "md" },
  },
);

export interface ButtonProps
  extends React.ButtonHTMLAttributes<HTMLButtonElement>,
    VariantProps<typeof buttonVariants> {
  /** Render the styles onto the child element instead (for example a Next.js Link). */
  asChild?: boolean;
}

export function Button({ className, variant, size, asChild = false, ...props }: ButtonProps) {
  const Comp = asChild ? Slot : "button";
  return <Comp className={cn(buttonVariants({ variant, size }), className)} {...props} />;
}

export { buttonVariants };
