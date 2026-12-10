import { afterEach, describe, expect, it, vi } from "vitest";
import {
  applyTrackingPreferenceFromUrl,
  excludeTrackingByDefault,
  isAutomatedBrowser,
  isTrackingExcluded,
  setTrackingExcluded,
  trackEvent,
} from "./analytics";

const HUMAN_UA =
  "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36";

const fakeBrowser = (userAgent: string, webdriver = false) => {
  const sendBeacon = vi.fn(() => true);
  vi.stubGlobal("navigator", { userAgent, webdriver, sendBeacon });
  vi.stubGlobal("window", {
    localStorage: { getItem: () => "anon-1", setItem: () => {} },
    crypto: { randomUUID: () => "anon-1" },
  });
  return sendBeacon;
};

describe("analytics: robôs não contam", () => {
  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it.each([
    "vercel-screenshot/1.0",
    "Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36 (KHTML, like Gecko) HeadlessChrome/131.0.0.0 Safari/537.36",
    "Mozilla/5.0 (compatible; Googlebot/2.1; +http://www.google.com/bot.html)",
  ])("não envia eventos quando o user agent é de robô: %s", async (ua) => {
    const sendBeacon = fakeBrowser(ua);
    expect(isAutomatedBrowser()).toBe(true);
    await trackEvent({ eventName: "page_view", pagePath: "/" });
    expect(sendBeacon).not.toHaveBeenCalled();
  });

  it("não envia eventos quando navigator.webdriver é true", async () => {
    const sendBeacon = fakeBrowser(HUMAN_UA, true);
    expect(isAutomatedBrowser()).toBe(true);
    await trackEvent({ eventName: "page_view", pagePath: "/" });
    expect(sendBeacon).not.toHaveBeenCalled();
  });

  it("envia eventos de um navegador comum", async () => {
    const sendBeacon = fakeBrowser(HUMAN_UA);
    expect(isAutomatedBrowser()).toBe(false);
    await trackEvent({ eventName: "page_view", pagePath: "/" });
    expect(sendBeacon).toHaveBeenCalledTimes(1);
  });
});

describe("analytics: visitas da equipe não contam", () => {
  const fakeStorageBrowser = () => {
    const store = new Map<string, string>();
    const sendBeacon = vi.fn(() => true);
    vi.stubGlobal("navigator", { userAgent: HUMAN_UA, webdriver: false, sendBeacon });
    vi.stubGlobal("window", {
      localStorage: {
        getItem: (key: string) => store.get(key) ?? null,
        setItem: (key: string, value: string) => store.set(key, value),
      },
      crypto: { randomUUID: () => "anon-1" },
    });
    return { sendBeacon, store };
  };

  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it("não envia eventos de um navegador marcado para não contar", async () => {
    const { sendBeacon } = fakeStorageBrowser();
    setTrackingExcluded(true);
    expect(isTrackingExcluded()).toBe(true);
    await trackEvent({ eventName: "page_view", pagePath: "/" });
    expect(sendBeacon).not.toHaveBeenCalled();

    setTrackingExcluded(false);
    await trackEvent({ eventName: "page_view", pagePath: "/" });
    expect(sendBeacon).toHaveBeenCalledTimes(1);
  });

  it("?nao-contar=1 desliga e ?nao-contar=0 religa", () => {
    fakeStorageBrowser();
    applyTrackingPreferenceFromUrl(new URLSearchParams("nao-contar=1"));
    expect(isTrackingExcluded()).toBe(true);
    applyTrackingPreferenceFromUrl(new URLSearchParams("outra=coisa"));
    expect(isTrackingExcluded()).toBe(true);
    applyTrackingPreferenceFromUrl(new URLSearchParams("nao-contar=0"));
    expect(isTrackingExcluded()).toBe(false);
  });

  it("abrir /metricas desliga só se a pessoa ainda não escolheu", () => {
    const { store } = fakeStorageBrowser();
    excludeTrackingByDefault();
    expect(isTrackingExcluded()).toBe(true);

    store.clear();
    setTrackingExcluded(false);
    excludeTrackingByDefault();
    expect(isTrackingExcluded()).toBe(false);
  });
});
