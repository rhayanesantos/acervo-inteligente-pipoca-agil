import { isBotUserAgent } from "@acervo/schemas";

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

export async function trackEvent(payload: AnalyticsEventPayload) {
  if (typeof window === "undefined") return;
  if (isAutomatedBrowser()) return;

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
