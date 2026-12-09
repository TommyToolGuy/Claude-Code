"use client";

import { useState } from "react";
import { Map as MapIcon } from "lucide-react";

/**
 * Loads the Google map only after the visitor clicks, so Google isn't contacted
 * (and sets no cookies) just because someone opened a practice page.
 */
export function MapEmbed({ src, label, children }: { src: string; label: string; children: React.ReactNode }) {
  const [show, setShow] = useState(false);
  if (show) {
    return <iframe title={`Map showing ${label}`} src={src} className="aspect-[4/3] w-full" loading="lazy" referrerPolicy="strict-origin-when-cross-origin" />;
  }
  return (
    <div className="relative">
      {children}
      <button
        type="button"
        onClick={() => setShow(true)}
        className="absolute bottom-4 left-1/2 inline-flex -translate-x-1/2 items-center gap-1.5 rounded-full bg-navy px-4 py-2 text-sm font-bold text-white shadow-card hover:bg-brand"
      >
        <MapIcon className="size-4" aria-hidden="true" /> Show map
        <span className="sr-only">(loads Google Maps)</span>
      </button>
    </div>
  );
}
