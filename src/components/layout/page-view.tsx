"use client";

import { useEffect } from "react";
import { usePathname } from "next/navigation";

/** Counts public page views with our own server. No cookies, no third-party trackers. */
export function PageView() {
  const pathname = usePathname();
  useEffect(() => {
    if (!pathname || /^\/(dashboard|admin|login)/.test(pathname)) return;
    const body = JSON.stringify({ path: pathname });
    if (navigator.sendBeacon) navigator.sendBeacon("/api/analytics", new Blob([body], { type: "application/json" }));
    else fetch("/api/analytics", { method: "POST", body, headers: { "content-type": "application/json" }, keepalive: true }).catch(() => {});
  }, [pathname]);
  return null;
}
