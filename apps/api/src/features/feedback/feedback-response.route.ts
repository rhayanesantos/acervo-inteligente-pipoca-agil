import { FastifyInstance } from "fastify";
import { NotFound } from "http-errors";
import { z } from "zod";

import {
  createFeedbackResponse,
  getFeedbackResponsesByFormId,
} from "./feedback-response.service";
import { ADMIN_TOKEN_HEADER, requireAdminToken } from "@/lib/admin-token";
import {
  CreateFeedbackResponseBody,
  createFeedbackResponseBodySchema,
  FeedbackFormParams,
  feedbackFormParamsSchema,
  FeedbackResponse,
  feedbackResponseSchema,
  Result,
  resultSchema,
} from "@/packages/schemas";

export default async function feedbackResponseRoute(app: FastifyInstance) {
  app.post<{
    Body: CreateFeedbackResponseBody;
    Params: FeedbackFormParams;
    Reply: Result<FeedbackResponse>;
  }>(
    "/feedback-forms/:formId/responses",
    {
      schema: {
        description:
          "Envia respostas para um formulário de feedback publicado. Aceita usuários logados (via sessão) e anônimos.",
        tags: ["Feedback"],
        params: feedbackFormParamsSchema,
        body: createFeedbackResponseBodySchema,
        response: {
          201: resultSchema(feedbackResponseSchema),
        },
      },
    },
    async (req, reply) => {
      const response = await createFeedbackResponse(
        req.params.formId,
        req.body,
        req.sessionUser?.user.id,
      );
      if (!response) throw new NotFound("FEEDBACK_FORM_NOT_FOUND");

      return reply.code(201).send({ success: true, data: response, code: 201 });
    },
  );

  app.get<{ Params: FeedbackFormParams; Reply: Result<FeedbackResponse[]> }>(
    "/feedback-forms/:formId/responses",
    {
      schema: {
        description: `Obtém um conjunto de respostas para um formulário de feedback publicado. Restrito: exige o header \`${ADMIN_TOKEN_HEADER}\` igual a ADMIN_ACCESS_TOKEN.`,
        tags: ["Feedback"],
        params: feedbackFormParamsSchema,
        headers: z.object({ [ADMIN_TOKEN_HEADER]: z.string().optional() }),
        response: {
          200: resultSchema(feedbackResponseSchema.array()),
        },
      },
      preHandler: requireAdminToken,
    },
    async (req, reply) => {
      const responses = await getFeedbackResponsesByFormId(req.params.formId);
      if (!responses) throw new NotFound("FEEDBACK_FORM_NOT_FOUND");

      return reply.send({ success: true, data: responses, code: 200 });
    },
  );
}
