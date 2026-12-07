import type { SVGProps } from "react";

/** Line-style tooth icon drawn to match the Lucide icon set (24px grid, 2px stroke). */
export function ToothIcon({ className, ...props }: SVGProps<SVGSVGElement>) {
  return (
    <svg
      xmlns="http://www.w3.org/2000/svg"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth={2}
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
      className={className}
      {...props}
    >
      <path d="M12 5.5C10.6 4.4 9.3 3.5 7.6 3.5 4.9 3.5 3.5 5.7 3.5 8.4c0 2.3.9 3.8 1.6 5.6.8 2.1 1 4.4 1.5 6 .3 1 .9 1.5 1.6 1.5 1 0 1.5-.8 1.8-2.2l.6-3c.2-1 .7-1.6 1.4-1.6s1.2.6 1.4 1.6l.6 3c.3 1.4.8 2.2 1.8 2.2.7 0 1.3-.5 1.6-1.5.5-1.6.7-3.9 1.5-6 .7-1.8 1.6-3.3 1.6-5.6 0-2.7-1.4-4.9-4.1-4.9-1.7 0-3 .9-4.4 2Z" />
      <path d="M9 7.2c1 .6 2 .9 3 .9" />
    </svg>
  );
}
