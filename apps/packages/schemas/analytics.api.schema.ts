import z from "zod";

export const analyticsEventTypeSchema = z.enum([
  "page_view",
  "click",
  "scroll_depth",
  "video_play",
  "video_complete",
  "video_paused",
]);
export type AnalyticsEventType = z.infer<typeof analyticsEventTypeSchema>;

export const analyticsEventBodySchema = z.object({
  eventName: analyticsEventTypeSchema,
  pagePath: z.string().min(1),
  targetId: z.string().min(1).optional(),
  anonymousId: z.string().min(1).optional(),
  referrer: z.url().optional(),
  properties: z.record(z.string(), z.unknown()).optional(),
  occurredAt: z.coerce.date().optional(),
});
export type AnalyticsEventBody = z.infer<typeof analyticsEventBodySchema>;

export const analyticsEventSchema = z.object({
  id: z.string(),
  eventName: analyticsEventTypeSchema,
  pagePath: z.string(),
  targetId: z.string().nullish(),
  anonymousId: z.string().nullish(),
  referrer: z.url().nullish(),
  properties: z.record(z.string(), z.unknown()).nullish(),
  occurredAt: z.coerce.date().nullish(),
  userId: z.string().nullish(),
  createdAt: z.coerce.date(),
  updatedAt: z.coerce.date(),
});
export type AnalyticsEvent = z.infer<typeof analyticsEventSchema>;

// GET /api/analytics returns the events in pages (oldest first), so the
// response stays small however many events there are. Pass the previous
// page's nextCursor to get the next one; nextCursor is null on the last page.
export const ANALYTICS_PAGE_MAX_LIMIT = 5000;
export const listAnalyticsEventsQuerySchema = z.object({
  cursor: z.string().min(1).optional(),
  limit: z.coerce
    .number()
    .int()
    .min(1)
    .max(ANALYTICS_PAGE_MAX_LIMIT)
    .default(2000),
});
export type ListAnalyticsEventsQuery = z.infer<
  typeof listAnalyticsEventsQuerySchema
>;

export const analyticsEventsPageSchema = z.object({
  items: analyticsEventSchema.array(),
  nextCursor: z.string().nullable(),
});
export type AnalyticsEventsPage = z.infer<typeof analyticsEventsPageSchema>;

// Count / delete the events recorded before a date (e.g. robot visits and
// the team's own tests before the user tests start).
export const analyticsBeforeQuerySchema = z.object({
  before: z.coerce.date(),
});
export type AnalyticsBeforeQuery = z.infer<typeof analyticsBeforeQuerySchema>;

export const analyticsCountSchema = z.object({ count: z.number().int() });
export type AnalyticsCount = z.infer<typeof analyticsCountSchema>;
