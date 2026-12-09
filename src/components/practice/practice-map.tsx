import { MapPinned, Navigation } from "lucide-react";
import { cn } from "@/lib/utils";
import { MapEmbed } from "./map-embed";

/**
 * Office map.
 * With NEXT_PUBLIC_GOOGLE_MAPS_EMBED_KEY set, offers a "Show map" button that loads
 * an embedded Google map on click. Always shows a styled panel with a "Get directions" link that opens Google Maps
 * only when the visitor clicks it. No patient data is ever sent to the map.
 */
export function PracticeMap({ address, label, className }: { address: string; label: string; className?: string }) {
  const key = process.env.NEXT_PUBLIC_GOOGLE_MAPS_EMBED_KEY;
  const query = encodeURIComponent(address);
  const directions = `https://www.google.com/maps/dir/?api=1&destination=${query}`;

  const panel = (
    <div
      className={cn(
        "relative isolate flex aspect-[4/3] flex-col items-center justify-center gap-3 overflow-hidden rounded-2xl bg-sky p-6 text-center ring-1 ring-line",
        className,
      )}
    >
      <svg className="absolute inset-0 -z-10 size-full text-brand-600/10" aria-hidden="true">
        <defs>
          <pattern id="map-grid" width="36" height="36" patternUnits="userSpaceOnUse">
            <path d="M36 0H0V36" fill="none" stroke="currentColor" strokeWidth="1.5" />
          </pattern>
        </defs>
        <rect width="100%" height="100%" fill="url(#map-grid)" />
        <path d="M-10 140 C 80 100, 160 190, 260 120 S 420 60, 520 110" fill="none" stroke="currentColor" strokeWidth="10" />
      </svg>
      <span className="grid size-12 place-items-center rounded-full bg-brand text-white shadow-card">
        <MapPinned className="size-6" aria-hidden="true" />
      </span>
      <p className="max-w-[16rem] text-sm font-semibold text-navy">{address}</p>
      <a
        href={directions}
        target="_blank"
        rel="noopener noreferrer"
        className="inline-flex items-center gap-1.5 rounded-full bg-white px-4 py-2 text-sm font-bold text-brand-600 shadow-card hover:text-navy"
      >
        <Navigation className="size-4" aria-hidden="true" /> Get directions
        <span className="sr-only">(opens Google Maps in a new tab)</span>
      </a>
    </div>
  );

  if (!key) return panel;
  return (
    <div className={cn("overflow-hidden rounded-2xl ring-1 ring-line", className)}>
      <MapEmbed src={`https://www.google.com/maps/embed/v1/place?key=${key}&q=${query}`} label={label}>
        {panel}
      </MapEmbed>
    </div>
  );
}
