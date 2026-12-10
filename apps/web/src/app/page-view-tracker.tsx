"use client";

import { useEffect, useRef } from "react";
import { usePathname, useSearchParams } from "next/navigation";

import { applyTrackingPreferenceFromUrl, trackPageView } from "@/lib/analytics";

export function PageViewTracker() {
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const lastTrackedPath = useRef<string | null>(null);

  useEffect(() => {
    if (!pathname) return;

    // A link ending in ?nao-contar=1 leaves this browser out of the metrics.
    applyTrackingPreferenceFromUrl(new URLSearchParams(searchParams.toString()));

    const fullPath = searchParams.size > 0 ? `${pathname}?${searchParams.toString()}` : pathname;
    if (lastTrackedPath.current === fullPath) return;

    lastTrackedPath.current = fullPath;
    void trackPageView(pathname);
  }, [pathname, searchParams]);

  return null;
}
