import { FastifyInstance } from "fastify";
import { z } from "zod";

import {
  countAnalyticsEventsBefore,
  createAnalyticsEvent,
  deleteAnalyticsEventsBefore,
  getAnalyticsEventsPage,
} from "./analytics.service";
import { ADMIN_TOKEN_HEADER, requireAdminToken } from "@/lib/admin-token";
import {
  AnalyticsBeforeQuery,
  analyticsBeforeQuerySchema,
  AnalyticsCount,
  analyticsCountSchema,
  AnalyticsEventBody,
  analyticsEventBodySchema,
  analyticsEventSchema,
  AnalyticsEventsPage,
  analyticsEventsPageSchema,
  isBotUserAgent,
  ListAnalyticsEventsQuery,
  listAnalyticsEventsQuerySchema,
  Result,
  resultSchema,
} from "@/packages/schemas";

const adminHeadersSchema = z.object({
  [ADMIN_TOKEN_HEADER]: z.string().optional(),
});
const restricted = `Restrito: exige o header \`${ADMIN_TOKEN_HEADER}\` igual a ADMIN_ACCESS_TOKEN.`;

export default async function analyticsRoute(app: FastifyInstance) {
  app.get<{
    Querystring: ListAnalyticsEventsQuery;
    Reply: Result<AnalyticsEventsPage>;
  }>(
    "/analytics",
    {
      schema: {
        description: `Retorna os eventos de analytics em páginas, do mais antigo para o mais novo. Para a próxima página, envie \`cursor\` = \`nextCursor\` da anterior; \`nextCursor\` é null na última. ${restricted}`,
        tags: ["Analytics"],
        headers: adminHeadersSchema,
        querystring: listAnalyticsEventsQuerySchema,
        response: {
          200: resultSchema(analyticsEventsPageSchema),
        },
      },
      preHandler: requireAdminToken,
    },
    async (req, reply) => {
      const page = await getAnalyticsEventsPage(req.query);
      return reply.code(200).send({ success: true, data: page, code: 200 });
    },
  );

  app.get<{ Querystring: AnalyticsBeforeQuery; Reply: Result<AnalyticsCount> }>(
    "/analytics/count",
    {
      schema: {
        description: `Conta os eventos de analytics gravados antes da data \`before\`. ${restricted}`,
        tags: ["Analytics"],
        headers: adminHeadersSchema,
        querystring: analyticsBeforeQuerySchema,
        response: {
          200: resultSchema(analyticsCountSchema),
        },
      },
      preHandler: requireAdminToken,
    },
    async (req, reply) => {
      const count = await countAnalyticsEventsBefore(req.query.before);
      return reply.send({ success: true, data: { count }, code: 200 });
    },
  );

  app.delete<{
    Querystring: AnalyticsBeforeQuery;
    Reply: Result<AnalyticsCount>;
  }>(
    "/analytics",
    {
      schema: {
        description: `Apaga os eventos de analytics gravados antes da data \`before\` (por exemplo, visitas de robôs e testes da equipe antes dos testes com usuários). Respostas de feedback não são apagadas. Devolve quantos eventos foram apagados. ${restricted}`,
        tags: ["Analytics"],
        headers: adminHeadersSchema,
        querystring: analyticsBeforeQuerySchema,
        response: {
          200: resultSchema(analyticsCountSchema),
        },
      },
      preHandler: requireAdminToken,
    },
    async (req, reply) => {
      const count = await deleteAnalyticsEventsBefore(req.query.before);
      req.log.info(
        { before: req.query.before, count },
        "Analytics events deleted",
      );
      return reply.send({ success: true, data: { count }, code: 200 });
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
