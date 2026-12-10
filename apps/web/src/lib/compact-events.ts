import type { AnalyticsEvent } from "@acervo/schemas";

/**
 * Compact form of the analytics events sent from the /metricas server to the
 * browser. The full events are about 500 bytes each, and Vercel refuses
 * responses over 4.5 MB, so the page would stop loading at about 9,000
 * events. This keeps only the fields the charts and filters use, writes each
 * text once (in `strings`) and each event as a short row of numbers: about
 * 50 bytes an event.
 *
 * Row: [eventName, pagePath, targetId, userId, anonymousId, buttonId,
 *       videoId, videoTitle, createdAt, occurredAt]
 * - the first 8 are indexes into `strings` (-1 = empty);
 * - createdAt: milliseconds after `baseTime`;
 * - occurredAt: milliseconds after createdAt, or null when absent.
 */
export type CompactEvents = {
  baseTime: number;
  strings: string[];
  rows: (number | null)[][];
};

const STRING_FIELDS = 8;

const textProperty = (event: AnalyticsEvent, key: string) => {
  const value = event.properties?.[key];
  return typeof value === "string" ? value : null;
};

export function compactEvents(events: AnalyticsEvent[]): CompactEvents {
  const strings: string[] = [];
  const indexes = new Map<string, number>();
  const indexOf = (value: string | null | undefined) => {
    if (value === null || value === undefined || value === "") return -1;
    let index = indexes.get(value);
    if (index === undefined) {
      index = strings.length;
      strings.push(value);
      indexes.set(value, index);
    }
    return index;
  };

  const times = events.map((event) => new Date(event.createdAt).getTime());
  // A loop, not Math.min(...times): spreading a very long list overflows the stack.
  let baseTime = times.length > 0 ? Infinity : 0;
  for (const time of times) if (time < baseTime) baseTime = time;

  const rows = events.map((event, i) => {
    const createdAt = times[i] ?? baseTime;
    const occurredAt = event.occurredAt ? new Date(event.occurredAt).getTime() : null;
    return [
      indexOf(event.eventName),
      indexOf(event.pagePath),
      indexOf(event.targetId),
      indexOf(event.userId),
      indexOf(event.anonymousId),
      indexOf(textProperty(event, "buttonId")),
      indexOf(textProperty(event, "videoId")),
      indexOf(textProperty(event, "videoTitle")),
      createdAt - baseTime,
      occurredAt === null ? null : occurredAt - createdAt,
    ];
  });

  return { baseTime, strings, rows };
}

export function expandEvents({ baseTime, strings, rows }: CompactEvents): AnalyticsEvent[] {
  const text = (index: number | null | undefined) =>
    index === null || index === undefined || index < 0 ? null : (strings[index] ?? null);

  return rows.map((row, i) => {
    const [eventName, pagePath, targetId, userId, anonymousId, buttonId, videoId, videoTitle] = row
      .slice(0, STRING_FIELDS)
      .map(text);
    const createdAt = new Date(baseTime + (row[STRING_FIELDS] ?? 0));
    const occurredOffset = row[STRING_FIELDS + 1];

    const properties: Record<string, string> = {};
    if (pagePath) properties.pathname = pagePath;
    if (buttonId) properties.buttonId = buttonId;
    if (videoId) properties.videoId = videoId;
    if (videoTitle) properties.videoTitle = videoTitle;

    return {
      id: String(i),
      eventName: eventName as AnalyticsEvent["eventName"],
      pagePath: pagePath ?? "",
      targetId,
      userId,
      anonymousId,
      referrer: null,
      properties,
      createdAt,
      updatedAt: createdAt,
      occurredAt:
        occurredOffset === null || occurredOffset === undefined
          ? null
          : new Date(createdAt.getTime() + occurredOffset),
    };
  });
}
