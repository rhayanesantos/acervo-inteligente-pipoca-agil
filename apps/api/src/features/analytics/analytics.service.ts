import { Prisma } from "@prisma/client";

import prisma from "@/lib/prisma";
import {
  AnalyticsEvent,
  AnalyticsEventBody,
  AnalyticsEventsPage,
  ListAnalyticsEventsQuery,
} from "@/packages/schemas";

// Events come in pages ordered by id. Ids are ULIDs, which sort by creation
// time, so this is also oldest first, and the last id is the next cursor.
export const getAnalyticsEventsPage = async ({
  cursor,
  limit,
}: ListAnalyticsEventsQuery): Promise<AnalyticsEventsPage> => {
  const events = await prisma.analyticsEvent.findMany({
    where: cursor ? { id: { gt: cursor } } : undefined,
    orderBy: { id: "asc" },
    take: limit,
  });

  const lastEvent = events.at(-1);
  return {
    items: events as AnalyticsEvent[],
    nextCursor: events.length === limit && lastEvent ? lastEvent.id : null,
  };
};

export const countAnalyticsEventsBefore = (before: Date) =>
  prisma.analyticsEvent.count({ where: { createdAt: { lt: before } } });

export const deleteAnalyticsEventsBefore = async (before: Date) => {
  const { count } = await prisma.analyticsEvent.deleteMany({
    where: { createdAt: { lt: before } },
  });
  return count;
};

export const createAnalyticsEvent = async (
  data: AnalyticsEventBody,
  userId?: string,
): Promise<AnalyticsEvent> => {
  const event = await prisma.analyticsEvent.create({
    data: {
      eventName: data.eventName,
      pagePath: data.pagePath,
      anonymousId: data.anonymousId,
      targetId: data.targetId,
      referrer: data.referrer,
      properties: data.properties as Prisma.InputJsonValue | undefined,
      occurredAt: data.occurredAt ? new Date(data.occurredAt) : new Date(),
      userId,
    },
  });

  return event as AnalyticsEvent;
};
