import { FastifyInstance } from "fastify";

import { z } from "zod";

import { createAnalyticsEvent, getAnalyticsEvents } from "./analytics.service";
import { ADMIN_TOKEN_HEADER, requireAdminToken } from "@/lib/admin-token";
import {
  AnalyticsEventBody,
  analyticsEventBodySchema,
  analyticsEventSchema,
  isBotUserAgent,
  Result,
  resultSchema,
} from "@/packages/schemas";

export default async function analyticsRoute(app: FastifyInstance) {
  app.get(
    "/analytics",
    {
      schema: {
        description: `Retorna todos os eventos de analytics. Restrito: exige o header \`${ADMIN_TOKEN_HEADER}\` igual a ADMIN_ACCESS_TOKEN.`,
        tags: ["Analytics"],
        headers: z.object({ [ADMIN_TOKEN_HEADER]: z.string().optional() }),
        response: {
          200: resultSchema(analyticsEventSchema.array()),
        },
      },
      preHandler: requireAdminToken,
    },
    async (_, reply) => {
      const analyticsEvents = await getAnalyticsEvents();

      const result: Result = {
        success: true,
        data: analyticsEvents,
        code: 200,
      };

      return reply.code(200).send(result);
    },
  );

  app.post<{ Body: AnalyticsEventBody; Reply: Result }>(
    "/analytics/events",
    {
      schema: {
        description:
          "Registra um evento de analytics. Pode ser usado para rastrear cliques, visualizações de página e outros eventos. Eventos enviados por robôs (user agent de bot, crawler, navegador headless, capturas de tela da Vercel...) são descartados: a resposta é 202 e nada é gravado.",
        tags: ["Analytics"],
        body: analyticsEventBodySchema,
        response: {
          201: resultSchema(analyticsEventSchema),
          202: resultSchema(z.null()),
        },
      },
    },
    async (req, reply) => {
      // Robots (e.g. Vercel's screenshot of each deployment) must not count.
      if (isBotUserAgent(req.headers["user-agent"])) {
        return reply
          .code(202)
          .send({ success: true, data: null, code: 202, message: "IGNORED" });
      }

      const sessionUser = req.sessionUser;
      const analyticsEvent = await createAnalyticsEvent(
        req.body,
        sessionUser?.user.id,
      );

      const result: Result = {
        success: true,
        data: analyticsEvent,
        code: 201,
      };

      return reply.code(201).send(result);
    },
  );
}
