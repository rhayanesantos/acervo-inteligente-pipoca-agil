import { isBotUserAgent } from "@acervo/schemas";
import { readLocalStorage, writeLocalStorage } from "./use-local-storage";

type AnalyticsEventName =
  "page_view" | "click" | "scroll_depth" | "video_play" | "video_complete" | "video_paused";

type AnalyticsEventPayload = {
  eventName: AnalyticsEventName;
  pagePath: string;
  anonymousId?: string;
  targetId?: string;
  referrer?: string;
  occurredAt?: string;
  properties?: Record<string, unknown>;
};

const anonymousIdKey = "pipoca-agil:anonymous-id";

let inMemoryAnonymousId: string | undefined;

export function getAnonymousId() {
  if (typeof window === "undefined") return undefined;

  try {
    const storedAnonymousId = window.localStorage.getItem(anonymousIdKey);
    if (storedAnonymousId) return storedAnonymousId;

    const newAnonymousId = window.crypto.randomUUID();
    window.localStorage.setItem(anonymousIdKey, newAnonymousId);
    return newAnonymousId;
  } catch {
    inMemoryAnonymousId ??= window.crypto.randomUUID();
    return inMemoryAnonymousId;
  }
}

function getAnalyticsUrl() {
  const baseUrl = process.env.NEXT_PUBLIC_API_URL;
  if (baseUrl) return `${baseUrl.replace(/\/$/, "")}/api/analytics/events`;

  return "/api/analytics/events";
}

// Robots (Vercel's screenshot of each deployment, crawlers, Lighthouse,
// automated/headless browsers) must not count in the metrics. The API drops
// them too, by User-Agent.
export function isAutomatedBrowser(): boolean {
  if (typeof navigator === "undefined") return false;
  return navigator.webdriver === true || isBotUserAgent(navigator.userAgent);
}

// The team's own visits must not count either. A browser is left out of the
// metrics when this flag is "1": set by opening /metricas (unless the person
// chose otherwise), by the button on that page, or by any link ending in
// ?nao-contar=1 (?nao-contar=0 counts the browser again). "0" records an
// explicit choice to be counted.
export const TRACKING_EXCLUDED_KEY = "pipoca-agil:nao-contar";
export const TRACKING_URL_PARAM = "nao-contar";

const readTrackingPreference = () => readLocalStorage(TRACKING_EXCLUDED_KEY);

export function isTrackingExcluded(): boolean {
  if (typeof window === "undefined") return false;
  return readTrackingPreference() === "1";
}

export function setTrackingExcluded(excluded: boolean) {
  if (typeof window === "undefined") return;
  writeLocalStorage(TRACKING_EXCLUDED_KEY, excluded ? "1" : "0");
}

/** Leave this browser out unless the person already chose to be counted. */
export function excludeTrackingByDefault() {
  if (typeof window === "undefined") return;
  if (readTrackingPreference() === null) setTrackingExcluded(true);
}

/** Apply ?nao-contar=1 / ?nao-contar=0 from the current URL. */
export function applyTrackingPreferenceFromUrl(searchParams: URLSearchParams) {
  const value = searchParams.get(TRACKING_URL_PARAM);
  if (value === "1") setTrackingExcluded(true);
  if (value === "0") setTrackingExcluded(false);
}

export async function trackEvent(payload: AnalyticsEventPayload) {
  if (typeof window === "undefined") return;
  if (isAutomatedBrowser() || isTrackingExcluded()) return;

  const body = JSON.stringify({
    ...payload,
    anonymousId: payload.anonymousId ?? getAnonymousId(),
    occurredAt: payload.occurredAt ?? new Date().toISOString(),
  });

  const url = getAnalyticsUrl();

  if (navigator.sendBeacon) {
    navigator.sendBeacon(url, new Blob([body], { type: "application/json" }));
    return;
  }

  await fetch(url, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body,
    keepalive: true,
  });
}

export async function trackPageView(pagePath: string) {
  await trackEvent({
    eventName: "page_view",
    pagePath,
    referrer: typeof document !== "undefined" ? document.referrer || undefined : undefined,
    properties: {
      pathname: pagePath,
    },
  });
}

export async function trackButtonClick(pagePath: string, buttonId: string, targetId?: string) {
  await trackEvent({
    eventName: "click",
    pagePath,
    targetId,
    referrer: typeof document !== "undefined" ? document.referrer || undefined : undefined,
    properties: {
      buttonId,
      pathname: pagePath,
    },
  });
}

export async function trackVideoCompleted(pagePath: string, videoId: string, videoTitle: string) {
  await trackEvent({
    eventName: "video_complete",
    pagePath,
    referrer: typeof document !== "undefined" ? document.referrer || undefined : undefined,
    properties: {
      videoId,
      videoTitle,
      pathname: pagePath,
    },
  });
}

export async function trackVideoStarted(pagePath: string, videoId: string, videoTitle: string) {
  await trackEvent({
    eventName: "video_play",
    pagePath,
    referrer: typeof document !== "undefined" ? document.referrer || undefined : undefined,
    properties: {
      videoId,
      videoTitle,
      pathname: pagePath,
    },
  });
}

export async function trackVideoPaused(pagePath: string, videoId: string, videoTitle: string) {
  await trackEvent({
    eventName: "video_paused",
    pagePath,
    referrer: typeof document !== "undefined" ? document.referrer || undefined : undefined,
    properties: {
      videoId,
      videoTitle,
      pathname: pagePath,
    },
  });
}
