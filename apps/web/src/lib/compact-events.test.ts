import { describe, expect, it } from "vitest";
import type { AnalyticsEvent } from "@acervo/schemas";
import { compactEvents, expandEvents } from "./compact-events";

const t0 = new Date("2026-12-10T12:00:00.000Z");
const at = (seconds: number) => new Date(t0.getTime() + seconds * 1000);

const events: AnalyticsEvent[] = [
  {
    id: "01A",
    eventName: "page_view",
    pagePath: "/trilhas",
    targetId: null,
    anonymousId: "anon-1",
    referrer: "https://www.google.com/",
    properties: { pathname: "/trilhas" },
    occurredAt: at(-1),
    userId: null,
    createdAt: at(0),
    updatedAt: at(0),
  },
  {
    id: "01B",
    eventName: "click",
    pagePath: "/trilhas/agilidade-geral",
    targetId: "item-1",
    anonymousId: "anon-1",
    referrer: null,
    properties: { buttonId: "trilha-voltar", pathname: "/trilhas/agilidade-geral" },
    occurredAt: null,
    userId: "user-1",
    createdAt: at(5),
    updatedAt: at(5),
  },
  {
    id: "01C",
    eventName: "video_play",
    pagePath: "/trilhas/agilidade-geral",
    targetId: undefined,
    anonymousId: "anon-2",
    referrer: null,
    properties: { videoId: "video-1", videoTitle: "O que é agilidade?" },
    occurredAt: at(65),
    userId: null,
    createdAt: at(65.5),
    updatedAt: at(65.5),
  },
];

describe("compactEvents / expandEvents", () => {
  it("mantém os campos usados pelos gráficos e filtros", () => {
    const expanded = expandEvents(compactEvents(events));

    expect(expanded).toHaveLength(events.length);
    expanded.forEach((event, i) => {
      const original = events[i]!;
      expect(event.eventName).toBe(original.eventName);
      expect(event.pagePath).toBe(original.pagePath);
      expect(event.targetId ?? null).toBe(original.targetId ?? null);
      expect(event.userId ?? null).toBe(original.userId ?? null);
      expect(event.anonymousId ?? null).toBe(original.anonymousId ?? null);
      expect(new Date(event.createdAt).getTime()).toBe(new Date(original.createdAt).getTime());
      expect(event.occurredAt ? new Date(event.occurredAt).getTime() : null).toBe(
        original.occurredAt ? new Date(original.occurredAt).getTime() : null,
      );
      for (const key of ["buttonId", "videoId", "videoTitle"]) {
        expect(event.properties?.[key]).toBe(original.properties?.[key]);
      }
    });
  });

  it("aguenta muitos eventos (200 mil)", () => {
    const many = Array.from({ length: 200_000 }, (_, i) => ({
      ...events[0]!,
      createdAt: at(200_000 - i),
      updatedAt: at(0),
    }));
    const compacted = compactEvents(many);
    expect(compacted.baseTime).toBe(at(1).getTime());
    expect(expandEvents(compacted)).toHaveLength(200_000);
  });

  it("aceita lista vazia", () => {
    expect(expandEvents(compactEvents([]))).toEqual([]);
  });

  it("fica bem menor que os eventos completos", () => {
    const many = Array.from({ length: 2000 }, (_, i) => ({
      ...events[i % 3]!,
      id: `01${i}`,
      anonymousId: `anon-${i % 50}`,
      createdAt: at(i),
      updatedAt: at(i),
    }));
    const fullSize = JSON.stringify(many).length;
    const compactSize = JSON.stringify(compactEvents(many)).length;
    expect(compactSize).toBeLessThan(fullSize / 5);
  });
});
