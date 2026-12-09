import Image from "next/image";
import { Camera } from "lucide-react";
import type { PhotoSlot } from "@/content/images";
import { cn } from "@/lib/utils";

/**
 * Shows a real photo when one is set in content/images.ts, otherwise a
 * branded placeholder that describes the photo that belongs there.
 */
export function Photo({
  photo,
  className,
  priority,
  sizes = "(min-width: 1024px) 50vw, 100vw",
}: {
  photo: PhotoSlot;
  className?: string;
  priority?: boolean;
  sizes?: string;
}) {
  if (photo.src) {
    return (
      <div className={cn("relative overflow-hidden rounded-card bg-sky", className)}>
        <Image src={photo.src} alt={photo.alt} fill priority={priority} sizes={sizes} className="object-cover" />
      </div>
    );
  }

  return (
    <div
      role="img"
      aria-label={`${photo.alt} (photo coming soon)`}
      className={cn(
        "relative isolate overflow-hidden rounded-card bg-gradient-to-br from-brand-100 via-sky to-teal-100",
        className,
      )}
    >
      {/* Soft abstract shapes so the placeholder feels designed, not empty */}
      <div className="absolute -top-16 -right-10 size-64 rounded-full bg-brand/15 blur-2xl" aria-hidden="true" />
      <div className="absolute -bottom-20 -left-10 size-72 rounded-full bg-teal/20 blur-2xl" aria-hidden="true" />
      <div className="@container absolute inset-0 flex flex-col items-center justify-center gap-2 p-4 text-center @[14rem]:gap-3 @[14rem]:p-8">
        <span className="grid size-10 place-items-center rounded-full bg-white/70 text-brand-600 shadow-card backdrop-blur-sm @[14rem]:size-16">
          <Camera className="size-5 @[14rem]:size-7" strokeWidth={1.75} aria-hidden="true" />
        </span>
        <span className="hidden text-xs font-bold uppercase tracking-[0.14em] text-navy/60 @[14rem]:block">Photo placeholder</span>
        <span className="max-w-[16rem] text-xs font-semibold text-navy/80 @[14rem]:text-sm">{photo.subject}</span>
      </div>
    </div>
  );
}
